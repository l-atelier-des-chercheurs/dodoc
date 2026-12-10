// Simplified electron-window-state
// Based on https://github.com/mawie81/electron-window-state (MIT License)
// Modified to use only Node.js built-ins (no external dependencies)

const path = require("path");
const fs = require("fs");
const electron = require("electron");

module.exports = function (options) {
  const app = electron.app || electron.remote.app;
  const screen = electron.screen || electron.remote.screen;
  let state;
  let winRef;
  let stateChangeTimer;
  const eventHandlingDelay = 100;
  const config = Object.assign(
    {
      file: "window-state.json",
      path: app.getPath("userData"),
      maximize: true,
      fullScreen: true,
    },
    options
  );
  const fullStoreFileName = path.join(config.path, config.file);

  function isNormal(win) {
    return !win.isMaximized() && !win.isMinimized() && !win.isFullScreen();
  }

  function hasBounds() {
    return (
      state &&
      Number.isInteger(state.x) &&
      Number.isInteger(state.y) &&
      Number.isInteger(state.width) &&
      state.width > 0 &&
      Number.isInteger(state.height) &&
      state.height > 0
    );
  }

  function resetStateToDefault() {
    const displayBounds = screen.getPrimaryDisplay().bounds;

    // no x/y: BrowserWindow centers itself on the primary display
    state = {
      width: config.defaultWidth || 800,
      height: config.defaultHeight || 600,
      displayBounds,
    };
  }

  // A window is reachable when enough of it, title bar included, sits inside
  // a display's work area for the user to grab it and drag it back.
  function isReachable({ x, y, width, height }) {
    const MIN_VISIBLE_WIDTH = 100;
    const MIN_VISIBLE_HEIGHT = 50;
    // Windows reports a few px of invisible border outside the work area
    const BORDER_TOLERANCE = 16;

    return screen.getAllDisplays().some(({ workArea: area }) => {
      const visible_width =
        Math.min(x + width, area.x + area.width) - Math.max(x, area.x);
      const title_bar_inside =
        y >= area.y - BORDER_TOLERANCE &&
        y <= area.y + area.height - MIN_VISIBLE_HEIGHT;
      return visible_width >= MIN_VISIBLE_WIDTH && title_bar_inside;
    });
  }

  function validateState() {
    const isValid =
      state && (hasBounds() || state.isMaximized || state.isFullScreen);
    if (!isValid) {
      state = null;
      return;
    }

    // also checks states saved without displayBounds, and resets maximized /
    // fullscreen windows whose display is gone
    if (hasBounds() && !isReachable(state)) {
      resetStateToDefault();
    }
  }

  // Safety net once the window exists: screens, scaling or a stale state can
  // still leave it minimized or out of view, with no way for the user to get
  // it back.
  function ensureVisible(win) {
    try {
      if (win.isMinimized()) win.restore();
      if (!win.isMaximized() && !win.isFullScreen()) {
        if (!isReachable(win.getBounds())) win.center();
      }
    } catch (err) {}
  }

  function updateState(win) {
    win = win || winRef;
    if (!win) {
      return;
    }
    try {
      const winBounds = win.getBounds();
      if (isNormal(win)) {
        state.x = winBounds.x;
        state.y = winBounds.y;
        state.width = winBounds.width;
        state.height = winBounds.height;
      }
      state.isMaximized = win.isMaximized();
      state.isFullScreen = win.isFullScreen();
      state.displayBounds = screen.getDisplayMatching(winBounds).bounds;
    } catch (err) {}
  }

  function saveState(win) {
    if (win) {
      updateState(win);
    }

    try {
      // Create directory if it doesn't exist (like mkdirp)
      fs.mkdirSync(path.dirname(fullStoreFileName), { recursive: true });
      // Write JSON file (like jsonfile)
      fs.writeFileSync(fullStoreFileName, JSON.stringify(state, null, 2));
    } catch (err) {
      // Don't care
    }
  }

  function stateChangeHandler() {
    clearTimeout(stateChangeTimer);
    stateChangeTimer = setTimeout(updateState, eventHandlingDelay);
  }

  function closeHandler() {
    updateState();
  }

  function closedHandler() {
    unmanage();
    saveState();
  }

  function manage(win) {
    if (config.maximize && state.isMaximized) {
      win.maximize();
    }
    if (config.fullScreen && state.isFullScreen) {
      win.setFullScreen(true);
    }
    ensureVisible(win);
    win.once("ready-to-show", () => ensureVisible(win));
    win.on("resize", stateChangeHandler);
    win.on("move", stateChangeHandler);
    win.on("close", closeHandler);
    win.on("closed", closedHandler);
    winRef = win;
  }

  function unmanage() {
    if (winRef) {
      winRef.removeListener("resize", stateChangeHandler);
      winRef.removeListener("move", stateChangeHandler);
      clearTimeout(stateChangeTimer);
      winRef.removeListener("close", closeHandler);
      winRef.removeListener("closed", closedHandler);
      winRef = null;
    }
  }

  // Load previous state
  try {
    const data = fs.readFileSync(fullStoreFileName, "utf8");
    state = JSON.parse(data);
  } catch (err) {
    // Don't care
  }

  // Check state validity
  validateState();

  // Set state fallback values
  state = Object.assign(
    {
      width: config.defaultWidth || 800,
      height: config.defaultHeight || 600,
    },
    state
  );

  return {
    get x() {
      return state.x;
    },
    get y() {
      return state.y;
    },
    get width() {
      return state.width;
    },
    get height() {
      return state.height;
    },
    get displayBounds() {
      return state.displayBounds;
    },
    get isMaximized() {
      return state.isMaximized;
    },
    get isFullScreen() {
      return state.isFullScreen;
    },
    saveState,
    unmanage,
    manage,
    resetStateToDefault,
  };
};
