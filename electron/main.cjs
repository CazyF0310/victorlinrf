const fs = require("node:fs");
const path = require("node:path");

const logFile = path.join(process.env.TEMP || process.cwd(), "cgo-startup.log");
function log(...args) {
  try {
    fs.appendFileSync(
      logFile,
      `${new Date().toISOString()} ${args
        .map((value) => (typeof value === "string" ? value : JSON.stringify(value)))
        .join(" ")}\n`,
    );
  } catch {
    /* logging must never prevent startup */
  }
}

process.on("uncaughtException", (error) => {
  log("uncaughtException", error?.stack ?? String(error));
});
process.on("unhandledRejection", (error) => {
  log("unhandledRejection", error?.stack ?? String(error));
});
log("main start", process.execPath, {
  runAsNode: process.env.ELECTRON_RUN_AS_NODE ?? "",
  resourcesPath: process.resourcesPath,
});

let electron;
try {
  electron = require("electron");
  log("electron module", typeof electron);
} catch (error) {
  log("require electron failed", error?.stack ?? String(error));
  throw error;
}
const {
  app,
  BrowserWindow,
  Menu,
  shell,
  Tray,
  nativeImage,
  dialog,
  ipcMain,
  screen,
} = electron;
const http = require("node:http");
const fsp = require("node:fs/promises");
const { URL } = require("node:url");
log("electron app", typeof app);


const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

const EXT_BY_TYPE = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

const distDir = path.join(__dirname, "..", "dist");
let mainWindow = null;
let server = null;
let tray = null;
let isQuitting = false;
let closeDialogOpen = false;
let closeAction = "ask";
let settingsCache = {};
let librarySaveQueue = Promise.resolve();
let boundsTimer = null;

function settingsPath() {
  return path.join(app.getPath("userData"), "settings.json");
}

function loadSettings() {
  try {
    const raw = JSON.parse(
      fs.readFileSync(settingsPath(), "utf8").replace(/^\uFEFF/, ""),
    );
    if (raw && typeof raw === "object") settingsCache = raw;
    if (["ask", "minimize", "quit"].includes(settingsCache.closeAction)) {
      closeAction = settingsCache.closeAction;
    }
  } catch {
    settingsCache = {};
  }
}

function saveCloseAction(action) {
  closeAction = action;
  settingsCache = { ...settingsCache, closeAction: action };
  persistSettings();
  updateTrayMenu();
}

function persistSettings() {
  try {
    fs.mkdirSync(path.dirname(settingsPath()), { recursive: true });
    fs.writeFileSync(settingsPath(), JSON.stringify(settingsCache, null, 2));
  } catch (error) {
    log("save settings failed", error?.message ?? String(error));
  }
}

function saveWindowBounds(bounds) {
  if (!bounds) return;
  settingsCache = {
    ...settingsCache,
    windowBounds: {
      x: bounds.x,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height,
    },
  };
  persistSettings();
}

function scheduleSaveWindowBounds() {
  if (boundsTimer) clearTimeout(boundsTimer);
  boundsTimer = setTimeout(() => {
    boundsTimer = null;
    if (mainWindow && !mainWindow.isDestroyed()) {
      saveWindowBounds(mainWindow.getBounds());
    }
  }, 250);
}

function initialWindowBounds() {
  const saved = settingsCache.windowBounds;
  const width = Math.max(980, Math.min(4000, Number(saved?.width) || 1440));
  const height = Math.max(640, Math.min(3000, Number(saved?.height) || 900));
  const x = Number(saved?.x);
  const y = Number(saved?.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return { width, height };
  try {
    const visible = screen.getAllDisplays().some((display) => {
      const area = display.workArea;
      return (
        x + 80 < area.x + area.width &&
        x + width - 80 > area.x &&
        y + 40 < area.y + area.height &&
        y + height - 40 > area.y
      );
    });
    if (visible) return { width, height, x, y };
  } catch {
    /* screen is unavailable before ready */
  }
  return { width, height };
}

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}

function isPrivateHost(hostname) {
  const host = hostname.toLowerCase();
  return (
    host === "localhost" ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host.endsWith(".local") ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  );
}

function importsDir() {
  return path.join(app.getPath("userData"), "imports");
}

function mediaDir() {
  return path.join(app.getPath("userData"), "media");
}

function libraryPath() {
  return path.join(app.getPath("userData"), "library.json");
}

function safeJoin(root, relative) {
  const target = path.resolve(root, relative);
  const base = path.resolve(root);
  return target.startsWith(`${base}${path.sep}`) ? target : null;
}

function servedFilePath(fileUrl) {
  if (typeof fileUrl !== "string") return null;
  try {
    if (fileUrl.startsWith("/api/media/")) {
      const name = decodeURIComponent(fileUrl.slice("/api/media/".length));
      if (!name || name.includes("/") || name.includes("\\")) return null;
      return safeJoin(mediaDir(), name);
    }
    if (fileUrl.startsWith("/api/imported/")) {
      const name = decodeURIComponent(fileUrl.slice("/api/imported/".length));
      if (!name || name.includes("/") || name.includes("\\")) return null;
      return safeJoin(importsDir(), name);
    }
  } catch {
    return null;
  }
  return null;
}

function readBody(req, limit = 16_384) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk.toString();
      if (raw.length > limit) {
        reject(new Error("body too large"));
        req.destroy();
      }
    });
    req.on("end", () => resolve(raw));
    req.on("error", reject);
  });
}

async function handleImportImage(req, res) {
  try {
    const raw = await readBody(req);
    const payload = JSON.parse(raw);
    if (typeof payload.url !== "string") throw new Error("missing url");
    const source = new URL(payload.url);
    if (
      (source.protocol !== "http:" && source.protocol !== "https:") ||
      source.username ||
      source.password ||
      isPrivateHost(source.hostname)
    ) {
      throw new Error("unsupported url");
    }

    const response = await fetch(source, {
      redirect: "follow",
      signal: AbortSignal.timeout(15_000),
      headers: {
        Accept: "image/avif,image/webp,image/png,image/jpeg,image/gif,image/*;q=0.8",
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130 Safari/537.36",
      },
    });
    if (!response.ok) throw new Error(`remote ${response.status}`);
    const contentType = (response.headers.get("content-type") ?? "")
      .split(";")[0]
      .trim()
      .toLowerCase();
    const ext = EXT_BY_TYPE[contentType];
    if (!ext) throw new Error("not a supported image");
    const buffer = Buffer.from(await response.arrayBuffer());
    if (!buffer.length || buffer.length > 25 * 1024 * 1024) {
      throw new Error("image too large");
    }

    const dir = importsDir();
    await fsp.mkdir(dir, { recursive: true });
    const base =
      decodeURIComponent(source.pathname.split("/").pop() ?? "")
        .replace(/\.[a-z0-9]+$/i, "")
        .replace(/[^\w\u3400-\u9fff.-]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 48) || "browser-image";
    const name = `${base}.${ext}`;
    const filename = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${name}`;
    await fsp.writeFile(path.join(dir, filename), buffer);
    sendJson(res, 200, {
      ok: true,
      file: {
        url: `/api/imported/${encodeURIComponent(filename)}`,
        name,
        type: contentType,
        bytes: buffer.length,
      },
    });
  } catch {
    sendJson(res, 400, { ok: false, error: "无法读取这张网页图片" });
  }
}

function serveStoredFile(res, pathname, prefix, root) {
  try {
    const name = decodeURIComponent(pathname.slice(prefix.length));
    if (!name || name.includes("/") || name.includes("\\")) throw new Error("bad name");
    const target = safeJoin(root, name);
    if (!target || !fs.existsSync(target) || !fs.statSync(target).isFile()) {
      throw new Error("not found");
    }
    const ext = path.extname(target).toLowerCase();
    res.statusCode = 200;
    res.setHeader("Content-Type", MIME[ext] ?? "application/octet-stream");
    res.setHeader("Cache-Control", "no-store");
    fs.createReadStream(target).pipe(res);
  } catch {
    res.statusCode = 404;
    res.end("Not Found");
  }
}

async function handleOpenInExplorer(req, res) {
  try {
    const raw = await readBody(req, 4096);
    const payload = JSON.parse(raw);
    if (typeof payload.file !== "string") throw new Error("invalid file");
    const target = servedFilePath(payload.file);
    if (!target || !fs.existsSync(target)) throw new Error("not found");
    shell.showItemInFolder(target);
    sendJson(res, 200, { ok: true });
  } catch {
    sendJson(res, 400, { ok: false });
  }
}

function serveStatic(res, pathname) {
  let relative = pathname;
  if (relative === "/" || !path.extname(relative)) relative = "/index.html";
  const target = safeJoin(distDir, relative.replace(/^\/+/, ""));
  if (!target || !fs.existsSync(target) || !fs.statSync(target).isFile()) {
    res.statusCode = 404;
    res.end("Not Found");
    return;
  }
  res.statusCode = 200;
  res.setHeader(
    "Content-Type",
    MIME[path.extname(target).toLowerCase()] ?? "application/octet-stream",
  );
  res.setHeader("Cache-Control", "no-store");
  fs.createReadStream(target).pipe(res);
}

function startServer() {
  return new Promise((resolve, reject) => {
    server = http.createServer(async (req, res) => {
      const url = new URL(req.url ?? "/", "http://127.0.0.1");
      const pathname = decodeURIComponent(url.pathname);

      if (pathname === "/api/import-image" && req.method === "POST") {
        await handleImportImage(req, res);
        return;
      }
      if (pathname.startsWith("/api/imported/") && req.method === "GET") {
        serveStoredFile(res, pathname, "/api/imported/", importsDir());
        return;
      }
      if (pathname.startsWith("/api/media/") && req.method === "GET") {
        serveStoredFile(res, pathname, "/api/media/", mediaDir());
        return;
      }
      if (pathname === "/api/open-in-explorer" && req.method === "POST") {
        await handleOpenInExplorer(req, res);
        return;
      }
      if (req.method === "GET" || req.method === "HEAD") {
        serveStatic(res, pathname);
        return;
      }
      res.statusCode = 405;
      res.end("Method Not Allowed");
    });

    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      log("server listening", address.port);
      resolve(address.port);
    });
  });
}

function showWindow() {
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function updateTrayMenu() {
  if (!tray) return;
  tray.setContextMenu(
    Menu.buildFromTemplate([
      {
        label: "显示 Cgo",
        click: showWindow,
      },
      { type: "separator" },
      {
        label: "关闭窗口时",
        submenu: [
          {
            label: "每次询问",
            type: "radio",
            checked: closeAction === "ask",
            click: () => saveCloseAction("ask"),
          },
          {
            label: "最小化到托盘",
            type: "radio",
            checked: closeAction === "minimize",
            click: () => saveCloseAction("minimize"),
          },
          {
            label: "直接退出",
            type: "radio",
            checked: closeAction === "quit",
            click: () => saveCloseAction("quit"),
          },
        ],
      },
      { type: "separator" },
      {
        label: "退出 Cgo",
        click: async () => {
          await librarySaveQueue.catch(() => undefined);
          isQuitting = true;
          app.quit();
        },
      },
    ]),
  );
}

function ensureTray() {
  if (tray) return;
  const iconPath = path.join(distDir, "app-icon.png");
  let image = nativeImage.createFromPath(iconPath);
  if (!image.isEmpty()) image = image.resize({ width: 16, height: 16 });
  tray = new Tray(image);
  tray.setToolTip("Cgo");
  tray.on("click", showWindow);
  tray.on("double-click", showWindow);
  updateTrayMenu();
  log("tray created");
}

function minimizeToTray() {
  ensureTray();
  if (mainWindow) {
    mainWindow.hide();
    if (tray && typeof tray.displayBalloon === "function") {
      tray.displayBalloon({
        title: "Cgo",
        content: "Cgo 仍在运行，可从系统托盘重新打开。",
        iconType: "info",
      });
    }
  }
  log("window minimized to tray");
}

async function requestClose() {
  if (closeDialogOpen) return;
  await librarySaveQueue.catch(() => undefined);
  if (closeAction === "minimize") {
    minimizeToTray();
    return;
  }
  if (closeAction === "quit") {
    isQuitting = true;
    app.quit();
    return;
  }

  closeDialogOpen = true;
  try {
    const result = await dialog.showMessageBox(mainWindow, {
      type: "question",
      buttons: ["最小化到托盘", "退出 Cgo"],
      defaultId: 0,
      cancelId: 0,
      noLink: true,
      title: "关闭 Cgo",
      message: "关闭窗口时你想怎么做？",
      detail:
        "最小化后 Cgo 会继续在系统托盘运行；选择退出会结束程序。之后可在托盘菜单里修改。",
      checkboxLabel: "记住我的选择",
      checkboxChecked: false,
    });
    if (result.checkboxChecked) {
      saveCloseAction(result.response === 0 ? "minimize" : "quit");
    }
    if (result.response === 0) minimizeToTray();
    else {
      isQuitting = true;
      app.quit();
    }
  } catch (error) {
    log("close dialog failed", error?.message ?? String(error));
    minimizeToTray();
  } finally {
    closeDialogOpen = false;
  }
}

function createWindow(port) {
  const icon = path.join(distDir, "app-icon.png");
  const bounds = initialWindowBounds();
  log("createWindow", port, icon, fs.existsSync(icon), bounds);
  mainWindow = new BrowserWindow({
    ...bounds,
    minWidth: 980,
    minHeight: 640,
    show: false,
    title: "Cgo",
    backgroundColor: "#080a0e",
    autoHideMenuBar: true,
    icon: fs.existsSync(icon) ? icon : undefined,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.loadURL(`http://127.0.0.1:${port}/`);
  mainWindow.once("ready-to-show", () => {
    log("ready-to-show");
    mainWindow?.show();
  });
  mainWindow.on("resize", scheduleSaveWindowBounds);
  mainWindow.on("move", scheduleSaveWindowBounds);
  mainWindow.webContents.on("did-finish-load", () => log("did-finish-load"));
  mainWindow.webContents.on("did-fail-load", (_event, code, description, url) =>
    log("did-fail-load", code, description, url),
  );
  mainWindow.webContents.on("render-process-gone", (_event, details) =>
    log("render-process-gone", details),
  );
  mainWindow.on("close", (event) => {
    if (!mainWindow.isDestroyed()) saveWindowBounds(mainWindow.getBounds());
    if (isQuitting) return;
    event.preventDefault();
    void requestClose();
  });
  mainWindow.on("closed", () => {
    log("window closed");
    mainWindow = null;
  });
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });
  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith(`http://127.0.0.1:${port}`)) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });
}

const locked = app.requestSingleInstanceLock();
if (!locked) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      showWindow();
    }
  });

  app.on("before-quit", () => {
    isQuitting = true;
    if (tray) {
      tray.destroy();
      tray = null;
    }
  });

  app.whenReady().then(async () => {
    log("app ready");
    app.setAppUserModelId("com.cgo.app");
    loadSettings();
    log("close action", closeAction);
    ipcMain.handle("cgo:get-close-action", () => closeAction);
    ipcMain.handle("cgo:set-close-action", (_event, action) => {
      if (["ask", "minimize", "quit"].includes(action)) {
        saveCloseAction(action);
      }
      return closeAction;
    });
    ipcMain.handle("cgo:load-library", async () => {
      try {
        const raw = await fsp.readFile(libraryPath(), "utf8");
        return JSON.parse(raw);
      } catch {
        return null;
      }
    });
    ipcMain.handle("cgo:save-library", (_event, data) => {
      librarySaveQueue = librarySaveQueue
        .then(async () => {
          if (!data || typeof data !== "object") throw new Error("invalid library");
          await fsp.mkdir(path.dirname(libraryPath()), { recursive: true });
          await fsp.writeFile(libraryPath(), JSON.stringify(data, null, 2), "utf8");
          return true;
        })
        .catch((error) => {
          log("save library failed", error?.message ?? String(error));
          return false;
        });
      return librarySaveQueue;
    });
    ipcMain.handle("cgo:import-file", async (_event, payload) => {
      const name = String(payload?.name ?? "图片");
      const type = String(payload?.type ?? "");
      const rawBytes = payload?.bytes;
      if (!rawBytes) throw new Error("missing bytes");
      const bytes = Buffer.from(rawBytes);
      if (!bytes.length || bytes.length > 100 * 1024 * 1024) {
        throw new Error("invalid file size");
      }
      const originalExt = path.extname(name).slice(1).toLowerCase();
      let ext =
        EXT_BY_TYPE[type] ??
        (originalExt === "jpeg" ? "jpg" : originalExt);
      if (!["jpg", "png", "webp", "gif", "avif", "svg"].includes(ext)) {
        throw new Error("unsupported image type");
      }
      if (ext === "svg") ext = "svg";
      const base =
        name
          .replace(/\.[^.]+$/, "")
          .replace(/[^\w\u3400-\u9fff.-]+/g, "-")
          .replace(/^-+|-+$/g, "")
          .slice(0, 64) || "image";
      const filename = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${base}.${ext}`;
      const dir = mediaDir();
      await fsp.mkdir(dir, { recursive: true });
      await fsp.writeFile(path.join(dir, filename), bytes);
      return {
        url: `/api/media/${encodeURIComponent(filename)}`,
        name,
        type: type || `image/${ext}`,
        bytes: bytes.length,
      };
    });
    ipcMain.handle("cgo:reveal-file", (_event, fileUrl) => {
      const target = servedFilePath(fileUrl);
      if (!target || !fs.existsSync(target)) return false;
      shell.showItemInFolder(target);
      return true;
    });
    Menu.setApplicationMenu(null);
    try {
      const port = await startServer();
      createWindow(port);
      log("window created");
    } catch (error) {
      log("startup failed", error?.stack ?? String(error));
      app.quit();
    }
  });

  app.on("window-all-closed", () => {
    if (server) server.close();
    app.quit();
  });
}
