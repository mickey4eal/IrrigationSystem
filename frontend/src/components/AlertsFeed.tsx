import { acknowledgeAlert } from '../api';
import { Alert } from '../types';

interface Props {
  alerts: Alert[];
  onAcknowledge: (id: number) => void;
}

const SEVERITY_STYLES: Record<Alert['severity'], string> = {
  Info: 'border-l-blue-400 bg-blue-50',
  Warning: 'border-l-amber-400 bg-amber-50',
  Critical: 'border-l-red-500 bg-red-50',
};

export function AlertsFeed({ alerts, onAcknowledge }: Props) {
  async function handleAck(id: number) {
    await acknowledgeAlert(id);
    onAcknowledge(id);
  }

  return (
    <div>
      <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-4">Recent Alerts</h2>
      {alerts.length === 0 ? (
        <p className="text-gray-400 text-sm">No alerts.</p>
      ) : (
        <ul className="space-y-2">
          {alerts.map(a => (
            <li
              key={a.id}
              className={`flex items-center justify-between border-l-4 rounded-r-lg px-3 py-2 text-sm ${SEVERITY_STYLES[a.severity]} ${a.acknowledgedAt ? 'opacity-50' : ''}`}
            >
              <div>
                <div className="text-gray-800">{a.message}</div>
                <div className="text-xs text-gray-400">{new Date(a.raisedAt).toLocaleString()}</div>
              </div>
              {!a.acknowledgedAt && (
                <button
                  onClick={() => handleAck(a.id)}
                  className="ml-3 shrink-0 px-2 py-1 rounded-md text-xs font-medium bg-white border border-gray-300 text-gray-600 hover:bg-gray-50"
                >
                  Ack
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
