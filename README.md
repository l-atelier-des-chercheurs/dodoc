![do•doc logo](/dodoc_logo.svg)

# do•doc

do•doc (or dodoc) is a free and open-source documentation tool, initially designed for use in classrooms with children. It enables one to capture traces from an on-going experience for later reflections, reconstructions and creation of narratives. A physical device can be associated with the software to simplify usage, especially with young people. Two versions are available: the local app that can be installed for offline use, and the online webapp that can be accessed from any device connected to the Internet.<br><br>

do•doc is created by a variety of people: pupils, teachers, trainers, makers, artists, etc. Anyone is welcome to contribute to its development, on Github or via the forum (contributions can be in English or French): https://forum.latelier-des-chercheurs.fr/<br>
<br>

do•doc was initially created by [l'Atelier des chercheurs](http://latelier-des-chercheurs.fr/) (Sarah Garcin, Pauline Gourlet & Louis Eveillard).<br><br>

More information:

- in English: https://latelier-des-chercheurs.fr/en/tools/dodoc
- en Français : https://latelier-des-chercheurs.fr/outils/dodoc

And on the forum (mainly in French but you can post in English):

https://forum.latelier-des-chercheurs.fr/

# License

do•doc is free and open source.
The code is licensed under AGPLv3, and the graphic assets (icons, pictograms, user interface) are under a CC-BY-SA license.

The font [Luciole](http://www.luciole-vision.com/) is licensed under the Creative Commons Attribution 4.0 and embedded with permission from Laurent Bourcellier and Jonathan Fabreguettes.
The font [Belle Allure](https://www.jeanboyault.fr/belle-allure/) is used with permission from Jean Boyault.

# Branches

- **main** --> default branch, latest stable version. Unified branch supporting both Electron (offline app) and Node (server) modes. See release page for Linux/Mac/Windows installers.

- **main-dev** --> fixes and small improvements on top of the current version. Used for testing before merging changes to **main**.

- **next** --> code for the next major version. Unified branch supporting both Electron and Node modes. Use at your own risks.

## Releasing (maintainers)

Every `npm version …` builds the client, commits, tags `vX.Y.Z` and pushes. The pushed tag triggers the [Build/release](.github/workflows/build.yml) action (Electron installers + Docker image). Versions under development on **next** are semver pre-releases (`14.1.0-alpha.N`, then `14.1.0-beta.N`). Only **main** carries stable versions.

**On next, while preparing a new version:**

```bash
npm version preminor --preid=alpha    # open the cycle: 14.0.6 → 14.1.0-alpha.0 (premajor for 15.0.0-alpha.0)
npm version prerelease                # each new alpha: 14.1.0-alpha.0 → 14.1.0-alpha.1
npm version prerelease --preid=beta   # switch to beta: 14.1.0-alpha.3 → 14.1.0-beta.0
```

Run `preminor`/`premajor` only once, to open the cycle. Running it again skips a version (14.1.0-alpha.1 → 14.2.0-alpha.0).

For pre-releases, the action publishes the GitHub release directly as a **pre-release**, and the Docker image is tagged with its version only. `:latest` stays on the stable version.

**Finalizing to main:**

```bash
git checkout main && git merge next
npm version 14.1.0                  # drops the -alpha.N / -beta.N suffix → stable 14.1.0
git checkout next && git merge main # next is back in sync with the stable version
```

Hotfixes on **main**: `npm version patch` (14.1.0 → 14.1.1). Then merge **main** back into **next**.

### What a release publishes

Each tag runs the same builds, whether it is stable or a pre-release. Only the GitHub release type and the Docker `:latest` tag differ.

**GitHub release** ([releases page](https://github.com/l-atelier-des-chercheurs/dodoc/releases)), built by [electron-builder](electron/electron-builder.yml) on 4 runners:

| OS      | File                                                                 | Notes                                                                                                                                                     |
| ------- | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| macOS   | `dodoc-X.Y.Z-macos-arm.dmg`                                          | Apple Silicon, built on `macos-latest`. Signed and notarized: needs the `CSC_*` and `APPLE_*` secrets, and an up-to-date Apple developer agreement        |
| macOS   | `dodoc-X.Y.Z-macos-intel.dmg`                                        | Intel, built on `macos-26-intel` (GitHub's Intel runners are planned to be available until Aug 2027). Signed and notarized like the Apple Silicon version |
| Windows | `dodoc-X.Y.Z-windows.exe`                                            | NSIS one-click installer, x64                                                                                                                             |
| Linux   | `dodoc-X.Y.Z-linux-x64.deb`, `dodoc-X.Y.Z-linux-arm64.deb`           |                                                                                                                                                           |
| Linux   | `dodoc-X.Y.Z-linux-x64.AppImage`, `dodoc-X.Y.Z-linux-arm64.AppImage` |                                                                                                                                                           |

electron-builder also uploads `latest*.yml` files. They are only used by `electron-updater`, which do•doc does not use. The Windows Store package (appx) is not built by the action: run `npm run electron:dist-win-store` by hand.

The release is a **pre-release** when the version has a suffix (`-alpha.N`, `-beta.N`), and a regular release otherwise. It is published as soon as the first OS finishes, and the other installers are added as their jobs complete. electron-builder refuses to add files to a release published more than 2 hours earlier: to re-run a failed job after that, release a new version.

**Docker image** on GHCR (`ghcr.io/l-atelier-des-chercheurs/dodoc`), linux/amd64 only:

| Version                       | Tags                    |
| ----------------------------- | ----------------------- |
| Stable (`14.1.0`)             | `:14.1.0` and `:latest` |
| Pre-release (`14.1.0-beta.2`) | `:14.1.0-beta.2` only   |

GitHub also attaches the source code archives (zip and tar.gz) to every release automatically.

# Install do•doc

## Method 1 — the easy way

Download the latest release from the [release page](https://github.com/l-atelier-des-chercheurs/dodoc/releases).

**macOS** ships two signed DMGs — use the one that matches your Mac:

| File | For |
|------|-----|
| `dodoc-*-macos-arm.dmg` | **Apple Silicon** (M1, M2, M3, M4, …) |
| `dodoc-*-macos-intel.dmg` | **Intel** Macs (x86_64, typically sold before late 2020) |

Not sure which you have? **Apple menu → About This Mac**: a **Chip** line means Apple Silicon (`arm`); a **Processor** line (e.g. “Intel Core i5”) means Intel. Apple Silicon Macs can run the Intel build via Rosetta, but the ARM build is native and recommended. Intel Macs **cannot** run the ARM build.

## Method 2 — the long way

See https://forum.latelier-des-chercheurs.fr/t/installer-do-doc-en-mode-developpement/426

## Method 3 — the dev way

To install do•doc in dev mode, you need to have Node.js and npm installed. The required Node.js version is in `.nvmrc` (`nvm install && nvm use` picks it up). Clone this repository and follow the instructions below based on your use case.

Electron is managed by [adc-core](https://github.com/l-atelier-des-chercheurs/adc-core) and only declared in its `electron/package.json`: installing the root package never downloads it. Install it only when you need the desktop app.

| Use case                     | Install                                     | Run                    |
| ---------------------------- | ------------------------------------------- | ---------------------- |
| Server (VPS, Raspberry Pi…)  | `npm install`                               | `npm start`            |
| Web development              | `npm install`                               | `npm run debug`        |
| Desktop app (Electron)       | `npm install` then `npm run install:electron` | `npm run electron`   |

### Node version (for servers/VPS)

For running do•doc on a server with Puppeteer (for PDF/screenshot generation):

```bash
npm install
npm start
```

The root `package.json` only lists what the server needs to run, and has no `devDependencies`: the client is shipped built in `client/dist`, its build tools are in `client/package.json`, and Electron is in adc-core's `electron/package.json`. adc-core is installed from a git tag of [its repo](https://github.com/l-atelier-des-chercheurs/adc-core). Docker and CI use `npm ci --omit=dev`, which installs the lockfile exactly.

On a server where Chromium is already installed (Raspberry Pi, Docker), set `PUPPETEER_SKIP_DOWNLOAD=true` before installing and `PUPPETEER_EXECUTABLE_PATH` to the Chromium binary before starting.

**Optional — Poppler (`pdftoppm`):** For faster PDF thumbnail generation on the server, install [Poppler](https://poppler.freedesktop.org/) so the `pdftoppm` binary is on your `PATH` (it is not an npm package). If Poppler is not installed, do•doc falls back to the existing web preview path (Puppeteer). Examples: macOS — `brew install poppler`; Debian/Ubuntu — `apt install poppler-utils`.

**STL/OBJ thumbnails** are rendered in Node (adc-core's `server/mesh-thumb.js`), without a browser or a GPU. Users can pick the point of view of a thumbnail from the 3D viewer ("Use this view as preview"), it is stored in the file's `$thumb_view`. If rendering fails, do•doc falls back to a web preview screenshot (Puppeteer, or an Electron webview in the desktop app).

Available scripts for Node mode:

- `npm start` - run the app with minimal logging
- `npm run debug` - run the app with debug logging
- `npm run debug-verbose` - same, with verbose logs (very noisy)

### Electron version (for desktop app)

For running do•doc as a desktop application with Electron:

```bash
npm install
npm run install:electron
npm run electron
```

These scripts call `adc-electron`, a command from adc-core: `install:electron` installs the exact Electron version set by adc-core (in `node_modules/adc-core/electron/node_modules`), `electron` runs the app with it. Run `install:electron` again after `npm ci` or an adc-core update, which empty that folder. Do not add `electron` to the root `package.json`, nor `node_modules/adc-core/electron` to npm workspaces: server installs would then download Electron. The [Headless install](.github/workflows/headless-install.yml) action checks it.

**Note:** When building Electron app, electron-builder automatically excludes puppeteer and typescript from the final package to reduce app size. Both modes work from the same dependencies.

Available scripts for Electron mode:

- `npm run electron` - run the Electron app with minimal logging
- `npm run electron:debug` - run the app to debug locally
- `npm run electron:debug-verbose` - same, with verbose logs (very noisy)
- `npm run electron:debug-lr` - run the app in debug mode, restarted when server files change
- `npm run electron:pack` - package the app in `electron/dist` (without creating installer)
- `npm run electron:dist` - build distributable installers, configured by `electron/electron-builder.yml`

For development with live reload (client-side code):

You need to open a second terminal to run the vite/livereload server:

```bash
cd client
npm i
npm run dev
```

### On Ubuntu (Electron only)

Because of recent security changes on Ubuntu, you may encounter the following error on npm start or debug:
`[44615:1003/212648.080818:FATAL:sandbox/linux/suid/client/setuid_sandbox_host.cc:169] The SUID sandbox helper binary was found, but is not configured correctly. Rather than run without sandboxing I'm aborting now. You need to make sure that /home/julien/dodoc12/dodoc/node_modules/adc-core/electron/node_modules/electron/dist/chrome-sandbox is owned by root and has mode 4755.`

To fix, use the following commands:

```bash
cd node_modules/adc-core/electron/node_modules/electron/dist/
sudo chown root chrome-sandbox
chmod 4755 chrome-sandbox
```

### HTTPS for local development

HTTPS is required for WebSockets, camera/geolocation APIs, and other secure-context features. The backend uses self-signed certs by default, which browsers reject. Use **mkcert** for locally-trusted certificates:

```bash
# Install mkcert (macOS)
brew install mkcert
mkcert -install   # trust the local CA, run once

# Generate certs and update settings.json
npm run setup-https
```

Restart the server and open https://localhost:8080 — the browser will trust the certificate.

## Method 4 — the docker way

This method makes the installation of do•doc a bit simpler.
You need to have `docker` installed on your machine.

### The docker compose way

Run `docker compose up -d`, wait for it to initialize completely, and visit `https://localhost:8080`.
Your data is persistent (in ./dodoc-data directory).

The official image ships with Poppler (`pdftoppm`) for faster PDF thumbnail generation. Without it, do•doc falls back to Puppeteer/Chromium.

### Or the docker manual way

If you prefer to customise the container, the basic pattern for starting a do•doc instance is:

```
$ docker run --name my-dodoc -p 8080:8080 -v ./dodoc-data:/home/node/Documents -d ghcr.io/l-atelier-des-chercheurs/dodoc:latest
```

Your data is persistent (in ./dodoc-data directory).
Then, access it via `https://localhost:8080`.

# After installation

When starting the app for the first time, a message will tell you about an admin account that is created by default. Its password is "dodoc". Connect to this account and change the password by opening that account's page and clicking Options, and editing the password field. It is recommended to open the admin settings afterwards (the gear icon in the top bar) and read/adapt all settings.

More advanced settings are available to all by duplicating the settings.example.json file and renaming it to settings.json. You can override the default settings_base.json values with ones you need:

- set `public_url` to the canonical URL where do•doc is accessed by users (used for emails, PDF links, QR codes and sharing). Example: `https://test.dodoc.fr`. The legacy `url` field is still accepted as a fallback.

- adapt the port used on startup, useful when hosting multiple dodoc on the same server (possible values: any port not already used, for example 443 or 8000)

- indicate a bonjour domain for local discovery, like dodoc.local

- change the folder used for storing all the user-generated contents by editing the contentPath field.
  - if the value is just a string without any slashes (like "dodoc"), then this will be the name of the folder used in the /Documents subfolder.
  - if the value contains any forward slashes (/) or system path separators, it will be treated as a full path (like /mnt/storage/dodoc-custom)
  - if the specified path is not writable, do•doc will automatically fall back to using a "dodoc" folder in the Documents directory

- if you'd like for dodoc to be able to send email to help users recover their password, fill in the information to a mail server and account with the "mailer" property.

- allow other websites to embed do•doc in an iframe with `allowed_iframe_origins`. By default (empty list), only do•doc itself can embed its pages. Example: `["https://example.com", "https://*.example.org"]`. Use `["*"]` to allow embedding from any website (this also removes clickjacking protection, including on admin pages).

# How the core works

Everything is structured in folders/files, so as to mirror the content in the filesystem. No database is used, almost all the content are saved in the content folder (by default /Documents/dodoc_next).

Folders contain a meta.txt file and media files (images, videos, audios, 3D/stl, texts, or any other kind of files).

## Properties and values

### Folders

Default values are:

```
- $admins           (Array, editable)                     list of admins paths
- $contributors     (Array, editable)                     list of contributors paths
- $cover            (Object, editable)                    if a meta_cover.jpeg is present in the root of the folder
- $preview          (String, editable)                    if set, search for a meta filename in this folder and read it when reading folder (useful for advanced cover of this folder)
- $date_created     (Date)                                when the folder was created
- $date_modified    (Date)                                when the folder was last edited
- $files_count      (Number)                              number of files in that folder
- $folders_count    (Number)                              total count of content folders across all subfolder types (e.g., for a space: number of projects; for a project: total of publications + makes + stopmotions)
- $date_last_file   (Date)                                when the last file was uploaded
- $files            (Array)                               list of all the files in this folder (see Files below) (bypass with no_files=true to improve performance where files are not needed)
- $status           (String, editable)                    determines whether the folder gets listed
- $public           (Boolean, editable)                   if true, return that folder, its files, and its source medias even when request is not auth
- $password         (String, editable, stored as hash)    limit editing to users with password
- $path             (String)                              path to folder, matches filesystem structure and URL
- $infos            (Object)                              data gathered from the folder itself (only available when url is appended with ?detailed=true)
  - size            (Number)                              size in bytes
```

Custom values can be defined in the schema property in settings_base.json.
Editable default values and all custom values can only be edited by an $admin.

### Files

Each file has default values and custom values as well.
Default values are:

```
- $admins           (Array, editable)                     list of admins paths (will be used to set file permissions in the future)
- $contributors     (Array, editable)                     list of contributors paths (will be used to set file permissions in the future)
- $authors          (Array, editable)                     list of authors paths (information only, not actually used server-side)
- $path             (String)                              path to meta text file, matches filesystem structure and URL
- $date_created     (Date)                                when the file was created
- $date_uploaded    (Date)                                when the file was uploaded
- $date_modified    (Date)                                when the file was last edited
- $media_filename   (String, editable)                    name of the file
- $type             (String, editable)                    type of media file among the following: _image, video, audio, stl, text, pdf, other_
- $status           (String, editable)                    determines whether the file gets listed when getFiles is called by non-authors
- $origin           (String, editable)                    used to indicate the origin of the media (capture page, upload, etc.)
- $processing        (Array, editable)                    used to list processing applied to media (blurred, cropped, resized, etc.)
- $thumbs           (object)                              list of possible media image thumbs
- $thumb_view       (Array, editable)                     for stl/obj: point of view of the thumb, chosen in the 3D viewer (3x3 rotation matrix, row-major)
- $content          (String, editable)                    text content of a file
- $credits          (String, editable)                    Credits for media
- $location         (Object, editable)                    GPS location for file
- $infos            (object)                              data gathered from the file itself
  - mtimems         (Date)                                last modified time for media file
  - duration        (Number)                              for videos and audios
  - width           (Number)                              for images and videos
  - height          (Number)                              for images and videos
  - ratio           (Number)                              for images and videos
  - size            (Number)                              size in bytes
  - gps             (Object)
  - hash            (String)                              file hash (to find duplicates)
  - has_audio       (Boolean)                             for videos and audios: false if the file has no audio track, or (videos only) if its first 2 minutes are digital silence
  - video_codec     (String)                              for videos
  - fps             (Number)                              for videos: average frame rate
  - bitrate         (Number)                              for videos and audios: overall bitrate in bits/s
  - audio_codec     (String)                              for videos and audios
  - audio_channels  (Number)                              for videos and audios
  - audio_sample_rate (Number)                            for videos and audios, in Hz
```

Custom values can be defined in the schema property in settings_base.json.
Editable default values and all custom values can only be edited by an $admins.

## Security and visibility

### SSL Certificate Warning

When you first open do•doc in your browser, you may see a security warning about the SSL certificate. This is normal and expected because do•doc uses a self-signed certificate for local HTTPS connections.

**To proceed safely:**

1. Click "Advanced" or "Show Details" in your browser
2. Click "Proceed to localhost (unsafe)" or "Accept the risk and continue"
3. The warning will not appear again for this session

This warning appears because the certificate is self-signed (not issued by a trusted certificate authority), but it's completely safe for local use. The certificate is included with the application and is only used for local connections.

### Status

Each folder and each file have a "$status" property, which defines who can read them using getFolders, getFolder, getFiles and getFile:

- by default, it is set to **private**: folder will only be listed by their respective authors and instance admins.
- otherwise, if set to anything else, they will be listed by anyone (loggedin or not, as long as they have access to dodoc)

### Password

If a folder has a $password, then this ressource and its content can only be edited by people that are logged in to this folder using its password.

### Editing

If a folder has $admins, only people logged in with a token that matches one of these $admin path can edit/remove this folder's meta and its subfolders.

If a folder has $contributors, people logged in with a token that matches one of these $contributors can not edit this folder's meta but can create/edit/remove subfolders or import/edit/remove files.

If a folder has `$contributors = "everyone"`, all users (including anonymous, non logged-in users) have contributors' permissions.
If a folder has `$admins = "everyone"`, all users (including anonymous) have admins' permissions.
If a folder has `$admins = "parent_contributors"` then all parent's $contributors are admins to this folder. This is the same behaviour as files in that parent folder.
If a folder has `$admins = "authors"` then all logged in authors are admins to this folder (anonymous contributions are forbidden).

These permissions trickle down: an instance admin has admin rights to all the instance contents. A space admin has admin rights to all its projects. A project admin has admin rights to all its content (medias, stopmotions, publications).

An instance contributor, though, only has contributors rights to the direct content it contains. For instance, a contributor to a space can create a project, but not remove a project he/she is not an $admin of.

If a folder type schema has the property `$can_be_created_by: "everyone"`, this overrides the above behaviour and such folder can be created by all users even those that are not logged in. This is useful for accounts creation.

If a folder has `$can_be_remixed = true`, it can be remixed: duplicated somewhere else to the same level. When it is remixed, the path to the new folder gets appended to the array `$list_of_remixes` and the remix folder gets a `$is_remix_of` string.

## Examples

### Schema and path

The path to a ressource is decomposed like this:

`/type-of-ressource/name-of-ressource/type-of-child-ressource/name-of-child-ressource`

For example, with the following schema:

```
{
  "schema": {
    "$folders": {
      "spaces": {
        "$cover": {
          "width": 1200,
          "height": 1200,
          "thumbs": {
            "resolutions": [50, 320, 640, 1200]
          }
        },
        "fields": {
          "title": {
            "type": "string"
          }
        },
        "$folders": {
          "projects": {
            "$cover": {
              "width": 2000,
              "height": 2000,
              "thumbs": {
                "resolutions": [50, 320, 640, 2000]
              }
            },
            "fields": {
              "title": {
                "type": "string",
                "unique": true
              }
            },
            "$folders": {
              "publications": {
                "$cover": {
                  "width": 1200,
                  "height": 1200,
                  "thumbs": {
                    "resolutions": [50, 320, 640, 1200]
                  }
                },
                "fields": {
                  "title": {
                    "type": "string"
                  }
                }
              }
            }
          }
        }
      }
    }
  }
}
```

Then the following routes will redirect to:

- /spaces
  --> returns a list of all folders in /spaces with their metas

- /spaces/bonjour
  --> returns the meta of a single "bonjour" folder with a list of all their files with their metas

- /spaces/bonjour/projects
  --> returns a list of all folders in /spaces/bonjour/projects with their metas

- /spaces/bonjour/projects/elephant-with-plywood
  --> returns the meta of a single "elephant-with-plywood" folder with a list of all their files with their metas

- /spaces/bonjour/projects/elephant-with-plywood.zip
  --> downloads a zip file with all the content of that folder

- /spaces.zip
  --> downloads a zip of the **`spaces`** directory under your content folder as-is: slug folders, dotfiles such as `.slug-sequence.json`, **`_bin`**, etc.—same hierarchy as on disk.

- /spaces/bonjour/projects.zip
  --> same for **projects** under that space (`/spaces/bonjour/projects/`).

- /spaces/bonjour/projects/elephant-with-plywood/publications.zip
  --> deepest type step in this example schema (`publications` under that project folder).

Actual HTTP routes use the **`/_api2/...`** prefix (e.g. `/_api2/spaces/bonjour/projects.zip`). Folder-type archives require **local admin rights** like the usual **Download** permission for `.zip`; for a root type like **`_api2/projects.zip`** (schema-dependent), ACL falls back on instance admins (path `"."`). The journal logs `download_folder_type` for those requests.

### Permission

For an existing folder:

```
Role                  | Edit | Upload file | Create subfolder | Export | Copy |  Download | GeneratePreview |
-------------------------------------------------------------------------------------------------------------
Instance admins       |   x  |     x       |        x         |    x   |   x  |     x     |        x        |
Folder $admins        |   x  |     x       |        x         |    x   |   x  |     x     |        x        |
Folder $contributors  |      |     x       |        x         |        |      |           |                 |
-------------------------------------------------------------------------------------------------------------
```

So, for example for a space /bonjour, its $admins can edit all meta properties while a contributor can only import/edit/remove files, and create projects (of which they'll be $admins by default).

---

## Cookies / LocalStorage

Data stored in the LocalStorage (similar to cookies) :

- sessionID: random identifier to persist connection
- general_password: access password for dodoc if set for that instance, and if "remember" is checked (a password given through a `?general_password=` link is kept in the SessionStorage of that tab only, and removed from the address bar)
- tokenpath: login identifier, to reconnect to a logged in account when the page is refreshed
- selected_devices: selected video/audio devices in Capture page
- location_to_add_to_medias: coordinates picked to add to captured media
- fontLastUsed: last font used in a text block
- language: lang picked by user if it was changed from the default (browser or OS langage)
- translations_to_share: when using the translation helper, translations entered by a user
- show_meta_sidebar: show/hide the information sidebar when opening the modal for a media in Collect
- library_tile_mode: last used media preview mode in Collect
- page_settings: for each publication, remember grid options (show/hide, snap, gridstep)

## Logging

All API calls (getting content, creating folders, etc.) are logged in a "journal" folder, in the content folder. Each run of the app is stored in a JSONL file named with the timestamp it was created. Each line in this file logs the timestamp, the user who requested it, from what kind of device, the ip address, and if the call was successull or not.

Only instance admins can load logging files from the app.

These logs contain both general app-related events (like which version of node.js is running, is there any settings.json environment specific files) and specific content related.
