import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { fetchWeather, fetchZones } from '../api';
import { ZoneCard } from '../components/ZoneCard';
import { AlertsFeed } from '../components/AlertsFeed';
import { Zone, WeatherForecast } from '../types';
import { HubContext } from '../App';

export default function Dashboard() {
  const [zones, setZones] = useState<Zone[]>([]);
  const [weather, setWeather] = useState<WeatherForecast | null>(null);
  const { readings, alerts, acknowledge } = useOutletContext<HubContext>();

  useEffect(() => {
    fetchZones().then(setZones).catch(console.error);
    fetchWeather().then(setWeather).catch(console.error);
  }, []);

  function handleZoneChange(updated: Zone) {
    setZones(prev => prev.map(z => z.id === updated.id ? updated : z));
  }

  return (
    <>
      {weather?.enabled && (
        <div className={`mb-6 rounded-xl border p-3 text-sm flex items-center gap-3 ${
          weather.rainExpected ? 'border-indigo-200 bg-indigo-50 text-indigo-800' : 'border-gray-200 bg-white text-gray-700'
        }`}>
          <span className="text-lg">{weather.rainExpected ? '🌧' : '☀'}</span>
          <span>
            {weather.description ? `${weather.description}. ` : ''}
            {weather.rainMmNext.toFixed(1)}mm rain forecast
            {weather.rainExpected ? ' — scheduled watering will be skipped.' : '.'}
          </span>
        </div>
      )}

      <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-4">Zones</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {zones.map(zone => (
          <ZoneCard
            key={zone.id}
            zone={zone}
            readings={readings}
            onZoneChange={handleZoneChange}
          />
        ))}
      </div>

      <div className="mt-8">
        <AlertsFeed alerts={alerts} onAcknowledge={acknowledge} />
      </div>
    </>
  );
}
