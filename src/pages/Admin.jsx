import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, staffSession } from '../api.js';

export default function Admin() {
  const me = staffSession().user;
  const [users, setUsers] = useState([]);
  const [apps, setApps] = useState([]);
  const [versions, setVersions] = useState({});
  const [msg, setMsg] = useState('');
  const [f, setF] = useState({ username: '', name: '', role: 'treasurer', password: '' });

  const load = useCallback(async () => {
    const [u, a] = await Promise.all([api('/users'), api('/apps')]);
    setUsers(u.users); setApps(a.apps);
    const v = {};
    for (const app of a.apps) v[app.id] = (await api(`/apps/${app.id}/versions`)).versions;
    setVersions(v);
  }, []);
  useEffect(() => { load().catch(() => setMsg('Could not load.')); }, [load]);

  const run = async (fn, done) => {
    setMsg('');
    try { await fn(); setMsg(done || 'Saved.'); await load(); } catch (e) { setMsg(e.message); }
  };

  return (
    <div className="shell">
      <div className="wrap">
        <header className="bar"><h1>Users and restore points</h1><Link className="btn ghost" to="/">Back</Link></header>
        {msg && <div className="alert ok">{msg}</div>}
        <div className="card">
          <h2>Staff accounts</h2>
          <p className="muted" style={{ marginTop: 0 }}>Owners and admins can see and change everything. Treasurers can see and change everything in the dashboards (they cannot manage accounts). New accounts must change their password at first sign-in.</p>
          <table>
            <thead><tr><th>Username</th><th>Name</th><th>Role</th><th>Status</th><th /></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>{u.username}</td><td>{u.name}</td>
                  <td>
                    <select value={u.role} disabled={u.id === me.id} onChange={(e) => run(() => api('/users/' + u.id, { method: 'PATCH', body: { role: e.target.value } }))}>
                      <option value="owner">owner</option><option value="admin">admin</option><option value="treasurer">treasurer</option>
                    </select>
                  </td>
                  <td>{u.active ? 'Active' : 'Disabled'}</td>
                  <td>
                    <div className="row">
                      <button className="ghost sm" onClick={() => { const p = window.prompt('New temporary password for ' + u.username + ' (at least 8 characters)'); if (p) run(() => api('/users/' + u.id, { method: 'PATCH', body: { password: p } }), 'Password reset. They must change it at next sign-in.'); }}>Reset password</button>
                      {u.id !== me.id && <button className="ghost sm" onClick={() => run(() => api('/users/' + u.id, { method: 'PATCH', body: { active: !u.active } }))}>{u.active ? 'Disable' : 'Enable'}</button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <form className="card" onSubmit={(e) => { e.preventDefault(); run(() => api('/users', { method: 'POST', body: f }).then(() => setF({ username: '', name: '', role: 'treasurer', password: '' })), 'Account created.'); }}>
          <h2>Add a treasurer or admin</h2>
          <div className="grid">
            <label>Username<input value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} required /></label>
            <label>Full name<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></label>
            <label>Role<select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}><option value="treasurer">treasurer</option><option value="admin">admin</option><option value="owner">owner</option></select></label>
            <label>Temporary password<input type="text" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required /></label>
          </div>
          <button type="submit">Create account</button>
        </form>
        {apps.map((a) => (
          <div className="card" key={a.id}>
            <h2>Restore points: {a.name}</h2>
            <p className="muted" style={{ marginTop: 0 }}>The server keeps a snapshot of the ledger at most every 5 minutes while it is being edited (latest 200). Restoring replaces the current ledger; the current one is saved first.</p>
            <table>
              <tbody>
                {(versions[a.id] || []).slice(0, 12).map((v) => (
                  <tr key={v.id}>
                    <td>{new Date(v.savedAt.replace(' ', 'T') + 'Z').toLocaleString()}</td><td className="muted">{v.savedBy}</td><td className="muted">{Math.round(v.bytes / 1024)} KB</td>
                    <td><button className="ghost sm" onClick={() => window.confirm('Replace the current ledger with this snapshot?') && run(() => api(`/apps/${a.id}/versions/${v.id}/restore`, { method: 'POST' }), 'Restored. Reopen the dashboard.')}>Restore</button></td>
                  </tr>
                ))}
                {!(versions[a.id] || []).length && <tr><td className="muted">No snapshots yet.</td></tr>}
              </tbody>
            </table>
          </div>
        ))}
      </div>
    </div>
  );
}
