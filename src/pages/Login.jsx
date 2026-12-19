import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError, staffLogin, startMemberSession, staffSession, setStaffSession } from '../api.js';

export default function Login() {
  const nav = useNavigate();
  const [apps, setApps] = useState([]);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let off = false;
    // Only skip the form when the saved staff session is still valid. A stale token used to bounce the
    // user straight back out of /login, so the owner/admin form could never be reached.
    if (staffSession()) {
      api('/auth/me', { probe: true })
        .then(() => { if (!off) nav('/', { replace: true }); })
        .catch((e) => { if (e instanceof ApiError) setStaffSession(null); });
    }
    api('/apps/public', { token: 'none' }).then((r) => { if (!off) setApps(r.apps); }).catch(() => {});
    return () => { off = true; };
  }, [nav]);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setMsg('');
    try {
      const u = await staffLogin(username.trim(), password);
      nav(u.mustChange ? '/account?first=1' : '/', { replace: true });
    } catch (err) {
      setMsg(err.code === 'locked' ? 'Too many wrong attempts. Try again in 15 minutes.'
        : err.code === 'too_many_attempts' ? 'Too many attempts. Please wait a few minutes.'
        : 'That username or password is not right.');
    } finally { setBusy(false); }
  }

  async function memberEnter(app) {
    setBusy(true); setMsg('');
    try { await startMemberSession(); window.location.href = '/app/' + app; }
    catch { setMsg('Could not start. Check your connection and try again.'); setBusy(false); }
  }

  return (
    <div className="shell">
      <div className="wrap login">
        <header className="bar"><h1>Ledger Platform</h1></header>
        <form className="card" onSubmit={submit}>
          <h2>Treasurer and admin sign-in</h2>
          {msg && <div className="alert">{msg}</div>}
          <label>Username<input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required /></label>
          <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required /></label>
          <button type="submit" disabled={busy}>Sign in</button>
        </form>
        <div className="card">
          <h2>Members</h2>
          <p className="muted" style={{ marginTop: 0 }}>Open your group, then sign in with your member number and password to see your own ledger and statements.</p>
          <div className="row">
            {apps.map((a) => <button key={a.id} className="ghost" disabled={busy} onClick={() => memberEnter(a.id)}>{a.name}</button>)}
          </div>
        </div>
        <p className="muted">© {new Date().getFullYear()} All rights reserved. Not to be copied or reproduced without written permission from the owner.</p>
      </div>
    </div>
  );
}
