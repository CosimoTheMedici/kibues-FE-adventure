import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login.jsx';
import Admin from './pages/Admin.jsx';
import Account from './pages/Account.jsx';
import LedgerHost from './pages/LedgerHost.jsx';
import { staffSession } from './api.js';

function RequireStaff({ children, ownerOnly }) {
  const s = staffSession();
  if (!s) return <Navigate to="/login" replace />;
  if (ownerOnly && s.user.role !== 'owner') return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<Navigate to="/app/kibues" replace />} />
      {/* <Route path="/" element={<Navigate to="/login" replace />} /> */}
      <Route path="/account" element={<RequireStaff><Account /></RequireStaff>} />
      <Route path="/admin" element={<RequireStaff ownerOnly><Admin /></RequireStaff>} />
      <Route path="/app/:app" element={<LedgerHost />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
