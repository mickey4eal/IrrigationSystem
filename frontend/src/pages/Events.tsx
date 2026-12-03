import { useEffect, useMemo, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { fetchDailyUsage, fetchEvents } from '../api';
import { DailyUsage, IrrigationEvent } from '../types';

const ZONE_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444', '#14b8a6'];

function duration(startedAt: string, endedAt?: string | null): string {
  if (!endedAt) return 'running…';
  const secs = Math.round((new Date(endedAt).getTime() - new Date(startedAt).getTime()) / 1000);
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

export default function Events() {
  const [events, setEvents] = useState<IrrigationEvent[]>([]);
  const [usage, setUsage] = useState<DailyUsage[]>([]);

  useEffect(() => {
    fetchEvents().then(setEvents).catch(console.error);
    fetchDailyUsage().then(setUsage).catch(console.error);
  }, []);

  const totalLitres = usage.reduce((sum, u) => sum + u.litres, 0);

  // Distinct zone names (stack series), and rows pivoted by date.
  const zoneNames = useMemo(
    () => Array.from(new Set(usage.map(u => u.zoneName))),
    [usage]
  );
  const chartData = useMemo(() => {
    const byDate = new Map<string, Record<string, number | string>>();
    for (const u of usage) {
      const row = byDate.get(u.date) ?? { date: u.date };
      row[u.zoneName] = ((row[u.zoneName] as number) ?? 0) + u.litres;
      byDate.set(u.date, row);
    }
    return Array.from(byDate.values());
  }, [usage]);

  return (
    <>
      <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-4">
        Water Usage <span className="text-gray-400 normal-case">· last 30 days · {totalLitres.toFixed(1)} L total</span>
      </h2>
      <div className="rounded-xl border border-gray-200 bg-white p-4 mb-8">
        {usage.length === 0 ? (
          <p className="text-gray-400 text-sm py-8 text-center">No water usage recorded yet.</p>
        ) : (
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={chartData} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} minTickGap={24} />
              <YAxis tick={{ fontSize: 11 }} unit=" L" />
              <Tooltip />
              <Legend />
              {zoneNames.map((name, i) => (
                <Bar key={name} dataKey={name} stackId="usage" fill={ZONE_COLORS[i % ZONE_COLORS.length]} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-4">Irrigation History</h2>
      {events.length === 0 ? (
        <p className="text-gray-400 text-sm">No irrigation events recorded yet.</p>
      ) : (
        <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
              <tr>
                <th className="text-left px-4 py-2 font-medium">Zone</th>
                <th className="text-left px-4 py-2 font-medium">Started</th>
                <th className="text-left px-4 py-2 font-medium">Duration</th>
                <th className="text-left px-4 py-2 font-medium">Trigger</th>
                <th className="text-left px-4 py-2 font-medium">Water (L)</th>
              </tr>
            </thead>
            <tbody>
              {events.map(e => (
                <tr key={e.id} className="border-t border-gray-100">
                  <td className="px-4 py-2 text-gray-800">{e.zoneName}</td>
                  <td className="px-4 py-2 text-gray-800">{new Date(e.startedAt).toLocaleString()}</td>
                  <td className="px-4 py-2 text-gray-800">{duration(e.startedAt, e.endedAt)}</td>
                  <td className="px-4 py-2 text-gray-800">{e.trigger}</td>
                  <td className="px-4 py-2 text-gray-800">{e.waterUsedLitres != null ? e.waterUsedLitres.toFixed(1) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
