import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { login } from '../api';

export default function Login() {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(username, password);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <form onSubmit={handleSubmit} className="w-full max-w-sm bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
        <h1 className="text-xl font-bold text-gray-900 mb-1">Irrigation SCADA</h1>
        <p className="text-sm text-gray-500 mb-6">Sign in to continue</p>

        <label className="block text-xs text-gray-500 mb-3">
          Username
          <input
            className="mt-1 w-full border border-gray-300 rounded px-3 py-2 text-sm text-gray-800"
            value={username}
            onChange={e => setUsername(e.target.value)}
            autoFocus
          />
        </label>
        <label className="block text-xs text-gray-500 mb-4">
          Password
          <input
            type="password"
            className="mt-1 w-full border border-gray-300 rounded px-3 py-2 text-sm text-gray-800"
            value={password}
            onChange={e => setPassword(e.target.value)}
          />
        </label>

        {error && <p className="text-red-600 text-sm mb-4">{error}</p>}

        <button
          type="submit"
          disabled={busy}
          className="w-full px-4 py-2 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}
