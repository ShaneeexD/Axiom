import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('axiomWindow', {
  minimize: (): Promise<void> => ipcRenderer.invoke('window:minimize'),
  maximize: (): Promise<boolean> => ipcRenderer.invoke('window:maximize'),
  close: (): Promise<void> => ipcRenderer.invoke('window:close'),
  cache: {
    loadScripts: (): Promise<unknown> => ipcRenderer.invoke('cache:load-scripts'),
    saveScripts: (data: unknown): Promise<boolean> => ipcRenderer.invoke('cache:save-scripts', data),
    loadCustomTests: (): Promise<unknown> => ipcRenderer.invoke('cache:load-custom-tests'),
    saveCustomTests: (data: unknown): Promise<boolean> => ipcRenderer.invoke('cache:save-custom-tests', data),
    loadUiState: (): Promise<unknown> => ipcRenderer.invoke('cache:load-ui-state'),
    saveUiState: (data: unknown): Promise<boolean> => ipcRenderer.invoke('cache:save-ui-state', data),
  },
  files: {
    open: (): Promise<{ path: string; name: string; content: string } | null> => ipcRenderer.invoke('file:open'),
    openRecent: (filePath: string): Promise<{ path: string; name: string; content: string } | null> => ipcRenderer.invoke('file:open-recent', filePath),
    save: (payload: { path?: string | null; name: string; content: string }): Promise<{ path: string; name: string } | null> =>
      ipcRenderer.invoke('file:save', payload),
    exportReport: (payload: { defaultName: string; content: string }): Promise<{ path: string; name: string } | null> =>
      ipcRenderer.invoke('file:export-report', payload),
  },
  bridge: {
    getStatus: (): Promise<string> => ipcRenderer.invoke('bridge:get-status'),
    retry: (): Promise<string> => ipcRenderer.invoke('bridge:retry'),
    execute: (script: string): Promise<{ ok: boolean; error?: string }> => ipcRenderer.invoke('bridge:execute', script),
    onStatus: (callback: (status: string) => void): (() => void) => {
      const listener = (_event: unknown, status: string) => callback(status);
      ipcRenderer.on('bridge:status', listener);
      return () => ipcRenderer.removeListener('bridge:status', listener);
    },
    onLog: (callback: (entry: { id: string; type: string; message: string; timestamp: string }) => void): (() => void) => {
      const listener = (_event: unknown, entry: { id: string; type: string; message: string; timestamp: string }) => callback(entry);
      ipcRenderer.on('bridge:log', listener);
      return () => ipcRenderer.removeListener('bridge:log', listener);
    },
  },
});

declare global {
  interface Window {
    axiomWindow: {
      minimize: () => Promise<void>;
      maximize: () => Promise<boolean>;
      close: () => Promise<void>;
      cache: {
        loadScripts: () => Promise<unknown>;
        saveScripts: (data: unknown) => Promise<boolean>;
        loadCustomTests: () => Promise<unknown>;
        saveCustomTests: (data: unknown) => Promise<boolean>;
        loadUiState: () => Promise<unknown>;
        saveUiState: (data: unknown) => Promise<boolean>;
      };
      files: {
        open: () => Promise<{ path: string; name: string; content: string } | null>;
        openRecent: (filePath: string) => Promise<{ path: string; name: string; content: string } | null>;
        save: (payload: { path?: string | null; name: string; content: string }) => Promise<{ path: string; name: string } | null>;
        exportReport: (payload: { defaultName: string; content: string }) => Promise<{ path: string; name: string } | null>;
      };
      bridge: {
        getStatus: () => Promise<string>;
        retry: () => Promise<string>;
        execute: (script: string) => Promise<{ ok: boolean; error?: string }>;
        onStatus: (callback: (status: string) => void) => () => void;
        onLog: (callback: (entry: { id: string; type: string; message: string; timestamp: string }) => void) => () => void;
      };
    };
  }
}
