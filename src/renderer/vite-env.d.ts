/// <reference types="vite/client" />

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

export {};
