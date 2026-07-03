import { useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import { activateZone, deactivateZone, fetchReadings, fetchZone, updateZone } from '../api';
import { SensorReading, Zone } from '../types';
import { HubContext } from '../App';
import { SensorManager } from '../components/SensorManager';
import { isAdmin } from '../auth';

type Range = '1h' | '24h' | '7d';

const RANGE_HOURS: Record<Range, number> = { '1h': 1, '24h': 24, '7d': 168 };
const SERIES: { type: SensorReading['type']; color: string }[] = [
  { type: 'Moisture', color: '#3b82f6' },
  { type: 'Temperature', color: '#ef4444' },
  { type: 'Flow', color: '#10b981' },
  { type: 'Rain', color: '#6366f1' },
];

export default function ZoneDetail() {
  const { id } = useParams();
  const zoneId = Number(id);
  const { readings: liveReadings } = useOutletContext<HubContext>();

  const [zone, setZone] = useState<Zone | null>(null);
  const [range, setRange] = useState<Range>('24h');
  const [history, setHistory] = useState<SensorReading[]>([]);
  const [loading, setLoading] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');

  useEffect(() => {
    if (!Number.isNaN(zoneId)) fetchZone(zoneId).then(setZone).catch(console.error);
  }, [zoneId]);

  useEffect(() => {
    if (Number.isNaN(zoneId)) return;
    setLoading(true);
    const to = new Date();
    const from = new Date(to.getTime() - RANGE_HOURS[range] * 3600_000);
    fetchReadings(zoneId, from, to)
      .then(setHistory)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [zoneId, range]);

  // Pivot flat readings into chart rows keyed by timestamp.
  const chartData = useMemo(() => {
    const byTime = new Map<string, Record<string, number | string>>();
    for (const r of history) {
      const key = r.timestamp;
      const row = byTime.get(key) ?? { timestamp: new Date(r.timestamp).toLocaleString() };
      row[r.type] = r.value;
      byTime.set(key, row);
    }
    return Array.from(byTime.values());
  }, [history]);

  const live = (type: SensorReading['type']) =>
    liveReadings.find(r => r.zoneId === zoneId && r.type === type);

  async function handleToggle() {
    if (!zone) return;
    const updated = zone.isActive ? await deactivateZone(zone.id) : await activateZone(zone.id);
    setZone(updated);
  }

  function startEditName() {
    if (!zone) return;
    setNameDraft(zone.name);
    setEditingName(true);
  }

  async function saveName() {
    if (!zone) return;
    const updated = await updateZone(zone.id, { name: nameDraft, description: zone.description ?? null });
    setZone(updated);
    setEditingName(false);
  }

  if (!zone) return <p className="text-gray-500">Loading…</p>;

  const admin = isAdmin();

  return (
    <>
      <div className="flex items-center justify-between mb-6">
        <div>
          <Link to="/" className="text-sm text-blue-600 no-underline">← Back to zones</Link>
          {editingName ? (
            <div className="flex items-center gap-2 mt-1">
              <input
                className="text-2xl font-bold text-gray-900 border border-gray-300 rounded px-2 py-0.5"
                value={nameDraft}
                onChange={e => setNameDraft(e.target.value)}
                autoFocus
              />
              <button onClick={saveName} className="px-3 py-1 rounded-md text-xs font-medium bg-blue-600 text-white hover:bg-blue-700">Save</button>
              <button onClick={() => setEditingName(false)} className="px-3 py-1 rounded-md text-xs font-medium bg-gray-100 text-gray-600 hover:bg-gray-200">Cancel</button>
            </div>
          ) : (
            <h1 className="text-2xl font-bold text-gray-900 mt-1 flex items-center gap-2">
              {zone.name}
              {admin && <button onClick={startEditName} className="text-xs font-normal text-blue-600 hover:underline">edit</button>}
            </h1>
          )}
        </div>
        {admin && (
          <button
            onClick={handleToggle}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              zone.isActive ? 'bg-red-100 text-red-700 hover:bg-red-200' : 'bg-blue-600 text-white hover:bg-blue-700'
            }`}
          >
            {zone.isActive ? 'Deactivate' : 'Activate'}
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
        {SERIES.map(({ type }) => {
          const r = live(type);
          const unit = type === 'Moisture' ? '%' : type === 'Temperature' ? '°C' : type === 'Flow' ? ' L/s' : ' mm';
          return (
            <div key={type} className="rounded-lg border border-gray-200 bg-white p-3">
              <div className="text-xs text-gray-400">{type}</div>
              <div className="text-lg font-semibold text-gray-800">
                {r ? `${r.value.toFixed(1)}${unit}` : '—'}
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wide">History</h2>
          <div className="flex gap-1">
            {(Object.keys(RANGE_HOURS) as Range[]).map(r => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={`px-3 py-1 rounded-md text-xs font-medium ${
                  range === r ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <p className="text-gray-400 text-sm py-12 text-center">Loading…</p>
        ) : chartData.length === 0 ? (
          <p className="text-gray-400 text-sm py-12 text-center">No readings in this range yet.</p>
        ) : (
          <ResponsiveContainer width="100%" height={320}>
            <LineChart data={chartData} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="timestamp" tick={{ fontSize: 11 }} minTickGap={40} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              {SERIES.map(({ type, color }) => (
                <Line key={type} type="monotone" dataKey={type} stroke={color} dot={false} strokeWidth={2} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {admin && (
        <div className="mt-6">
          <SensorManager zoneId={zoneId} />
        </div>
      )}
    </>
  );
}
