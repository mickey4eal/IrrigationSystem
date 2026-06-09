import { Link, Outlet } from 'react-router-dom';
import { useIrrigationHub } from './hooks/useIrrigationHub';
import { SensorReading, Alert } from './types';

export interface HubContext {
  readings: SensorReading[];
  alerts: Alert[];
  connected: boolean;
  acknowledge: (id: number) => void;
}

export default function App() {
  const { readings, alerts, connected, acknowledge } = useIrrigationHub();

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <Link to="/" className="text-xl font-bold text-gray-900 no-underline">Irrigation SCADA</Link>
          <nav className="flex items-center gap-4 text-sm">
            <Link to="/" className="text-gray-600 hover:text-blue-600 no-underline">Dashboard</Link>
            <Link to="/schedules" className="text-gray-600 hover:text-blue-600 no-underline">Schedules</Link>
          </nav>
        </div>
        <span className={`flex items-center gap-1.5 text-sm ${connected ? 'text-green-600' : 'text-gray-400'}`}>
          <span className={`w-2 h-2 rounded-full ${connected ? 'bg-green-500' : 'bg-gray-300'}`} />
          {connected ? 'Live' : 'Connecting...'}
        </span>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8">
        <Outlet context={{ readings, alerts, connected, acknowledge } satisfies HubContext} />
      </main>
    </div>
  );
}
