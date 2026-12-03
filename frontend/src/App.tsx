import { useEffect, useState } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useIrrigationHub } from './hooks/useIrrigationHub';
import { fetchAppConfig } from './api';
import { SensorReading, Alert } from './types';
import { clearAuth, getUsername, isAdmin } from './auth';

export interface HubContext {
  readings: SensorReading[];
  alerts: Alert[];
  connected: boolean;
  acknowledge: (id: number) => void;
  useSimulator: boolean | null; // null while the app config is still loading
}

export default function App() {
  const { readings, alerts, connected, acknowledge } = useIrrigationHub();
  const navigate = useNavigate();
  const username = getUsername();
  const admin = isAdmin();
  const [useSimulator, setUseSimulator] = useState<boolean | null>(null);

  useEffect(() => {
    fetchAppConfig().then(c => setUseSimulator(c.useSimulator)).catch(() => setUseSimulator(false));
  }, []);

  function logout() {
    clearAuth();
    navigate('/login');
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <Link to="/" className="text-xl font-bold text-gray-900 no-underline">Irrigation SCADA</Link>
          <nav className="flex items-center gap-4 text-sm">
            <Link to="/" className="text-gray-600 hover:text-blue-600 no-underline">Dashboard</Link>
            <Link to="/schedules" className="text-gray-600 hover:text-blue-600 no-underline">Schedules</Link>
            <Link to="/events" className="text-gray-600 hover:text-blue-600 no-underline">Events</Link>
            {admin && useSimulator && <Link to="/simulator" className="text-gray-600 hover:text-blue-600 no-underline">Simulator</Link>}
            {admin && <Link to="/users" className="text-gray-600 hover:text-blue-600 no-underline">Users</Link>}
          </nav>
        </div>
        <div className="flex items-center gap-4">
          <span className={`flex items-center gap-1.5 text-sm ${connected ? 'text-green-600' : 'text-gray-400'}`}>
            <span className={`w-2 h-2 rounded-full ${connected ? 'bg-green-500' : 'bg-gray-300'}`} />
            {connected ? 'Live' : 'Connecting...'}
          </span>
          {username && <span className="text-sm text-gray-500">{username}</span>}
          <button onClick={logout} className="text-sm text-gray-600 hover:text-blue-600">Sign out</button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8">
        <Outlet context={{ readings, alerts, connected, acknowledge, useSimulator } satisfies HubContext} />
      </main>
    </div>
  );
}
