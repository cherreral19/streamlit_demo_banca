import { useState } from 'react';
import type { Message, TableData } from '../types';
import { D3Chart } from './D3Chart';
import { DataTable } from './DataTable';

interface Props {
  message: Message;
  onGenerateChart: (messageId: string, table: TableData) => Promise<void>;
}

export function MessageBubble({ message, onGenerateChart }: Props) {
  const isUser = message.role === 'user';
  const [generating, setGenerating] = useState(false);

  const showButton =
    !isUser &&
    message.table != null &&
    message.table.records.length > 0 &&
    message.chart == null;

  async function handleGenerateChart() {
    if (!message.table) return;
    setGenerating(true);
    try {
      await onGenerateChart(message.id, message.table);
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className={`msg-row ${isUser ? 'user' : ''}`}>
      {!isUser && <div className="msg-avatar">🏦</div>}

      <div className="msg-body">
        <div className={`bubble ${isUser ? 'user' : 'bot'}`}>
          {message.content}
        </div>

        {message.chart && <D3Chart chart={message.chart} />}

        {message.table && message.table.records.length > 0 && (
          <DataTable table={message.table} />
        )}

        {showButton && (
          <button
            className="btn-generate-chart"
            onClick={handleGenerateChart}
            disabled={generating}
          >
            {generating ? (
              <>
                <span className="btn-spinner" />
                Generando…
              </>
            ) : (
              <>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                </svg>
                Generar gráfica
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
