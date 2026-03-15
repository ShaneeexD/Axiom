## Design Language
- Style: Dark IDE / hacker tool aesthetic
- Primary BG:     #0A0A0F  (near black, slight blue tint)
- Secondary BG:   #111118  (panels, sidebars)
- Surface:        #1A1A26  (cards, input fields, tabs)
- Border:         #2A2A3A  (subtle dividers)
- Accent:         #6C63FF  (purple — buttons, active states)
- Accent Alt:     #4ECDC4  (teal — connected status, highlights)
- Danger:         #FF4757  (errors, disconnected status)
- Text Primary:   #E8E8F0
- Text Muted:     #6B6B8A
- Font UI:        Inter or Geist
- Font Editor:    JetBrains Mono or Fira Code

---

## Layout Overview (1280x800 default window)

┌─────────────────────────────────────────────────────────────┐
│  TITLEBAR                                            _ □ ✕  │
├──────────────────────────────────────────────────────────────┤
│  TOPBAR                                                      │
├────────────┬─────────────────────────────┬───────────────────┤
│            │  EDITOR TABS                │                  │
│  SCRIPT    ├─────────────────────────────┤   (optional)     │
│  LIBRARY   │                             │   RIGHT PANEL    │
│  SIDEBAR   │   MONACO EDITOR             │   (collapsed     │
│            │                             │    by default)   │
│            │                             │                  │
│            ├─────────────────────────────┤                  │
│            │   CONSOLE / LOG PANEL       │                  │
└────────────┴─────────────────────────────┴───────────────────┘
│  STATUSBAR                                                   │
└─────────────────────────────────────────────────────────────┘

---

## 1. Titlebar
- Height: 32px
- Custom frameless Electron titlebar
- Left: Axiom logo (small geometric "A" icon) + "Axiom" wordmark
         in accent purple, weight 600
- Right: Minimize / Maximize / Close buttons (custom styled)
- Drag region across entire bar

---

## 2. Topbar
- Height: 48px
- Background: #111118
- Bottom border: 1px solid #2A2A3A

Left side (left to right):
  [ New Script ]   — ghost button, + icon
  [ Open File ]    — ghost button, folder icon
  [ Save ]         — ghost button, floppy icon
  Divider

Center:
  (empty / future breadcrumb)

Right side (right to left):
  [ ⚙ Settings ]  — icon button, opens settings modal
  [ ▶ Execute ]   — primary CTA button
                    Background: #6C63FF
                    Hover: #7B73FF
                    Text: white, bold
                    Border radius: 6px
                    Padding: 8px 20px
                    Keyboard shortcut hint: "F7" badge
                    beside button in muted text
  Connection pill:
    ● Connected    — teal dot + "Connected" in teal
    ● Disconnected — red dot + "Disconnected" in red
    Pill shape, border: 1px solid current color,
    background: color at 10% opacity

---

## 3. Script Library Sidebar
- Width: 220px (resizable, min 160px)
- Background: #111118
- Right border: 1px solid #2A2A3A
- Header: "Scripts" label (muted, uppercase, 11px tracking-wide)
          + [+] icon button to create new script/folder

Tree items:
  📁 Folder
    └ 📄 script_name.lua     — hover: #1A1A26 bg
                               active/selected: left 2px accent bar
                                               + #1A1A26 bg

Right-click context menu (surface card, border #2A2A3A):
  ▶ Execute
  ✎ Rename
  📋 Duplicate
  ─────────
  🗑 Delete   (red text)

Bottom of sidebar:
  Small muted text: "X scripts"

---

## 4. Editor Tabs
- Height: 36px
- Background: #0A0A0F
- Tab style:
    Inactive: #111118 bg, muted text, no bottom border
    Active:   #0A0A0F bg, primary text,
              2px accent purple bottom border
    Hover:    slightly lighter bg
    Close [x] appears on hover of each tab
- Overflow: scrollable horizontally if many tabs
- Right of tabs: [+] button to open new empty tab

---

## 5. Monaco Editor
- Background: #0A0A0F (matches window, seamless feel)
- Line numbers: #3A3A5A
- Cursor: accent purple
- Selection highlight: #6C63FF at 20% opacity
- Scrollbar: thin, #2A2A3A track, #6C63FF thumb on hover
- Custom Lua theme — keyword colors:
    Keywords (if/then/end/for): #FF79C6  (pink)
    Strings:                    #F1FA8C  (yellow)
    Numbers:                    #BD93F9  (purple)
    Comments:                   #44475A  (dark muted)
    Functions:                  #50FA7B  (green)
    Built-ins:                  #8BE9FD  (cyan)
- Minimap: disabled by default (toggle in settings)
- Font size: 14px default

---

## 6. Console / Log Panel
- Height: 180px (resizable, min 100px)
- Background: #0D0D14
- Top border: 1px solid #2A2A3A
- Header bar (28px):
    Left:  "Console" tab (active) | "Output" tab
    Right: [ 🗑 Clear ] ghost icon button (muted)

Log entries (monospace font, 13px):
  [timestamp]  message text

  Types:
    Info:    text #E8E8F0
    Print:   text #4ECDC4  (teal, from Lua print())
    Success: text #50FA7B  (green)
    Error:   text #FF4757  (red) with subtle red left border
    System:  text #6B6B8A  (muted, e.g. "Connected to bridge")

  Each entry:
    Padding: 2px 12px
    Hover: slightly lighter bg for readability

Scrolls to bottom automatically on new entry.

---

## 7. Statusbar
- Height: 24px
- Background: #6C63FF  (solid accent — VS Code style)
- Text: white, 11px
- Left:  "Axiom v1.0.0"
- Center: current file name + modified dot (●) if unsaved
- Right: "Lua 5.4"  |  "UTF-8"  |  cursor position "Ln 12, Col 4"

---

## 8. Settings Modal
- Centered overlay, backdrop blur + #0A0A0F at 70% opacity
- Modal card: #111118, border #2A2A3A, border-radius 12px
- Width: 560px
- Header: "Settings" + [✕] close button

Sections (left tab nav):
  › General
  › Editor
  › Keybinds
  › Bridge / Connection
  › About

General:
  [ ] Auto-inject on FiveM launch   toggle
  [ ] Start minimized to tray       toggle
  [ ] Check for updates on launch   toggle

Editor:
  Font Size        [14] number input
  Font Family      [JetBrains Mono ▾] dropdown
  Tab Size         [2 / 4] segmented control
  [ ] Show minimap                  toggle
  [ ] Word wrap                     toggle

Keybinds:
  Execute Script   [ F7        ] rebindable key input
  Save Script      [ Ctrl+S    ]
  New Tab          [ Ctrl+T    ]
  Clear Console    [ Ctrl+L    ]

Bridge / Connection:
  WebSocket Port   [ 7777 ] number input
  [ ] Auto-reconnect               toggle
  Reconnect interval  [ 3s ▾ ]    dropdown
  [ Test Connection ] button

---

## 9. Empty / Disconnected States

Editor empty state (no tabs open):
  Center of editor area:
    Large muted "A" logo watermark (10% opacity)
    Text: "Open a script or create a new one"
    [ + New Script ] button (outlined, accent)

Disconnected warning banner:
  Appears below topbar when disconnected
  Height: 36px
  Background: #FF4757 at 15% opacity
  Border-bottom: 1px solid #FF4757 at 40% opacity
  Text: "⚠ Not connected to FiveM — start the Axiom bridge resource"
  Right: [ Retry ] small ghost button

---

## 10. Animations & Micro-interactions
- Tab switch:        instant (no animation, feels snappy)
- Console new entry: subtle fade-in (100ms)
- Connection status: dot pulses slowly when connecting (CSS pulse)
- Execute button:    brief scale(0.97) on click press
- Modal open:        fade + scale from 0.95 → 1.0 (150ms ease-out)
- Sidebar hover:     bg transition 80ms ease
- Settings save:     brief "Saved ✓" text flash on statusbar