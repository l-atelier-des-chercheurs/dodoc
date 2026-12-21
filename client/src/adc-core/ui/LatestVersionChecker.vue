<template>
  <div class="u-spacingBottom">
    <DLabel
      :str="$t('latest_version_available')"
      :instructions="$t('latest_version_available_instructions')"
    />
    <button
      type="button"
      class="u-button u-button_bleumarine u-button_small"
      v-if="!is_checking"
      @click="checkLatestVersion"
    >
      <b-icon icon="globe" />
      {{ $t("search") }}
    </button>
    <template v-else>
      <div v-if="latest_version_info.loading">{{ $t("loading") }}...</div>
      <div v-else-if="latest_version_info.error" class="u-warning">
        <span v-html="$t('check_out_dodocfr')"></span>
      </div>
      <div v-else-if="latest_version_info.version">
        <template v-if="isUpToDate">
          <b-icon icon="check-circle-fill" />
          {{ $t("up_to_date") }}
        </template>
        <template v-else-if="isNewerVersionAvailable">
          <b-icon icon="exclamation-triangle-fill" />&nbsp;
          <span
            v-html="
              $tc('update_available_go_to_dodocfr', null, {
                version: latest_version_info.version,
              })
            "
          ></span>
          <div v-if="download_file" class="u-spacingTop">
            <button
              type="button"
              class="u-button u-button_bleumarine u-button_small"
              @click="downloadUpdate"
            >
              <b-icon icon="download" />
              {{
                $t("download_version", {
                  version: latest_version_info.version,
                  size: formatBytes(download_file.size),
                })
              }}
            </button>
          </div>
        </template>
        <template v-else>
          <b-icon icon="info-circle-fill" />&nbsp;
          {{
            $tc("running_newer_version", null, {
              version: latest_version_info.version,
            })
          }}
        </template>
      </div>
    </template>
  </div>
</template>

<script>
export default {
  props: {},
  data() {
    return {
      is_checking: false,
      // { platform, arch, appimage }, from the desktop app's preload only
      runtime: null,
      latest_version_info: {
        version: null,
        files: [],
        loading: false,
        error: false,
      },
      // written by .github/workflows/mirror-release.yml, only for the latest
      // stable release, once all its binaries are on the files server
      fetch_url: "https://files.latelier-des-chercheurs.fr/dodoc/latest.json",
    };
  },
  mounted() {
    this.is_checking = false;
  },
  computed: {
    current_version() {
      return this.$root.app_infos.version;
    },
    isUpToDate() {
      if (!this.latest_version_info.version) return false;
      return (
        this.compareSemver(
          this.current_version,
          this.latest_version_info.version
        ) === 0
      );
    },
    isNewerVersionAvailable() {
      if (!this.latest_version_info.version) return false;
      return (
        this.compareSemver(
          this.current_version,
          this.latest_version_info.version
        ) < 0
      );
    },
    // the update's binary for this machine, when it can simply replace the
    // installed app: only in the desktop app's own window (the machine running
    // the app is the one that matters, not a remote browser's), and within the
    // same major version (a new major goes through dodoc.fr)
    download_file() {
      if (!this.isNewerVersionAvailable) return false;
      const runtime = this.runtime;
      if (!runtime) return false;

      const major = (v) => parseInt(v, 10);
      if (
        major(this.current_version) !== major(this.latest_version_info.version)
      )
        return false;

      const suffix = this.getDownloadSuffix(runtime);
      if (!suffix) return false;
      return (
        this.latest_version_info.files.find(
          (f) =>
            typeof f?.name === "string" &&
            f.name.endsWith(suffix) &&
            Number.isFinite(f.size)
        ) || false
      );
    },
    isRunningNewerVersion() {
      if (!this.latest_version_info.version) return false;
      return (
        this.compareSemver(
          this.current_version,
          this.latest_version_info.version
        ) > 0
      );
    },
  },
  methods: {
    compareSemver(a, b) {
      // "14.1.0-alpha.2" -> { nums: [14, 1, 0], pre: "alpha.2" }
      const parse = (v) => {
        const dash = v.indexOf("-");
        const core = dash === -1 ? v : v.slice(0, dash);
        const pre = dash === -1 ? "" : v.slice(dash + 1);
        return { nums: core.split(".").map(Number), pre };
      };
      const pa = parse(a);
      const pb = parse(b);

      for (let i = 0; i < 3; i++)
        if (pa.nums[i] !== pb.nums[i]) return pa.nums[i] - pb.nums[i];

      // a pre-release comes before its stable version: 14.1.0-beta.3 < 14.1.0
      if (pa.pre === pb.pre) return 0;
      if (!pa.pre) return 1;
      if (!pb.pre) return -1;
      // alpha.2 < alpha.10 < beta.0
      return pa.pre.localeCompare(pb.pre, "en", { numeric: true });
    },
    // same suffixes as the binaries mirrored by .github/workflows/mirror-release.yml
    getDownloadSuffix({ platform, arch, appimage }) {
      if (platform === "win32") return "-windows.exe";
      if (platform === "darwin")
        return arch === "arm64" ? "-macos-arm.dmg" : "-macos-intel.dmg";
      if (platform === "linux") {
        // the same kind of package as the one installed
        const suffixes = {
          x64: { appimage: "-x86_64.AppImage", deb: "-amd64.deb" },
          arm64: { appimage: "-arm64.AppImage", deb: "-arm64.deb" },
          arm: { appimage: "-armv7l.AppImage" },
        }[arch];
        return suffixes?.[appimage ? "appimage" : "deb"] || null;
      }
      return null;
    },
    async getRuntime() {
      if (typeof window.electronAPI?.getRuntime !== "function") return null;
      try {
        return (await window.electronAPI.getRuntime()) || null;
      } catch (err) {
        return null;
      }
    },
    downloadUpdate() {
      const url = new URL(
        encodeURIComponent(this.download_file.name),
        this.fetch_url
      ).href;
      // opened in the default browser, which downloads it
      window.electronAPI.send("toMain", { type: "open_external", url });
    },
    async checkLatestVersion() {
      this.is_checking = true;
      this.latest_version_info.loading = true;
      this.latest_version_info.error = false;
      this.latest_version_info.version = null;
      this.latest_version_info.files = [];

      try {
        const response = await fetch(this.fetch_url, {
          mode: "cors",
          cache: "no-cache",
        });
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();
        if (typeof data.version !== "string" || !data.version)
          throw new Error("No version in latest.json");
        this.latest_version_info.version = data.version;
        this.latest_version_info.files = Array.isArray(data.files)
          ? data.files
          : [];
        this.runtime = await this.getRuntime();
      } catch (error) {
        console.error("Error fetching latest version:", error);
        this.latest_version_info.error = true;
      } finally {
        this.latest_version_info.loading = false;
      }
    },
  },
};
</script>

<style lang="scss" scoped>
._error {
  color: var(--color-error, #d32f2f);
}
</style>
