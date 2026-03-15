import MonacoEditor from '@monaco-editor/react';
import { useRef } from 'react';
import type { editor as MonacoEditorInstance } from 'monaco-editor';
import type { EditorCursorPosition, EditorSettings, ScriptTab } from '../types';

interface EditorProps {
  tab: ScriptTab | null;
  settings: EditorSettings;
  onChange: (value: string) => void;
  onCreateTab: () => void;
  onCursorChange: (position: EditorCursorPosition) => void;
}

const Editor = ({ tab, settings, onChange, onCreateTab, onCursorChange }: EditorProps): JSX.Element => {
  const editorRef = useRef<MonacoEditorInstance.IStandaloneCodeEditor | null>(null);

  if (!tab) {
    return (
      <div className="editor-empty-state">
        <div className="watermark">A</div>
        <p>Open a script or create a new one</p>
        <button className="outline-button" onClick={onCreateTab}>
          + New Script
        </button>
      </div>
    );
  }

  return (
    <div className="editor-surface">
      <MonacoEditor
        key={tab.id}
        language="lua"
        theme="vs-dark"
        value={tab.content}
        onChange={(value) => onChange(value ?? '')}
        onMount={(editor) => {
          editorRef.current = editor;

          const position = editor.getPosition();
          if (position) {
            onCursorChange({
              lineNumber: position.lineNumber,
              column: position.column,
            });
          }

          editor.onDidChangeCursorPosition((event) => {
            onCursorChange({
              lineNumber: event.position.lineNumber,
              column: event.position.column,
            });
          });
        }}
        options={{
          automaticLayout: true,
          minimap: { enabled: false },
          fontSize: settings.fontSize,
          fontFamily: settings.fontFamily,
          tabSize: settings.tabSize,
          wordWrap: settings.wordWrap,
          lineNumbers: settings.showLineNumbers ? 'on' : 'off',
          renderLineHighlight: settings.highlightActiveLine ? 'line' : 'none',
          padding: { top: 16 },
          scrollBeyondLastLine: false,
        }}
      />
    </div>
  );
};

export default Editor;
