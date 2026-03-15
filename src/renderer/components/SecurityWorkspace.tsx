import MonacoEditor from '@monaco-editor/react';
import { AlertTriangle, CheckCircle2, CircleSlash, Clock3, FileDown, Play, RotateCcw, Shield, Square, XCircle } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { securityCategories } from '../lib/securityData';
import type {
  EditorSettings,
  SecurityCategory,
  SecurityDraftTest,
  SecurityRunRecord,
  SecurityRunEntry,
  SecurityRunSummary,
  SecuritySettings,
  SecurityTestDefinition,
} from '../types';

type SecurityMainTab = 'runner' | 'details' | 'results' | 'creator';

interface SecurityWorkspaceProps {
  tests: SecurityTestDefinition[];
  selectedCategory: SecurityCategory | 'All';
  searchQuery: string;
  selectedTestIds: string[];
  activeTestId: string | null;
  runEntries: Record<string, SecurityRunEntry>;
  runHistory: Record<string, SecurityRunRecord[]>;
  summary: SecurityRunSummary;
  settings: SecuritySettings;
  editorSettings: EditorSettings;
  draft: SecurityDraftTest;
  isCreatingCustomTest: boolean;
  isRunning: boolean;
  onSelectCategory: (category: SecurityCategory | 'All') => void;
  onSearchQueryChange: (query: string) => void;
  onToggleTestSelection: (testId: string) => void;
  onSelectAll: () => void;
  onDeselectAll: () => void;
  onRunSelected: () => void;
  onRunAll: () => void;
  onStop: () => void;
  onExportReport: () => void;
  onRerunFailed: () => void;
  onOpenCustomCreator: () => void;
  onCloseCustomCreator: () => void;
  onSelectActiveTest: (testId: string) => void;
  onDraftChange: (draft: SecurityDraftTest) => void;
  onSaveCustomTest: () => void;
  onEditCustomTest: (testId: string) => void;
  onDeleteCustomTest: (testId: string) => void;
  editingTestId: string | null;
}

const formatDuration = (durationMs: number): string => `${(durationMs / 1000).toFixed(1)}s`;

const formatTimestamp = (timestamp: number | null): string => {
  if (!timestamp) {
    return 'Not run yet';
  }

  return new Date(timestamp).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const statusLabel: Record<SecurityRunEntry['status'], string> = {
  pending: 'Pending',
  running: 'Running',
  pass: 'PASS',
  fail: 'FAIL',
  skipped: 'Skipped',
};

const statusIconMap: Record<SecurityRunEntry['status'], JSX.Element> = {
  pending: <CircleSlash size={14} aria-hidden="true" />,
  running: <Clock3 size={14} aria-hidden="true" />,
  pass: <CheckCircle2 size={14} aria-hidden="true" />,
  fail: <XCircle size={14} aria-hidden="true" />,
  skipped: <AlertTriangle size={14} aria-hidden="true" />,
};

const SecurityWorkspace = ({
  tests,
  selectedCategory,
  searchQuery,
  selectedTestIds,
  activeTestId,
  runEntries,
  runHistory,
  summary,
  settings,
  editorSettings,
  draft,
  isCreatingCustomTest,
  isRunning,
  onSelectCategory,
  onSearchQueryChange,
  onToggleTestSelection,
  onSelectAll,
  onDeselectAll,
  onRunSelected,
  onRunAll,
  onStop,
  onExportReport,
  onRerunFailed,
  onOpenCustomCreator,
  onCloseCustomCreator,
  onSelectActiveTest,
  onDraftChange,
  onSaveCustomTest,
  onEditCustomTest,
  onDeleteCustomTest,
  editingTestId,
}: SecurityWorkspaceProps): JSX.Element => {
  const [mainTab, setMainTab] = useState<SecurityMainTab>(isCreatingCustomTest ? 'creator' : 'runner');

  useEffect(() => {
    if (isCreatingCustomTest) {
      setMainTab('creator');
    }
  }, [isCreatingCustomTest, editingTestId]);

  const filteredTests = useMemo(
    () => {
      const categoryScoped = selectedCategory === 'All' ? tests : tests.filter((test) => test.category === selectedCategory);
      const normalizedQuery = searchQuery.trim().toLowerCase();

      if (!normalizedQuery) {
        return categoryScoped;
      }

      return categoryScoped.filter(
        (test) =>
          test.name.toLowerCase().includes(normalizedQuery) ||
          test.description.toLowerCase().includes(normalizedQuery) ||
          test.content.toLowerCase().includes(normalizedQuery),
      );
    },
    [searchQuery, selectedCategory, tests],
  );

  const activeTest = tests.find((test) => test.id === activeTestId) ?? filteredTests[0] ?? null;
  const passedCount = tests.filter((test) => runEntries[test.id]?.status === 'pass').length;
  const failedCount = tests.filter((test) => runEntries[test.id]?.status === 'fail').length;
  const skippedCount = tests.filter((test) => runEntries[test.id]?.status === 'skipped').length;
  const reviewedCount = passedCount + failedCount;
  const securityScore = tests.length === 0 ? 0 : Math.max(0, Math.round((passedCount / tests.length) * 100));

  const handleOpenCreator = (): void => {
    onOpenCustomCreator();
    setMainTab('creator');
  };

  const handleCloseCreator = (): void => {
    onCloseCustomCreator();
    setMainTab('runner');
  };

  const handleSelectTest = (testId: string): void => {
    onSelectActiveTest(testId);
    setMainTab('details');
  };

  return (
    <div className="workspace-grid security-workspace-grid">
      {/* ── Sidebar ── */}
      <aside className="sidebar security-sidebar">
        <div className="sidebar-header">
          <div className="sidebar-header-copy">
            <span className="panel-kicker">Security</span>
          </div>
          <div className="sidebar-header-actions">
            <button className="ghost-button small" onClick={handleOpenCreator}><Shield size={14} aria-hidden="true" /><span>New</span></button>
          </div>
        </div>
        <div className="sidebar-toolbar security-toolbar">
          <button
            className={`sidebar-toolbar-button ${selectedCategory === 'All' ? 'active' : ''}`}
            onClick={() => onSelectCategory('All')}
          >
            All
          </button>
          <span className="sidebar-toolbar-meta">{selectedTestIds.length}/{tests.length}</span>
        </div>
        <div className="sidebar-search">
          <input
            type="text"
            value={searchQuery}
            onChange={(event) => onSearchQueryChange(event.target.value)}
            placeholder="Search security tests..."
          />
        </div>
        <div className="sidebar-tree security-category-list">
          {securityCategories.map((category) => {
            const categoryTests = filteredTests.filter((test) => test.category === category);

            return (
              <div key={category} className="security-category-group">
                <button
                  className={`script-tree-item folder ${selectedCategory === category ? 'selected' : ''}`}
                  onClick={() => onSelectCategory(category)}
                >
                  <span className="security-category-label">
                    <Shield size={14} className="security-category-icon" aria-hidden="true" />
                    <span>{category}</span>
                  </span>
                  <span className="security-category-count">{categoryTests.length}</span>
                </button>
                {selectedCategory === category || selectedCategory === 'All' ? (
                  <div className="script-tree-children">
                    {categoryTests.map((test) => {
                      const state = runEntries[test.id]?.status ?? 'pending';
                      return (
                        <button
                          key={test.id}
                          className={`script-tree-item script security-test-nav ${activeTest?.id === test.id ? 'selected' : ''}`}
                          onClick={() => handleSelectTest(test.id)}
                        >
                          <span className="security-test-nav-name">{test.name.replace('.lua', '')}</span>
                          <span className={`security-status-dot ${state}`} />
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
        <div className="sidebar-footer">{tests.length} tests</div>
      </aside>

      {/* ── Main content ── */}
      <main className="security-main">
        {/* Tab bar */}
        <div className="security-tab-bar">
          <div className="security-tabs">
            <button className={`security-tab ${mainTab === 'runner' ? 'active' : ''}`} onClick={() => setMainTab('runner')}>Runner</button>
            <button className={`security-tab ${mainTab === 'details' ? 'active' : ''}`} onClick={() => setMainTab('details')}>
              Details {activeTest ? `— ${activeTest.name.replace('.lua', '')}` : ''}
            </button>
            <button className={`security-tab ${mainTab === 'results' ? 'active' : ''}`} onClick={() => setMainTab('results')}>
              Results {reviewedCount > 0 ? `(${passedCount}/${failedCount})` : ''}
            </button>
            {isCreatingCustomTest ? (
              <button className={`security-tab ${mainTab === 'creator' ? 'active' : ''}`} onClick={() => setMainTab('creator')}>
                + New Test
              </button>
            ) : null}
          </div>
          <div className="security-tab-actions">
            <button className="execute-button small" onClick={onRunSelected}><Play size={14} aria-hidden="true" /><span>Run Selected</span></button>
            <button className="ghost-button small" onClick={onRunAll}><Play size={14} aria-hidden="true" /><span>All</span></button>
            {isRunning ? <button className="ghost-button small" onClick={onStop}><Square size={14} aria-hidden="true" /><span>Stop</span></button> : null}
          </div>
        </div>

        {/* Runner tab */}
        {mainTab === 'runner' ? (
          <div className="security-panel">
            <div className="security-runner-toolbar">
              <div className="security-runner-toolbar-left">
                <button className="ghost-button small" onClick={onSelectAll}>Select All</button>
                <button className="ghost-button small" onClick={onDeselectAll}>Deselect All</button>
                <span className="security-runner-meta">{selectedTestIds.length} of {filteredTests.length} selected</span>
              </div>
            </div>
            <div className="security-test-table">
              <div className="security-test-table-header security-test-table-row">
                <span />
                <span>Test Name</span>
                <span>Category</span>
                <span>Status</span>
                <span>Result</span>
              </div>
              <div className="security-test-table-body">
                {filteredTests.map((test) => {
                  const entry = runEntries[test.id];
                  const isSelected = selectedTestIds.includes(test.id);
                  const state = entry?.status ?? 'pending';
                  return (
                    <div
                      key={test.id}
                      className={`security-test-table-row security-test-row ${activeTest?.id === test.id ? 'active' : ''}`}
                      onClick={() => handleSelectTest(test.id)}
                    >
                      <span onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => onToggleTestSelection(test.id)}
                        />
                      </span>
                      <span>{test.name.replace('.lua', '')}</span>
                      <span className="security-category-pill">{test.category}</span>
                      <span>
                        <span className={`security-status-badge ${state}`}>
                          {statusIconMap[state]} {statusLabel[state]}
                        </span>
                      </span>
                      <span className="security-result-text">{entry?.result ?? '—'}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}

        {/* Details tab */}
        {mainTab === 'details' ? (
          <div className="security-panel security-details-panel">
            {activeTest ? (
              <>
                <div className="security-detail-heading">
                  <div>
                    <span className="panel-kicker">{activeTest.category}</span>
                    <h2>{activeTest.name}</h2>
                  </div>
                  <div className="security-detail-header-actions">
                    {activeTest.isCustom ? (
                      <>
                        <button className="ghost-button small" onClick={() => onEditCustomTest(activeTest.id)}>Edit</button>
                        <button className="ghost-button small danger" onClick={() => onDeleteCustomTest(activeTest.id)}>Delete</button>
                      </>
                    ) : null}
                    <span className={`security-status-badge large ${runEntries[activeTest.id]?.status ?? 'pending'}`}>
                      {statusIconMap[runEntries[activeTest.id]?.status ?? 'pending']} {statusLabel[runEntries[activeTest.id]?.status ?? 'pending']}
                    </span>
                  </div>
                </div>
                <div className="security-detail-cards">
                  <div className="security-detail-card">
                    <strong>Description</strong>
                    <p>{activeTest.description}</p>
                  </div>
                  <div className="security-detail-card pass-card">
                    <strong><CheckCircle2 size={15} aria-hidden="true" /> PASS looks like</strong>
                    <p>{activeTest.passCriteria}</p>
                  </div>
                  <div className="security-detail-card fail-card">
                    <strong><XCircle size={15} aria-hidden="true" /> FAIL looks like</strong>
                    <p>{activeTest.failCriteria}</p>
                  </div>
                  <div className="security-detail-card">
                    <strong>Recommendation</strong>
                    <p>{activeTest.recommendation}</p>
                  </div>
                </div>
                <div className="security-detail-payload">
                  <strong>Payload template</strong>
                  <pre>{activeTest.content}</pre>
                </div>
                {(runEntries[activeTest.id]?.markers?.length ?? 0) > 0 ? (
                  <div className="security-detail-response">
                    <strong>Structured markers</strong>
                    <div className="security-marker-list">
                      {runEntries[activeTest.id]?.markers?.map((marker, index) => (
                        <span key={`${activeTest.id}-marker-${index}`} className={`security-marker-chip ${marker.kind}`}>
                          {marker.kind.toUpperCase()}: {marker.message}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}
                {runEntries[activeTest.id]?.response ? (
                  <div className="security-detail-response">
                    <strong>Last server response</strong>
                    <p>{runEntries[activeTest.id]?.response}</p>
                  </div>
                ) : null}
                {(runHistory[activeTest.id]?.length ?? 0) > 0 ? (
                  <div className="security-detail-response">
                    <strong>Recent run history</strong>
                    <div className="security-history-list">
                      {runHistory[activeTest.id]?.map((record) => (
                        <div key={record.runId + record.completedAt} className="security-history-item">
                          <span className={`security-status-badge ${record.status}`}>
                            {statusIconMap[record.status]} {statusLabel[record.status]}
                          </span>
                          <span>{formatTimestamp(record.completedAt)}</span>
                          <span>{record.result}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </>
            ) : (
              <div className="security-empty-state">
                <p>Select a test from the sidebar or runner to view its details.</p>
              </div>
            )}
          </div>
        ) : null}

        {/* Results tab */}
        {mainTab === 'results' ? (
          <div className="security-panel security-results-panel">
            <div className="security-summary-card">
              <div className="security-summary-header">
                <div>
                  <span className="panel-kicker">Test Run</span>
                  <h3>{formatTimestamp(summary.startedAt)}</h3>
                </div>
                <div className="security-summary-actions">
                  <button className="ghost-button" onClick={onExportReport}><FileDown size={14} aria-hidden="true" /><span>Export Report</span></button>
                  <button className="ghost-button" onClick={onRerunFailed} disabled={failedCount === 0}><RotateCcw size={14} aria-hidden="true" /><span>Re-run Failed</span></button>
                </div>
              </div>
              <div className="security-summary-metrics">
                <div className="security-metric"><span><CheckCircle2 size={14} aria-hidden="true" /> Passed</span><strong>{passedCount}</strong></div>
                <div className="security-metric"><span><XCircle size={14} aria-hidden="true" /> Failed</span><strong>{failedCount}</strong></div>
                <div className="security-metric"><span><AlertTriangle size={14} aria-hidden="true" /> Skipped</span><strong>{skippedCount}</strong></div>
                <div className="security-metric"><span><Clock3 size={14} aria-hidden="true" /> Duration</span><strong>{formatDuration(summary.durationMs)}</strong></div>
              </div>
              <div className="security-score-row">
                <span>Security Score</span>
                <div className="security-score-bar"><div style={{ width: `${securityScore}%` }} /></div>
                <strong>{securityScore}%</strong>
              </div>
              <div className="security-summary-meta">
                <span>Server: {settings.serverLabel}</span>
                <span>Reviewed: {reviewedCount}/{tests.length}</span>
                <span>Format: {settings.reportFormat.toUpperCase()}</span>
              </div>
            </div>

            <div className="security-breakdown-list">
              {filteredTests.map((test) => {
                const entry = runEntries[test.id];
                const state = entry?.status ?? 'pending';
                return (
                  <div key={test.id} className="security-breakdown-card">
                    <div className="security-breakdown-head">
                      <div>
                        <strong>{test.name}</strong>
                        <span>{test.category}</span>
                      </div>
                      <span className={`security-status-badge ${state}`}>
                        {statusIconMap[state]} {statusLabel[state]}
                      </span>
                    </div>
                    <div className="security-breakdown-body">
                      <div><strong>What was sent</strong><pre>{test.content}</pre></div>
                      <div><strong>Server response</strong><p>{entry?.response ?? 'No response recorded yet.'}</p></div>
                      {(entry?.markers?.length ?? 0) > 0 ? (
                        <div>
                          <strong>Markers</strong>
                          <div className="security-marker-list">
                            {entry?.markers?.map((marker, index) => (
                              <span key={`${test.id}-result-marker-${index}`} className={`security-marker-chip ${marker.kind}`}>
                                {marker.kind.toUpperCase()}: {marker.message}
                              </span>
                            ))}
                          </div>
                        </div>
                      ) : null}
                      <div><strong>Suggested fix</strong><p>{test.recommendation}</p></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* Creator tab */}
        {mainTab === 'creator' ? (
          <div className="security-panel security-creator-panel">
            <div className="security-creator-header">
              <div>
                <span className="panel-kicker">Custom Test Creator</span>
                <h3>{editingTestId ? 'Edit custom security check' : 'Define a custom security check'}</h3>
              </div>
              <div className="security-runner-actions">
                <button className="ghost-button" onClick={handleCloseCreator}>Cancel</button>
                <button className="execute-button" onClick={onSaveCustomTest}>{editingTestId ? 'Update Custom Test' : 'Save to Custom Library'}</button>
              </div>
            </div>
            <div className="security-creator-grid">
              <div className="security-editor-shell">
                <MonacoEditor
                  language="lua"
                  theme="vs-dark"
                  value={draft.content}
                  onChange={(value) => onDraftChange({ ...draft, content: value ?? '' })}
                  options={{
                    automaticLayout: true,
                    minimap: { enabled: false },
                    fontSize: editorSettings.fontSize,
                    fontFamily: editorSettings.fontFamily,
                    tabSize: editorSettings.tabSize,
                    wordWrap: editorSettings.wordWrap,
                    lineNumbers: editorSettings.showLineNumbers ? 'on' : 'off',
                    renderLineHighlight: editorSettings.highlightActiveLine ? 'line' : 'none',
                    padding: { top: 16 },
                    scrollBeyondLastLine: false,
                  }}
                />
              </div>
              <div className="security-draft-form">
                <label>Name<input value={draft.name} onChange={(e) => onDraftChange({ ...draft, name: e.target.value })} /></label>
                <label>
                  Category
                  <select value={draft.category} onChange={(e) => onDraftChange({ ...draft, category: e.target.value as SecurityCategory })}>
                    {securityCategories.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
                <label>Description<textarea value={draft.description} onChange={(e) => onDraftChange({ ...draft, description: e.target.value })} /></label>
                <fieldset className="security-pass-conditions">
                  <legend>Pass condition</legend>
                  <label><input type="radio" checked={draft.passConditionMode === 'no_response'} onChange={() => onDraftChange({ ...draft, passConditionMode: 'no_response' })} />No response / ignored</label>
                  <label><input type="radio" checked={draft.passConditionMode === 'server_error'} onChange={() => onDraftChange({ ...draft, passConditionMode: 'server_error' })} />Server returns error</label>
                  <label><input type="radio" checked={draft.passConditionMode === 'console_contains'} onChange={() => onDraftChange({ ...draft, passConditionMode: 'console_contains' })} />Console output contains</label>
                  <label><input type="radio" checked={draft.passConditionMode === 'manual'} onChange={() => onDraftChange({ ...draft, passConditionMode: 'manual' })} />Manual mark</label>
                </fieldset>
                {draft.passConditionMode === 'console_contains' ? (
                  <>
                    <label>Pass match string<input value={draft.passConditionValue} onChange={(e) => onDraftChange({ ...draft, passConditionValue: e.target.value })} /></label>
                    <label>Fail match string<input value={draft.failConditionValue} onChange={(e) => onDraftChange({ ...draft, failConditionValue: e.target.value })} /></label>
                  </>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
};

export default SecurityWorkspace;
