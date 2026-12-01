<template>
  <div class="_audioMontage">
    <div class="_toolbar" v-if="tracks_meta.length > 0">
      <div class="_toolbar--group">
        <button
          type="button"
          class="u-button u-button_bleuvert"
          @click="emit('play')"
        >
          <b-icon icon="play-fill" />
          {{ $t("play") }}
        </button>
        <button type="button" class="u-button" @click="emit('pause')">
          <b-icon icon="pause-fill" />
          {{ $t("pause") }}
        </button>
        <button type="button" class="u-button" @click="emit('stop')">
          <b-icon icon="stop-circle" />
          {{ $t("stop") }}
        </button>
        <span class="_time">
          {{ formatTime(current_time) }} / {{ formatTime(total_duration) }}
        </span>
      </div>

      <div class="_toolbar--group" v-if="can_edit">
        <button
          v-for="mode in edit_modes"
          :key="mode.key"
          type="button"
          class="u-button u-button_small"
          :class="{ 'is--active': current_state === mode.key }"
          @click="setState(mode.key)"
        >
          {{ $t(mode.label) }}
        </button>
        <button
          type="button"
          class="u-button u-button_small u-button_orange"
          v-if="current_state === 'select'"
          :disabled="!has_segment_selection"
          @click="emit('trim')"
        >
          {{ $t("keep_selection") }}
        </button>
      </div>

      <div class="_toolbar--group">
        <button
          type="button"
          class="u-button u-button_icon"
          :title="$t('zoom_in')"
          @click="emit('zoomin')"
        >
          <b-icon icon="zoom-in" />
        </button>
        <button
          type="button"
          class="u-button u-button_icon"
          :title="$t('zoom_out')"
          @click="emit('zoomout')"
        >
          <b-icon icon="zoom-out" />
        </button>
      </div>
    </div>

    <div class="_instructions" v-if="can_edit && tracks_meta.length > 0">
      <p class="u-instructions">
        {{ $t("audio_montage_mode_" + current_state) }}
      </p>
    </div>

    <div class="_loading" v-if="loading_count > 0">
      <LoaderSpinner />
    </div>
    <div ref="playlist" class="_wfp" />

    <div class="_addTrack" v-if="can_edit">
      <ModuleCreator
        :publication_path="make.$path"
        :start_collapsed="false"
        :types_available="['capture', 'import', 'resources']"
        :pick_from_types="['audio']"
        :available_modes="['audio']"
        :context="'montage'"
        @addModules="addModules"
      />
    </div>

    <transition name="pagechange" mode="out-in">
      <div class="_bottomRow" v-if="tracks_meta.length > 0">
        <div class="_equationIcon">
          <b-icon icon="chevron-double-down" />
        </div>
        <button
          type="button"
          class="u-button u-button_bleuvert"
          @click="show_render_modal = true"
        >
          <b-icon icon="check" />
          {{ $t("create") }}
        </button>
      </div>
    </transition>

    <ExportSaveMakeModal2
      v-if="show_render_modal"
      :base_instructions="base_instructions"
      :make_path="make.$path"
      :show_quality_options="false"
      @close="show_render_modal = false"
    />
  </div>
</template>
<script>
import * as WaveformPlaylist from "waveform-playlist";
import "@/components/makes/waveform-playlist-main.css";

import ModuleCreator from "@/components/publications/modules/ModuleCreator.vue";
import ExportSaveMakeModal2 from "@/components/makes/ExportSaveMakeModal2.vue";

// Debounce delay before writing local edits to the server.
const WRITE_DEBOUNCE_MS = 300;
// After a local edit on a track, ignore remote updates for that track
// during this window, so our own (debounced, possibly stale) echoes don’t
// make the track jump back while the user is still dragging.
const LOCAL_EDIT_GRACE_MS = 1000;
const EPSILON = 0.001;

const same = (a, b) => Math.abs((a || 0) - (b || 0)) < EPSILON;
const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
const round = (v) => Math.round(v * 1000) / 1000;

export default {
  props: {
    make: Object,
    can_edit: Boolean,
  },
  components: {
    ModuleCreator,
    ExportSaveMakeModal2,
  },
  data() {
    return {
      show_render_modal: false,

      current_state: "cursor",
      current_time: 0,
      total_duration: 0,
      has_segment_selection: false,
      loading_count: 0,

      edit_modes: [
        { key: "cursor", label: "cursor" },
        { key: "shift", label: "move" },
        { key: "select", label: "select" },
        { key: "fadein", label: "fade_in" },
        { key: "fadeout", label: "fade_out" },
      ],
    };
  },
  created() {
    // non-reactive state: the playlist and its tracks must not be observed by Vue
    this.playlist = undefined;
    this.ee = undefined;
    this.pending_writes = {};
    this.write_timers = {};
    this.local_edit_until = {};
    this.resync_timer = undefined;
    this.load_queue = Promise.resolve();
    this.loading_paths = new Set();
    // tracks that failed to decode, or that were removed locally and whose
    // removal isn’t confirmed by the server yet: never (re)load them
    this.ignored_paths = new Set();
    this.is_destroyed = false;
  },
  async mounted() {
    if (!this.sections || this.sections.length === 0) {
      await this.createSection2({
        publication: this.make,
        additional_meta: {
          section_title: "audio_montage",
        },
      });
    }
    this.initPlaylist();
    this.syncTracks();
  },
  beforeDestroy() {
    this.is_destroyed = true;
    this.flushAllWrites();
    clearTimeout(this.resync_timer);
    if (this.playlist) {
      this.playlist.stop();
      this.playlist.ac?.close?.();
    }
  },
  watch: {
    tracks_meta: {
      handler() {
        this.syncTracks();
      },
      deep: true,
    },
  },
  computed: {
    sections() {
      return this.getSectionsWithProps({
        publication: this.make,
        group: "sections_list",
      });
    },
    first_section() {
      return this.sections.at(0);
    },
    section_modules_list() {
      if (!this.first_section) return [];
      return this.getModulesForSection({
        publication: this.make,
        section: this.first_section,
      }).map(({ _module }) => _module);
    },
    tracks_meta() {
      return this.section_modules_list.reduce((acc, _module) => {
        const media = this.firstMedia(_module);
        if (!media || !["audio", "video"].includes(media.$type)) return acc;
        acc.push({
          path: _module.$path,
          media_path: this.makeMediaFilePath({
            $path: media.$path,
            $media_filename: media.$media_filename,
          }),
          src: this.makeMediaFileURL({
            $path: media.$path,
            $media_filename: media.$media_filename,
          }),
          name: media.title || media.$media_filename,
          start_time: _module.start_time || 0,
          cue_in: _module.cue_in,
          cue_out: _module.cue_out,
          gain: typeof _module.gain === "number" ? _module.gain : 1,
          muted: _module.muted === true,
          solo: _module.solo === true,
          fade_in: _module.fade_in || 0,
          fade_out: _module.fade_out || 0,
        });
        return acc;
      }, []);
    },
    base_instructions() {
      return {
        recipe: this.make.type,
        suggested_file_name: this.make.type,
        tracks: this.tracks_meta.map((t) => ({
          path: t.media_path,
          start_time: t.start_time,
          cue_in: t.cue_in,
          cue_out: t.cue_out,
          gain: t.gain,
          muted: t.muted,
          solo: t.solo,
          fade_in: t.fade_in,
          fade_out: t.fade_out,
        })),
      };
    },
  },
  methods: {
    initPlaylist() {
      this.playlist = WaveformPlaylist.init({
        container: this.$refs.playlist,
        samplesPerPixel: 2048,
        zoomLevels: [256, 512, 1024, 2048, 4096, 8192],
        waveHeight: 80,
        mono: true,
        timescale: true,
        state: "cursor",
        isAutomaticScroll: true,
        colors: {
          waveOutlineColor: "#353535",
          timeColor: "#888",
          fadeColor: "#000",
        },
        controls: {
          show: true,
          width: 160,
          widgets: {
            muteOrSolo: true,
            volume: this.can_edit,
            stereoPan: false,
            collapse: false,
            remove: this.can_edit,
          },
        },
      });
      this.ee = this.playlist.getEventEmitter();

      // The playlist registers its own handlers first, so by the time ours
      // run, the track objects already hold the new values.
      this.ee.on("timeupdate", (t) => (this.current_time = t));
      this.ee.on("select", (start, end) => {
        this.has_segment_selection = !same(start, end);
      });
      this.ee.on("audiosourcesrendered", () => {
        this.total_duration = this.playlist.duration;
      });

      if (!this.can_edit) return;

      this.ee.on("shift", (_delta, track) => {
        this.queueWrite(track, {
          start_time: round(Math.max(0, track.getStartTime())),
        });
      });
      this.ee.on("trim", () => {
        const track = this.playlist.getActiveTrack();
        if (!track || !track.module_path) return;
        // the playlist already trimmed the track: build the new meta from it
        // (the module meta still holds the old cues until the server answers)
        const meta = {
          ...this.metaForTrack(track),
          start_time: round(Math.max(0, track.getStartTime())),
          cue_in: round(track.cueIn),
          cue_out: round(track.cueOut),
        };
        // trimming shortens the track: fades must fit in the new duration
        meta.fade_in = round(Math.min(meta.fade_in || 0, track.duration));
        meta.fade_out = round(Math.min(meta.fade_out || 0, track.duration));
        this.applyMetaToTrack(track, meta, { force_fades: true });

        const { start_time, cue_in, cue_out, fade_in, fade_out } = meta;
        this.queueWrite(track, {
          start_time,
          cue_in,
          cue_out,
          fade_in,
          fade_out,
        });
        this.has_segment_selection = false;
      });
      this.ee.on("volumechange", (volume, track) => {
        this.queueWrite(track, { gain: round(volume / 100) });
      });
      this.ee.on("mute", (track) => {
        this.queueWrite(track, {
          muted: this.playlist.mutedTracks.includes(track),
        });
      });
      this.ee.on("solo", (track) => {
        this.queueWrite(track, {
          solo: this.playlist.soloedTracks.includes(track),
        });
      });
      this.ee.on("fadein", (duration, track) => {
        this.queueWrite(track, { fade_in: round(Math.max(0, duration)) });
      });
      this.ee.on("fadeout", (duration, track) => {
        this.queueWrite(track, { fade_out: round(Math.max(0, duration)) });
      });
      this.ee.on("removeTrack", (track) => {
        if (!track.module_path) return;
        this.ignored_paths.add(track.module_path);
        this.cancelWrite(track.module_path);
        this.removeModule2({
          publication: this.make,
          section: this.first_section,
          path: track.module_path,
        });
      });
    },

    emit(event, ...args) {
      this.ee?.emit(event, ...args);
      if (event === "zoomin" || event === "zoomout" || event === "stop")
        this.current_time = this.playlist.playbackSeconds || 0;
    },
    setState(state) {
      this.current_state = state;
      this.ee.emit("statechange", state);
    },

    // ---------- remote → local ----------

    syncTracks() {
      if (!this.playlist || this.is_destroyed) return;

      const wanted_paths = this.tracks_meta.map((t) => t.path);
      let changed = false;

      // removed remotely (or locally, once the server confirms)
      this.playlist.tracks.slice().forEach((track) => {
        if (!wanted_paths.includes(track.module_path)) {
          this.playlist.removeTrack(track);
          changed = true;
        }
      });

      // added
      const new_tracks = this.tracks_meta.filter(
        (t) =>
          !this.loading_paths.has(t.path) &&
          !this.ignored_paths.has(t.path) &&
          !this.playlist.tracks.some((tr) => tr.module_path === t.path)
      );
      if (new_tracks.length > 0) this.loadTracks(new_tracks);

      // updated
      const now = Date.now();
      let skipped = false;
      this.playlist.tracks.forEach((track) => {
        const meta = this.tracks_meta.find((t) => t.path === track.module_path);
        if (!meta) return;
        if ((this.local_edit_until[track.module_path] || 0) > now) {
          skipped = true;
          return;
        }
        if (this.applyMetaToTrack(track, meta, { redraw: false }))
          changed = true;
      });

      if (skipped) this.scheduleResync();
      if (changed) this.redraw();
    },

    loadTracks(tracks_meta) {
      tracks_meta.forEach((t) => this.loading_paths.add(t.path));
      this.loading_count += tracks_meta.length;

      // serialize loads so that newly appended tracks can be matched to their
      // module by position
      this.load_queue = this.load_queue.then(async () => {
        if (this.is_destroyed) return;
        const prev_length = this.playlist.tracks.length;
        await this.playlist.load(
          tracks_meta.map((t) => ({
            src: t.src,
            name: t.name,
            start: t.start_time,
          }))
        );
        const added = this.playlist.tracks.slice(prev_length);
        added.forEach((track, i) => {
          track.module_path = tracks_meta[i].path;
        });

        tracks_meta.forEach((t) => {
          this.loading_paths.delete(t.path);
          // load() rejects all tracks of a batch if one fails to decode
          if (!added.some((tr) => tr.module_path === t.path))
            this.ignored_paths.add(t.path);
        });
        this.loading_count -= tracks_meta.length;
        if (added.length !== tracks_meta.length)
          this.$alertify.delay(4000).error(this.$t("failed_to_load_audio"));

        // re-read the latest meta: it may have changed while decoding
        this.syncTracks();
        added.forEach((track) => {
          const meta = this.metaForTrack(track);
          if (meta)
            this.applyMetaToTrack(track, meta, {
              force: true,
              redraw: false,
            });
        });
        this.redraw();
      });
    },

    metaForTrack(track) {
      return this.tracks_meta.find((t) => t.path === track.module_path);
    },

    /**
     * Apply module meta to a waveform-playlist Track. Returns true if anything
     * changed. Only touches what differs, so no audio is re-decoded.
     */
    applyMetaToTrack(
      track,
      meta,
      { force = false, force_fades = false, redraw = true } = {}
    ) {
      if (!meta || !track.buffer) return false;
      let changed = false;
      const buffer_duration = track.buffer.duration;

      // cues
      let cue_in = clamp(meta.cue_in ?? 0, 0, buffer_duration);
      let cue_out = clamp(meta.cue_out ?? buffer_duration, 0, buffer_duration);
      if (cue_out - cue_in < EPSILON) {
        cue_in = 0;
        cue_out = buffer_duration;
      }
      let cues_changed = false;
      if (force || !same(track.cueIn, cue_in) || !same(track.cueOut, cue_out)) {
        track.setCues(cue_in, cue_out);
        track.calculatePeaks(
          this.playlist.samplesPerPixel,
          this.playlist.sampleRate
        );
        cues_changed = true;
        changed = true;
      }

      // position (setStartTime after setCues: setCues reuses startTime)
      if (
        force ||
        cues_changed ||
        !same(track.getStartTime(), meta.start_time)
      ) {
        track.setStartTime(meta.start_time || 0);
        changed = true;
      }

      // gain
      if (force || !same(track.gain, meta.gain)) {
        track.setGainLevel(meta.gain);
        changed = true;
      }

      // fades
      const fade_type = this.playlist.fadeType;
      const fade_in = clamp(meta.fade_in, 0, track.duration);
      const fade_out = clamp(meta.fade_out, 0, track.duration);
      const current_fade_in = track.fadeIn
        ? track.fades[track.fadeIn].end - track.fades[track.fadeIn].start
        : 0;
      const current_fade_out = track.fadeOut
        ? track.fades[track.fadeOut].end - track.fades[track.fadeOut].start
        : 0;
      const refresh_fades = force || force_fades || cues_changed;

      if (refresh_fades || !same(current_fade_in, fade_in)) {
        if (fade_in > 0) track.setFadeIn(fade_in, fade_type);
        else if (track.fadeIn) {
          track.removeFade(track.fadeIn);
          track.fadeIn = undefined;
        }
        changed = true;
      }
      if (refresh_fades || !same(current_fade_out, fade_out)) {
        if (fade_out > 0) track.setFadeOut(fade_out, fade_type);
        else if (track.fadeOut) {
          track.removeFade(track.fadeOut);
          track.fadeOut = undefined;
        }
        changed = true;
      }

      // mute / solo are toggles in waveform-playlist
      if (this.playlist.mutedTracks.includes(track) !== meta.muted) {
        this.playlist.muteTrack(track);
        changed = true;
      }
      if (this.playlist.soloedTracks.includes(track) !== meta.solo) {
        this.playlist.soloTrack(track);
        changed = true;
      }

      if (changed && redraw) this.redraw();
      return changed;
    },

    redraw() {
      this.playlist.adjustTrackPlayout();
      this.playlist.adjustDuration();
      this.total_duration = this.playlist.duration;
      this.playlist.drawRequest();
    },

    scheduleResync() {
      clearTimeout(this.resync_timer);
      this.resync_timer = setTimeout(
        () => this.syncTracks(),
        LOCAL_EDIT_GRACE_MS + 50
      );
    },

    // ---------- local → server ----------

    queueWrite(track, new_meta) {
      const path = track.module_path;
      if (!path) return;

      this.local_edit_until[path] = Date.now() + LOCAL_EDIT_GRACE_MS;
      this.pending_writes[path] = Object.assign(
        this.pending_writes[path] || {},
        new_meta
      );

      clearTimeout(this.write_timers[path]);
      this.write_timers[path] = setTimeout(
        () => this.flushWrite(path),
        WRITE_DEBOUNCE_MS
      );
    },
    cancelWrite(path) {
      clearTimeout(this.write_timers[path]);
      delete this.write_timers[path];
      delete this.pending_writes[path];
    },
    async flushWrite(path) {
      const new_meta = this.pending_writes[path];
      this.cancelWrite(path);
      if (!new_meta) return;
      this.local_edit_until[path] = Date.now() + LOCAL_EDIT_GRACE_MS;
      await this.$api.updateMeta({ path, new_meta }).catch((err) => {
        this.$alertify.delay(4000).error(err);
      });
    },
    flushAllWrites() {
      Object.keys(this.pending_writes).forEach((path) => this.flushWrite(path));
    },

    async addModules({ meta_filenames }) {
      await this.insertModuleMetaFilenamesToList2({
        publication: this.make,
        section: this.first_section,
        meta_filenames,
      });
    },

    formatTime(seconds) {
      const s = Math.max(0, seconds || 0);
      const m = Math.floor(s / 60);
      const rest = (s - m * 60).toFixed(1).padStart(4, "0");
      return `${m}:${rest}`;
    },
  },
};
</script>
<style lang="scss" scoped>
._audioMontage {
  padding: calc(var(--spacing) * 1);
  width: 100%;
  margin: 0 auto;
}

._toolbar {
  display: flex;
  flex-flow: row wrap;
  justify-content: space-between;
  align-items: center;
  gap: calc(var(--spacing) / 2);
  padding: calc(var(--spacing) / 2);
  background: white;
  border-radius: 4px 4px 0 0;
}
._toolbar--group {
  display: flex;
  flex-flow: row wrap;
  align-items: center;
  gap: calc(var(--spacing) / 4);

  .is--active {
    background: var(--c-bleumarine);
    color: white;
  }
}
._time {
  font-family: Fira Mono, monospace;
  margin-left: calc(var(--spacing) / 2);
}
._instructions {
  background: white;
  padding: 0 calc(var(--spacing) / 2) calc(var(--spacing) / 2);
}

._loading {
  position: relative;
  min-height: 4rem;
}

._wfp {
  background: white;
  overflow: hidden;

  ::v-deep {
    .playlist .controls .track-header button.track-remove::before {
      content: "✕";
    }
    .playlist .controls .track-header span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
}

._addTrack {
  margin-top: calc(var(--spacing) * 1);

  ::v-deep ._moduleCreator {
    justify-content: center;
  }
}

._equationIcon {
  font-size: 2em;
  line-height: 1;
  margin: calc(var(--spacing) * 2);
  color: white;
}

._bottomRow {
  margin-top: calc(var(--spacing) * 2);
  text-align: center;
}
</style>
