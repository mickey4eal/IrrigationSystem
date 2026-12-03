import { useEffect, useRef, useState } from 'react';
import { Navigate, useOutletContext } from 'react-router-dom';
import { activateZone, deactivateZone, fetchZones } from '../api';
import { HubContext } from '../App';
import { SensorReading, Zone } from '../types';
import { SimulatorControls } from '../components/SimulatorControls';

// Dry (orange) -> wet (blue), interpolated by moisture %.
function moistureColor(m: number): string {
  const t = Math.max(0, Math.min(1, m / 100));
  const dry = [249, 115, 22];
  const wet = [59, 130, 246];
  const c = dry.map((d, i) => Math.round(d + (wet[i] - d) * t));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

const COLS = 3;
const CELL_W = 200;
const CELL_H = 150;
const GAP = 16;
const PAD = 16;

function reading(readings: SensorReading[], zoneId: number, type: SensorReading['type']): number | undefined {
  return readings.find(r => r.zoneId === zoneId && r.type === type)?.value;
}

export default function Simulator() {
  const { readings, useSimulator } = useOutletContext<HubContext>();
  const [zones, setZones] = useState<Zone[]>([]);
  const [feed, setFeed] = useState<string[]>([]);
  const feedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchZones().then(setZones).catch(console.error);
  }, []);

  // Append latest readings batch to the scrolling telemetry feed.
  useEffect(() => {
    if (readings.length === 0) return;
    const ts = new Date().toLocaleTimeString();
    const lines = readings.map(r => `${ts}  zone ${r.zoneId}  ${r.type.padEnd(11)} ${r.value.toFixed(2)}`);
    setFeed(prev => [...lines, ...prev].slice(0, 80));
  }, [readings]);

  async function toggle(zone: Zone) {
    const updated = zone.isActive ? await deactivateZone(zone.id) : await activateZone(zone.id);
    setZones(prev => prev.map(z => z.id === updated.id ? updated : z));
  }

  // Hardware mode: no simulator backend — send the user home.
  if (useSimulator === false) return <Navigate to="/" replace />;
  if (useSimulator === null) return <p className="text-gray-500">Loading…</p>;

  const rows = Math.ceil(zones.length / COLS);
  const width = PAD * 2 + COLS * CELL_W + (COLS - 1) * GAP;
  const height = PAD * 2 + rows * CELL_H + (rows - 1) * GAP;

  return (
    <>
      <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-4">Controls</h2>
      <SimulatorControls zones={zones} />

      <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-4">Garden Canvas</h2>
      <div className="rounded-xl border border-gray-200 bg-white p-4 mb-8 overflow-x-auto">
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="max-w-full">
          {zones.map((zone, i) => {
            const col = i % COLS;
            const row = Math.floor(i / COLS);
            const x = PAD + col * (CELL_W + GAP);
            const y = PAD + row * (CELL_H + GAP);
            const moisture = reading(readings, zone.id, 'Moisture') ?? 0;
            const flow = reading(readings, zone.id, 'Flow') ?? 0;
            const active = flow > 0.001;

            return (
              <g key={zone.id} onClick={() => toggle(zone)} style={{ cursor: 'pointer' }}>
                <rect
                  x={x} y={y} width={CELL_W} height={CELL_H} rx={10}
                  fill={moistureColor(moisture)}
                  stroke={active ? '#1d4ed8' : '#e5e7eb'}
                  strokeWidth={active ? 3 : 1}
                />
                {active && [0.3, 0.5, 0.7].map((fx, k) => (
                  <circle key={k} cx={x + CELL_W * fx} r={4} fill="#bfdbfe" opacity={0.9}>
                    <animate attributeName="cy" from={y + 20} to={y + CELL_H - 20}
                      dur="1s" begin={`${k * 0.3}s`} repeatCount="indefinite" />
                    <animate attributeName="opacity" from="0.9" to="0"
                      dur="1s" begin={`${k * 0.3}s`} repeatCount="indefinite" />
                  </circle>
                ))}
                <text x={x + 12} y={y + 26} fill="#fff" fontSize="14" fontWeight="600">{zone.name}</text>
                <text x={x + 12} y={y + CELL_H - 14} fill="#fff" fontSize="12">
                  {moisture.toFixed(0)}% moisture{active ? ' · watering' : ''}
                </text>
              </g>
            );
          })}
        </svg>
        <p className="text-xs text-gray-400 mt-2">Click a zone to toggle watering.</p>
      </div>

      <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-4">Live Telemetry</h2>
      <div
        ref={feedRef}
        className="rounded-xl border border-gray-200 bg-gray-900 text-green-300 font-mono text-xs p-4 h-72 overflow-y-auto"
      >
        {feed.length === 0 ? (
          <p className="text-gray-500">Waiting for telemetry…</p>
        ) : (
          feed.map((line, i) => <div key={i} className="whitespace-pre">{line}</div>)
        )}
      </div>
    </>
  );
}
