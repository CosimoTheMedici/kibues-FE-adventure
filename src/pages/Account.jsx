import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';

export default function Account() {
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const first = sp.get('first') === '1';
  const [cur, setCur] = useState('');
  const [nw, setNw] = useState('');
  const [nw2, setNw2] = useState('');
  const [msg, setMsg] = useState('');
  const [ok, setOk] = useState(false);

  async function submit(e) {
    e.preventDefault(); setMsg('');
    if (nw !== nw2) return setMsg('The two new passwords are not the same.');
    try {
      await api('/auth/change-password', { method: 'POST', body: { current: cur, next: nw } });
      setOk(true); setTimeout(() => nav('/'), 900);
    } catch (err) {
      setMsg(err.code === 'wrong_current_password' ? 'The current password is not right.' : err.message);
    }
  }

  return (
    <div className="shell">
      <div className="wrap" style={{ maxWidth: 460 }}>
        <header className="bar"><h1>Change password</h1>{!first && <Link className="btn ghost" to="/">Back</Link>}</header>
        <form className="card" onSubmit={submit}>
          {first && <div className="alert">Please choose your own password before you continue.</div>}
          {msg && <div className="alert">{msg}</div>}
          {ok && <div className="alert ok">Password changed.</div>}
          <label>Current password<input type="password" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" required /></label>
          <label>New password (at least 8 characters; letters, numbers and symbols are allowed)<input type="password" value={nw} onChange={(e) => setNw(e.target.value)} autoComplete="new-password" required /></label>
          <label>Type the new password again<input type="password" value={nw2} onChange={(e) => setNw2(e.target.value)} autoComplete="new-password" required /></label>
          <button type="submit">Save password</button>
        </form>
      </div>
    </div>
  );
}
