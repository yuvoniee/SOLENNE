import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth';
import { useStore } from './store';
import Dashboard from './pages/Dashboard';
import Editor from './pages/Editor';
import Login from './pages/Login';
import ShareView from './pages/ShareView';

function Protected({ children }: { children: React.ReactNode }) {
  const { user, ready } = useAuth();
  if (!ready) return <div className="min-h-screen grid place-items-center font-hand text-2xl">loading…</div>;
  return user ? <>{children}</> : <Navigate to="/login" replace />;
}
export default function App() {
  const { init, user } = useAuth();
  useEffect(() => { init(); }, []);
  useEffect(() => { if (!user) useStore.getState().reset(); }, [user]);
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
      <Route path="/s/:token" element={<ShareView />} />
      <Route path="/" element={<Protected><Dashboard /></Protected>} />
      <Route path="/editor/:id" element={<Protected><Editor /></Protected>} />
    </Routes>
  );
}
