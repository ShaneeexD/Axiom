export type ConnectionState = 'connected' | 'disconnected' | 'connecting';

export type WorkspaceView = 'editor' | 'security';

export interface ExecuteResult {
  ok: boolean;
  error?: string;
}

export interface ScriptTab {
  id: string;
  name: string;
  path?: string | null;
  content: string;
  modified: boolean;
}

export interface ScriptTreeItem {
  id: string;
  name: string;
  type: 'folder' | 'script';
  content?: string;
  path?: string | null;
  children?: ScriptTreeItem[];
}

export interface ConsoleEntry {
  id: string;
  type: 'info' | 'print' | 'success' | 'error' | 'system';
  channel: 'console' | 'output';
  message: string;
  timestamp: string;
}

export interface EditorSettings {
  fontSize: number;
  fontFamily: string;
  tabSize: number;
  wordWrap: 'on' | 'off';
  showLineNumbers: boolean;
  highlightActiveLine: boolean;
  formatOnSave: boolean;
}

export interface EditorCursorPosition {
  lineNumber: number;
  column: number;
}

export type SecurityCategory =
  | 'Economy'
  | 'Inventory'
  | 'Events'
  | 'Identity'
  | 'Natives'
  | 'QBCore'
  | 'ESX'
  | 'Custom';

export type SecurityTestStatus = 'pending' | 'running' | 'pass' | 'fail' | 'skipped';

export interface SecurityMarker {
  kind: 'pass' | 'fail' | 'warn' | 'info';
  message: string;
  raw: string;
}

export interface SecurityRunRecord {
  runId: string;
  testId: string;
  status: SecurityTestStatus;
  result: string;
  response: string;
  markers: SecurityMarker[];
  startedAt: number;
  completedAt: number;
 }

export interface SecurityTestDefinition {
  id: string;
  name: string;
  category: SecurityCategory;
  description: string;
  passCriteria: string;
  failCriteria: string;
  recommendation: string;
  content: string;
  isCustom?: boolean;
  passConditionMode?: SecurityDraftTest['passConditionMode'];
  passConditionValue?: string;
  failConditionValue?: string;
}

export interface SecurityRunEntry {
  testId: string;
  status: SecurityTestStatus;
  result: string;
  response: string;
  markers?: SecurityMarker[];
  startedAt?: number;
  completedAt?: number;
}

export interface SecurityRunSummary {
  startedAt: number | null;
  completedAt: number | null;
  durationMs: number;
}

export interface SecuritySettings {
  delayBetweenTestsMs: number;
  stopOnFirstFailure: boolean;
  logPayloadsToFile: boolean;
  serverLabel: string;
  reportFormat: 'html' | 'pdf';
}

export interface SecurityDraftTest {
  name: string;
  category: SecurityCategory;
  description: string;
  passConditionMode: 'no_response' | 'server_error' | 'console_contains' | 'manual';
  passConditionValue: string;
  failConditionValue: string;
  content: string;
}
