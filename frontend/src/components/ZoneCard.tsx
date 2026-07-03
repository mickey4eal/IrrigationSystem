import { Link } from 'react-router-dom';
import { Zone, SensorReading } from '../types';
import { activateZone, deactivateZone } from '../api';
import { isAdmin } from '../auth';

interface Props {
  zone: Zone;
  readings: SensorReading[];
  onZoneChange: (zone: Zone) => void;
}

function getSensorValue(readings: SensorReading[], zoneId: number, type: SensorReading['type']): string {
  const r = readings.find(r => r.zoneId === zoneId && r.type === type);
  return r ? r.value.toFixed(1) : '—';
}

export function ZoneCard({ zone, readings, onZoneChange }: Props) {
  const moisture = readings.find(r => r.zoneId === zone.id && r.type === 'Moisture');
  const moistureValue = moisture ? moisture.value : 0;

  const moistureColor =
    moistureValue > 60 ? 'bg-blue-500' :
    moistureValue > 30 ? 'bg-green-500' :
    'bg-orange-500';

  async function handleToggle() {
    const updated = zone.isActive
      ? await deactivateZone(zone.id)
      : await activateZone(zone.id);
    onZoneChange(updated);
  }

  return (
    <div className={`rounded-xl border p-4 shadow-sm ${zone.isActive ? 'border-blue-400 bg-blue-50' : 'border-gray-200 bg-white'}`}>
      <div className="flex items-center justify-between mb-3">
        <Link to={`/zones/${zone.id}`} className="font-semibold text-gray-800 hover:text-blue-600 no-underline">{zone.name}</Link>
        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${zone.isActive ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-500'}`}>
          {zone.isActive ? 'Active' : 'Idle'}
        </span>
      </div>

      <div className="mb-3">
        <div className="flex justify-between text-xs text-gray-500 mb-1">
          <span>Moisture</span>
          <span>{getSensorValue(readings, zone.id, 'Moisture')}%</span>
        </div>
        <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
          <div className={`h-full rounded-full transition-all duration-500 ${moistureColor}`} style={{ width: `${Math.min(100, moistureValue)}%` }} />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 text-center text-xs text-gray-600 mb-4">
        <div>
          <div className="font-medium">{getSensorValue(readings, zone.id, 'Temperature')}°C</div>
          <div className="text-gray-400">Temp</div>
        </div>
        <div>
          <div className="font-medium">{getSensorValue(readings, zone.id, 'Flow')} L/s</div>
          <div className="text-gray-400">Flow</div>
        </div>
        <div>
          <div className="font-medium">{getSensorValue(readings, zone.id, 'Rain')} mm</div>
          <div className="text-gray-400">Rain</div>
        </div>
      </div>

      {isAdmin() && (
        <button
          onClick={handleToggle}
          className={`w-full py-2 rounded-lg text-sm font-medium transition-colors ${
            zone.isActive
              ? 'bg-red-100 text-red-700 hover:bg-red-200'
              : 'bg-blue-600 text-white hover:bg-blue-700'
          }`}
        >
          {zone.isActive ? 'Deactivate' : 'Activate'}
        </button>
      )}
    </div>
  );
}
