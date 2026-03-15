import { promises as fs } from 'node:fs';
import path from 'node:path';
import { BrowserWindow, app, dialog, ipcMain } from 'electron';
import { bridgeService } from './bridge';

const sendToRenderer = (channel: string, payload: unknown): void => {
  for (const window of BrowserWindow.getAllWindows()) {
    window.webContents.send(channel, payload);
  }
};

const LUA_FILE_FILTERS = [{ name: 'Lua Scripts', extensions: ['lua', 'txt'] }];
const REPORT_FILE_FILTERS = [
  { name: 'HTML Report', extensions: ['html'] },
  { name: 'PDF Report', extensions: ['pdf'] },
  { name: 'Text Report', extensions: ['txt'] },
];

const getUserDataPath = (filename: string): string => path.join(app.getPath('userData'), filename);

const readJsonFile = async <T>(filepath: string, fallback: T): Promise<T> => {
  try {
    const raw = await fs.readFile(filepath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
};

const writeJsonFile = async (filepath: string, data: unknown): Promise<void> => {
  await fs.mkdir(path.dirname(filepath), { recursive: true });
  await fs.writeFile(filepath, JSON.stringify(data, null, 2), 'utf8');
};

const createPdfBuffer = async (html: string): Promise<Buffer> => {
  const previewWindow = new BrowserWindow({
    show: false,
    webPreferences: {
      sandbox: true,
    },
  });

  try {
    await previewWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    return await previewWindow.webContents.printToPDF({
      printBackground: true,
      margins: { marginType: 'default' },
      pageSize: 'A4',
      preferCSSPageSize: true,
    });
  } finally {
    previewWindow.destroy();
  }
};

export const registerIpcHandlers = (): void => {
  bridgeService.on('status', (status) => {
    sendToRenderer('bridge:status', status);
  });

  bridgeService.on('log', (entry) => {
    sendToRenderer('bridge:log', entry);
  });

  ipcMain.handle('bridge:get-status', () => bridgeService.getState());
  ipcMain.handle('bridge:retry', () => {
    bridgeService.retry();
    return bridgeService.getState();
  });
  ipcMain.handle('bridge:execute', async (_event, script: string) => bridgeService.execute(script));

  ipcMain.handle('cache:load-scripts', async () => {
    return readJsonFile(getUserDataPath('script-library.json'), null);
  });

  ipcMain.handle('cache:save-scripts', async (_event, data: unknown) => {
    await writeJsonFile(getUserDataPath('script-library.json'), data);
    return true;
  });

  ipcMain.handle('cache:load-custom-tests', async () => {
    return readJsonFile(getUserDataPath('custom-tests.json'), null);
  });

  ipcMain.handle('cache:save-custom-tests', async (_event, data: unknown) => {
    await writeJsonFile(getUserDataPath('custom-tests.json'), data);
    return true;
  });

  ipcMain.handle('cache:load-ui-state', async () => {
    return readJsonFile(getUserDataPath('ui-state.json'), null);
  });

  ipcMain.handle('cache:save-ui-state', async (_event, data: unknown) => {
    await writeJsonFile(getUserDataPath('ui-state.json'), data);
    return true;
  });
  ipcMain.handle('file:open', async () => {
    const window = BrowserWindow.getFocusedWindow();
    const result = window
      ? await dialog.showOpenDialog(window, {
          filters: LUA_FILE_FILTERS,
          properties: ['openFile'],
          title: 'Open Script',
        })
      : await dialog.showOpenDialog({
          filters: LUA_FILE_FILTERS,
          properties: ['openFile'],
          title: 'Open Script',
        });

    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }

    const filePath = result.filePaths[0];
    const content = await fs.readFile(filePath, 'utf8');

    return {
      path: filePath,
      name: path.basename(filePath),
      content,
    };
  });
  ipcMain.handle('file:open-recent', async (_event, filePath: string) => {
    const content = await fs.readFile(filePath, 'utf8');

    return {
      path: filePath,
      name: path.basename(filePath),
      content,
    };
  });
  ipcMain.handle('file:save', async (_event, payload: { path?: string | null; name: string; content: string }) => {
    let filePath = payload.path ?? null;

    if (!filePath) {
      const window = BrowserWindow.getFocusedWindow();
      const result = window
        ? await dialog.showSaveDialog(window, {
            defaultPath: payload.name,
            filters: LUA_FILE_FILTERS,
            title: 'Save Script',
          })
        : await dialog.showSaveDialog({
            defaultPath: payload.name,
            filters: LUA_FILE_FILTERS,
            title: 'Save Script',
          });

      if (result.canceled || !result.filePath) {
        return null;
      }

      filePath = result.filePath;
    }

    await fs.writeFile(filePath, payload.content, 'utf8');

    return {
      path: filePath,
      name: path.basename(filePath),
    };
  });

  ipcMain.handle('file:export-report', async (_event, payload: { defaultName: string; content: string }) => {
    const window = BrowserWindow.getFocusedWindow();
    const result = window
      ? await dialog.showSaveDialog(window, {
          defaultPath: payload.defaultName,
          filters: REPORT_FILE_FILTERS,
          title: 'Export Security Report',
        })
      : await dialog.showSaveDialog({
          defaultPath: payload.defaultName,
          filters: REPORT_FILE_FILTERS,
          title: 'Export Security Report',
        });

    if (result.canceled || !result.filePath) {
      return null;
    }

    const extension = path.extname(result.filePath).toLowerCase();

    if (extension === '.pdf') {
      const pdfBuffer = await createPdfBuffer(payload.content);
      await fs.writeFile(result.filePath, pdfBuffer);
    } else {
      await fs.writeFile(result.filePath, payload.content, 'utf8');
    }

    return {
      path: result.filePath,
      name: path.basename(result.filePath),
    };
  });
};
