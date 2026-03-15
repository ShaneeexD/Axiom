import { useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import Editor from './components/Editor';
import ConsoleLog from './components/ConsoleLog';
import SecurityWorkspace from './components/SecurityWorkspace';
import ScriptLibrary from './components/ScriptLibrary';
import SettingsModal from './components/SettingsModal';
import StatusBar from './components/StatusBar';
import TabsBar from './components/TabsBar';
import TitleBar from './components/TitleBar';
import TopBar from './components/TopBar';
import {
  builtinSecurityTests,
  defaultSecurityDraft,
  defaultSecuritySettings,
  initialSecurityRunEntries,
  initialSecuritySummary,
} from './lib/securityData';
import { initialConsoleEntries, initialTabs, sampleScripts } from './lib/sampleData';
import type { ScriptTreeItem as ScriptTreeItemType } from './types';
import type {
  ConnectionState,
  ConsoleEntry,
  EditorCursorPosition,
  EditorSettings,
  ExecuteResult,
  ScriptTab,
  ScriptTreeItem,
  SecurityCategory,
  SecurityDraftTest,
  SecurityMarker,
  SecurityRunEntry,
  SecurityRunRecord,
  SecurityRunSummary,
  SecuritySettings,
  SecurityTestDefinition,
  WorkspaceView,
} from './types';

const createTimestamp = (): string =>
  new Date().toLocaleTimeString('en-GB', { hour12: false });

const createConsoleEntry = (
  type: ConsoleEntry['type'],
  message: string,
  channel: ConsoleEntry['channel'] = 'output',
): ConsoleEntry => ({
  id: `log-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
  type,
  channel,
  timestamp: createTimestamp(),
  message,
});

type CreationMode = 'folder' | 'script';
type ScriptClipboardMode = 'copy' | 'cut';

const cloneScriptTreeItem = (item: ScriptTreeItem): ScriptTreeItem => {
  const timestamp = Date.now();
  const suffix = Math.random().toString(16).slice(2, 6);
  const nextId = `${item.type}-${timestamp}-${suffix}`;

  if (item.type === 'folder') {
    return {
      ...item,
      id: nextId,
      children: (item.children ?? []).map((child) => cloneScriptTreeItem(child)),
    };
  }

  return {
    ...item,
    id: nextId,
  };
};

const insertIntoTree = (
  items: ScriptTreeItem[],
  targetFolderId: string | null,
  nextItem: ScriptTreeItem,
): ScriptTreeItem[] => {
  if (targetFolderId === null) {
    return [...items, nextItem];
  }

  return items.map((item) => {
    if (item.type === 'folder' && item.id === targetFolderId) {
      return {
        ...item,
        children: [...(item.children ?? []), nextItem],
      };
    }

    if (item.type === 'folder' && item.children) {
      return {
        ...item,
        children: insertIntoTree(item.children, targetFolderId, nextItem),
      };
    }

    return item;
  });
};

const removeFromTree = (
  items: ScriptTreeItem[],
  itemId: string,
): { nextItems: ScriptTreeItem[]; removedItem: ScriptTreeItem | null } => {
  let removedItem: ScriptTreeItem | null = null;

  const nextItems = items.flatMap((item) => {
    if (item.id === itemId) {
      removedItem = item;
      return [];
    }

    if (item.type === 'folder' && item.children) {
      const nestedResult = removeFromTree(item.children, itemId);

      if (nestedResult.removedItem) {
        removedItem = nestedResult.removedItem;
        return [{
          ...item,
          children: nestedResult.nextItems,
        }];
      }
    }

    return [item];
  });

  return { nextItems, removedItem };
};

const findTreeItem = (items: ScriptTreeItem[], itemId: string): ScriptTreeItem | null => {
  for (const item of items) {
    if (item.id === itemId) {
      return item;
    }

    if (item.type === 'folder' && item.children) {
      const nestedItem = findTreeItem(item.children, itemId);
      if (nestedItem) {
        return nestedItem;
      }
    }
  }

  return null;
};

const findParentFolderId = (
  items: ScriptTreeItem[],
  itemId: string,
  parentFolderId: string | null = null,
): string | null => {
  for (const item of items) {
    if (item.id === itemId) {
      return parentFolderId;
    }

    if (item.type === 'folder' && item.children) {
      const nestedParentId = findParentFolderId(item.children, itemId, item.id);
      if (nestedParentId !== null || item.children.some((child) => child.id === itemId)) {
        return nestedParentId;
      }
    }
  }

  return null;
};

const getFolderChildren = (items: ScriptTreeItem[], folderId: string | null): ScriptTreeItem[] => {
  if (folderId === null) {
    return items;
  }

  const folder = findTreeItem(items, folderId);
  return folder?.type === 'folder' ? folder.children ?? [] : [];
};

const hasNameConflict = (
  items: ScriptTreeItem[],
  folderId: string | null,
  name: string,
  excludeItemId?: string,
): boolean => {
  const normalizedName = name.trim().toLowerCase();
  if (!normalizedName) {
    return false;
  }

  return getFolderChildren(items, folderId).some(
    (item) => item.id !== excludeItemId && item.name.trim().toLowerCase() === normalizedName,
  );
};

const isFolderDescendantTarget = (folder: ScriptTreeItem, targetFolderId: string | null): boolean => {
  if (!targetFolderId || folder.type !== 'folder') {
    return false;
  }

  if (folder.id === targetFolderId) {
    return true;
  }

  return (folder.children ?? []).some(
    (child) => child.id === targetFolderId || (child.type === 'folder' && isFolderDescendantTarget(child, targetFolderId)),
  );
};

const collectScriptIds = (item: ScriptTreeItem): string[] => {
  if (item.type === 'script') {
    return [item.id];
  }

  return (item.children ?? []).flatMap((child) => collectScriptIds(child));
};

const renameTreeItem = (items: ScriptTreeItem[], itemId: string, nextName: string): ScriptTreeItem[] =>
  items.map((item) => {
    if (item.id === itemId) {
      return {
        ...item,
        name: nextName,
      };
    }

    if (item.type === 'folder' && item.children) {
      return {
        ...item,
        children: renameTreeItem(item.children, itemId, nextName),
      };
    }

    return item;
  });

const isScriptTreeItemArray = (value: unknown): value is ScriptTreeItemType[] => Array.isArray(value);
const isSecurityTestDefinitionArray = (value: unknown): value is SecurityTestDefinition[] => Array.isArray(value);

const defaultEditorSettings: EditorSettings = {
  fontSize: 14,
  fontFamily: 'JetBrains Mono, monospace',
  tabSize: 2,
  wordWrap: 'on',
  showLineNumbers: true,
  highlightActiveLine: true,
  formatOnSave: false,
};

const defaultEditorCursorPosition: EditorCursorPosition = {
  lineNumber: 1,
  column: 1,
};

const extractSecurityMarkers = (messages: string[]): SecurityMarker[] => {
  const markers: SecurityMarker[] = [];

  messages.forEach((rawLine) => {
    const line = rawLine.trim();

    if (!line) {
      return;
    }

    if (line.includes('AXIOM_PASS:')) {
      markers.push({ kind: 'pass', message: line.split('AXIOM_PASS:')[1]?.trim() || 'PASS marker detected', raw: line });
      return;
    }

    if (line.includes('AXIOM_FAIL:')) {
      markers.push({ kind: 'fail', message: line.split('AXIOM_FAIL:')[1]?.trim() || 'FAIL marker detected', raw: line });
      return;
    }

    if (line.includes('AXIOM_WARN:')) {
      markers.push({ kind: 'warn', message: line.split('AXIOM_WARN:')[1]?.trim() || 'WARN marker detected', raw: line });
      return;
    }

    markers.push({ kind: 'info', message: line, raw: line });
  });

  return markers;
};

interface PersistedUiState {
  activeView: WorkspaceView;
  editorSettings: EditorSettings;
  selectedTreeItemId: string | null;
  collapsedFolderIds: string[];
  sidebarWidth: number;
  consoleHeight: number;
  recentFiles: Array<{ path: string; name: string }>;
}

const isPersistedUiState = (value: unknown): value is PersistedUiState => {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const candidate = value as Partial<PersistedUiState>;
  return (
    (candidate.activeView === 'editor' || candidate.activeView === 'security') &&
    typeof candidate.editorSettings?.fontSize === 'number' &&
    typeof candidate.editorSettings?.fontFamily === 'string' &&
    typeof candidate.editorSettings?.tabSize === 'number' &&
    (candidate.editorSettings?.wordWrap === 'on' || candidate.editorSettings?.wordWrap === 'off') &&
    typeof candidate.editorSettings?.showLineNumbers === 'boolean' &&
    typeof candidate.editorSettings?.highlightActiveLine === 'boolean' &&
    typeof candidate.editorSettings?.formatOnSave === 'boolean' &&
    (candidate.selectedTreeItemId === null || typeof candidate.selectedTreeItemId === 'string') &&
    Array.isArray(candidate.collapsedFolderIds) &&
    typeof candidate.sidebarWidth === 'number' &&
    typeof candidate.consoleHeight === 'number' &&
    Array.isArray(candidate.recentFiles)
  );
};

const App = (): JSX.Element => {
  const [connectionState, setConnectionState] = useState<ConnectionState>('connecting');
  const [activeView, setActiveView] = useState<WorkspaceView>('editor');
  const [scripts, setScripts] = useState<ScriptTreeItem[]>(sampleScripts);
  const [scriptsCacheLoaded, setScriptsCacheLoaded] = useState(false);
  const [uiStateCacheLoaded, setUiStateCacheLoaded] = useState(false);
  const [selectedTreeItemId, setSelectedTreeItemId] = useState<string | null>(null);
  const [collapsedFolderIds, setCollapsedFolderIds] = useState<string[]>([]);
  const [sidebarWidth, setSidebarWidth] = useState(220);
  const [consoleHeight, setConsoleHeight] = useState(180);
  const [recentFiles, setRecentFiles] = useState<Array<{ path: string; name: string }>>([]);
  const [scriptClipboardItem, setScriptClipboardItem] = useState<ScriptTreeItem | null>(null);
  const [scriptClipboardMode, setScriptClipboardMode] = useState<ScriptClipboardMode>('copy');
  const [tabs, setTabs] = useState<ScriptTab[]>(initialTabs);
  const [activeTabId, setActiveTabId] = useState<string>(initialTabs[0]?.id ?? '');
  const [consoleEntries, setConsoleEntries] = useState(initialConsoleEntries);
  const [editorSettings, setEditorSettings] = useState<EditorSettings>(defaultEditorSettings);
  const [editorCursorPosition, setEditorCursorPosition] = useState<EditorCursorPosition>(defaultEditorCursorPosition);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [creationMode, setCreationMode] = useState<CreationMode | null>(null);
  const [creationTargetFolderId, setCreationTargetFolderId] = useState<string | null>(null);
  const [creationName, setCreationName] = useState('');
  const [scriptSearchQuery, setScriptSearchQuery] = useState('');
  const [pendingCloseTabId, setPendingCloseTabId] = useState<string | null>(null);
  const [isRecentFilesOpen, setIsRecentFilesOpen] = useState(false);
  const [renamingItemId, setRenamingItemId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [securityTests, setSecurityTests] = useState<SecurityTestDefinition[]>(builtinSecurityTests);
  const [customSecurityTestsCacheLoaded, setCustomSecurityTestsCacheLoaded] = useState(false);
  const [selectedSecurityCategory, setSelectedSecurityCategory] = useState<SecurityCategory | 'All'>('All');
  const [securitySearchQuery, setSecuritySearchQuery] = useState('');
  const [selectedSecurityTestIds, setSelectedSecurityTestIds] = useState<string[]>(builtinSecurityTests.map((test) => test.id));
  const [activeSecurityTestId, setActiveSecurityTestId] = useState<string | null>(builtinSecurityTests[0]?.id ?? null);
  const [securityRunEntries, setSecurityRunEntries] = useState<Record<string, SecurityRunEntry>>(
    initialSecurityRunEntries(builtinSecurityTests),
  );
  const [securityRunHistory, setSecurityRunHistory] = useState<Record<string, SecurityRunRecord[]>>({});
  const [securitySummary, setSecuritySummary] = useState<SecurityRunSummary>(initialSecuritySummary);
  const [securitySettings, setSecuritySettings] = useState<SecuritySettings>(defaultSecuritySettings);
  const [securityDraft, setSecurityDraft] = useState<SecurityDraftTest>(defaultSecurityDraft);
  const [isCreatingSecurityTest, setIsCreatingSecurityTest] = useState(false);
  const [editingSecurityTestId, setEditingSecurityTestId] = useState<string | null>(null);
  const [isSecurityRunActive, setIsSecurityRunActive] = useState(false);
  const [activeSecurityRunId, setActiveSecurityRunId] = useState<string | null>(null);
  const activeSecurityRunIdRef = useRef<string | null>(null);
  const activeSecurityTestIdRef = useRef<string | null>(null);
  const securityTestLogsRef = useRef<Record<string, string[]>>({});

  const activeTab = useMemo(
    () => tabs.find((tab) => tab.id === activeTabId) ?? null,
    [activeTabId, tabs],
  );

  const selectedTreeItem = useMemo(
    () => (selectedTreeItemId ? findTreeItem(scripts, selectedTreeItemId) : null),
    [scripts, selectedTreeItemId],
  );

  const selectedFolderId = selectedTreeItem?.type === 'folder' ? selectedTreeItem.id : null;

  const selectedTargetFolderId = useMemo(() => {
    if (!selectedTreeItem) {
      return null;
    }

    if (selectedTreeItem.type === 'folder') {
      return selectedTreeItem.id;
    }

    return findParentFolderId(scripts, selectedTreeItem.id);
  }, [scripts, selectedTreeItem]);

  useEffect(() => {
    setEditorCursorPosition(defaultEditorCursorPosition);
  }, [activeTabId]);

  const evaluateSecurityTestLogs = (
    test: SecurityTestDefinition,
    messages: string[],
    bridgeError?: string,
  ): { status: SecurityRunEntry['status']; result: string; response: string; markers: SecurityMarker[] } => {
    const normalizedMessages = messages.map((message) => message.trim());
    const joinedMessages = normalizedMessages.join('\n');
    const markers = extractSecurityMarkers(normalizedMessages);
    const hasPassMarker = normalizedMessages.some((message) => message.includes('AXIOM_PASS:'));
    const hasFailMarker = normalizedMessages.some((message) => message.includes('AXIOM_FAIL:'));
    const hasWarnMarker = normalizedMessages.some((message) => message.includes('AXIOM_WARN:'));

    if (bridgeError) {
      if (test.passConditionMode === 'server_error') {
        return {
          status: 'pass',
          result: 'Server returned an error as expected',
          response: bridgeError,
          markers,
        };
      }

      return {
        status: 'fail',
        result: bridgeError,
        response: bridgeError,
        markers,
      };
    }

    if (test.failConditionValue?.trim()) {
      const failNeedle = test.failConditionValue.trim();
      const matchedFailLine = normalizedMessages.find((message) => message.includes(failNeedle));

      if (matchedFailLine) {
        return {
          status: 'fail',
          result: `Matched fail condition: ${failNeedle}`,
          response: matchedFailLine,
          markers,
        };
      }
    }

    if (hasFailMarker) {
      const failLine = normalizedMessages.find((message) => message.includes('AXIOM_FAIL:')) ?? 'AXIOM_FAIL detected';
      return {
        status: 'fail',
        result: 'AXIOM_FAIL detected',
        response: failLine,
        markers,
      };
    }

    if (test.passConditionMode === 'console_contains') {
      const passNeedle = test.passConditionValue?.trim() ?? '';

      if (!passNeedle) {
        return {
          status: hasWarnMarker ? 'skipped' : 'pending',
          result: 'Missing pass match string',
          response: joinedMessages || 'No matching output captured.',
          markers,
        };
      }

      const matchedPassLine = normalizedMessages.find((message) => message.includes(passNeedle));

      if (matchedPassLine) {
        return {
          status: 'pass',
          result: `Matched pass condition: ${passNeedle}`,
          response: matchedPassLine,
          markers,
        };
      }

      return {
        status: hasWarnMarker ? 'skipped' : 'fail',
        result: `Pass match not found: ${passNeedle}`,
        response: joinedMessages || 'No matching output captured.',
        markers,
      };
    }

    if (hasPassMarker) {
      const passLine = normalizedMessages.find((message) => message.includes('AXIOM_PASS:')) ?? 'AXIOM_PASS detected';
      return {
        status: 'pass',
        result: 'AXIOM_PASS detected',
        response: passLine,
        markers,
      };
    }

    if (hasWarnMarker) {
      const warnLine = normalizedMessages.find((message) => message.includes('AXIOM_WARN:')) ?? 'AXIOM_WARN detected';
      return {
        status: 'skipped',
        result: 'AXIOM_WARN detected',
        response: warnLine,
        markers,
      };
    }

    if (test.passConditionMode === 'no_response') {
      return {
        status: normalizedMessages.length === 0 ? 'pass' : 'fail',
        result: normalizedMessages.length === 0 ? 'No response observed' : 'Output observed when none expected',
        response: joinedMessages || 'No output captured.',
        markers,
      };
    }

    if (test.passConditionMode === 'manual') {
      return {
        status: 'pending',
        result: 'Awaiting manual review',
        response: joinedMessages || 'Payload ran. Review output manually.',
        markers,
      };
    }

    return {
      status: 'pending',
      result: 'Awaiting review',
      response: joinedMessages || 'No response captured.',
      markers,
    };
  };

  useEffect(() => {
    void window.axiomWindow.cache.loadScripts().then((cached) => {
      if (isScriptTreeItemArray(cached) && cached.length > 0) {
        setScripts(cached);
      }
      setScriptsCacheLoaded(true);
    });

    void window.axiomWindow.cache.loadCustomTests().then((cached) => {
      if (isSecurityTestDefinitionArray(cached) && cached.length > 0) {
        const customTests = cached.filter((test) => test.isCustom);
        if (customTests.length > 0) {
          setSecurityTests((current) => {
            const existingIds = new Set(current.map((t) => t.id));
            const newTests = customTests.filter((t) => !existingIds.has(t.id));
            return [...current, ...newTests];
          });
        }
      }
      setCustomSecurityTestsCacheLoaded(true);
    });

    void window.axiomWindow.cache.loadUiState().then((cached) => {
      if (isPersistedUiState(cached)) {
        setActiveView(cached.activeView);
        setEditorSettings(cached.editorSettings);
        setSelectedTreeItemId(cached.selectedTreeItemId);
        setCollapsedFolderIds(cached.collapsedFolderIds);
        setSidebarWidth(cached.sidebarWidth);
        setConsoleHeight(cached.consoleHeight);
        setRecentFiles(cached.recentFiles.slice(0, 8));
      }
      setUiStateCacheLoaded(true);
    });
  }, []);

  useEffect(() => {
    if (!scriptsCacheLoaded) {
      return;
    }

    void window.axiomWindow.cache.saveScripts(scripts);
  }, [scripts, scriptsCacheLoaded]);

  useEffect(() => {
    if (!customSecurityTestsCacheLoaded) {
      return;
    }

    const customTests = securityTests.filter((test) => test.isCustom);
    void window.axiomWindow.cache.saveCustomTests(customTests);
  }, [securityTests, customSecurityTestsCacheLoaded]);

  useEffect(() => {
    if (!uiStateCacheLoaded) {
      return;
    }

    void window.axiomWindow.cache.saveUiState({
      activeView,
      editorSettings,
      selectedTreeItemId,
      collapsedFolderIds,
      sidebarWidth,
      consoleHeight,
      recentFiles,
    } satisfies PersistedUiState);
  }, [activeView, collapsedFolderIds, consoleHeight, editorSettings, recentFiles, selectedTreeItemId, sidebarWidth, uiStateCacheLoaded]);

  useEffect(() => {
    const handlePointerUp = (): void => {
      document.body.classList.remove('pane-resizing');
    };

    window.addEventListener('pointerup', handlePointerUp);
    return () => window.removeEventListener('pointerup', handlePointerUp);
  }, []);

  useEffect(() => {
    setSecurityRunEntries((currentEntries) => {
      const nextEntries = { ...currentEntries };

      securityTests.forEach((test) => {
        if (!nextEntries[test.id]) {
          nextEntries[test.id] = {
            testId: test.id,
            status: 'pending',
            result: 'Pending review',
            response: 'No run data captured yet.',
          };
        }
      });

      return nextEntries;
    });
  }, [securityTests]);

  useEffect(() => {
    let mounted = true;

    void window.axiomWindow.bridge.getStatus().then((status) => {
      if (!mounted) {
        return;
      }

      if (status === 'connected' || status === 'connecting' || status === 'disconnected') {
        setConnectionState(status);
      }
    });

    const unsubscribeStatus = window.axiomWindow.bridge.onStatus((status) => {
      if (status === 'connected' || status === 'connecting' || status === 'disconnected') {
        setConnectionState(status);
      }
    });

    const unsubscribeLog = window.axiomWindow.bridge.onLog((entry) => {
      const nextEntry: ConsoleEntry = {
        id: entry.id,
        type:
          entry.type === 'info' ||
          entry.type === 'print' ||
          entry.type === 'success' ||
          entry.type === 'error' ||
          entry.type === 'system'
            ? entry.type
            : 'info',
        channel: 'console',
        message: entry.message,
        timestamp: entry.timestamp,
      };

      setConsoleEntries((currentEntries) => [...currentEntries, nextEntry]);

      if (!activeSecurityRunIdRef.current || !activeSecurityTestIdRef.current) {
        return;
      }

      const currentTestId = activeSecurityTestIdRef.current;
      const currentLogs = securityTestLogsRef.current[currentTestId] ?? [];
      securityTestLogsRef.current = {
        ...securityTestLogsRef.current,
        [currentTestId]: [...currentLogs, nextEntry.message],
      };

      setSecurityRunEntries((currentEntries) => {
        const nextEntries = { ...currentEntries };

        const runEntry = nextEntries[currentTestId];
        if (!runEntry || runEntry.status !== 'running') {
          return nextEntries;
        }

        nextEntries[currentTestId] = {
          ...runEntry,
          response: runEntry.response === 'Payload dispatched to bridge.' ? nextEntry.message : `${runEntry.response}\n${nextEntry.message}`,
        };

        return nextEntries;
      });
    });

    return () => {
      mounted = false;
      unsubscribeStatus();
      unsubscribeLog();
    };
  }, []);

  const updateActiveTab = (content: string): void => {
    setTabs((currentTabs) =>
      currentTabs.map((tab) =>
        tab.id === activeTabId
          ? {
              ...tab,
              content,
              modified: true,
            }
          : tab,
      ),
    );
  };

  const openTab = (nextTab: ScriptTab): void => {
    setTabs((currentTabs) => {
      const existingTab = currentTabs.find(
        (tab) => (nextTab.path && tab.path === nextTab.path) || tab.id === nextTab.id,
      );

      if (existingTab) {
        return currentTabs.map((tab) =>
          tab.id === existingTab.id
            ? {
                ...tab,
                ...nextTab,
                id: existingTab.id,
              }
            : tab,
        );
      }

      return [...currentTabs, nextTab];
    });

    setActiveTabId((currentActiveTabId) => {
      const existingTab = tabs.find((tab) => (nextTab.path && tab.path === nextTab.path) || tab.id === nextTab.id);
      return existingTab?.id ?? nextTab.id ?? currentActiveTabId;
    });
  };

  const trackRecentFile = (file: { path: string; name: string }): void => {
    setRecentFiles((currentFiles) => {
      const deduped = currentFiles.filter((entry) => entry.path !== file.path);
      return [file, ...deduped].slice(0, 8);
    });
  };

  const handleExecute = async (): Promise<void> => {
    const result: ExecuteResult = await window.axiomWindow.bridge.execute(activeTab?.content ?? '');

    if (result.ok) {
      setConsoleEntries((currentEntries) => [...currentEntries, createConsoleEntry('success', `Executed ${activeTab?.name ?? 'script'} successfully.`, 'console')]);
      return;
    }

    setConsoleEntries((currentEntries) => [...currentEntries, createConsoleEntry('error', result.error ?? 'Execution blocked by bridge error.', 'console')]);
  };

  const handleClearConsole = (channel: ConsoleEntry['channel']): void => {
    setConsoleEntries((currentEntries) => currentEntries.filter((entry) => entry.channel !== channel));
  };

  const handleRetryConnection = async (): Promise<void> => {
    const status = await window.axiomWindow.bridge.retry();

    if (status === 'connected' || status === 'connecting' || status === 'disconnected') {
      setConnectionState(status);
    }
  };

  const handleCreateTab = (): void => {
    const nextTab: ScriptTab = {
      id: `tab-${Date.now()}`,
      name: `untitled_${tabs.length + 1}.lua`,
      path: null,
      content: '',
      modified: false,
    };

    setTabs((currentTabs) => [...currentTabs, nextTab]);
    setActiveTabId(nextTab.id);
  };

  const openCreationModal = (mode: CreationMode): void => {
    openCreationModalForTarget(mode, selectedTargetFolderId);
  };

  const openCreationModalForTarget = (mode: CreationMode, targetFolderId: string | null): void => {
    const defaultName =
      mode === 'folder'
        ? `New Folder ${Date.now().toString().slice(-4)}`
        : `untitled_${tabs.length + 1}.lua`;

    setCreationMode(mode);
    setCreationTargetFolderId(targetFolderId);
    setCreationName(defaultName);
  };

  const closeCreationModal = (): void => {
    setCreationMode(null);
    setCreationTargetFolderId(null);
    setCreationName('');
  };

  const closeRenameModal = (): void => {
    setRenamingItemId(null);
    setRenameValue('');
  };

  const handleCreateFolder = (folderName: string): void => {
    if (!folderName.trim()) {
      return;
    }

    const normalizedName = folderName.trim();
    const targetFolderId = creationTargetFolderId ?? selectedTargetFolderId;

    if (hasNameConflict(scripts, targetFolderId, normalizedName)) {
      setConsoleEntries((currentEntries) => [...currentEntries, createConsoleEntry('error', `A folder or script named ${normalizedName} already exists here.`, 'output')]);
      return;
    }

    const nextFolder: ScriptTreeItem = {
      id: `folder-${Date.now()}`,
      name: normalizedName,
      type: 'folder',
      children: [],
    };

    setScripts((currentScripts) => insertIntoTree(currentScripts, targetFolderId, nextFolder));
    setSelectedTreeItemId(nextFolder.id);
    setConsoleEntries((currentEntries) => [...currentEntries, createConsoleEntry('system', `Created folder ${nextFolder.name}.`, 'output')]);
  };

  const handleCreateScript = (scriptName: string): void => {
    if (!scriptName.trim()) {
      return;
    }

    const normalizedName = scriptName.trim().endsWith('.lua') ? scriptName.trim() : `${scriptName.trim()}.lua`;
    const targetFolderId = creationTargetFolderId ?? selectedTargetFolderId;

    if (hasNameConflict(scripts, targetFolderId, normalizedName)) {
      setConsoleEntries((currentEntries) => [...currentEntries, createConsoleEntry('error', `A folder or script named ${normalizedName} already exists here.`, 'output')]);
      return;
    }

    const nextScript: ScriptTreeItem = {
      id: `script-${Date.now()}`,
      name: normalizedName,
      type: 'script',
      content: '',
      path: null,
    };

    setScripts((currentScripts) => insertIntoTree(currentScripts, targetFolderId, nextScript));
    handleOpenScript(nextScript);
    setConsoleEntries((currentEntries) => [...currentEntries, createConsoleEntry('system', `Created script ${nextScript.name}.`, 'output')]);
  };

  const submitCreation = (): void => {
    if (!creationMode) {
      return;
    }

    if (creationMode === 'folder') {
      handleCreateFolder(creationName);
    } else {
      handleCreateScript(creationName);
    }

    closeCreationModal();
  };

  const handleOpenFile = async (): Promise<void> => {
    const file = await window.axiomWindow.files.open();

    if (!file) {
      return;
    }

    const nextTab: ScriptTab = {
      id: `tab-${Date.now()}`,
      name: file.name,
      path: file.path,
      content: file.content,
      modified: false,
    };

    openTab(nextTab);
    trackRecentFile({ path: file.path, name: file.name });
    setConsoleEntries((currentEntries) => [...currentEntries, createConsoleEntry('system', `Opened ${file.name}.`, 'output')]);
  };

  const handleOpenRecentFile = async (filePath: string): Promise<void> => {
    const file = await window.axiomWindow.files.openRecent(filePath);

    if (!file) {
      return;
    }

    const nextTab: ScriptTab = {
      id: `tab-${Date.now()}`,
      name: file.name,
      path: file.path,
      content: file.content,
      modified: false,
    };

    openTab(nextTab);
    trackRecentFile({ path: file.path, name: file.name });
    setIsRecentFilesOpen(false);
    setConsoleEntries((currentEntries) => [...currentEntries, createConsoleEntry('system', `Reopened ${file.name}.`, 'output')]);
  };

  const handleSaveFile = async (): Promise<void> => {
    if (!activeTab) {
      return;
    }

    const result = await window.axiomWindow.files.save({
      path: activeTab.path,
      name: activeTab.name,
      content: activeTab.content,
    });

    if (!result) {
      return;
    }

    setTabs((currentTabs) =>
      currentTabs.map((tab) =>
        tab.id === activeTab.id
          ? {
              ...tab,
              name: result.name,
              path: result.path,
              modified: false,
            }
          : tab,
      ),
    );

    trackRecentFile({ path: result.path, name: result.name });
    setConsoleEntries((currentEntries) => [...currentEntries, createConsoleEntry('success', `Saved ${result.name}.`, 'output')]);
  };

  const handleOpenScript = (script: ScriptTreeItem): void => {
    if (script.type !== 'script') {
      return;
    }

    setSelectedTreeItemId(script.id);

    const nextTab: ScriptTab = {
      id: `tab-${script.id}`,
      name: script.name,
      path: script.path ?? null,
      content: script.content ?? '',
      modified: false,
    };

    const existingTab = tabs.find((tab) => (nextTab.path && tab.path === nextTab.path) || tab.id === nextTab.id);
    openTab(nextTab);
    setActiveTabId(existingTab?.id ?? nextTab.id);
  };

  const handleToggleFolderCollapse = (folderId: string): void => {
    setCollapsedFolderIds((currentIds) =>
      currentIds.includes(folderId)
        ? currentIds.filter((currentId) => currentId !== folderId)
        : [...currentIds, folderId],
    );
  };

  const handleSidebarResizeStart = (event: ReactPointerEvent<HTMLDivElement>): void => {
    event.preventDefault();
    document.body.classList.add('pane-resizing');

    const startX = event.clientX;
    const startWidth = sidebarWidth;

    const handlePointerMove = (moveEvent: PointerEvent): void => {
      const nextWidth = Math.min(360, Math.max(180, startWidth + (moveEvent.clientX - startX)));
      setSidebarWidth(nextWidth);
    };

    const handlePointerUp = (): void => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      document.body.classList.remove('pane-resizing');
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
  };

  const handleConsoleResizeStart = (event: ReactPointerEvent<HTMLDivElement>): void => {
    event.preventDefault();
    document.body.classList.add('pane-resizing');

    const startY = event.clientY;
    const startHeight = consoleHeight;

    const handlePointerMove = (moveEvent: PointerEvent): void => {
      const nextHeight = Math.min(360, Math.max(120, startHeight - (moveEvent.clientY - startY)));
      setConsoleHeight(nextHeight);
    };

    const handlePointerUp = (): void => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      document.body.classList.remove('pane-resizing');
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
  };

  const closeTabImmediately = (tabId: string): void => {
    const nextTabs = tabs.filter((tab) => tab.id !== tabId);
    setTabs(nextTabs);

    if (activeTabId === tabId) {
      setActiveTabId(nextTabs[0]?.id ?? '');
    }
  };

  const handleCloseTab = (tabId: string): void => {
    const tab = tabs.find((entry) => entry.id === tabId);

    if (tab?.modified) {
      setPendingCloseTabId(tabId);
      return;
    }

    closeTabImmediately(tabId);
  };

  const handleConfirmDiscardTab = (): void => {
    if (!pendingCloseTabId) {
      return;
    }

    closeTabImmediately(pendingCloseTabId);
    setPendingCloseTabId(null);
  };

  const handleReorderTabs = (draggedTabId: string, targetTabId: string): void => {
    setTabs((currentTabs) => {
      const draggedIndex = currentTabs.findIndex((tab) => tab.id === draggedTabId);
      const targetIndex = currentTabs.findIndex((tab) => tab.id === targetTabId);

      if (draggedIndex === -1 || targetIndex === -1) {
        return currentTabs;
      }

      const nextTabs = [...currentTabs];
      const [draggedTab] = nextTabs.splice(draggedIndex, 1);
      nextTabs.splice(targetIndex, 0, draggedTab);
      return nextTabs;
    });
  };

  const handleSaveAndCloseTab = async (): Promise<void> => {
    if (!pendingCloseTabId) {
      return;
    }

    const tab = tabs.find((entry) => entry.id === pendingCloseTabId);
    if (!tab) {
      setPendingCloseTabId(null);
      return;
    }

    const result = await window.axiomWindow.files.save({
      path: tab.path,
      name: tab.name,
      content: tab.content,
    });

    if (!result) {
      return;
    }

    setTabs((currentTabs) =>
      currentTabs.map((entry) =>
        entry.id === pendingCloseTabId
          ? {
              ...entry,
              name: result.name,
              path: result.path,
              modified: false,
            }
          : entry,
      ),
    );
    trackRecentFile({ path: result.path, name: result.name });
    setConsoleEntries((currentEntries) => [...currentEntries, createConsoleEntry('success', `Saved ${result.name}.`, 'output')]);
    closeTabImmediately(pendingCloseTabId);
    setPendingCloseTabId(null);
  };

  const handleSelectScriptTreeItem = (itemId: string | null): void => {
    setSelectedTreeItemId(itemId);
  };

  const handleCopyScriptTreeItem = (item: ScriptTreeItem): void => {
    setScriptClipboardItem(item);
    setScriptClipboardMode('copy');
    setConsoleEntries((currentEntries) => [...currentEntries, createConsoleEntry('system', `Copied ${item.name}.`, 'output')]);
  };

  const handleCutScriptTreeItem = (item: ScriptTreeItem): void => {
    setScriptClipboardItem(item);
    setScriptClipboardMode('cut');
    setConsoleEntries((currentEntries) => [...currentEntries, createConsoleEntry('system', `Cut ${item.name}.`, 'output')]);
  };

  const handlePasteScriptTreeItem = (folderId: string | null): void => {
    if (!scriptClipboardItem) {
      setConsoleEntries((currentEntries) => [...currentEntries, createConsoleEntry('system', 'Nothing copied to paste yet.', 'output')]);
      return;
    }

    if (scriptClipboardItem.type === 'folder' && isFolderDescendantTarget(scriptClipboardItem, folderId)) {
      setConsoleEntries((currentEntries) => [...currentEntries, createConsoleEntry('error', 'Cannot paste a folder into itself or one of its descendants.', 'output')]);
      return;
    }

    if (hasNameConflict(scripts, folderId, scriptClipboardItem.name, scriptClipboardMode === 'cut' ? scriptClipboardItem.id : undefined)) {
      setConsoleEntries((currentEntries) => [...currentEntries, createConsoleEntry('error', `A folder or script named ${scriptClipboardItem.name} already exists here.`, 'output')]);
      return;
    }

    const nextItem = scriptClipboardMode === 'copy' ? cloneScriptTreeItem(scriptClipboardItem) : scriptClipboardItem;

    setScripts((currentScripts) => {
      const baseTree =
        scriptClipboardMode === 'cut'
          ? removeFromTree(currentScripts, scriptClipboardItem.id).nextItems
          : currentScripts;

      return insertIntoTree(baseTree, folderId, nextItem);
    });

    if (nextItem.type === 'folder') {
      setSelectedTreeItemId(nextItem.id);
    } else {
      setSelectedTreeItemId(nextItem.id);
    }

    if (scriptClipboardMode === 'cut') {
      setScriptClipboardItem(null);
      setScriptClipboardMode('copy');
    }

    setConsoleEntries((currentEntries) => [...currentEntries, createConsoleEntry('success', `Pasted ${scriptClipboardItem.name}.`, 'output')]);
  };

  const handleDeleteScriptTreeItem = (itemId: string): void => {
    const itemToDelete = findTreeItem(scripts, itemId);

    if (!itemToDelete) {
      return;
    }

    const deletedScriptIds = new Set(collectScriptIds(itemToDelete));
    setScripts((currentScripts) => removeFromTree(currentScripts, itemId).nextItems);

    if (selectedTreeItemId === itemId) {
      setSelectedTreeItemId(null);
    }

    if (deletedScriptIds.size > 0) {
      setTabs((currentTabs) => currentTabs.filter((tab) => !deletedScriptIds.has(tab.id.replace('tab-', ''))));

      if (activeTabId && deletedScriptIds.has(activeTabId.replace('tab-', ''))) {
        const nextOpenTab = tabs.find((tab) => !deletedScriptIds.has(tab.id.replace('tab-', '')));
        setActiveTabId(nextOpenTab?.id ?? '');
      }
    }

    setConsoleEntries((currentEntries) => [...currentEntries, createConsoleEntry('success', `Deleted ${itemToDelete.name}.`, 'output')]);
  };

  const handleStartRenameScriptTreeItem = (itemId: string): void => {
    const item = findTreeItem(scripts, itemId);

    if (!item) {
      return;
    }

    setRenamingItemId(itemId);
    setRenameValue(item.name);
  };

  const handleSubmitRenameScriptTreeItem = (): void => {
    if (!renamingItemId || !renameValue.trim()) {
      return;
    }

    const item = findTreeItem(scripts, renamingItemId);
    if (!item) {
      closeRenameModal();
      return;
    }

    const normalizedName = item.type === 'script' && !renameValue.trim().endsWith('.lua')
      ? `${renameValue.trim()}.lua`
      : renameValue.trim();

    const parentFolderId = findParentFolderId(scripts, renamingItemId);
    if (hasNameConflict(scripts, parentFolderId, normalizedName, renamingItemId)) {
      setConsoleEntries((currentEntries) => [...currentEntries, createConsoleEntry('error', `A folder or script named ${normalizedName} already exists here.`, 'output')]);
      return;
    }

    setScripts((currentScripts) => renameTreeItem(currentScripts, renamingItemId, normalizedName));
    setTabs((currentTabs) =>
      currentTabs.map((tab) =>
        tab.id === `tab-${renamingItemId}`
          ? {
              ...tab,
              name: normalizedName,
            }
          : tab,
      ),
    );
    setConsoleEntries((currentEntries) => [...currentEntries, createConsoleEntry('success', `Renamed ${item.name} to ${normalizedName}.`, 'output')]);
    closeRenameModal();
  };

  const updateSecurityStatus = (testId: string, entry: Partial<SecurityRunEntry> & Pick<SecurityRunEntry, 'status' | 'result' | 'response'>): void => {
    setSecurityRunEntries((currentEntries) => ({
      ...currentEntries,
      [testId]: {
        ...(currentEntries[testId] ?? {
          testId,
          startedAt: Date.now(),
        }),
        ...entry,
      },
    }));
  };

  const appendSecurityRunHistory = (record: SecurityRunRecord): void => {
    setSecurityRunHistory((currentHistory) => ({
      ...currentHistory,
      [record.testId]: [record, ...(currentHistory[record.testId] ?? [])].slice(0, 10),
    }));
  };

  const updateSecurityStatuses = (targetIds: string[], status: SecurityRunEntry['status'], result: string, response: string): void => {
    setSecurityRunEntries((currentEntries) => {
      const nextEntries = { ...currentEntries };

      targetIds.forEach((testId) => {
        nextEntries[testId] = {
          ...(nextEntries[testId] ?? {
            testId,
            result: 'Pending review',
            response: 'No run data captured yet.',
          }),
          status,
          result,
          response,
          startedAt: Date.now(),
          completedAt: status === 'running' ? undefined : Date.now(),
        };
      });

      return nextEntries;
    });
  };

  const runSecurityTests = async (targetIds: string[]): Promise<void> => {
    if (targetIds.length === 0) {
      setConsoleEntries((currentEntries) => [
        ...currentEntries,
        createConsoleEntry('system', 'No security tests selected for this run.', 'output'),
      ]);
      return;
    }

    const startedAt = Date.now();
    const runId = `security-run-${startedAt}`;
    setIsSecurityRunActive(true);
    setActiveSecurityRunId(runId);
    activeSecurityRunIdRef.current = runId;
    securityTestLogsRef.current = {};
    setConsoleEntries((currentEntries) => [
      ...currentEntries,
      createConsoleEntry('system', `Starting ${targetIds.length} security test${targetIds.length === 1 ? '' : 's'}...`, 'output'),
    ]);

    let shouldStop = false;

    for (const testId of targetIds) {
      if (shouldStop || activeSecurityRunIdRef.current !== runId) {
        break;
      }

      const test = securityTests.find((item) => item.id === testId);

      if (!test) {
        continue;
      }

      updateSecurityStatus(testId, {
        status: 'running',
        result: 'Running...',
        response: 'Payload dispatched to bridge.',
        markers: [],
        startedAt: Date.now(),
        completedAt: undefined,
      });
      activeSecurityTestIdRef.current = testId;
      securityTestLogsRef.current = {
        ...securityTestLogsRef.current,
        [testId]: [],
      };

      setConsoleEntries((currentEntries) => [
        ...currentEntries,
        createConsoleEntry('info', `Running security test ${test.name}...`, 'output'),
      ]);

      const result = await window.axiomWindow.bridge.execute(test.content);
      const completedAt = Date.now();
      const responseLines = securityTestLogsRef.current[testId] ?? [];
      const evaluation = evaluateSecurityTestLogs(test, responseLines, result.ok ? undefined : result.error);
      activeSecurityTestIdRef.current = null;

      if (evaluation.status === 'pass') {
        updateSecurityStatus(testId, {
          status: evaluation.status,
          result: evaluation.result,
          response: evaluation.response,
          markers: evaluation.markers,
          completedAt,
        });
        appendSecurityRunHistory({
          runId,
          testId,
          status: evaluation.status,
          result: evaluation.result,
          response: evaluation.response,
          markers: evaluation.markers,
          startedAt: startedAt,
          completedAt,
        });
        setConsoleEntries((currentEntries) => [
          ...currentEntries,
          createConsoleEntry('success', `Security test ${test.name} passed: ${evaluation.result}.`, 'output'),
        ]);
      } else {
        updateSecurityStatus(testId, {
          status: evaluation.status,
          result: evaluation.result,
          response: evaluation.response,
          markers: evaluation.markers,
          completedAt,
        });
        appendSecurityRunHistory({
          runId,
          testId,
          status: evaluation.status,
          result: evaluation.result,
          response: evaluation.response,
          markers: evaluation.markers,
          startedAt: startedAt,
          completedAt,
        });
        setConsoleEntries((currentEntries) => [
          ...currentEntries,
          createConsoleEntry(
            evaluation.status === 'skipped' ? 'system' : evaluation.status === 'pending' ? 'info' : 'error',
            `Security test ${test.name} ${evaluation.status}: ${evaluation.result}`,
            'output',
          ),
        ]);

        if (securitySettings.stopOnFirstFailure && evaluation.status === 'fail') {
          shouldStop = true;
        }
      }

      if (!shouldStop && securitySettings.delayBetweenTestsMs > 0) {
        await new Promise((resolve) => window.setTimeout(resolve, securitySettings.delayBetweenTestsMs));
      }
    }

    const completedAt = Date.now();
    setSecuritySummary({
      startedAt,
      completedAt,
      durationMs: completedAt - startedAt,
    });
    setActiveSecurityRunId(null);
    activeSecurityRunIdRef.current = null;
    activeSecurityTestIdRef.current = null;
    setIsSecurityRunActive(false);
  };

  const handleRunSelectedSecurityTests = (): void => {
    void runSecurityTests(selectedSecurityTestIds);
  };

  const handleRunAllSecurityTests = (): void => {
    const allTestIds = securityTests.map((test) => test.id);
    setSelectedSecurityTestIds(allTestIds);
    void runSecurityTests(allTestIds);
  };

  const handleStopSecurityRun = (): void => {
    setActiveSecurityRunId(null);
    activeSecurityRunIdRef.current = null;
    activeSecurityTestIdRef.current = null;
    setIsSecurityRunActive(false);
    setConsoleEntries((currentEntries) => [...currentEntries, createConsoleEntry('system', 'Security run stopped.', 'output')]);
  };

  const handleSelectAllSecurityTests = (): void => {
    setSelectedSecurityTestIds(securityTests.map((test) => test.id));
  };

  const handleDeselectAllSecurityTests = (): void => {
    setSelectedSecurityTestIds([]);
  };

  const handleToggleSecurityTestSelection = (testId: string): void => {
    setSelectedSecurityTestIds((currentIds) =>
      currentIds.includes(testId) ? currentIds.filter((currentId) => currentId !== testId) : [...currentIds, testId],
    );
  };

  const handleSelectActiveSecurityTest = (testId: string): void => {
    setActiveSecurityTestId(testId);
    setIsCreatingSecurityTest(false);
  };

  const handleExportSecurityReport = (): void => {
    const sections = securityTests.map((test) => {
      const entry = securityRunEntries[test.id];
      const history = securityRunHistory[test.id] ?? [];
      const markers = (entry?.markers ?? [])
        .map((marker) => `<span style="display:inline-block;margin:0 8px 8px 0;padding:4px 10px;border-radius:999px;background:#eef2ff;color:#312e81;font-size:12px;">${marker.kind.toUpperCase()}: ${marker.message}</span>`)
        .join('');
      const historyItems = history
        .map(
          (record) => `<li style="margin-bottom:6px;"><strong>${record.status.toUpperCase()}</strong> — ${record.result} <span style="color:#6b7280;">(${new Date(record.completedAt).toLocaleString('en-GB')})</span></li>`,
        )
        .join('');

      return `
        <section style="margin:0 0 24px 0;padding:18px;border:1px solid #e5e7eb;border-radius:12px;">
          <h2 style="margin:0 0 8px 0;font-size:18px;color:#111827;">${test.name}</h2>
          <p style="margin:0 0 12px 0;color:#6b7280;"><strong>Category:</strong> ${test.category}</p>
          <p style="margin:0 0 8px 0;"><strong>Status:</strong> ${(entry?.status ?? 'pending').toUpperCase()}</p>
          <p style="margin:0 0 8px 0;"><strong>Result:</strong> ${entry?.result ?? 'Pending review'}</p>
          <p style="margin:0 0 12px 0;"><strong>Response:</strong> ${entry?.response ?? 'No response recorded yet.'}</p>
          <div style="margin:0 0 12px 0;"><strong>Markers:</strong><div style="margin-top:8px;">${markers || '<span style="color:#6b7280;">None</span>'}</div></div>
          <div style="margin:0 0 12px 0;"><strong>Recommendation:</strong> ${test.recommendation}</div>
          <div style="margin:0 0 12px 0;"><strong>Payload:</strong><pre style="white-space:pre-wrap;background:#111827;color:#f9fafb;padding:12px;border-radius:8px;overflow:hidden;">${test.content.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</pre></div>
          <div><strong>Recent History:</strong><ul style="margin:8px 0 0 18px;padding:0;">${historyItems || '<li style="color:#6b7280;">No previous runs recorded.</li>'}</ul></div>
        </section>
      `;
    });

    const reportContent = `
      <!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Axiom Security Report</title>
          <style>
            @page { size: A4; margin: 20mm; }
            body { font-family: Inter, Arial, sans-serif; color: #111827; }
            .header { margin-bottom: 24px; padding-bottom: 16px; border-bottom: 2px solid #e5e7eb; }
            .meta { color: #6b7280; font-size: 13px; display: grid; gap: 4px; }
          </style>
        </head>
        <body>
          <header class="header">
            <h1 style="margin:0 0 10px 0;">Axiom Security Report</h1>
            <div class="meta">
              <span><strong>Server:</strong> ${securitySettings.serverLabel}</span>
              <span><strong>Generated:</strong> ${new Date().toLocaleString('en-GB')}</span>
              <span><strong>Format:</strong> ${securitySettings.reportFormat.toUpperCase()}</span>
              <span><strong>Duration:</strong> ${securitySummary.durationMs}ms</span>
            </div>
          </header>
          ${sections.join('')}
        </body>
      </html>
    `;

    if (typeof window.axiomWindow.files.exportReport !== 'function') {
      setConsoleEntries((currentEntries) => [
        ...currentEntries,
        createConsoleEntry('error', 'Security export is unavailable until the desktop app reloads the updated preload bridge.', 'output'),
      ]);
      return;
    }

    void window.axiomWindow.files
      .exportReport({
        defaultName: `axiom-security-report-${Date.now()}.${securitySettings.reportFormat === 'pdf' ? 'pdf' : 'html'}`,
        content: reportContent,
      })
      .then((result) => {
        if (!result) {
          return;
        }

        setConsoleEntries((currentEntries) => [
          ...currentEntries,
          createConsoleEntry('success', `Exported security report to ${result.name}.`, 'output'),
        ]);
      });
  };

  const handleRerunFailedSecurityTests = (): void => {
    const failedTestIds = securityTests
      .filter((test) => securityRunEntries[test.id]?.status === 'fail')
      .map((test) => test.id);

    if (failedTestIds.length === 0) {
      setConsoleEntries((currentEntries) => [...currentEntries, createConsoleEntry('system', 'No failed security tests to rerun.', 'output')]);
      return;
    }

    setSelectedSecurityTestIds(failedTestIds);
    void runSecurityTests(failedTestIds);
  };

  const handleOpenSecurityCreator = (): void => {
    setEditingSecurityTestId(null);
    setSecurityDraft(defaultSecurityDraft);
    setIsCreatingSecurityTest(true);
    setActiveView('security');
  };

  const handleCloseSecurityCreator = (): void => {
    setEditingSecurityTestId(null);
    setSecurityDraft(defaultSecurityDraft);
    setIsCreatingSecurityTest(false);
  };

  const handleEditCustomSecurityTest = (testId: string): void => {
    const test = securityTests.find((item) => item.id === testId && item.isCustom);

    if (!test) {
      setConsoleEntries((currentEntries) => [...currentEntries, createConsoleEntry('error', 'Only custom security tests can be edited.', 'output')]);
      return;
    }

    setEditingSecurityTestId(test.id);
    setSecurityDraft({
      name: test.name,
      category: test.category,
      description: test.description,
      passConditionMode: test.passConditionMode ?? 'manual',
      passConditionValue: test.passConditionValue ?? '',
      failConditionValue: test.failConditionValue ?? '',
      content: test.content,
    });
    setActiveSecurityTestId(test.id);
    setSelectedSecurityCategory('Custom');
    setIsCreatingSecurityTest(true);
    setActiveView('security');
  };

  const handleDeleteCustomSecurityTest = (testId: string): void => {
    const test = securityTests.find((item) => item.id === testId && item.isCustom);

    if (!test) {
      setConsoleEntries((currentEntries) => [...currentEntries, createConsoleEntry('error', 'Only custom security tests can be deleted.', 'output')]);
      return;
    }

    setSecurityTests((currentTests) => currentTests.filter((item) => item.id !== testId));
    setSelectedSecurityTestIds((currentIds) => currentIds.filter((currentId) => currentId !== testId));
    setSecurityRunEntries((currentEntries) => {
      const nextEntries = { ...currentEntries };
      delete nextEntries[testId];
      return nextEntries;
    });

    if (activeSecurityTestId === testId) {
      const nextCustomTest = securityTests.find((item) => item.id !== testId && item.isCustom);
      const fallbackTest = builtinSecurityTests[0] ?? null;
      setActiveSecurityTestId(nextCustomTest?.id ?? fallbackTest?.id ?? null);
    }

    if (editingSecurityTestId === testId) {
      setEditingSecurityTestId(null);
      setSecurityDraft(defaultSecurityDraft);
      setIsCreatingSecurityTest(false);
    }

    setConsoleEntries((currentEntries) => [...currentEntries, createConsoleEntry('success', `Deleted custom security test ${test.name}.`, 'output')]);
  };

  const handleSaveCustomSecurityTest = (): void => {
    const normalizedName = securityDraft.name.trim() || `custom_test_${Date.now().toString().slice(-4)}.lua`;
    const nextTest: SecurityTestDefinition = {
      id: editingSecurityTestId ?? `custom-security-${Date.now()}`,
      name: normalizedName.endsWith('.lua') ? normalizedName : `${normalizedName}.lua`,
      category: securityDraft.category,
      description: securityDraft.description || 'Custom security workflow.',
      passCriteria:
        securityDraft.passConditionMode === 'console_contains' && securityDraft.passConditionValue
          ? `Console output contains: ${securityDraft.passConditionValue}`
          : securityDraft.passConditionMode === 'server_error'
            ? 'Server returns an explicit error.'
            : securityDraft.passConditionMode === 'no_response'
              ? 'No response / request ignored.'
              : 'Manual review marks the run as PASS.',
      failCriteria: 'Observed outcome does not match the configured pass condition.',
      recommendation: 'Review the server-side validation path for this custom test and tighten guards where needed.',
      content: securityDraft.content,
      isCustom: true,
      passConditionMode: securityDraft.passConditionMode,
      passConditionValue: securityDraft.passConditionValue,
      failConditionValue: securityDraft.failConditionValue,
    };

    setSecurityTests((currentTests) =>
      editingSecurityTestId
        ? currentTests.map((test) => (test.id === editingSecurityTestId ? nextTest : test))
        : [...currentTests, nextTest],
    );
    setSelectedSecurityCategory('Custom');
    setSelectedSecurityTestIds((currentIds) => (currentIds.includes(nextTest.id) ? currentIds : [...currentIds, nextTest.id]));
    setActiveSecurityTestId(nextTest.id);
    setSecurityDraft(defaultSecurityDraft);
    setEditingSecurityTestId(null);
    setIsCreatingSecurityTest(false);
    setConsoleEntries((currentEntries) => [
      ...currentEntries,
      createConsoleEntry('success', `${editingSecurityTestId ? 'Updated' : 'Saved'} custom security test ${nextTest.name}.`, 'output'),
    ]);
  };

  return (
    <div className="app-shell">
      <TitleBar />
      <TopBar
        connectionState={connectionState}
        activeView={activeView}
        onSwitchView={setActiveView}
        onCreateScript={handleCreateTab}
        onOpenFile={() => void handleOpenFile()}
        onOpenRecentFiles={() => setIsRecentFilesOpen(true)}
        onSaveFile={() => void handleSaveFile()}
        onExecute={() => void handleExecute()}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onToggleConnection={() => void handleRetryConnection()}
      />
      <div className="app-content">
        {connectionState === 'disconnected' ? (
          <div className="disconnect-banner">
            <span>⚠ Not connected to FiveM — start the Axiom bridge resource</span>
            <button className="ghost-button small" onClick={() => void handleRetryConnection()}>
              Retry
            </button>
          </div>
        ) : null}
        {activeView === 'editor' ? (
          <div className="workspace-grid" style={{ gridTemplateColumns: `${sidebarWidth}px 4px minmax(0, 1fr) 260px` }}>
            <ScriptLibrary
              scripts={scripts}
              selectedFolderId={selectedFolderId}
              activeScriptId={selectedTreeItem?.type === 'script' ? selectedTreeItem.id : null}
              collapsedFolderIds={collapsedFolderIds}
              searchQuery={scriptSearchQuery}
              hasClipboardItem={scriptClipboardItem !== null}
              onCreateFolder={() => openCreationModal('folder')}
              onCreateScript={() => openCreationModal('script')}
              onSelectFolder={handleSelectScriptTreeItem}
              onToggleFolderCollapse={handleToggleFolderCollapse}
              onOpenScript={handleOpenScript}
              onSearchQueryChange={setScriptSearchQuery}
              onCopyItem={handleCopyScriptTreeItem}
              onCutItem={handleCutScriptTreeItem}
              onPasteIntoFolder={handlePasteScriptTreeItem}
              onDeleteItem={handleDeleteScriptTreeItem}
              onRenameItem={handleStartRenameScriptTreeItem}
              onCreateFolderInTarget={(folderId: string | null) => openCreationModalForTarget('folder', folderId)}
              onCreateScriptInTarget={(folderId: string | null) => openCreationModalForTarget('script', folderId)}
            />
            <div className="pane-resizer vertical" onPointerDown={handleSidebarResizeStart} />
            <main className="editor-column" style={{ gridTemplateRows: `36px minmax(0, 1fr) 4px ${consoleHeight}px` }}>
              <TabsBar
                tabs={tabs}
                activeTabId={activeTabId}
                onCreateTab={() => openCreationModal('script')}
                onSelectTab={setActiveTabId}
                onCloseTab={handleCloseTab}
                onReorderTabs={handleReorderTabs}
              />
              <Editor
                tab={activeTab}
                settings={editorSettings}
                onChange={updateActiveTab}
                onCreateTab={() => openCreationModal('script')}
                onCursorChange={setEditorCursorPosition}
              />
              <div className="pane-resizer horizontal" onPointerDown={handleConsoleResizeStart} />
              <ConsoleLog entries={consoleEntries} onClear={handleClearConsole} />
            </main>
            <aside className="right-panel">
              <div className="right-panel-card">
                <span className="panel-kicker">Bridge</span>
                <h3>Connection</h3>
                <p>WebSocket endpoint: localhost:7777</p>
                <p>Auto-reconnect interval: 3s</p>
              </div>
            </aside>
          </div>
        ) : (
          <SecurityWorkspace
            tests={securityTests}
            selectedCategory={selectedSecurityCategory}
            searchQuery={securitySearchQuery}
            selectedTestIds={selectedSecurityTestIds}
            activeTestId={activeSecurityTestId}
            runEntries={securityRunEntries}
            runHistory={securityRunHistory}
            summary={securitySummary}
            settings={securitySettings}
            editorSettings={editorSettings}
            draft={securityDraft}
            isCreatingCustomTest={isCreatingSecurityTest}
            isRunning={isSecurityRunActive}
            onSelectCategory={setSelectedSecurityCategory}
            onSearchQueryChange={setSecuritySearchQuery}
            onToggleTestSelection={handleToggleSecurityTestSelection}
            onSelectAll={handleSelectAllSecurityTests}
            onDeselectAll={handleDeselectAllSecurityTests}
            onRunSelected={handleRunSelectedSecurityTests}
            onRunAll={handleRunAllSecurityTests}
            onStop={handleStopSecurityRun}
            onExportReport={handleExportSecurityReport}
            onRerunFailed={handleRerunFailedSecurityTests}
            onOpenCustomCreator={handleOpenSecurityCreator}
            onCloseCustomCreator={handleCloseSecurityCreator}
            onSelectActiveTest={handleSelectActiveSecurityTest}
            onDraftChange={setSecurityDraft}
            onSaveCustomTest={handleSaveCustomSecurityTest}
            onEditCustomTest={handleEditCustomSecurityTest}
            onDeleteCustomTest={handleDeleteCustomSecurityTest}
            editingTestId={editingSecurityTestId}
          />
        )}
      </div>
      <StatusBar activeTab={activeTab} cursorPosition={editorCursorPosition} />
      {creationMode ? (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeCreationModal();
            }
          }}
        >
          <div
            className="create-item-modal"
            onMouseDown={(event) => event.stopPropagation()}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="settings-header">
              <h2>{creationMode === 'folder' ? 'Create Folder' : 'Create Script'}</h2>
              <button className="icon-button" onClick={closeCreationModal}>
                ✕
              </button>
            </div>
            <div className="create-item-body">
              <label className="create-item-field">
                <span>Name</span>
                <input
                  autoFocus
                  type="text"
                  value={creationName}
                  onChange={(event) => setCreationName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      submitCreation();
                    }
                  }}
                />
              </label>
              <div className="create-item-meta">
                {creationTargetFolderId ? 'Item will be created in the selected folder.' : 'Item will be created at the root level.'}
              </div>
            </div>
            <div className="create-item-actions">
              <button className="ghost-button" onClick={closeCreationModal}>Cancel</button>
              <button className="execute-button" onClick={submitCreation}>Create</button>
            </div>
          </div>
        </div>
      ) : null}
      {isRecentFilesOpen ? (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setIsRecentFilesOpen(false);
            }
          }}
        >
          <div
            className="create-item-modal"
            onMouseDown={(event) => event.stopPropagation()}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="settings-header">
              <h2>Recent Files</h2>
              <button className="icon-button" onClick={() => setIsRecentFilesOpen(false)}>
                ✕
              </button>
            </div>
            <div className="recent-files-list">
              {recentFiles.length > 0 ? (
                recentFiles.map((file) => (
                  <button key={file.path} className="recent-file-item" onClick={() => void handleOpenRecentFile(file.path)}>
                    <span className="recent-file-name">{file.name}</span>
                    <span className="recent-file-path">{file.path}</span>
                  </button>
                ))
              ) : (
                <div className="create-item-meta">No recent files yet.</div>
              )}
            </div>
          </div>
        </div>
      ) : null}
      {pendingCloseTabId ? (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setPendingCloseTabId(null);
            }
          }}
        >
          <div className="create-item-modal" onMouseDown={(event) => event.stopPropagation()} onClick={(event) => event.stopPropagation()}>
            <div className="settings-header">
              <h2>Unsaved Changes</h2>
              <button className="icon-button" onClick={() => setPendingCloseTabId(null)}>✕</button>
            </div>
            <div className="create-item-body">
              <div className="create-item-meta">This tab has unsaved changes. Save before closing?</div>
            </div>
            <div className="create-item-actions">
              <button className="ghost-button" onClick={() => setPendingCloseTabId(null)}>Cancel</button>
              <button className="ghost-button" onClick={handleConfirmDiscardTab}>Discard</button>
              <button className="execute-button" onClick={() => void handleSaveAndCloseTab()}>Save &amp; Close</button>
            </div>
          </div>
        </div>
      ) : null}
      {renamingItemId ? (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeRenameModal();
            }
          }}
        >
          <div
            className="create-item-modal"
            onMouseDown={(event) => event.stopPropagation()}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="settings-header">
              <h2>Rename Item</h2>
              <button className="icon-button" onClick={closeRenameModal}>
                ✕
              </button>
            </div>
            <div className="create-item-body">
              <label className="create-item-field">
                <span>Name</span>
                <input
                  autoFocus
                  type="text"
                  value={renameValue}
                  onChange={(event) => setRenameValue(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      handleSubmitRenameScriptTreeItem();
                    }
                  }}
                />
              </label>
            </div>
            <div className="create-item-actions">
              <button className="ghost-button" onClick={closeRenameModal}>Cancel</button>
              <button className="execute-button" onClick={handleSubmitRenameScriptTreeItem}>Rename</button>
            </div>
          </div>
        </div>
      ) : null}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        editorSettings={editorSettings}
        onEditorSettingsChange={setEditorSettings}
        securitySettings={securitySettings}
        onSecuritySettingsChange={setSecuritySettings}
      />
    </div>
  );
};

export default App;
