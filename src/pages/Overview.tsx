import { useOutletContext } from 'react-router-dom';
import {
  Area, AreaChart, CartesianGrid, Cell, Legend, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import type { DashboardContext } from '../components/Layout';
import { api } from '../lib/api';
import { change, demographicSeries, occupancySeries } from '../lib/normalize';
import { clock, dayRange, duration, shiftDay } from '../lib/time';
import { useAsync } from '../lib/useAsync';

const MALE = '#4f9d9f';
const FEMALE = '#a8dcdc';

interface MetricProps {
  title: string;
  value?: string;
  delta: number | null;
  comparing: boolean;
  error?: string;
}

function trend(delta: number | null, comparing: boolean) {
  if (delta == null) return comparing ? 'Comparing with yesterday…' : 'No comparison data';
  return `${delta < 0 ? '↘' : '↗'} ${Math.abs(delta)}% ${delta < 0 ? 'Less' : 'More'} than yesterday`;
}

function Metric({ title, value, delta, comparing, error }: MetricProps) {
  return (
    <div className="card metric">
      <h3>{title}</h3>
      <b>{value ?? (error ? '—' : '…')}</b>
      {error && !value ? (
        <small className="error">{error}</small>
      ) : (
        <small className={delta == null ? 'muted' : delta < 0 ? 'down' : 'up'}>{trend(delta, comparing)}</small>
      )}
    </div>
  );
}

interface StatusProps {
  loading: boolean;
  error?: string;
  empty: boolean;
  retry: () => void;
}

function Status({ loading, error, empty, retry }: StatusProps) {
  if (error) {
    return (
      <p className="error" role="alert">
        {error} <button className="link" onClick={retry}>Retry</button>
      </p>
    );
  }
  if (loading) return <p className="state">Loading…</p>;
  return empty ? <p className="state">No data for this day.</p> : null;
}

export default function Overview() {
  const { site, day, isToday, liveOccupancy, alerts } = useOutletContext<DashboardContext>();
  const tz = site.timezone;

  // Totals and charts have no socket event, so poll them while viewing today.
  const poll = isToday ? 30_000 : undefined;

  const range = () => ({ siteId: site.siteId, ...dayRange(day, tz) });
  // Compare today with yesterday up to the same time of day.
  const previous = () => {
    const now = isToday ? Date.now() - 86_400_000 : Date.now();
    return { siteId: site.siteId, ...dayRange(shiftDay(day, -1), tz, now) };
  };
  const key = `${site.siteId}|${day}`;

  const footfall = useAsync(`f|${key}`, (s) => api.footfall(range(), s), poll);
  const dwell = useAsync(`d|${key}`, (s) => api.dwell(range(), s), poll);
  const occupancy = useAsync(`o|${key}`, (s) => api.occupancy(range(), s).then(occupancySeries), poll);
  const demographics = useAsync(`g|${key}`, (s) => api.demographics(range(), s).then(demographicSeries), poll);
  const prevFootfall = useAsync(`pf|${key}`, (s) => api.footfall(previous(), s), poll);
  const prevDwell = useAsync(`pd|${key}`, (s) => api.dwell(previous(), s), poll);
  const prevOccupancy = useAsync(`po|${key}`, (s) => api.occupancy(previous(), s).then(occupancySeries), poll);

  const latest = occupancy.data?.at(-1)?.occupancy;
  const current = isToday ? liveOccupancy ?? latest : latest;
  const male = demographics.data?.reduce((n, r) => n + r.male, 0) ?? 0;
  const female = demographics.data?.reduce((n, r) => n + r.female, 0) ?? 0;
  const malePct = male + female ? Math.round((male / (male + female)) * 100) : 0;
  const label = (t: number | string) => (typeof t === 'number' ? clock(t, tz) : t);
  const lastTime = occupancy.data?.at(-1)?.time;

  return (
    <>
      <h3 className="section">Occupancy</h3>
      <div className="metrics">
        <Metric
          title={isToday ? 'Live Occupancy' : 'Closing Occupancy'}
          value={current?.toLocaleString()}
          delta={change(current, prevOccupancy.data?.at(-1)?.occupancy)}
          comparing={prevOccupancy.loading}
          error={occupancy.error}
        />
        <Metric
          title={isToday ? "Today's Footfall" : 'Footfall'}
          value={footfall.data?.footfall.toLocaleString()}
          delta={change(footfall.data?.footfall, prevFootfall.data?.footfall)}
          comparing={prevFootfall.loading}
          error={footfall.error}
        />
        <Metric
          title="Avg Dwell Time"
          value={dwell.data && duration(dwell.data.avgDwellMinutes)}
          delta={change(dwell.data?.avgDwellMinutes, prevDwell.data?.avgDwellMinutes)}
          comparing={prevDwell.loading}
          error={dwell.error}
        />
      </div>

      <div className="card">
        <h3>Overall Occupancy</h3>
        <Status {...occupancy} empty={!occupancy.data?.length} />
        {!!occupancy.data?.length && (
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={occupancy.data} margin={{ top: 10, right: 10 }}>
              <CartesianGrid strokeDasharray="4 4" stroke="#eee" />
              <XAxis dataKey="time" tickFormatter={label} fontSize={12} />
              <YAxis fontSize={12} />
              <Tooltip labelFormatter={(t) => label(t as number)} />
              <Area dataKey="occupancy" name="Occupancy" stroke={MALE} fill={FEMALE} fillOpacity={0.25} isAnimationActive={false} />
              {isToday && lastTime !== undefined && <ReferenceLine x={lastTime} stroke="#b42318" strokeDasharray="3 3" label={{ value: 'LIVE', position: 'insideTopRight', fill: '#b42318', fontSize: 11 }} />}
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      <h3 className="section">Demographics</h3>
      <div className="demographics">
        <div className="card">
          <h3>Chart of Demographics</h3>
          <Status {...demographics} empty={!male && !female} />
          {(male > 0 || female > 0) && (
            <>
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <text x="50%" y="46%" textAnchor="middle" fontSize={12} fill="#777">Total Crowd</text>
                  <text x="50%" y="56%" textAnchor="middle" fontSize={14} fontWeight={600}>100%</text>
                  <Pie
                    data={[{ name: 'Male', value: male }, { name: 'Female', value: female }]}
                    dataKey="value"
                    innerRadius={60}
                    outerRadius={85}
                    paddingAngle={4}
                    isAnimationActive={false}
                  >
                    <Cell fill={MALE} />
                    <Cell fill={FEMALE} />
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <p>
                <span style={{ color: MALE }}>●</span> {malePct}% Males
                <br />
                <span style={{ color: FEMALE }}>●</span> {100 - malePct}% Females
              </p>
            </>
          )}
        </div>
        <div className="card">
          <h3>Demographics Analysis</h3>
          <Status {...demographics} empty={!demographics.data?.length} />
          {!!demographics.data?.length && (
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={demographics.data} margin={{ top: 10, right: 10 }}>
                <CartesianGrid strokeDasharray="4 4" stroke="#eee" />
                <XAxis dataKey="time" tickFormatter={label} fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip labelFormatter={(t) => label(t as number)} />
                <Legend verticalAlign="top" align="right" iconType="circle" iconSize={8} />
                <Area dataKey="male" name="Male" stroke={MALE} fill={MALE} fillOpacity={0.12} isAnimationActive={false} />
                <Area dataKey="female" name="Female" stroke={FEMALE} fill={FEMALE} fillOpacity={0.15} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {alerts.length > 0 && (
        <p className="toast" role="status" key={alerts[0].id}>
          {alerts[0].severity?.toUpperCase()} · {alerts[0].personName ?? 'Visitor'} {alerts[0].actionType} {alerts[0].zoneName}
        </p>
      )}
    </>
  );
}
