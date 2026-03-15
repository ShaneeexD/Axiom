import type { ConsoleEntry, ScriptTab, ScriptTreeItem } from '../types';

export const sampleScripts: ScriptTreeItem[] = [
  {
    id: 'folder-1',
    name: 'Starter Pack',
    type: 'folder',
    children: [
      {
        id: 'script-1',
        name: 'vehicle_boost.lua',
        type: 'script',
        content: "RegisterCommand('boost', function()\n  print('Vehicle boost enabled')\nend)",
      },
      {
        id: 'script-2',
        name: 'esp_overlay.lua',
        type: 'script',
        content: "CreateThread(function()\n  while true do\n    Wait(1000)\n    print('ESP overlay heartbeat')\n  end\nend)",
      },
    ],
  },
  {
    id: 'folder-2',
    name: 'Utilities',
    type: 'folder',
    children: [
      {
        id: 'script-3',
        name: 'teleport_menu.lua',
        type: 'script',
        content: "RegisterCommand('tpmarker', function()\n  print('Teleport to marker queued')\nend)",
      },
    ],
  },
];

export const initialTabs: ScriptTab[] = [
  {
    id: 'tab-1',
    name: 'init.lua',
    path: null,
    modified: true,
    content: "print('Axiom connected')\n\nlocal playerName = 'Axiom'\nprint('Welcome ' .. playerName)",
  },
  {
    id: 'tab-2',
    name: 'vehicle_boost.lua',
    path: null,
    modified: false,
    content: "RegisterCommand('boost', function()\n  print('Vehicle boost enabled')\nend)",
  },
];

export const initialConsoleEntries: ConsoleEntry[] = [
  {
    id: 'log-1',
    type: 'system',
    channel: 'console',
    timestamp: '14:22:01',
    message: 'Bridge unavailable. Retrying localhost connection...',
  },
  {
    id: 'log-2',
    type: 'print',
    channel: 'console',
    timestamp: '14:22:03',
    message: 'print("Axiom connected")',
  },
  {
    id: 'log-3',
    type: 'error',
    channel: 'console',
    timestamp: '14:22:05',
    message: 'Execution failed: Not connected to FiveM bridge.',
  },
];
