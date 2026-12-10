import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api, logout, staffSession, memberSession, setMemberSession, startMemberSession } from '../api.js';
import { installRuntime } from '../runtime.js';
import { installRedesign } from '../redesign.js';
import redesignCss from '../redesign.css?raw';

// Each dashboard engine is loaded on demand from src/legacy (generated from legacy-src/*.html).
const LOADERS = {
  kibues: () => Promise.all([import('../legacy/kibues.css?raw'), import('../legacy/kibues.body.html?raw'), import('../legacy/kibues.js?raw'), import('../legacy/kibues.title.txt?raw')]),
};

const OUT = <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 4H5v16h4M16 8l4 4-4 4M20 12H9"/></svg>;

export default function LedgerHost() {
  const { app } = useParams();
  const [state, setState] = useState('loading');
  const [role, setRole] = useState('');
  const mount = useRef(null);

  useEffect(() => {
    if (!LOADERS[app]) { setState('missing'); return undefined; }
    if (window.__ledgerMounted) { window.location.reload(); return undefined; }
    let cancelled = false;
    (async () => {
      let session = staffSession();
      if (session) {
        try { await api('/auth/me'); } catch { session = null; }
      }
      if (!session) {
        try { const m = memberSession() && memberSession().token ? memberSession() : await startMemberSession(); session = m; }
        catch { setState('error'); return; }
      }
      const user = session.user;
      const [css, html, js, title] = (await LOADERS[app]()).map((m) => m.default);
      if (cancelled) return;
      window.__ledgerMounted = true;
      setRole(user.role);
      installRuntime({ app, token: session.token, user });
      document.title = title.trim();
      const st = document.createElement('style');
      st.id = 'ledger-engine-css'; st.textContent = css; document.head.appendChild(st);
      const rd = document.createElement('style');
      rd.id = 'ledger-redesign-css'; rd.textContent = redesignCss; document.head.appendChild(rd);
      mount.current.innerHTML = html;
      const sc = document.createElement('script');
      sc.textContent = js; document.body.appendChild(sc);
      installRedesign(mount.current);
      setState('ready');
    })().catch(() => setState('error'));
    return () => { cancelled = true; };
  }, [app]);

  const staff = ['owner', 'admin', 'treasurer'].includes(role);
  return (
    <>
      {state === 'ready' && <div className="sb-brand"><i>K</i><div><b>Kibues Ledger</b><small>MEMBER FINANCE</small></div></div>}
      <div ref={mount} className="rd-content" />
      {state === 'missing' && <div className="shell"><div className="wrap"><p>Unknown dashboard.</p></div></div>}
      {state === 'error' && <div className="shell"><div className="wrap"><div className="alert">Could not open the dashboard. <a href="/login">Back to sign-in</a></div></div></div>}
      {state === 'loading' && <div className="shell"><div className="wrap"><p className="muted">Opening…</p></div></div>}
      {state === 'ready' && (
        <div className="host-bar">
          {staff ? <><a href="/account">Account</a>{role === 'owner' && <a href="/admin">Users</a>}<button onClick={async () => { await logout(); window.location.href = '/login'; }}>{OUT}Sign out</button></> : <button onClick={() => { setMemberSession(null); window.location.href = '/login'; }}>{OUT}Leave</button>}
        </div>
      )}
    </>
  );
}
