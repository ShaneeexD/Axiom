import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useRef } from 'react';
import type { ScriptTab } from '../types';

interface TabsBarProps {
  tabs: ScriptTab[];
  activeTabId: string;
  onCreateTab: () => void;
  onSelectTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onReorderTabs: (draggedTabId: string, targetTabId: string) => void;
}

const TabsBar = ({ tabs, activeTabId, onCreateTab, onSelectTab, onCloseTab, onReorderTabs }: TabsBarProps): JSX.Element => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const draggingTabIdRef = useRef<string | null>(null);

  const scrollTabs = (direction: 'left' | 'right'): void => {
    scrollRef.current?.scrollBy({
      left: direction === 'left' ? -220 : 220,
      behavior: 'smooth',
    });
  };

  return (
    <div className="tabs-bar">
      <button className="tabs-scroll-button" onClick={() => scrollTabs('left')} aria-label="Scroll tabs left">
        <ChevronLeft size={16} aria-hidden="true" />
      </button>
      <div ref={scrollRef} className="tabs-scroll">
        <div className="tabs-track">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              className={`tab-button ${tab.id === activeTabId ? 'active' : ''}`}
              draggable
              onClick={() => onSelectTab(tab.id)}
              onDragStart={() => {
                draggingTabIdRef.current = tab.id;
              }}
              onDragOver={(event) => {
                event.preventDefault();
              }}
              onDrop={() => {
                if (draggingTabIdRef.current && draggingTabIdRef.current !== tab.id) {
                  onReorderTabs(draggingTabIdRef.current, tab.id);
                }
                draggingTabIdRef.current = null;
              }}
              onDragEnd={() => {
                draggingTabIdRef.current = null;
              }}
            >
              <span>{tab.name}</span>
              <span className="tab-close" onClick={(event) => {
                event.stopPropagation();
                onCloseTab(tab.id);
              }}>
                ×
              </span>
            </button>
          ))}
        </div>
      </div>
      <button className="tabs-scroll-button" onClick={() => scrollTabs('right')} aria-label="Scroll tabs right">
        <ChevronRight size={16} aria-hidden="true" />
      </button>
      <button className="tab-add-button" onClick={onCreateTab}>
        +
      </button>
    </div>
  );
};

export default TabsBar;
