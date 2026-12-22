const { app, BrowserWindow, shell, Menu, ipcMain, dialog } = require("electron");
const path = require("path");
const fs = require("fs");

const DEFAULT_APP_URL = "https://schoolsbd.vercel.app";
const APP_URL = (() => {
  const raw = String(process.env.SCHOOL_APP_URL || DEFAULT_APP_URL).trim();
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    // Fallback to default URL
  }
  return DEFAULT_APP_URL;
})();
const APP_ORIGIN = new URL(APP_URL).origin;
const STATE_FILE = () => path.join(app.getPath("userData"), "window-state.json");

function loadWindowState() {
  try {
    const parsed = JSON.parse(fs.readFileSync(STATE_FILE(), "utf8"));
    const width = Number(parsed?.width);
    const height = Number(parsed?.height);
    return {
      width: Number.isFinite(width) && width >= 900 ? Math.round(width) : 1280,
      height: Number.isFinite(height) && height >= 600 ? Math.round(height) : 800,
      maximized: Boolean(parsed?.maximized),
    };
  } catch {
    return { width: 1280, height: 800, maximized: true };
  }
}

function saveWindowState(win) {
  if (!win || win.isDestroyed()) return;
  try {
    const maximized = win.isMaximized();
    const bounds = maximized ? win.getNormalBounds() : win.getBounds();
    fs.writeFileSync(
      STATE_FILE(),
      JSON.stringify({
        width: bounds.width,
        height: bounds.height,
        maximized,
      })
    );
  } catch {
    // Ignore write failure
  }
}

function isSameAppOrigin(rawUrl) {
  try {
    return new URL(rawUrl).origin === APP_ORIGIN;
  } catch {
    return false;
  }
}

function isSafeExternalUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" || parsed.protocol === "http:" || parsed.protocol === "mailto:" || parsed.protocol === "tel:";
  } catch {
    return false;
  }
}

function isPrintablePopupUrl(rawUrl) {
  const s = String(rawUrl || "").trim().toLowerCase();
  return !s || s === "about:blank" || s.startsWith("blob:") || s.startsWith("data:text/html") || s.startsWith("data:application/pdf");
}

let mainWindow = null;

function createAppMenu() {
  const template = [
    {
      label: "App",
      submenu: [
        {
          label: "Home",
          accelerator: "Alt+Home",
          click: () => {
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.loadURL(APP_URL);
            }
          },
        },
        {
          label: "Reload",
          accelerator: "CmdOrCtrl+R",
          click: () => {
            if (mainWindow && !mainWindow.isDestroyed()) {
              if (mainWindow.webContents.getURL().startsWith("file://")) {
                mainWindow.loadURL(APP_URL);
              } else {
                mainWindow.webContents.reloadIgnoringCache();
              }
            }
          },
        },
        {
          label: "Print Current Page",
          accelerator: "CmdOrCtrl+P",
          click: () => {
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.print({ printBackground: true });
            }
          },
        },
        { type: "separator" },
        {
          label: "Exit",
          accelerator: "Alt+F4",
          click: () => app.quit(),
        },
      ],
    },
    {
      label: "View",
      submenu: [
        { role: "resetZoom" },
        { role: "zoomIn" },
        { role: "zoomOut" },
        { type: "separator" },
        { role: "togglefullscreen" },
      ],
    },
    {
      label: "Edit",
      submenu: [
        { role: "undo" },
        { role: "redo" },
        { type: "separator" },
        { role: "cut" },
        { role: "copy" },
        { role: "paste" },
        { role: "selectAll" },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createMainWindow() {
  const state = loadWindowState();
  mainWindow = new BrowserWindow({
    width: state.width,
    height: state.height,
    minWidth: 900,
    minHeight: 600,
    title: "Amar School",
    icon: path.join(__dirname, "icon.png"),
    backgroundColor: "#f8fbff",
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
      spellcheck: false,
    },
  });

  if (state.maximized) {
    mainWindow.maximize();
  }

  mainWindow.once("ready-to-show", () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
    }
  });

  mainWindow.on("close", () => saveWindowState(mainWindow));
  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  // Handle popups safely: allow printable previews (ID cards, receipts, PDFs) inside sandboxed child windows
  // and send external links to the default system browser.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isPrintablePopupUrl(url) || isSameAppOrigin(url)) {
      return {
        action: "allow",
        overrideBrowserWindowOptions: {
          width: 1024,
          height: 760,
          autoHideMenuBar: true,
          icon: path.join(__dirname, "icon.png"),
          webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true,
            webSecurity: true,
          },
        },
      };
    }
    if (isSafeExternalUrl(url)) {
      shell.openExternal(url).catch(() => {});
    }
    return { action: "deny" };
  });

  // Prevent main window from being hijacked to untrusted origins
  mainWindow.webContents.on("will-navigate", (event, targetUrl) => {
    if (targetUrl.startsWith("file://") && targetUrl.endsWith("offline.html")) return;
    if (!isSameAppOrigin(targetUrl)) {
      event.preventDefault();
      if (isSafeExternalUrl(targetUrl)) {
        shell.openExternal(targetUrl).catch(() => {});
      }
    }
  });

  // Allow F5 reload shortcut
  mainWindow.webContents.on("before-input-event", (event, input) => {
    if (input.type === "keyDown" && input.key === "F5") {
      event.preventDefault();
      if (mainWindow.webContents.getURL().startsWith("file://")) {
        mainWindow.loadURL(APP_URL);
      } else {
        mainWindow.webContents.reload();
      }
    }
  });

  // Show clean offline screen when internet is unavailable (ignore ERR_ABORTED = -3)
  mainWindow.webContents.on("did-fail-load", (_event, errorCode, _errorDesc, validatedURL, isMainFrame) => {
    if (!isMainFrame || errorCode === -3) return;
    if (validatedURL && validatedURL.startsWith("file://")) return;
    mainWindow.loadFile(path.join(__dirname, "offline.html")).catch(() => {});
  });

  // Smooth file downloads (Excel exports, PDFs, backups, receipts)
  mainWindow.webContents.session.on("will-download", (_event, item) => {
    item.once("done", (_e, dlState) => {
      if (dlState === "completed" && mainWindow && !mainWindow.isDestroyed()) {
        dialog.showMessageBox(mainWindow, {
          type: "info",
          title: "Download Complete",
          message: `${item.getFilename()} successfully downloaded.`,
          buttons: ["OK"],
        }).catch(() => {});
      }
    });
  });

  mainWindow.loadURL(APP_URL).catch(() => {
    mainWindow.loadFile(path.join(__dirname, "offline.html")).catch(() => {});
  });
}

ipcMain.on("desktop:retry-load", () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.loadURL(APP_URL).catch(() => {});
  }
});

// Single-instance lock so double-clicking shortcut focuses existing window
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    createAppMenu();
    createMainWindow();

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
      }
    });
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
      app.quit();
    }
  });
}
