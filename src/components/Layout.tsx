import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { api, Site } from '../lib/api';
import { clock, dayIn } from '../lib/time';
import { useAsync } from '../lib/useAsync';
import { Alert, useLive } from '../lib/useLive';

export interface DashboardContext {
  site: Site;
  day: string;
  isToday: boolean;
  liveOccupancy?: number;
  alerts: Alert[];
}

export default function Layout({ onLogout }: { onLogout: () => void }) {
  const sites = useAsync('sites', api.sites);
  const [siteId, setSiteId] = useState('');
  const [picked, setPicked] = useState(''); // empty means today at the site
  const [menu, setMenu] = useState(false);
  const [panel, setPanel] = useState(false);
  const [seen, setSeen] = useState(0);

  const site = sites.data?.find((s) => s.siteId === siteId) ?? sites.data?.[0];
  const live = useLive(site?.siteId);
  const today = site ? dayIn(site.timezone) : '';
  const day = picked || today;
  const unread = live.alerts.length > 0 && live.alerts[0].receivedAt > seen;

  return (
    <div className={menu ? 'shell menu-open' : 'shell'}>
      <aside onClick={() => setMenu(false)}>
        <div className="brand">kloudspot</div>
        <nav>
          <NavLink to="/" end>Overview</NavLink>
          <NavLink to="/entries">Crowd Entries</NavLink>
        </nav>
        <button className="logout" onClick={onLogout}>⏻ Logout</button>
      </aside>

      <header>
        <button className="burger" onClick={() => setMenu(!menu)} aria-label="Toggle navigation">☰</button>
        <strong>Crowd Solutions</strong>
        <select aria-label="Site" value={site?.siteId ?? ''} onChange={(e) => setSiteId(e.target.value)}>
          {sites.data?.map((s) => <option key={s.siteId} value={s.siteId}>{s.name}</option>)}
        </select>
        <span className={live.connected ? 'status on' : 'status'}>{live.connected ? 'Live' : 'Offline'}</span>
        <button
          className="bell"
          aria-label={unread ? 'Alerts, unread' : 'Alerts'}
          aria-expanded={panel}
          onClick={() => {
            setPanel(!panel);
            setSeen(Date.now());
          }}
        >
          🔔{unread && <i />}
        </button>
        {panel && site && (
          <div className="alerts" role="log">
            {!live.alerts.length && <p className="state">No alerts yet.</p>}
            {live.alerts.map((a) => (
              <div key={a.id} className={`alert ${a.severity?.toLowerCase() ?? ''}`}>
                <b>{a.personName ?? 'Visitor'}</b> {a.actionType} {a.zoneName && `· ${a.zoneName}`}
                <small>{a.severity} · {clock(a.receivedAt, site.timezone)}</small>
              </div>
            ))}
          </div>
        )}
      </header>

      <main className="content">
        <div className="page-head">
          <h2>Overview</h2>
          <input
            type="date"
            aria-label="Date"
            value={day}
            max={today}
            onChange={(e) => setPicked(e.target.value === today ? '' : e.target.value)}
          />
        </div>
        {sites.error && <p className="error" role="alert">{sites.error}</p>}
        {sites.loading && <p className="state">Loading sites…</p>}
        {sites.data && !site && <p className="state">No sites available.</p>}
        {site && (
          <Outlet
            context={{ site, day, isToday: day === today, liveOccupancy: live.occupancy, alerts: live.alerts } satisfies DashboardContext}
          />
        )}
      </main>
    </div>
  );
}
