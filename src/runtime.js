// Provides the small `window.claude` runtime the dashboards were written against,
// backed by this project's REST API (and therefore by MySQL):
//   claude.use('db')        -> doc()/collection() with get/set/update/delete/onSnapshot (polling)
//   claude.use('user')      -> role flags + id + profiles
//   claude.use('downloads') -> save({filename, data})
//   claude.use('assets')    -> upload(file)/delete(id) stored in MySQL
//   claude.use('member')    -> login({n, h, k, nh, ts}) member sign-in, checked by the server
// Permissions are enforced by the server (server/src/rules.js), not by this file.
import { api, ApiError } from './api.js';

const POLL_MS = 2500;
const POLL_HIDDEN_MS = 12000;

const permDenied = () => Object.assign(new Error('permission-denied'), { code: 'permission-denied' });
const mapErr = (e) => (e instanceof ApiError && (e.status === 401 || e.status === 403) ? permDenied() : e);

function docSnap(path, r) {
  const data = r && r.exists ? r.data : undefined;
  return { id: path.split('/').pop(), exists: !!(r && r.exists), data: () => data, metadata: { hasPendingWrites: false, fromCache: false } };
}

function poll(fn, onError) {
  let stopped = false, timer = null;
  const tick = async () => {
    if (stopped) return;
    try { await fn(); } catch (e) {
      if (e instanceof ApiError && (e.status === 401 || e.status === 403)) { stopped = true; onError && onError(permDenied()); return; }
    }
    if (!stopped) timer = setTimeout(tick, document.hidden ? POLL_HIDDEN_MS : POLL_MS);
  };
  tick();
  return () => { stopped = true; clearTimeout(timer); };
}

function makeDb(app) {
  const q = (p) => encodeURIComponent(p);
  const doc = (path) => ({
    get: () => api(`/apps/${app}/doc?path=${q(path)}`).then((r) => docSnap(path, r), (e) => { throw mapErr(e); }),
    set: (data) => api(`/apps/${app}/doc?path=${q(path)}`, { method: 'PUT', body: { mode: 'set', data } }).then(() => undefined, (e) => { throw mapErr(e); }),
    update: (data) => api(`/apps/${app}/doc?path=${q(path)}`, { method: 'PUT', body: { mode: 'update', data } }).then(() => undefined, (e) => { throw mapErr(e); }),
    delete: () => api(`/apps/${app}/doc?path=${q(path)}`, { method: 'DELETE' }).then(() => undefined, (e) => { throw mapErr(e); }),
    onSnapshot: (cb, err) => {
      let v = -1;
      return poll(async () => {
        const r = await api(`/apps/${app}/doc?path=${q(path)}${v >= 0 ? '&v=' + v : ''}`);
        if (r.unchanged) return;
        v = r.version || 0;
        cb(docSnap(path, r));
      }, err);
    },
  });
  const collection = (name) => ({
    onSnapshot: (cb, err) => {
      let sig = '';
      return poll(async () => {
        const r = await api(`/apps/${app}/collection?name=${q(name)}${sig ? '&sig=' + q(sig) : ''}`);
        if (r.unchanged) return;
        sig = r.sig;
        cb({ docs: r.docs.map((d) => ({ id: d.id, exists: true, data: () => d.data, metadata: {} })), metadata: { hasPendingWrites: false, fromCache: false } });
      }, err);
    },
  });
  return { doc, collection };
}

function makeAssets(app, token) {
  return {
    upload: async (file, opts) => {
      const type = (opts && opts.type) || file.type || 'application/octet-stream';
      const res = await fetch(`/api/apps/${app}/assets`, {
        method: 'POST',
        headers: { 'content-type': type, 'x-filename': encodeURIComponent(file.name || 'file'), authorization: 'Bearer ' + token },
        body: file,
      });
      if (res.status === 413) throw Object.assign(new Error('too_large'), { code: 'too_large' });
      if (res.status === 415) throw Object.assign(new Error('unsupported_type'), { code: 'unsupported_type' });
      if (!res.ok) throw Object.assign(new Error('upload_failed'), { code: 'error' });
      return res.json();
    },
    delete: (id) => api(`/apps/${app}/assets/${id}`, { method: 'DELETE' }),
  };
}

export function installRuntime({ app, token, user }) {
  const staff = ['owner', 'admin', 'treasurer'].includes(user.role);
  const ns = {
    db: makeDb(app),
    user: {
      canEdit: () => Promise.resolve(staff),
      isOwner: () => Promise.resolve(user.role === 'owner'),
      can: () => Promise.resolve(staff),
      id: () => Promise.resolve(staff ? 's_' + user.id : user.id),
      me: () => Promise.resolve({ id: staff ? 's_' + user.id : user.id, name: user.name || '' }),
      profiles: (ids) => api('/users/profiles', { method: 'POST', body: { ids } }).then((r) => r.profiles, () => ({})),
    },
    member: {
      login: (body) => api('/auth/member-login', { method: 'POST', body: { app, ...body } }),
    },
    downloads: {
      save: ({ filename, data }) => new Promise((resolve, reject) => {
        try {
          const blob = data instanceof Blob ? data : new Blob([data]);
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url; a.download = filename; a.rel = 'noopener';
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 4000);
          resolve();
        } catch (e) { reject(e); }
      }),
    },
  };
  if (staff) ns.assets = makeAssets(app, token);
  window.claude = { use: (name) => Promise.resolve(ns[name] || null) };
}