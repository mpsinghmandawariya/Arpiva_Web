import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './AuthContext';

const LoginPage = lazy(() => import('./AuthPages').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('./AuthPages').then((m) => ({ default: m.RegisterPage })));
const ForgotPasswordPage = lazy(() => import('./AuthPages').then((m) => ({ default: m.ForgotPasswordPage })));
const DonorPortal = lazy(() => import('./DonorPortal').then((m) => ({ default: m.DonorPortal })));
const NgoPortal = lazy(() => import('./NgoPortal').then((m) => ({ default: m.NgoPortal })));
const PickerPortal = lazy(() => import('./PickerPortal').then((m) => ({ default: m.PickerPortal })));
const AdminPortal = lazy(() => import('./AdminPortal').then((m) => ({ default: m.AdminPortal })));

function LoadingFallback({ label = 'Loading ARPIVA workspace...' }: { label?: string }) {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
      <div className="card" style={{ textAlign: 'center', minWidth: 260, padding: 28 }}>
        <div style={{ fontSize: 28, marginBottom: 8 }}>🌿</div>
        <div style={{ fontWeight: 700, color: 'var(--primary)', marginBottom: 6 }}>{label}</div>
        <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>Optimizing modules for your role...</div>
      </div>
    </div>
  );
}

function AppRoutes() {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingFallback label="Verifying your ARPIVA session..." />;
  }

  if (!user) {
    return (
      <Suspense fallback={<LoadingFallback label="Loading sign-in screen..." />}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </Suspense>
    );
  }

  const homeByRole = {
    DONOR: <DonorPortal />,
    NGO: <NgoPortal />,
    PICKER: <PickerPortal />,
    ADMIN: <AdminPortal />,
  }[user.role];

  return (
    <Suspense fallback={<LoadingFallback label={`Loading ${user.role} portal...`} />}>
      <Routes>
        <Route path="/" element={homeByRole} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
