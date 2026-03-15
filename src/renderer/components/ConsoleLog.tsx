import { useEffect, useMemo, useRef, useState } from 'react';
import type { ConsoleEntry } from '../types';

interface ConsoleLogProps {
  entries: ConsoleEntry[];
  onClear: (channel: ConsoleEntry['channel']) => void;
}

const ConsoleLog = ({ entries, onClear }: ConsoleLogProps): JSX.Element => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [activeChannel, setActiveChannel] = useState<ConsoleEntry['channel']>('console');

  const filteredEntries = useMemo(
    () => entries.filter((entry) => entry.channel === activeChannel),
    [activeChannel, entries],
  );

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [filteredEntries]);

  return (
    <section className="console-panel">
      <div className="console-header">
        <div className="console-tabs">
          <button className={`console-tab ${activeChannel === 'console' ? 'active' : ''}`} onClick={() => setActiveChannel('console')}>Console</button>
          <button className={`console-tab ${activeChannel === 'output' ? 'active' : ''}`} onClick={() => setActiveChannel('output')}>Output</button>
        </div>
        <button className="ghost-button small" onClick={() => onClear(activeChannel)}>
          🗑 Clear
        </button>
      </div>
      <div className="console-entries" ref={containerRef}>
        {filteredEntries.map((entry) => (
          <div key={entry.id} className={`console-entry ${entry.type}`}>
            <span className="console-timestamp">[{entry.timestamp}]</span>
            <span className="console-message">{entry.message}</span>
          </div>
        ))}
      </div>
    </section>
  );
};

export default ConsoleLog;
