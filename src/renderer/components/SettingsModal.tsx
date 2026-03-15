import { useState } from 'react';
import type { EditorSettings, SecuritySettings } from '../types';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  editorSettings: EditorSettings;
  onEditorSettingsChange: (settings: EditorSettings) => void;
  securitySettings: SecuritySettings;
  onSecuritySettingsChange: (settings: SecuritySettings) => void;
}

type SettingsSection = 'general' | 'editor' | 'keybinds' | 'bridge' | 'security' | 'about';

const SettingsModal = ({
  isOpen,
  onClose,
  editorSettings,
  onEditorSettingsChange,
  securitySettings,
  onSecuritySettingsChange,
}: SettingsModalProps): JSX.Element | null => {
  const [activeSection, setActiveSection] = useState<SettingsSection>('general');

  if (!isOpen) {
    return null;
  }

  const panelContent = (() => {
    if (activeSection === 'general') {
      return (
        <>
          <div className="settings-group-card">
            <div className="settings-section-heading">
              <h3>Application</h3>
              <p>Startup behavior and everyday desktop preferences.</p>
            </div>
            <div className="settings-toggle-list">
              <label className="settings-toggle-item"><span>Auto-inject on FiveM launch</span><input type="checkbox" defaultChecked /></label>
              <label className="settings-toggle-item"><span>Start minimized to tray</span><input type="checkbox" /></label>
              <label className="settings-toggle-item"><span>Check for updates on launch</span><input type="checkbox" defaultChecked /></label>
            </div>
          </div>
          <div className="settings-group-card">
            <div className="settings-section-heading">
              <h3>Workspace</h3>
              <p>How Axiom opens and manages your local script workspace.</p>
            </div>
            <div className="settings-form-grid">
              <label>
                Default script template
                <select defaultValue="blank">
                  <option value="blank">Blank Lua file</option>
                  <option value="command">Command starter</option>
                </select>
              </label>
              <label>
                Auto-save interval
                <select defaultValue="off">
                  <option value="off">Off</option>
                  <option value="30s">30 seconds</option>
                  <option value="60s">60 seconds</option>
                </select>
              </label>
            </div>
          </div>
        </>
      );
    }

    if (activeSection === 'editor') {
      return (
        <>
          <div className="settings-group-card">
            <div className="settings-section-heading">
              <h3>Typography</h3>
              <p>Control how scripts look inside the Monaco editor.</p>
            </div>
            <div className="settings-form-grid">
              <label>
                Font Size
                <input
                  type="number"
                  min={10}
                  max={32}
                  value={editorSettings.fontSize}
                  onChange={(event) =>
                    onEditorSettingsChange({
                      ...editorSettings,
                      fontSize: Number(event.target.value) || 14,
                    })
                  }
                />
              </label>
              <label>
                Font Family
                <select
                  value={editorSettings.fontFamily}
                  onChange={(event) =>
                    onEditorSettingsChange({
                      ...editorSettings,
                      fontFamily: event.target.value,
                    })
                  }
                >
                  <option value="JetBrains Mono, monospace">JetBrains Mono</option>
                  <option value="Fira Code, monospace">Fira Code</option>
                  <option value="Consolas, monospace">Consolas</option>
                </select>
              </label>
              <label>
                Tab Size
                <input
                  type="number"
                  min={1}
                  max={8}
                  value={editorSettings.tabSize}
                  onChange={(event) =>
                    onEditorSettingsChange({
                      ...editorSettings,
                      tabSize: Number(event.target.value) || 2,
                    })
                  }
                />
              </label>
              <label>
                Word Wrap
                <select
                  value={editorSettings.wordWrap}
                  onChange={(event) =>
                    onEditorSettingsChange({
                      ...editorSettings,
                      wordWrap: event.target.value as EditorSettings['wordWrap'],
                    })
                  }
                >
                  <option value="on">On</option>
                  <option value="off">Off</option>
                </select>
              </label>
            </div>
          </div>
          <div className="settings-group-card">
            <div className="settings-toggle-list">
              <label className="settings-toggle-item">
                <span>Show line numbers</span>
                <input
                  type="checkbox"
                  checked={editorSettings.showLineNumbers}
                  onChange={(event) =>
                    onEditorSettingsChange({
                      ...editorSettings,
                      showLineNumbers: event.target.checked,
                    })
                  }
                />
              </label>
              <label className="settings-toggle-item">
                <span>Highlight active line</span>
                <input
                  type="checkbox"
                  checked={editorSettings.highlightActiveLine}
                  onChange={(event) =>
                    onEditorSettingsChange({
                      ...editorSettings,
                      highlightActiveLine: event.target.checked,
                    })
                  }
                />
              </label>
              <label className="settings-toggle-item">
                <span>Format on save</span>
                <input
                  type="checkbox"
                  checked={editorSettings.formatOnSave}
                  onChange={(event) =>
                    onEditorSettingsChange({
                      ...editorSettings,
                      formatOnSave: event.target.checked,
                    })
                  }
                />
              </label>
            </div>
          </div>
        </>
      );
    }

    if (activeSection === 'keybinds') {
      return (
        <div className="settings-group-card">
          <div className="settings-section-heading">
            <h3>Keybinds</h3>
            <p>Current built-in shortcuts for the Axiom shell.</p>
          </div>
          <div className="settings-shortcut-list">
            <div className="settings-shortcut-item"><span>Execute active script</span><kbd>F7</kbd></div>
            <div className="settings-shortcut-item"><span>Save active file</span><kbd>Ctrl+S</kbd></div>
            <div className="settings-shortcut-item"><span>Open script file</span><kbd>Ctrl+O</kbd></div>
            <div className="settings-shortcut-item"><span>Create new script</span><kbd>Ctrl+N</kbd></div>
          </div>
        </div>
      );
    }

    if (activeSection === 'bridge') {
      return (
        <>
          <div className="settings-group-card">
            <div className="settings-section-heading">
              <h3>Bridge Connection</h3>
              <p>Localhost transport settings used to communicate with FiveM.</p>
            </div>
            <div className="settings-form-grid">
              <label>
                WebSocket Port
                <input type="number" defaultValue={7777} />
              </label>
              <label>
                Reconnect interval
                <select defaultValue="3s">
                  <option>3s</option>
                  <option>5s</option>
                  <option>10s</option>
                </select>
              </label>
            </div>
          </div>
          <div className="settings-group-card settings-status-card">
            <strong>Expected flow</strong>
            <span>1. Start Axiom</span>
            <span>2. Ensure `axiom_bridge` on your server</span>
            <span>3. Join the server in FiveM</span>
          </div>
        </>
      );
    }

    if (activeSection === 'security') {
      return (
        <>
          <div className="settings-group-card">
            <div className="settings-section-heading">
              <h3>Security Testing</h3>
              <p>Configure how the Security workspace stages runs, labels reports, and tracks review data.</p>
            </div>
            <div className="settings-form-grid">
              <label>
                Delay between tests (ms)
                <input
                  type="number"
                  value={securitySettings.delayBetweenTestsMs}
                  onChange={(event) =>
                    onSecuritySettingsChange({
                      ...securitySettings,
                      delayBetweenTestsMs: Number(event.target.value) || 0,
                    })
                  }
                />
              </label>
              <label>
                Server label
                <input
                  type="text"
                  value={securitySettings.serverLabel}
                  onChange={(event) =>
                    onSecuritySettingsChange({
                      ...securitySettings,
                      serverLabel: event.target.value,
                    })
                  }
                />
              </label>
            </div>
            <div className="settings-toggle-list">
              <label className="settings-toggle-item">
                <span>Stop on first failure</span>
                <input
                  type="checkbox"
                  checked={securitySettings.stopOnFirstFailure}
                  onChange={(event) =>
                    onSecuritySettingsChange({
                      ...securitySettings,
                      stopOnFirstFailure: event.target.checked,
                    })
                  }
                />
              </label>
              <label className="settings-toggle-item">
                <span>Log all payloads to file</span>
                <input
                  type="checkbox"
                  checked={securitySettings.logPayloadsToFile}
                  onChange={(event) =>
                    onSecuritySettingsChange({
                      ...securitySettings,
                      logPayloadsToFile: event.target.checked,
                    })
                  }
                />
              </label>
            </div>
          </div>
          <div className="settings-group-card">
            <div className="settings-section-heading">
              <h3>Report Output</h3>
              <p>Choose the export format used by the Security workspace summary card.</p>
            </div>
            <div className="settings-segmented-control">
              <button
                className={`settings-segmented-option ${securitySettings.reportFormat === 'html' ? 'active' : ''}`}
                onClick={() => onSecuritySettingsChange({ ...securitySettings, reportFormat: 'html' })}
              >
                HTML
              </button>
              <button
                className={`settings-segmented-option ${securitySettings.reportFormat === 'pdf' ? 'active' : ''}`}
                onClick={() => onSecuritySettingsChange({ ...securitySettings, reportFormat: 'pdf' })}
              >
                PDF
              </button>
            </div>
          </div>
        </>
      );
    }

    return (
      <div className="settings-group-card">
        <div className="settings-section-heading">
          <h3>About Axiom</h3>
          <p>Desktop bridge and editor shell for local FiveM Lua workflows.</p>
        </div>
        <div className="settings-about-copy">
          <p>Version 1.0.0</p>
          <p>Electron + React + TypeScript</p>
          <p>Localhost-only bridge transport</p>
        </div>
      </div>
    );
  })();

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="settings-modal" onClick={(event) => event.stopPropagation()}>
        <div className="settings-header">
          <h2>Settings</h2>
          <button className="icon-button" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="settings-content">
          <nav className="settings-nav">
            <button className={`settings-nav-item ${activeSection === 'general' ? 'active' : ''}`} onClick={() => setActiveSection('general')}>General</button>
            <button className={`settings-nav-item ${activeSection === 'editor' ? 'active' : ''}`} onClick={() => setActiveSection('editor')}>Editor</button>
            <button className={`settings-nav-item ${activeSection === 'keybinds' ? 'active' : ''}`} onClick={() => setActiveSection('keybinds')}>Keybinds</button>
            <button className={`settings-nav-item ${activeSection === 'bridge' ? 'active' : ''}`} onClick={() => setActiveSection('bridge')}>Bridge / Connection</button>
            <button className={`settings-nav-item ${activeSection === 'security' ? 'active' : ''}`} onClick={() => setActiveSection('security')}>Security Testing</button>
            <button className={`settings-nav-item ${activeSection === 'about' ? 'active' : ''}`} onClick={() => setActiveSection('about')}>About</button>
          </nav>
          <div className="settings-panel">{panelContent}</div>
        </div>
      </div>
    </div>
  );
};

export default SettingsModal;
