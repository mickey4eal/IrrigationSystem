export interface Zone {
  id: number;
  name: string;
  description?: string;
  isActive: boolean;
  sortOrder: number;
}

export type SensorType = 'Moisture' | 'Temperature' | 'Flow' | 'Rain';

export interface SensorReading {
  zoneId: number;
  type: SensorType;
  value: number;
  timestamp: string;
}

export interface Sensor {
  id: number;
  name: string;
  type: SensorType;
  zoneId: number;
  alertThresholdMin?: number | null;
  alertThresholdMax?: number | null;
}

export interface Alert {
  id: number;
  zoneId: number;
  severity: 'Info' | 'Warning' | 'Critical';
  message: string;
  raisedAt: string;
  acknowledgedAt?: string | null;
}

export interface IrrigationEvent {
  id: number;
  zoneId: number;
  zoneName: string;
  startedAt: string;
  endedAt?: string | null;
  trigger: 'Manual' | 'Schedule' | 'Simulator';
  waterUsedLitres?: number | null;
}

export interface DailyUsage {
  date: string; // "yyyy-MM-dd"
  zoneId: number;
  zoneName: string;
  litres: number;
}

export interface SimulatorConfig {
  evaporationRatePerSecond: number;
  irrigationRatePerSecond: number;
  fieldCapacity: number;
  ambientTemperature: number;
  flowRateLitresPerSecond: number;
  rainAbsorptionRatePerSecond: number;
  isRaining: boolean;
  tickIntervalMs: number;
}

export type ScenarioType = 'rain' | 'stuck-valve' | 'sensor-failure';

export interface User {
  id: number;
  username: string;
  createdAt: string;
}

export interface WeatherForecast {
  enabled: boolean;
  rainMmNext: number;
  rainExpected: boolean;
  description?: string | null;
}

export interface ScenarioStatus {
  isRaining: boolean;
  zones: { zoneId: number; stuckValve: boolean; sensorFailure: boolean }[];
}

export type RecurrenceType = 'Once' | 'Daily' | 'Weekly' | 'Custom';

export type DayOfWeek =
  | 'Sunday' | 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday';

export interface Schedule {
  id: number;
  zoneId: number;
  zone?: Zone;
  startTime: string; // "HH:mm:ss"
  durationSeconds: number;
  recurrence: RecurrenceType;
  dayOfWeek?: DayOfWeek | null;
  isEnabled: boolean;
  skipIfMoistureAbove?: number | null;
}
