import { useEffect, useState } from 'react';
import { changePassword, createUser, deleteUser, fetchUsers } from '../api';
import { getUsername } from '../auth';
import { User } from '../types';

export default function Users() {
  const [users, setUsers] = useState<User[]>([]);
  const [newName, setNewName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');
  const me = getUsername();

  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');

  async function handleChangePassword() {
    setPwMsg('');
    setPwErr('');
    if (!curPw || !newPw) { setPwErr('Both fields are required'); return; }
    try {
      await changePassword(curPw, newPw);
      setCurPw('');
      setNewPw('');
      setPwMsg('Password changed');
    } catch (e) {
      setPwErr(e instanceof Error ? e.message : 'Failed to change password');
    }
  }

  function reload() {
    fetchUsers().then(setUsers).catch(console.error);
  }

  useEffect(reload, []);

  async function handleAdd() {
    setError('');
    if (!newName.trim() || !newPassword) { setError('Username and password are required'); return; }
    try {
      await createUser(newName.trim(), newPassword);
      setNewName('');
      setNewPassword('');
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create user');
    }
  }

  async function handleDelete(id: number) {
    setError('');
    try {
      await deleteUser(id);
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to delete user');
    }
  }

  return (
    <>
      <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-4">Change My Password</h2>
      <div className="rounded-xl border border-gray-200 bg-white p-4 mb-8">
        <div className="flex flex-wrap items-end gap-4">
          <label className="flex flex-col text-xs text-gray-500">
            Current password
            <input
              type="password"
              className="mt-1 border border-gray-300 rounded px-2 py-1 text-sm text-gray-800"
              value={curPw}
              onChange={e => setCurPw(e.target.value)}
            />
          </label>
          <label className="flex flex-col text-xs text-gray-500">
            New password
            <input
              type="password"
              className="mt-1 border border-gray-300 rounded px-2 py-1 text-sm text-gray-800"
              value={newPw}
              onChange={e => setNewPw(e.target.value)}
            />
          </label>
          <button
            onClick={handleChangePassword}
            className="px-4 py-2 rounded-lg text-sm font-medium bg-gray-100 text-gray-700 hover:bg-gray-200"
          >
            Update password
          </button>
        </div>
        {pwMsg && <p className="text-green-600 text-sm mt-3">{pwMsg}</p>}
        {pwErr && <p className="text-red-600 text-sm mt-3">{pwErr}</p>}
      </div>

      <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-4">Add User</h2>
      <div className="rounded-xl border border-gray-200 bg-white p-4 mb-8">
        <div className="flex flex-wrap items-end gap-4">
          <label className="flex flex-col text-xs text-gray-500">
            Username
            <input
              className="mt-1 border border-gray-300 rounded px-2 py-1 text-sm text-gray-800"
              value={newName}
              onChange={e => setNewName(e.target.value)}
            />
          </label>
          <label className="flex flex-col text-xs text-gray-500">
            Password
            <input
              type="password"
              className="mt-1 border border-gray-300 rounded px-2 py-1 text-sm text-gray-800"
              value={newPassword}
              onChange={e => setNewPassword(e.target.value)}
            />
          </label>
          <button
            onClick={handleAdd}
            className="px-4 py-2 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-700"
          >
            Add user
          </button>
        </div>
        {error && <p className="text-red-600 text-sm mt-3">{error}</p>}
      </div>

      <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-4">Users</h2>
      <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
            <tr>
              <th className="text-left px-4 py-2 font-medium">Username</th>
              <th className="text-left px-4 py-2 font-medium">Created</th>
              <th className="px-4 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id} className="border-t border-gray-100">
                <td className="px-4 py-2 text-gray-800">
                  {u.username}{u.username === me && <span className="text-gray-400"> (you)</span>}
                </td>
                <td className="px-4 py-2 text-gray-800">{new Date(u.createdAt).toLocaleString()}</td>
                <td className="px-4 py-2 text-right">
                  {u.username !== me && (
                    <button
                      onClick={() => handleDelete(u.id)}
                      className="px-3 py-1 rounded-md text-xs font-medium bg-red-100 text-red-700 hover:bg-red-200"
                    >
                      Delete
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
