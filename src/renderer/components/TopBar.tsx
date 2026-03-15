import { FolderOpen, History, Play, Plus, Save, Settings, Shield } from 'lucide-react';
import type { ConnectionState, WorkspaceView } from '../types';

interface TopBarProps {
  connectionState: ConnectionState;
  activeView: WorkspaceView;
  onSwitchView: (view: WorkspaceView) => void;
  onCreateScript: () => void;
  onOpenFile: () => void;
  onOpenRecentFiles: () => void;
  onSaveFile: () => void;
  onExecute: () => void;
  onOpenSettings: () => void;
  onToggleConnection: () => void;
}

const TopBar = ({ connectionState, activeView, onSwitchView, onCreateScript, onOpenFile, onOpenRecentFiles, onSaveFile, onExecute, onOpenSettings, onToggleConnection }: TopBarProps): JSX.Element => {
  const connectionLabel =
    connectionState === 'connected'
      ? 'Connected'
      : connectionState === 'connecting'
        ? 'Connecting'
        : 'Disconnected';

  return (
    <div className="topbar">
      <div className="topbar-group topbar-zone left">
        <div className="workspace-switcher">
          <button className={`workspace-switcher-button ${activeView === 'editor' ? 'active' : ''}`} onClick={() => onSwitchView('editor')}>Editor</button>
          <button className={`workspace-switcher-button ${activeView === 'security' ? 'active' : ''}`} onClick={() => onSwitchView('security')}>
            <Shield size={14} aria-hidden="true" />
            <span>Security</span>
          </button>
        </div>
      </div>
      <div className="topbar-group topbar-zone center">
        <button className="ghost-button topbar-button" onClick={onCreateScript}><Plus size={14} aria-hidden="true" /><span>New Script</span></button>
        <button className="ghost-button topbar-button" onClick={onOpenFile}><FolderOpen size={14} aria-hidden="true" /><span>Open File</span></button>
        <button className="ghost-button topbar-button" onClick={onOpenRecentFiles}><History size={14} aria-hidden="true" /><span>Recent</span></button>
        <button className="ghost-button topbar-button" onClick={onSaveFile}><Save size={14} aria-hidden="true" /><span>Save</span></button>
      </div>
      <div className="topbar-group topbar-zone right">
        <button className={`connection-pill ${connectionState}`} onClick={onToggleConnection}>
          <span className="connection-dot" />
          {connectionLabel}
        </button>
        <span className="shortcut-hint">F7</span>
        <button className="execute-button" onClick={onExecute}>
          <Play size={14} aria-hidden="true" />
          <span>Execute</span>
        </button>
        <button className="icon-button topbar-settings-button" onClick={onOpenSettings}>
          <Settings size={14} aria-hidden="true" />
          <span>Settings</span>
        </button>
      </div>
    </div>
  );
};

export default TopBar;
