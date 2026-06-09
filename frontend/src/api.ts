import { Zone, SensorReading, Sensor, SensorType, Alert, Schedule, RecurrenceType } from './types';

const BASE = 'http://127.0.0.1:5278';

export async function fetchZones(): Promise<Zone[]> {
  const res = await fetch(`${BASE}/zones`);
  if (!res.ok) throw new Error('Failed to fetch zones');
  return res.json();
}

export async function fetchZone(id: number): Promise<Zone> {
  const res = await fetch(`${BASE}/zones/${id}`);
  if (!res.ok) throw new Error('Failed to fetch zone');
  return res.json();
}

export async function fetchReadings(id: number, from: Date, to: Date): Promise<SensorReading[]> {
  const params = new URLSearchParams({ from: from.toISOString(), to: to.toISOString() });
  const res = await fetch(`${BASE}/zones/${id}/readings?${params}`);
  if (!res.ok) throw new Error('Failed to fetch readings');
  return res.json();
}

export async function activateZone(id: number): Promise<Zone> {
  const res = await fetch(`${BASE}/zones/${id}/activate`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to activate zone');
  return res.json();
}

export async function deactivateZone(id: number): Promise<Zone> {
  const res = await fetch(`${BASE}/zones/${id}/deactivate`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to deactivate zone');
  return res.json();
}

export async function updateZone(id: number, body: { name: string; description?: string | null }): Promise<Zone> {
  const res = await fetch(`${BASE}/zones/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error('Failed to update zone');
  return res.json();
}

export async function fetchSensors(zoneId: number): Promise<Sensor[]> {
  const res = await fetch(`${BASE}/sensors?zoneId=${zoneId}`);
  if (!res.ok) throw new Error('Failed to fetch sensors');
  return res.json();
}

export interface SensorPayload {
  name: string;
  type: SensorType;
  zoneId: number;
  alertThresholdMin?: number | null;
  alertThresholdMax?: number | null;
}

export async function createSensor(body: SensorPayload): Promise<Sensor> {
  const res = await fetch(`${BASE}/sensors`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error('Failed to create sensor');
  return res.json();
}

export async function updateSensor(id: number, body: SensorPayload): Promise<Sensor> {
  const res = await fetch(`${BASE}/sensors/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error('Failed to update sensor');
  return res.json();
}

export async function deleteSensor(id: number): Promise<void> {
  const res = await fetch(`${BASE}/sensors/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to delete sensor');
}

export async function fetchAlerts(limit = 50): Promise<Alert[]> {
  const res = await fetch(`${BASE}/alerts?limit=${limit}`);
  if (!res.ok) throw new Error('Failed to fetch alerts');
  return res.json();
}

export async function acknowledgeAlert(id: number): Promise<void> {
  const res = await fetch(`${BASE}/alerts/${id}/acknowledge`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to acknowledge alert');
}

export async function fetchSchedules(): Promise<Schedule[]> {
  const res = await fetch(`${BASE}/schedules`);
  if (!res.ok) throw new Error('Failed to fetch schedules');
  return res.json();
}

export interface SchedulePayload {
  zoneId: number;
  startTime: string; // "HH:mm:ss"
  durationSeconds: number;
  recurrence: RecurrenceType;
  skipIfMoistureAbove?: number | null;
}

export async function createSchedule(body: SchedulePayload): Promise<Schedule> {
  const res = await fetch(`${BASE}/schedules`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error('Failed to create schedule');
  return res.json();
}

export async function deleteSchedule(id: number): Promise<void> {
  const res = await fetch(`${BASE}/schedules/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to delete schedule');
}
