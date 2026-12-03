import { Zone, SensorReading, Sensor, SensorType, Alert, Schedule, RecurrenceType, DayOfWeek, IrrigationEvent, DailyUsage, SimulatorConfig, ScenarioType, ScenarioStatus, User, WeatherForecast } from './types';
import { clearAuth, getToken, setAuth } from './auth';
import { API_BASE as BASE } from './config';

// Authenticated fetch: attaches the bearer token and handles 401 by logging out.
async function authFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = getToken();
  const headers: Record<string, string> = { ...(init.headers as Record<string, string> | undefined) };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${BASE}${path}`, { ...init, headers });
  if (res.status === 401) {
    clearAuth();
    if (window.location.pathname !== '/login') window.location.href = '/login';
    throw new Error('Unauthorized');
  }
  return res;
}

export async function login(username: string, password: string): Promise<void> {
  const res = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  if (!res.ok) throw new Error('Invalid username or password');
  const data = await res.json();
  setAuth(data.token, data.username, data.role);
}

export async function fetchUsers(): Promise<User[]> {
  const res = await authFetch(`/users`);
  if (!res.ok) throw new Error('Failed to fetch users');
  return res.json();
}

// Creates a user while authenticated; ignores the token returned for the new account.
export async function createUser(username: string, password: string): Promise<void> {
  const res = await authFetch(`/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  if (res.status === 409) throw new Error('Username already taken');
  if (!res.ok) throw new Error('Failed to create user');
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  const res = await authFetch(`/users/me/password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  if (!res.ok) {
    const msg = await res.text();
    throw new Error(msg || 'Failed to change password');
  }
}

export async function deleteUser(id: number): Promise<void> {
  const res = await authFetch(`/users/${id}`, { method: 'DELETE' });
  if (!res.ok) {
    const msg = await res.text();
    throw new Error(msg || 'Failed to delete user');
  }
}

export async function fetchZones(): Promise<Zone[]> {
  const res = await authFetch(`/zones`);
  if (!res.ok) throw new Error('Failed to fetch zones');
  return res.json();
}

export async function fetchZone(id: number): Promise<Zone> {
  const res = await authFetch(`/zones/${id}`);
  if (!res.ok) throw new Error('Failed to fetch zone');
  return res.json();
}

export async function fetchReadings(id: number, from: Date, to: Date): Promise<SensorReading[]> {
  const params = new URLSearchParams({ from: from.toISOString(), to: to.toISOString() });
  const res = await authFetch(`/zones/${id}/readings?${params}`);
  if (!res.ok) throw new Error('Failed to fetch readings');
  return res.json();
}

export async function activateZone(id: number): Promise<Zone> {
  const res = await authFetch(`/zones/${id}/activate`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to activate zone');
  return res.json();
}

export async function deactivateZone(id: number): Promise<Zone> {
  const res = await authFetch(`/zones/${id}/deactivate`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to deactivate zone');
  return res.json();
}

export async function updateZone(id: number, body: { name: string; description?: string | null }): Promise<Zone> {
  const res = await authFetch(`/zones/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error('Failed to update zone');
  return res.json();
}

export async function fetchSensors(zoneId: number): Promise<Sensor[]> {
  const res = await authFetch(`/sensors?zoneId=${zoneId}`);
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
  const res = await authFetch(`/sensors`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error('Failed to create sensor');
  return res.json();
}

export async function updateSensor(id: number, body: SensorPayload): Promise<Sensor> {
  const res = await authFetch(`/sensors/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error('Failed to update sensor');
  return res.json();
}

export async function deleteSensor(id: number): Promise<void> {
  const res = await authFetch(`/sensors/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to delete sensor');
}

export async function fetchAlerts(limit = 50): Promise<Alert[]> {
  const res = await authFetch(`/alerts?limit=${limit}`);
  if (!res.ok) throw new Error('Failed to fetch alerts');
  return res.json();
}

export async function acknowledgeAlert(id: number): Promise<void> {
  const res = await authFetch(`/alerts/${id}/acknowledge`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to acknowledge alert');
}

export async function fetchAppConfig(): Promise<{ useSimulator: boolean }> {
  const res = await fetch(`${BASE}/config`);
  if (!res.ok) throw new Error('Failed to fetch app config');
  return res.json();
}

export async function fetchWeather(): Promise<WeatherForecast> {
  const res = await authFetch(`/weather`);
  if (!res.ok) throw new Error('Failed to fetch weather');
  return res.json();
}

export async function fetchSchedules(): Promise<Schedule[]> {
  const res = await authFetch(`/schedules`);
  if (!res.ok) throw new Error('Failed to fetch schedules');
  return res.json();
}

export interface SchedulePayload {
  zoneId: number;
  startTime: string; // "HH:mm:ss"
  durationSeconds: number;
  recurrence: RecurrenceType;
  dayOfWeek?: DayOfWeek | null;
  skipIfMoistureAbove?: number | null;
}

export async function createSchedule(body: SchedulePayload): Promise<Schedule> {
  const res = await authFetch(`/schedules`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error('Failed to create schedule');
  return res.json();
}

export async function deleteSchedule(id: number): Promise<void> {
  const res = await authFetch(`/schedules/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to delete schedule');
}

export async function fetchEvents(limit = 100): Promise<IrrigationEvent[]> {
  const res = await authFetch(`/events?limit=${limit}`);
  if (!res.ok) throw new Error('Failed to fetch events');
  return res.json();
}

export async function fetchDailyUsage(days = 30): Promise<DailyUsage[]> {
  const res = await authFetch(`/usage/daily?days=${days}`);
  if (!res.ok) throw new Error('Failed to fetch usage');
  return res.json();
}

export async function fetchSimulatorConfig(): Promise<SimulatorConfig> {
  const res = await authFetch(`/simulator/config`);
  if (!res.ok) throw new Error('Failed to fetch simulator config');
  return res.json();
}

export async function updateSimulatorConfig(body: Partial<SimulatorConfig>): Promise<SimulatorConfig> {
  const res = await authFetch(`/simulator/config`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error('Failed to update simulator config');
  return res.json();
}

export async function fetchScenarioStatus(): Promise<ScenarioStatus> {
  const res = await authFetch(`/simulator/scenario`);
  if (!res.ok) throw new Error('Failed to fetch scenario status');
  return res.json();
}

export async function postScenario(type: ScenarioType, enabled: boolean, zoneId?: number): Promise<void> {
  const res = await authFetch(`/simulator/scenario`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type, zoneId, enabled }),
  });
  if (!res.ok) throw new Error('Failed to apply scenario');
}
