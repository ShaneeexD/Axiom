You are building "Axiom", a FiveM Lua executor desktop application.
Axiom allows users to write, load, and execute Lua scripts
in a connected FiveM client session.

## Stack
- Frontend: Electron + React 18 + TypeScript
- Backend: Node.js (Electron main process)
- Communication: WebSocket or named pipe to FiveM client injection
- UI Theme: Dark, minimal — deep blacks, subtle blue/purple accents,
  monospace font for editor

## Core Features

### 1. Script Editor
- Monaco Editor integration (same as VS Code)
- Lua syntax highlighting + basic autocomplete
- Tab support for multiple open scripts
- Script save/load from local filesystem

### 2. Script Execution
- "Execute" button sends current editor contents to FiveM
  client via the injection bridge
- Execution log panel below editor shows output, errors,
  print() results
- Clear log button

### 3. Script Library / Hub
- Local script library — user can save named scripts
- Folder organization support
- Right-click context menu: Execute, Rename, Delete

### 4. Injection Bridge
- Axiom communicates with a FiveM-side resource or DLL bridge
  that receives and executes Lua via FiveM's runtime
- Bridge listens on a local WebSocket (localhost only)
  or named pipe
- Show connection status in UI (Connected / Disconnected)
  with a colored indicator dot

### 5. Settings Panel
- Theme toggle (dark variants)
- Font size control for editor
- Keybind config (e.g. F7 to execute)
- Auto-inject on FiveM launch toggle

## UI Layout
- Left sidebar: Script library tree
- Center: Monaco editor (takes up majority of screen)
- Bottom panel: Execution log / console output
- Top bar: Axiom logo, connection status, Execute button,
  Settings icon

## File Structure
axiom/
├── src/
│   ├── main/          # Electron main process
│   │   ├── index.ts
│   │   ├── bridge.ts  # WebSocket/pipe bridge logic
│   │   └── ipc.ts     # IPC handlers
│   ├── renderer/      # React frontend
│   │   ├── App.tsx
│   │   ├── components/
│   │   │   ├── Editor.tsx
│   │   │   ├── ScriptLibrary.tsx
│   │   │   ├── ConsoleLog.tsx
│   │   │   └── StatusBar.tsx
│   │   └── styles/
├── bridge/            # FiveM-side resource (Lua)
│   ├── fxmanifest.lua
│   └── bridge.lua     # Receives and executes payloads
└── package.json

## Non-Goals (out of scope for v1)
- No cloud sync
- No user accounts
- No script marketplace
- No anti-cheat bypass logic (that is handled externally)

## Notes
- All WebSocket communication is localhost only
- The FiveM bridge resource must be running in the
  target server/client for execution to work
- Axiom should gracefully handle disconnection and
  attempt auto-reconnect every 3 seconds