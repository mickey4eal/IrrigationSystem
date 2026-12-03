import { useEffect, useState } from 'react';
import { createSchedule, deleteSchedule, fetchSchedules, fetchZones } from '../api';
import { DayOfWeek, RecurrenceType, Schedule, Zone } from '../types';
import { isAdmin } from '../auth';

const RECURRENCES: RecurrenceType[] = ['Daily', 'Weekly'];
const DAYS: DayOfWeek[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s === 0 ? `${m} min` : `${m}m ${s}s`;
}

export default function Schedules() {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);

  const [zoneId, setZoneId] = useState<number | ''>('');
  const [startTime, setStartTime] = useState('06:00');
  const [durationMin, setDurationMin] = useState(10);
  const [recurrence, setRecurrence] = useState<RecurrenceType>('Daily');
  const [dayOfWeek, setDayOfWeek] = useState<DayOfWeek>('Monday');
  const [skipMoisture, setSkipMoisture] = useState('');
  const [error, setError] = useState('');

  function reload() {
    fetchSchedules().then(setSchedules).catch(console.error);
  }

  useEffect(() => {
    reload();
    fetchZones().then(z => {
      setZones(z);
      if (z.length > 0) setZoneId(z[0].id);
    }).catch(console.error);
  }, []);

  const zoneName = (id: number) => zones.find(z => z.id === id)?.name ?? `Zone ${id}`;

  async function handleCreate() {
    setError('');
    if (zoneId === '') { setError('Select a zone'); return; }
    try {
      await createSchedule({
        zoneId,
        startTime: `${startTime}:00`,
        durationSeconds: Math.max(1, durationMin) * 60,
        recurrence,
        dayOfWeek: recurrence === 'Weekly' ? dayOfWeek : null,
        skipIfMoistureAbove: skipMoisture.trim() === '' ? null : Number(skipMoisture),
      });
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create schedule');
    }
  }

  async function handleDelete(id: number) {
    await deleteSchedule(id);
    reload();
  }

  const admin = isAdmin();

  return (
    <>
      {admin && <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-4">New Schedule</h2>}
      {admin && <div className="rounded-xl border border-gray-200 bg-white p-4 mb-8">
        <div className="flex flex-wrap items-end gap-4">
          <label className="flex flex-col text-xs text-gray-500">
            Zone
            <select
              className="mt-1 border border-gray-300 rounded px-2 py-1 text-sm text-gray-800"
              value={zoneId}
              onChange={e => setZoneId(Number(e.target.value))}
            >
              {zones.map(z => <option key={z.id} value={z.id}>{z.name}</option>)}
            </select>
          </label>
          <label className="flex flex-col text-xs text-gray-500">
            Start time
            <input
              type="time"
              className="mt-1 border border-gray-300 rounded px-2 py-1 text-sm text-gray-800"
              value={startTime}
              onChange={e => setStartTime(e.target.value)}
            />
          </label>
          <label className="flex flex-col text-xs text-gray-500">
            Duration (min)
            <input
              type="number"
              min={1}
              className="mt-1 w-24 border border-gray-300 rounded px-2 py-1 text-sm text-gray-800"
              value={durationMin}
              onChange={e => setDurationMin(Number(e.target.value))}
            />
          </label>
          <label className="flex flex-col text-xs text-gray-500">
            Recurrence
            <select
              className="mt-1 border border-gray-300 rounded px-2 py-1 text-sm text-gray-800"
              value={recurrence}
              onChange={e => setRecurrence(e.target.value as RecurrenceType)}
            >
              {RECURRENCES.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </label>
          {recurrence === 'Weekly' && (
            <label className="flex flex-col text-xs text-gray-500">
              Day
              <select
                className="mt-1 border border-gray-300 rounded px-2 py-1 text-sm text-gray-800"
                value={dayOfWeek}
                onChange={e => setDayOfWeek(e.target.value as DayOfWeek)}
              >
                {DAYS.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </label>
          )}
          <label className="flex flex-col text-xs text-gray-500">
            Skip if moisture &gt; (%)
            <input
              type="number"
              className="mt-1 w-28 border border-gray-300 rounded px-2 py-1 text-sm text-gray-800"
              value={skipMoisture}
              onChange={e => setSkipMoisture(e.target.value)}
              placeholder="optional"
            />
          </label>
          <button
            onClick={handleCreate}
            className="px-4 py-2 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-700"
          >
            Add schedule
          </button>
        </div>
        {error && <p className="text-red-600 text-sm mt-3">{error}</p>}
      </div>}

      <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-4">Scheduled Runs</h2>
      {schedules.length === 0 ? (
        <p className="text-gray-400 text-sm">No schedules yet.</p>
      ) : (
        <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
              <tr>
                <th className="text-left px-4 py-2 font-medium">Zone</th>
                <th className="text-left px-4 py-2 font-medium">Start</th>
                <th className="text-left px-4 py-2 font-medium">Duration</th>
                <th className="text-left px-4 py-2 font-medium">Recurrence</th>
                <th className="text-left px-4 py-2 font-medium">Skip if &gt;</th>
                <th className="px-4 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {schedules.map(s => (
                <tr key={s.id} className="border-t border-gray-100">
                  <td className="px-4 py-2 text-gray-800">{zoneName(s.zoneId)}</td>
                  <td className="px-4 py-2 text-gray-800">{s.startTime.slice(0, 5)}</td>
                  <td className="px-4 py-2 text-gray-800">{formatDuration(s.durationSeconds)}</td>
                  <td className="px-4 py-2 text-gray-800">
                    {s.recurrence === 'Weekly' && s.dayOfWeek ? `Weekly (${s.dayOfWeek})` : s.recurrence}
                  </td>
                  <td className="px-4 py-2 text-gray-800">{s.skipIfMoistureAbove != null ? `${s.skipIfMoistureAbove}%` : '—'}</td>
                  <td className="px-4 py-2 text-right">
                    {admin && (
                      <button
                        onClick={() => handleDelete(s.id)}
                        className="px-3 py-1 rounded-md text-xs font-medium bg-red-100 text-red-700 hover:bg-red-200"
                      >
                        Delete
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
