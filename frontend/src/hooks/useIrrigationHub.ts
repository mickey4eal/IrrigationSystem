import { useEffect, useRef, useState } from 'react';
import * as signalR from '@microsoft/signalr';
import { SensorReading, Alert } from '../types';
import { fetchAlerts } from '../api';
import { getToken } from '../auth';
import { API_BASE } from '../config';

export function useIrrigationHub() {
  const [readings, setReadings] = useState<SensorReading[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [connected, setConnected] = useState(false);
  const connectionRef = useRef<signalR.HubConnection | null>(null);

  useEffect(() => {
    // Seed with recent alert history.
    fetchAlerts().then(setAlerts).catch(console.error);

    const connection = new signalR.HubConnectionBuilder()
      .withUrl(`${API_BASE}/hubs/irrigation`, {
        accessTokenFactory: () => getToken() ?? '',
      })
      .withAutomaticReconnect()
      .build();

    connection.on('OnSensorReading', (incoming: SensorReading[]) => {
      setReadings(incoming);
    });

    connection.on('OnAlert', (alert: Alert) => {
      setAlerts(prev => [alert, ...prev].slice(0, 50));
    });

    connection.start()
      .then(() => setConnected(true))
      .catch(err => console.error('SignalR connection error:', err));

    connection.onreconnected(() => setConnected(true));
    connection.onclose(() => setConnected(false));

    connectionRef.current = connection;

    return () => { connection.stop(); };
  }, []);

  function acknowledge(id: number) {
    setAlerts(prev => prev.map(a => a.id === id ? { ...a, acknowledgedAt: new Date().toISOString() } : a));
  }

  return { readings, alerts, connected, acknowledge };
}
