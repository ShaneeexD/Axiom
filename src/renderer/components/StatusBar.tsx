import type { EditorCursorPosition, ScriptTab } from '../types';

interface StatusBarProps {
  activeTab: ScriptTab | null;
  cursorPosition: EditorCursorPosition;
}

const StatusBar = ({ activeTab, cursorPosition }: StatusBarProps): JSX.Element => {
  return (
    <footer className="statusbar">
      <div className="statusbar-section left">Axiom v1.0.0</div>
      <div className="statusbar-section center">{activeTab ? `${activeTab.path ?? activeTab.name}${activeTab.modified ? ' ●' : ''}` : 'No file open'}</div>
      <div className="statusbar-section right">Lua 5.4 | UTF-8 | Ln {cursorPosition.lineNumber}, Col {cursorPosition.column}</div>
    </footer>
  );
};

export default StatusBar;
