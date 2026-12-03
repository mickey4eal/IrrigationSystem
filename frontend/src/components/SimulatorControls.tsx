import { useEffect, useState } from 'react';
import { fetchScenarioStatus, fetchSimulatorConfig, postScenario, updateSimulatorConfig } from '../api';
import { SimulatorConfig, Zone } from '../types';

const FIELDS: { key: keyof SimulatorConfig; label: string; step: number }[] = [
  { key: 'evaporationRatePerSecond', label: 'Evaporation /s', step: 0.001 },
  { key: 'irrigationRatePerSecond', label: 'Irrigation /s', step: 0.1 },
  { key: 'rainAbsorptionRatePerSecond', label: 'Rain absorb /s', step: 0.05 },
  { key: 'ambientTemperature', label: 'Ambient °C', step: 0.5 },
  { key: 'flowRateLitresPerSecond', label: 'Flow L/s', step: 0.1 },
];

// Scenario toggle state is client-side (the backend doesn't report it back).
type ScenarioState = Record<number, { stuck: boolean; failure: boolean }>;

export function SimulatorControls({ zones }: { zones: Zone[] }) {
  const [config, setConfig] = useState<SimulatorConfig | null>(null);
  const [raining, setRaining] = useState(false);
  const [scenarios, setScenarios] = useState<ScenarioState>({});

  useEffect(() => {
    fetchSimulatorConfig().then(setConfig).catch(console.error);
    fetchScenarioStatus().then(status => {
      setRaining(status.isRaining);
      setScenarios(Object.fromEntries(
        status.zones.map(z => [z.zoneId, { stuck: z.stuckValve, failure: z.sensorFailure }])
      ));
    }).catch(console.error);
  }, []);

  if (!config) return null;

  function setField(key: keyof SimulatorConfig, value: number) {
    setConfig(prev => prev ? { ...prev, [key]: value } : prev);
  }

  async function applyConfig() {
    if (!config) return;
    const saved = await updateSimulatorConfig(config);
    setConfig(saved);
  }

  async function toggleRain() {
    const next = !raining;
    setRaining(next);
    await postScenario('rain', next);
  }

  function scen(zoneId: number) {
    return scenarios[zoneId] ?? { stuck: false, failure: false };
  }

  async function toggleStuck(zoneId: number) {
    const next = !scen(zoneId).stuck;
    setScenarios(p => ({ ...p, [zoneId]: { ...scen(zoneId), stuck: next } }));
    await postScenario('stuck-valve', next, zoneId);
  }

  async function toggleFailure(zoneId: number) {
    const next = !scen(zoneId).failure;
    setScenarios(p => ({ ...p, [zoneId]: { ...scen(zoneId), failure: next } }));
    await postScenario('sensor-failure', next, zoneId);
  }

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 mb-8">
      <div className="flex flex-wrap items-end gap-4">
        {FIELDS.map(({ key, label, step }) => (
          <label key={key} className="flex flex-col text-xs text-gray-500">
            {label}
            <input
              type="number"
              step={step}
              className="mt-1 w-28 border border-gray-300 rounded px-2 py-1 text-sm text-gray-800"
              value={config[key] as number}
              onChange={e => setField(key, Number(e.target.value))}
            />
          </label>
        ))}
        <button
          onClick={applyConfig}
          className="px-4 py-2 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-700"
        >
          Apply config
        </button>
        <button
          onClick={toggleRain}
          className={`px-4 py-2 rounded-lg text-sm font-medium ${raining ? 'bg-indigo-600 text-white hover:bg-indigo-700' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
        >
          {raining ? '🌧 Raining' : 'Trigger rain'}
        </button>
      </div>

      <div className="mt-4 border-t border-gray-100 pt-4">
        <div className="text-xs text-gray-500 mb-2">Fault injection</div>
        <div className="space-y-2">
          {zones.map(z => (
            <div key={z.id} className="flex items-center gap-3 text-sm">
              <span className="w-40 text-gray-800">{z.name}</span>
              <button
                onClick={() => toggleStuck(z.id)}
                className={`px-3 py-1 rounded-md text-xs font-medium ${scen(z.id).stuck ? 'bg-red-100 text-red-700 hover:bg-red-200' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
              >
                {scen(z.id).stuck ? 'Valve stuck open' : 'Stick valve'}
              </button>
              <button
                onClick={() => toggleFailure(z.id)}
                className={`px-3 py-1 rounded-md text-xs font-medium ${scen(z.id).failure ? 'bg-red-100 text-red-700 hover:bg-red-200' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
              >
                {scen(z.id).failure ? 'Sensor failed' : 'Fail sensor'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
