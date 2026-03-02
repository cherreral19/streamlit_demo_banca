import { useState } from 'react';
import type { TableData } from '../types';

const PAGE = 6;

export function DataTable({ table }: { table: TableData }) {
  const [page, setPage] = useState(0);
  const total = table.records.length;
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const slice = table.records.slice(page * PAGE, (page + 1) * PAGE);

  return (
    <div className="table-card">
      <div className="tbl-scroll">
        <table className="tbl">
          <thead>
            <tr>
              {table.columns.map((col) => (
                <th key={col}>{col}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slice.map((row, i) => (
              <tr key={i}>
                {table.columns.map((col) => (
                  <td key={col}>
                    {row[col] == null ? '—' : String(row[col])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <div className="tbl-pagination">
          <button
            className="pg-btn"
            onClick={() => setPage((p) => p - 1)}
            disabled={page === 0}
          >
            ◀
          </button>
          <span>
            {page + 1} / {pages} &nbsp;·&nbsp; {total} registros
          </span>
          <button
            className="pg-btn"
            onClick={() => setPage((p) => p + 1)}
            disabled={page >= pages - 1}
          >
            ▶
          </button>
        </div>
      )}
    </div>
  );
}
