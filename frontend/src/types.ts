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

export type RecurrenceType = 'Once' | 'Daily' | 'Weekly' | 'Custom';

export interface Schedule {
  id: number;
  zoneId: number;
  zone?: Zone;
  startTime: string; // "HH:mm:ss"
  durationSeconds: number;
  recurrence: RecurrenceType;
  isEnabled: boolean;
  skipIfMoistureAbove?: number | null;
}
