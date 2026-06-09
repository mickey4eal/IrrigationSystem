import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { fetchZones } from '../api';
import { ZoneCard } from '../components/ZoneCard';
import { AlertsFeed } from '../components/AlertsFeed';
import { Zone } from '../types';
import { HubContext } from '../App';

export default function Dashboard() {
  const [zones, setZones] = useState<Zone[]>([]);
  const { readings, alerts, acknowledge } = useOutletContext<HubContext>();

  useEffect(() => {
    fetchZones().then(setZones).catch(console.error);
  }, []);

  function handleZoneChange(updated: Zone) {
    setZones(prev => prev.map(z => z.id === updated.id ? updated : z));
  }

  return (
    <>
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
