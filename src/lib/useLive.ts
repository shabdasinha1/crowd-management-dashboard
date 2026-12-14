import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { API_URL, getToken } from './api';

export interface Alert {
  id: number;
  siteId?: string;
  zoneName?: string;
  actionType?: string;
  personName?: string;
  severity?: string;
  receivedAt: number;
}

/** Subscribes to the `alert` and `live_occupancy` events for one site. */
export function useLive(siteId: string | undefined) {
  const [connected, setConnected] = useState(false);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [zones, setZones] = useState<Record<string, number>>({});

  useEffect(() => {
    setZones({});
    setAlerts([]);
    if (!siteId) return;

    let nextId = 0;
    const socket = io(API_URL, { transports: ['websocket'], auth: { token: getToken() } });

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('alert', (e: any) => {
      if (e?.siteId && e.siteId !== siteId) return;
      const alert: Alert = {
        ...e,
        actionType: e?.actionType ?? e?.action ?? e?.eventType,
        id: nextId++,
        receivedAt: Date.now(),
      };
      setAlerts((list) => [alert, ...list].slice(0, 50));
    });

    socket.on('live_occupancy', (e: any) => {
      if (e?.siteId && e.siteId !== siteId) return;
      const count = e?.occupancy ?? e?.siteOccupancy ?? e?.count;
      if (typeof count !== 'number') return;
      setZones((z) => ({ ...z, [e?.zoneId ?? 'site']: count }));
    });

    return () => {
      socket.disconnect();
      setConnected(false);
    };
  }, [siteId]);

  // Prefer a site-wide figure, otherwise add up the zones heard from so far.
  const values = Object.values(zones);
  const occupancy = zones.site ?? (values.length ? values.reduce((a, b) => a + b, 0) : undefined);

  return { connected, alerts, occupancy };
}
