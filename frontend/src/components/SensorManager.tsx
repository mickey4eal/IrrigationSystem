import { useEffect, useState } from 'react';
import { createSensor, deleteSensor, fetchSensors, updateSensor } from '../api';
import { Sensor, SensorType } from '../types';

const SENSOR_TYPES: SensorType[] = ['Moisture', 'Temperature', 'Flow', 'Rain'];

function numOrNull(v: string): number | null {
  if (v.trim() === '') return null;
  const n = Number(v);
  return Number.isNaN(n) ? null : n;
}

export function SensorManager({ zoneId }: { zoneId: number }) {
  const [sensors, setSensors] = useState<Sensor[]>([]);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<SensorType>('Moisture');

  function reload() {
    fetchSensors(zoneId).then(setSensors).catch(console.error);
  }

  useEffect(reload, [zoneId]);

  async function handleSave(sensor: Sensor) {
    await updateSensor(sensor.id, {
      name: sensor.name,
      type: sensor.type,
      zoneId: sensor.zoneId,
      alertThresholdMin: sensor.alertThresholdMin,
      alertThresholdMax: sensor.alertThresholdMax,
    });
    reload();
  }

  async function handleAdd() {
    if (!newName.trim()) return;
    await createSensor({ name: newName.trim(), type: newType, zoneId });
    setNewName('');
    setNewType('Moisture');
    reload();
  }

  async function handleDelete(id: number) {
    await deleteSensor(id);
    reload();
  }

  function patch(id: number, changes: Partial<Sensor>) {
    setSensors(prev => prev.map(s => (s.id === id ? { ...s, ...changes } : s)));
  }

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4">
      <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-4">Sensors & Thresholds</h2>

      <div className="space-y-3">
        {sensors.map(s => (
          <div key={s.id} className="flex flex-wrap items-end gap-3 border-b border-gray-100 pb-3">
            <label className="flex flex-col text-xs text-gray-500">
              Name
              <input
                className="mt-1 border border-gray-300 rounded px-2 py-1 text-sm text-gray-800"
                value={s.name}
                onChange={e => patch(s.id, { name: e.target.value })}
              />
            </label>
            <label className="flex flex-col text-xs text-gray-500">
              Type
              <select
                className="mt-1 border border-gray-300 rounded px-2 py-1 text-sm text-gray-800"
                value={s.type}
                onChange={e => patch(s.id, { type: e.target.value as SensorType })}
              >
                {SENSOR_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </label>
            <label className="flex flex-col text-xs text-gray-500">
              Min
              <input
                type="number"
                className="mt-1 w-20 border border-gray-300 rounded px-2 py-1 text-sm text-gray-800"
                value={s.alertThresholdMin ?? ''}
                onChange={e => patch(s.id, { alertThresholdMin: numOrNull(e.target.value) })}
              />
            </label>
            <label className="flex flex-col text-xs text-gray-500">
              Max
              <input
                type="number"
                className="mt-1 w-20 border border-gray-300 rounded px-2 py-1 text-sm text-gray-800"
                value={s.alertThresholdMax ?? ''}
                onChange={e => patch(s.id, { alertThresholdMax: numOrNull(e.target.value) })}
              />
            </label>
            <button
              onClick={() => handleSave(s)}
              className="px-3 py-1 rounded-md text-xs font-medium bg-blue-600 text-white hover:bg-blue-700"
            >
              Save
            </button>
            <button
              onClick={() => handleDelete(s.id)}
              className="px-3 py-1 rounded-md text-xs font-medium bg-red-100 text-red-700 hover:bg-red-200"
            >
              Delete
            </button>
          </div>
        ))}
        {sensors.length === 0 && <p className="text-gray-400 text-sm">No sensors assigned to this zone.</p>}
      </div>

      <div className="flex flex-wrap items-end gap-3 mt-4">
        <label className="flex flex-col text-xs text-gray-500">
          New sensor name
          <input
            className="mt-1 border border-gray-300 rounded px-2 py-1 text-sm text-gray-800"
            value={newName}
            onChange={e => setNewName(e.target.value)}
            placeholder="e.g. North Flow"
          />
        </label>
        <label className="flex flex-col text-xs text-gray-500">
          Type
          <select
            className="mt-1 border border-gray-300 rounded px-2 py-1 text-sm text-gray-800"
            value={newType}
            onChange={e => setNewType(e.target.value as SensorType)}
          >
            {SENSOR_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
        <button
          onClick={handleAdd}
          className="px-3 py-1 rounded-md text-xs font-medium bg-gray-100 text-gray-700 hover:bg-gray-200"
        >
          Add sensor
        </button>
      </div>
    </div>
  );
}
