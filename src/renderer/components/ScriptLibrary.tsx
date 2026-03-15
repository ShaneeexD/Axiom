import { ChevronDown, ChevronRight, Copy, FilePenLine, FilePlus2, FileText, FolderOpen, FolderPlus, Scissors, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ScriptTreeItem } from '../types';

type ContextMenuTarget =
  | { kind: 'root'; folderId: null; x: number; y: number }
  | { kind: 'folder'; item: ScriptTreeItem; folderId: string; x: number; y: number }
  | { kind: 'script'; item: ScriptTreeItem; parentFolderId: string | null; x: number; y: number };

interface ScriptLibraryProps {
  scripts: ScriptTreeItem[];
  selectedFolderId: string | null;
  activeScriptId: string | null;
  collapsedFolderIds: string[];
  searchQuery: string;
  hasClipboardItem: boolean;
  onCreateFolder: () => void;
  onCreateScript: () => void;
  onSelectFolder: (folderId: string | null) => void;
  onToggleFolderCollapse: (folderId: string) => void;
  onOpenScript: (script: ScriptTreeItem) => void;
  onSearchQueryChange: (value: string) => void;
  onCopyItem: (item: ScriptTreeItem) => void;
  onCutItem: (item: ScriptTreeItem) => void;
  onPasteIntoFolder: (folderId: string | null) => void;
  onDeleteItem: (itemId: string) => void;
  onRenameItem: (itemId: string) => void;
  onCreateFolderInTarget: (folderId: string | null) => void;
  onCreateScriptInTarget: (folderId: string | null) => void;
}

const renderItem = (
  item: ScriptTreeItem,
  selectedFolderId: string | null,
  activeScriptId: string | null,
  collapsedFolderIds: Set<string>,
  onToggleFolderCollapse: (folderId: string) => void,
  onOpenContextMenu: (target: ContextMenuTarget) => void,
  onSelectFolder: (folderId: string | null) => void,
  onOpenScript: (script: ScriptTreeItem) => void,
  parentFolderId: string | null,
): JSX.Element => {
  if (item.type === 'folder') {
    const isCollapsed = collapsedFolderIds.has(item.id);

    return (
      <div key={item.id} className="script-tree-node">
        <button
          className={`script-tree-item folder ${selectedFolderId === item.id ? 'selected' : ''}`}
          onClick={() => onSelectFolder(item.id)}
          onContextMenu={(event) => {
            event.preventDefault();
            onOpenContextMenu({
              kind: 'folder',
              item,
              folderId: item.id,
              x: event.clientX,
              y: event.clientY,
            });
          }}
        >
          <span className="script-tree-item-content">
            <span
              className="script-tree-item-toggle"
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                onToggleFolderCollapse(item.id);
              }}
            >
              {isCollapsed ? <ChevronRight className="tree-item-toggle-icon" aria-hidden="true" /> : <ChevronDown className="tree-item-toggle-icon" aria-hidden="true" />}
            </span>
            <FolderOpen className="tree-item-icon folder" aria-hidden="true" />
            <span className="script-tree-item-label">{item.name}</span>
          </span>
        </button>
        {!isCollapsed ? (
          <div className="script-tree-children">
            {item.children?.map((child) => renderItem(child, selectedFolderId, activeScriptId, collapsedFolderIds, onToggleFolderCollapse, onOpenContextMenu, onSelectFolder, onOpenScript, item.id))}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div key={item.id} className="script-tree-node">
      <button
        className={`script-tree-item script ${activeScriptId === item.id ? 'selected' : ''}`}
        onClick={() => onOpenScript(item)}
        onContextMenu={(event) => {
          event.preventDefault();
          onOpenContextMenu({
            kind: 'script',
            item,
            parentFolderId,
            x: event.clientX,
            y: event.clientY,
          });
        }}
      >
        <span className="script-tree-item-content">
          <FileText className="tree-item-icon file" aria-hidden="true" />
          <span className="script-tree-item-label">{item.name}</span>
        </span>
      </button>
    </div>
  );
};

const countScripts = (items: ScriptTreeItem[]): number =>
  items.reduce((count, item) => count + (item.type === 'script' ? 1 : countScripts(item.children ?? [])), 0);

const filterTreeItems = (items: ScriptTreeItem[], query: string): ScriptTreeItem[] => {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) {
    return items;
  }

  return items.flatMap((item) => {
    if (item.type === 'script') {
      return item.name.toLowerCase().includes(normalizedQuery) || item.content?.toLowerCase().includes(normalizedQuery)
        ? [item]
        : [];
    }

    const filteredChildren = filterTreeItems(item.children ?? [], normalizedQuery);
    if (item.name.toLowerCase().includes(normalizedQuery) || filteredChildren.length > 0) {
      return [{ ...item, children: filteredChildren }];
    }

    return [];
  });
};

const ScriptLibrary = ({
  scripts,
  selectedFolderId,
  activeScriptId,
  collapsedFolderIds,
  searchQuery,
  hasClipboardItem,
  onCreateFolder,
  onCreateScript,
  onSelectFolder,
  onToggleFolderCollapse,
  onOpenScript,
  onSearchQueryChange,
  onCopyItem,
  onCutItem,
  onPasteIntoFolder,
  onDeleteItem,
  onRenameItem,
  onCreateFolderInTarget,
  onCreateScriptInTarget,
}: ScriptLibraryProps): JSX.Element => {
  const [contextMenu, setContextMenu] = useState<ContextMenuTarget | null>(null);
  const sidebarRef = useRef<HTMLElement | null>(null);
  const visibleScripts = filterTreeItems(scripts, searchQuery);

  useEffect(() => {
    if (!contextMenu) {
      return;
    }

    const handleWindowPointerDown = (): void => {
      setContextMenu(null);
    };

    window.addEventListener('pointerdown', handleWindowPointerDown);
    window.addEventListener('scroll', handleWindowPointerDown, true);

    return () => {
      window.removeEventListener('pointerdown', handleWindowPointerDown);
      window.removeEventListener('scroll', handleWindowPointerDown, true);
    };
  }, [contextMenu]);

  const openContextMenu = (target: ContextMenuTarget): void => {
    setContextMenu(target);
  };

  const getMenuPosition = (): { left: number; top: number } => {
    if (!contextMenu || !sidebarRef.current) {
      return { left: 0, top: 0 };
    }

    const bounds = sidebarRef.current.getBoundingClientRect();
    return {
      left: contextMenu.x - bounds.left,
      top: contextMenu.y - bounds.top,
    };
  };

  return (
    <aside
      ref={sidebarRef}
      className="sidebar"
      onContextMenu={(event) => {
        if (event.target === event.currentTarget) {
          event.preventDefault();
          openContextMenu({ kind: 'root', folderId: null, x: event.clientX, y: event.clientY });
        }
      }}
    >
      <div className="sidebar-header">
        <div className="sidebar-header-copy">
          <span className="panel-kicker">Scripts</span>
        </div>
        <div className="sidebar-header-actions">
          <button className="icon-button small sidebar-add-button" onClick={onCreateFolder} aria-label="Create folder">
            <FolderPlus className="sidebar-action-icon" aria-hidden="true" />
          </button>
          <button className="icon-button small sidebar-add-button" onClick={onCreateScript} aria-label="Create script">
            <FilePlus2 className="sidebar-action-icon" aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="sidebar-toolbar">
        <button
          className={`sidebar-toolbar-button ${selectedFolderId === null ? 'active' : ''}`}
          onClick={() => onSelectFolder(null)}
          onContextMenu={(event) => {
            event.preventDefault();
            openContextMenu({ kind: 'root', folderId: null, x: event.clientX, y: event.clientY });
          }}
        >
          Root
        </button>
        <span className="sidebar-toolbar-meta">{selectedFolderId ? 'Target: folder' : 'Target: root'}</span>
      </div>
      <div className="sidebar-search">
        <input
          type="text"
          value={searchQuery}
          onChange={(event) => onSearchQueryChange(event.target.value)}
          placeholder="Search scripts..."
        />
      </div>
      <div className="sidebar-tree">{visibleScripts.map((script) => renderItem(script, selectedFolderId, activeScriptId, new Set(collapsedFolderIds), onToggleFolderCollapse, openContextMenu, onSelectFolder, onOpenScript, null))}</div>
      <div className="sidebar-footer">{countScripts(scripts)} scripts</div>
      {contextMenu ? (
        <div
          className="script-context-menu"
          style={getMenuPosition()}
          onPointerDown={(event) => event.stopPropagation()}
        >
          {contextMenu.kind !== 'root' ? (
            <button
              className="script-context-menu-item"
              onClick={() => {
                onCopyItem(contextMenu.item);
                setContextMenu(null);
              }}
            >
              <Copy size={15} aria-hidden="true" />
              <span>Copy</span>
            </button>
          ) : null}
          {contextMenu.kind !== 'root' ? (
            <button
              className="script-context-menu-item"
              onClick={() => {
                onCutItem(contextMenu.item);
                setContextMenu(null);
              }}
            >
              <Scissors size={15} aria-hidden="true" />
              <span>Cut</span>
            </button>
          ) : null}
          {contextMenu.kind !== 'script' ? (
            <button
              className="script-context-menu-item"
              onClick={() => {
                onCreateScriptInTarget(contextMenu.folderId);
                setContextMenu(null);
              }}
            >
              <FilePlus2 size={15} aria-hidden="true" />
              <span>New File</span>
            </button>
          ) : null}
          {contextMenu.kind !== 'script' ? (
            <button
              className="script-context-menu-item"
              onClick={() => {
                onCreateFolderInTarget(contextMenu.folderId);
                setContextMenu(null);
              }}
            >
              <FolderPlus size={15} aria-hidden="true" />
              <span>New Folder</span>
            </button>
          ) : null}
          {contextMenu.kind !== 'script' ? (
            <button
              className="script-context-menu-item"
              onClick={() => {
                onPasteIntoFolder(contextMenu.folderId);
                setContextMenu(null);
              }}
              disabled={!hasClipboardItem}
            >
              <FilePlus2 size={15} aria-hidden="true" />
              <span>Paste</span>
            </button>
          ) : null}
          {contextMenu.kind !== 'root' ? (
            <button
              className="script-context-menu-item"
              onClick={() => {
                onRenameItem(contextMenu.item.id);
                setContextMenu(null);
              }}
            >
              <FilePenLine size={15} aria-hidden="true" />
              <span>Rename</span>
            </button>
          ) : null}
          {contextMenu.kind !== 'root' ? (
            <button
              className="script-context-menu-item danger"
              onClick={() => {
                onDeleteItem(contextMenu.item.id);
                setContextMenu(null);
              }}
            >
              <Trash2 size={15} aria-hidden="true" />
              <span>Delete</span>
            </button>
          ) : null}
        </div>
      ) : null}
    </aside>
  );
};

export default ScriptLibrary;
