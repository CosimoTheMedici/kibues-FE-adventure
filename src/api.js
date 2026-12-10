// Small fetch wrapper + session storage. Staff and member sessions are kept separately.
const STAFF = 'ledger.staff';
const MEMBER = 'ledger.member';

const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const write = (k, v) => { try { v ? localStorage.setItem(k, JSON.stringify(v)) : localStorage.removeItem(k); } catch { /* storage blocked */ } };

export const staffSession = () => read(STAFF);
export const memberSession = () => read(MEMBER);
export const setStaffSession = (s) => write(STAFF, s);
export const setMemberSession = (s) => write(MEMBER, s);

export class ApiError extends Error {
  constructor(status, body) { super((body && (body.message || body.error)) || 'error ' + status); this.status = status; this.code = body && body.error; }
}

export async function api(path, { method = 'GET', body, token, raw } = {}) {
  const t = token || (staffSession() && staffSession().token) || (memberSession() && memberSession().token);
  const res = await fetch('/api' + path, {
    method,
    credentials: 'same-origin',
    headers: { ...(body && !raw ? { 'content-type': 'application/json' } : {}), ...(t ? { authorization: 'Bearer ' + t } : {}) },
    body: body ? (raw ? body : JSON.stringify(body)) : undefined,
  });
  let json = null;
  try { json = await res.json(); } catch { /* empty */ }
  if (!res.ok) throw new ApiError(res.status, json);
  return json;
}

export async function staffLogin(username, password) {
  const r = await api('/auth/login', { method: 'POST', body: { username, password }, token: 'none' });
  setStaffSession({ token: r.token, user: r.user });
  return r.user;
}

export async function startMemberSession() {
  const prev = memberSession();
  const r = await api('/auth/member-session', { method: 'POST', body: { token: prev && prev.token }, token: 'none' });
  setMemberSession({ token: r.token, user: r.user });
  return r;
}

export async function logout() {
  try { await api('/auth/logout', { method: 'POST' }); } catch { /* ignore */ }
  setStaffSession(null);
}

export async function downloadBackup(app) {
  const t = staffSession() && staffSession().token;
  const res = await fetch(`/api/apps/${app}/export`, { headers: { authorization: 'Bearer ' + t } });
  if (!res.ok) throw new ApiError(res.status, null);
  const blob = await res.blob();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${app}-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
