import { lazy, Suspense, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { clearToken, getToken } from './lib/api';
import Layout from './components/Layout';
import Login from './pages/Login';
import Entries from './pages/Entries';

// Lazy so the chart library stays out of the login bundle.
const Overview = lazy(() => import('./pages/Overview'));

export default function App() {
  const [authed, setAuthed] = useState(() => Boolean(getToken()));
  const logout = () => {
    clearToken();
    setAuthed(false);
  };

  useEffect(() => {
    window.addEventListener('auth:expired', logout);
    return () => window.removeEventListener('auth:expired', logout);
  }, []);

  if (!authed) {
    return (
      <Routes>
        <Route path="/login" element={<Login onLogin={() => setAuthed(true)} />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <Suspense fallback={<p className="state">Loading…</p>}>
      <Routes>
        <Route element={<Layout onLogout={logout} />}>
          <Route index element={<Overview />} />
          <Route path="entries" element={<Entries />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
