import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from './api';
import { useAuth, UserRole } from './AuthContext';
import { ArpivaMark } from './components';

function AuthHeroPanel({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="auth-hero">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 22, fontWeight: 800, letterSpacing: 1 }}>
        <ArpivaMark size={38} /> ARPIVA
      </div>
      <div>
        <span className="badge" style={{ background: 'rgba(233,185,110,0.2)', color: '#e9b96e', marginBottom: 14 }}>
          TRUSTED DONATION ECOSYSTEM
        </span>
        <h1 style={{ fontSize: 40, lineHeight: 1.15, margin: '0 0 14px' }}>{title}</h1>
        <p style={{ opacity: 0.88, maxWidth: 470, lineHeight: 1.65, fontSize: 15 }}>{subtitle}</p>
        <div className="auth-showcase-grid">
          <div className="auth-showcase-card">
            <div style={{ fontSize: 18, marginBottom: 4 }}>🛒</div>
            <strong style={{ fontSize: 13 }}>NGO Marketplace</strong>
            <div style={{ fontSize: 12, opacity: 0.78, marginTop: 2 }}>Buy essentials & deliver directly to NGOs</div>
          </div>
          <div className="auth-showcase-card">
            <div style={{ fontSize: 18, marginBottom: 4 }}>🚨</div>
            <strong style={{ fontSize: 13 }}>Incident Family Relief</strong>
            <div style={{ fontSize: 12, opacity: 0.78, marginTop: 2 }}>Rapid aid for floods, rail accidents & fires</div>
          </div>
          <div className="auth-showcase-card">
            <div style={{ fontSize: 18, marginBottom: 4 }}>🐾</div>
            <strong style={{ fontSize: 13 }}>Animals & Birds Aid</strong>
            <div style={{ fontSize: 12, opacity: 0.78, marginTop: 2 }}>Donate feed, water bowls & rescue funds</div>
          </div>
          <div className="auth-showcase-card">
            <div style={{ fontSize: 18, marginBottom: 4 }}>📸</div>
            <strong style={{ fontSize: 13 }}>Proof-Verified Pickups</strong>
            <div style={{ fontSize: 12, opacity: 0.78, marginTop: 2 }}>Photo evidence from pickup to NGO receipt</div>
          </div>
        </div>
      </div>
      <div style={{ fontSize: 12.5, opacity: 0.7 }}>ARPIVA • MongoDB • Express • React • Node.js</div>
    </div>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(identifier, password);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Sign in failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-split">
      <AuthHeroPanel
        title="Give with care. Make a difference."
        subtitle="Transparent MERN donation logistics connecting Donors, verified NGOs, Field Pickers, and Administrators from doorstep pickup to verified distribution."
      />
      <div className="auth-panel">
        <form className="card fade-in" style={{ width: '100%', maxWidth: 430 }} onSubmit={onSubmit}>
          <h2 style={{ marginTop: 0 }}>Welcome back</h2>
          <p style={{ color: 'var(--muted)', fontSize: 14 }}>Sign in to your ARPIVA workspace</p>
          {error && <div className="badge badge-danger" style={{ display: 'block', marginBottom: 12, padding: 10 }}>{error}</div>}
          <div style={{ marginBottom: 14 }}>
            <label className="label">Email or Mobile</label>
            <input className="input" value={identifier} onChange={(e) => setIdentifier(e.target.value)} required placeholder="you@example.com" />
          </div>
          <div style={{ marginBottom: 10 }}>
            <label className="label">Password</label>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                className="input"
                type={showPwd ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="Enter password"
              />
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowPwd(!showPwd)}>
                {showPwd ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>
          <div style={{ textAlign: 'right', marginBottom: 16 }}>
            <Link to="/forgot-password" style={{ fontSize: 13, color: 'var(--primary)', fontWeight: 600 }}>
              Forgot password?
            </Link>
          </div>
          <button className="btn btn-primary" style={{ width: '100%' }} disabled={busy}>
            {busy ? 'Signing in...' : 'Sign In'}
          </button>
          <p style={{ marginTop: 16, fontSize: 14, textAlign: 'center' }}>
            New to ARPIVA? <Link to="/register" style={{ color: 'var(--primary)', fontWeight: 600 }}>Create account</Link>
          </p>
        </form>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [role, setRole] = useState<UserRole>('DONOR');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password !== confirmPwd) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await register({ fullName, email, mobile, password, role });
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Registration failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-split">
      <AuthHeroPanel
        title="Join the ARPIVA circle."
        subtitle="Create a Donor account to donate items, funds, or relief; register your verified NGO; or sign up as a Field Picker."
      />
      <div className="auth-panel">
        <form className="card fade-in" style={{ width: '100%', maxWidth: 450 }} onSubmit={onSubmit}>
          <h2 style={{ marginTop: 0 }}>Create Account</h2>
          {error && <div className="badge badge-danger" style={{ display: 'block', marginBottom: 12, padding: 10 }}>{error}</div>}
          <div style={{ marginBottom: 12 }}>
            <label className="label">Full Name</label>
            <input className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          </div>
          <div className="grid-2" style={{ gap: 10, marginBottom: 12 }}>
            <div>
              <label className="label">Email</label>
              <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div>
              <label className="label">Mobile (Optional)</label>
              <input className="input" value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="9876543210" />
            </div>
          </div>
          <div style={{ marginBottom: 12 }}>
            <label className="label">Account Role</label>
            <select className="input" value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
              <option value="DONOR">Donor — Donate items or money</option>
              <option value="NGO">NGO — Receive & distribute donations</option>
              <option value="PICKER">Picker — Collect & deliver donations</option>
            </select>
          </div>
          <div style={{ marginBottom: 12 }}>
            <label className="label">Password</label>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                className="input"
                type={showPwd ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="8+ chars, upper, lower, number"
              />
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowPwd(!showPwd)}>
                {showPwd ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>
          <div style={{ marginBottom: 16 }}>
            <label className="label">Confirm Password</label>
            <input
              className="input"
              type={showPwd ? 'text' : 'password'}
              value={confirmPwd}
              onChange={(e) => setConfirmPwd(e.target.value)}
              required
              placeholder="Re-enter password"
            />
          </div>
          <button className="btn btn-primary" style={{ width: '100%' }} disabled={busy}>
            {busy ? 'Creating...' : 'Create Account'}
          </button>
          <p style={{ marginTop: 16, fontSize: 14, textAlign: 'center' }}>
            Already have an account? <Link to="/login" style={{ color: 'var(--primary)', fontWeight: 600 }}>Sign in</Link>
          </p>
        </form>
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [identifier, setIdentifier] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [notice, setNotice] = useState('');
  const [devPreviewToken, setDevPreviewToken] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const requestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api.post('/auth/forgot-password', { identifier });
      setNotice(res.data?.note || res.data?.message || 'Reset verification prepared.');
      if (res.data?.devOnlyResetToken) {
        setDevPreviewToken(res.data.devOnlyResetToken);
        setToken(res.data.devOnlyResetToken);
      }
      setStep('reset');
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not request password reset.');
    } finally {
      setBusy(false);
    }
  };

  const submitReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await api.post('/auth/reset-password', { token, newPassword });
      navigate('/login');
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Password reset failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-split">
      <AuthHeroPanel
        title="Recover your access."
        subtitle="Request a single-use expiring reset token to safely update your ARPIVA password."
      />
      <div className="auth-panel">
        <div className="card fade-in" style={{ width: '100%', maxWidth: 440 }}>
          <h2 style={{ marginTop: 0 }}>Forgot Password</h2>
          {error && <div className="badge badge-danger" style={{ display: 'block', marginBottom: 12, padding: 10 }}>{error}</div>}
          {notice && <div className="badge badge-info" style={{ display: 'block', marginBottom: 12, padding: 10, lineHeight: 1.4 }}>{notice}</div>}
          {devPreviewToken && (
            <div className="badge badge-warning" style={{ display: 'block', marginBottom: 12, padding: 10, wordBreak: 'break-all' }}>
              Dev-only token preview: <strong>{devPreviewToken}</strong>
            </div>
          )}

          {step === 'request' ? (
            <form onSubmit={requestReset}>
              <div style={{ marginBottom: 16 }}>
                <label className="label">Registered Email or Mobile</label>
                <input className="input" value={identifier} onChange={(e) => setIdentifier(e.target.value)} required placeholder="you@example.com" />
              </div>
              <button className="btn btn-primary" style={{ width: '100%' }} disabled={busy}>
                {busy ? 'Preparing...' : 'Continue to Verification'}
              </button>
            </form>
          ) : (
            <form onSubmit={submitReset}>
              <div style={{ marginBottom: 12 }}>
                <label className="label">Verification / Reset Token</label>
                <input className="input" value={token} onChange={(e) => setToken(e.target.value)} required placeholder="Enter single-use reset token" />
              </div>
              <div style={{ marginBottom: 12 }}>
                <label className="label">New Password</label>
                <input className="input" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required placeholder="8+ chars, upper, lower, number" />
              </div>
              <div style={{ marginBottom: 16 }}>
                <label className="label">Confirm New Password</label>
                <input className="input" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
              </div>
              <button className="btn btn-primary" style={{ width: '100%' }} disabled={busy}>
                {busy ? 'Updating...' : 'Change Password'}
              </button>
            </form>
          )}

          <p style={{ marginTop: 16, fontSize: 14, textAlign: 'center' }}>
            <Link to="/login" style={{ color: 'var(--primary)', fontWeight: 600 }}>Back to Sign In</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
