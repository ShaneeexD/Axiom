import { readFileSync, writeFileSync } from 'node:fs';
import { app, BrowserWindow, Tray, ipcMain, nativeImage } from 'electron';
import path from 'node:path';
import { bridgeService } from './bridge';
import { registerIpcHandlers } from './ipc';

const isDev = !app.isPackaged;
const appIconPath = path.join(app.getAppPath(), 'Axiom.png');
const appIconDataUrl = `data:image/png;base64,${readFileSync(appIconPath).toString('base64')}`;
const trayIconImage = nativeImage.createFromPath(appIconPath).resize({ width: 20, height: 20 });
const minimumSplashDurationMs = 2000;
const splashHtmlPath = path.join(app.getPath('userData'), 'axiom-splash.html');
let tray: Tray | null = null;

const createSplashWindow = (): BrowserWindow => {
  const splashWindow = new BrowserWindow({
    width: 420,
    height: 320,
    frame: false,
    resizable: false,
    movable: true,
    alwaysOnTop: true,
    show: false,
    backgroundColor: '#0A0A0F',
    icon: appIconPath,
    webPreferences: {
      sandbox: true,
    },
  });

  const splashHtml = `
    <!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          html,
          body {
            margin: 0;
            width: 100%;
            height: 100%;
            font-family: Inter, Arial, sans-serif;
            background: #0a0a0f;
            overflow: hidden;
          }
          .shell {
            width: 100%;
            height: 100%;
            display: grid;
            place-items: center;
            background:
              radial-gradient(circle at top, rgba(108, 99, 255, 0.28), rgba(10, 10, 15, 0.96) 55%),
              #0a0a0f;
            overflow: hidden;
          }
          .card {
            display: grid;
            justify-items: center;
            gap: 14px;
            color: #ffffff;
            padding: 24px;
          }
          .logo-wrap {
            position: relative;
            width: 132px;
            height: 132px;
            display: grid;
            place-items: center;
          }
          .ring {
            position: absolute;
            inset: 0;
            border-radius: 999px;
            border: 3px solid rgba(255, 255, 255, 0.14);
            border-top-color: #6c63ff;
            animation: spin 1s linear infinite;
          }
          img {
            width: 96px;
            height: 96px;
            object-fit: contain;
            filter: drop-shadow(0 10px 20px rgba(0, 0, 0, 0.35));
          }
          .wordmark {
            font-size: 24px;
            font-weight: 700;
            letter-spacing: 0.02em;
          }
          .subtle {
            color: rgba(232, 232, 240, 0.72);
            font-size: 13px;
          }
          @keyframes spin {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
        </style>
      </head>
      <body>
        <div class="shell">
          <div class="card">
            <div class="logo-wrap">
              <div class="ring"></div>
              <img src="${appIconDataUrl}" alt="Axiom" />
            </div>
            <div class="wordmark"></div>
            <div class="subtle">Loading workspace…</div>
          </div>
        </div>
      </body>
    </html>
  `;

  writeFileSync(splashHtmlPath, splashHtml, 'utf8');
  void splashWindow.loadFile(splashHtmlPath);

  return splashWindow;
};

const ensureTray = (): void => {
  if (tray) {
    return;
  }

  tray = new Tray(trayIconImage.isEmpty() ? appIconPath : trayIconImage);
  tray.setToolTip('Axiom');
};

const createWindow = async (): Promise<void> => {
  const splashWindow = createSplashWindow();
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1100,
    minHeight: 700,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#0A0A0F',
    show: false,
    icon: appIconPath,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const splashShownAt = Date.now();

  splashWindow.once('ready-to-show', () => {
    if (!splashWindow.isDestroyed()) {
      splashWindow.show();
    }
  });

  setTimeout(() => {
    if (!splashWindow.isDestroyed() && !splashWindow.isVisible()) {
      splashWindow.show();
    }
  }, 250);

  const revealMainWindow = async (): Promise<void> => {
    const elapsed = Date.now() - splashShownAt;

    if (elapsed < minimumSplashDurationMs) {
      await new Promise((resolve) => setTimeout(resolve, minimumSplashDurationMs - elapsed));
    }

    if (!splashWindow.isDestroyed()) {
      splashWindow.destroy();
    }

    if (!mainWindow.isVisible()) {
      mainWindow.show();
    }
  };

  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    await mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
    await revealMainWindow();
    return;
  }

  await mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  await revealMainWindow();
};

app.whenReady().then(() => {
  registerIpcHandlers();
  ensureTray();

  ipcMain.handle('window:minimize', () => {
    BrowserWindow.getFocusedWindow()?.minimize();
  });

  ipcMain.handle('window:maximize', () => {
    const window = BrowserWindow.getFocusedWindow();
    if (!window) {
      return false;
    }

    if (window.isMaximized()) {
      window.unmaximize();
      return false;
    }

    window.maximize();
    return true;
  });

  ipcMain.handle('window:close', () => {
    BrowserWindow.getFocusedWindow()?.close();
  });

  bridgeService.connect();

  void createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      void createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  tray?.destroy();
  tray = null;
});
