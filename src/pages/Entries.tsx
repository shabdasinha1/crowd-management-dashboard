import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import type { DashboardContext } from '../components/Layout';
import { api } from '../lib/api';
import { clock, dayRange, duration } from '../lib/time';
import { useAsync } from '../lib/useAsync';

const PAGE_SIZE = 11;

// First, last and the neighbours of the current page. 0 marks a gap.
function pageList(current: number, total: number): number[] {
  const wanted = [...new Set([1, current - 1, current, current + 1, total])]
    .filter((p) => p >= 1 && p <= total)
    .sort((a, b) => a - b);
  return wanted.flatMap((p, i) => (i && p - wanted[i - 1] > 1 ? [0, p] : [p]));
}

export default function Entries() {
  const { site, day } = useOutletContext<DashboardContext>();
  // Changing the site or date sends you back to page 1.
  const filter = `${site.siteId}|${day}`;
  const [paging, setPaging] = useState({ filter, page: 1 });
  const page = paging.filter === filter ? paging.page : 1;
  const setPage = (p: number) => setPaging({ filter, page: p });

  const { data, error, loading, retry } = useAsync(`${filter}|${page}`, (s) =>
    api.entries({ siteId: site.siteId, ...dayRange(day, site.timezone), pageNumber: page, pageSize: PAGE_SIZE }, s));

  return (
    <>
      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Sex</th>
              <th>Entry</th>
              <th>Exit</th>
              <th>Dwell Time</th>
            </tr>
          </thead>
          <tbody>
            {data?.records.map((r) => (
              <tr key={`${r.personId}-${r.entryUtc}`}>
                <td>{r.personName}</td>
                <td>{r.gender ? r.gender[0].toUpperCase() + r.gender.slice(1) : '--'}</td>
                <td>{clock(r.entryUtc, site.timezone)}</td>
                <td>{clock(r.exitUtc, site.timezone)}</td>
                <td>{duration(r.dwellMinutes)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {loading && <p className="state">Loading…</p>}
        {error && (
          <p className="error" role="alert">
            {error} <button className="link" onClick={retry}>Retry</button>
          </p>
        )}
        {data && !data.records.length && <p className="state">No entries for this day.</p>}
      </div>

      {data && data.totalPages > 1 && (
        <nav className="pager" aria-label="Pagination">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Previous page">‹</button>
          {pageList(page, data.totalPages).map((p, i) =>
            p ? (
              <button key={p} aria-current={p === page ? 'page' : undefined} onClick={() => setPage(p)}>{p}</button>
            ) : (
              <span key={`gap${i}`}>…</span>
            ))}
          <button disabled={page >= data.totalPages} onClick={() => setPage(page + 1)} aria-label="Next page">›</button>
        </nav>
      )}
    </>
  );
}
