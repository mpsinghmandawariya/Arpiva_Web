import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminPortal } from './AdminPortal';
import { AuthProvider, useAuth } from './AuthContext';
import { LoginPage, RegisterPage, ForgotPasswordPage } from './AuthPages';
import { DonorPortal } from './DonorPortal';
import { NgoPortal } from './NgoPortal';
import { PickerPortal } from './PickerPortal';

function AppRoutes() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
        <div style={{ fontWeight: 700, color: 'var(--primary)' }}>Loading ARPIVA...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  const homeByRole = {
    DONOR: <DonorPortal />,
    NGO: <NgoPortal />,
    PICKER: <PickerPortal />,
    ADMIN: <AdminPortal />,
  }[user.role];

  return (
    <Routes>
      <Route path="/" element={homeByRole} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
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
