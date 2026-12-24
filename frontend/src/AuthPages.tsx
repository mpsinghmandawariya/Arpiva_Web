import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from './api';
import { useAuth, UserRole } from './AuthContext';
import { AboutUsView, ArpivaMark } from './components';
import { detectBrowserGps, lookupPlaceCoordinates, parseLatLng } from './geo';

function AuthHeroPanel({ title, subtitle }: { title: string; subtitle: string }) {
  const [aboutOpen, setAboutOpen] = useState(false);

  useEffect(() => {
    if (!aboutOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAboutOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [aboutOpen]);

  return (
    <div className="auth-hero">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 22, fontWeight: 800, letterSpacing: 1 }}>
          <ArpivaMark size={38} /> ARPIVA
        </div>
        <button
          type="button"
          className="btn btn-accent btn-sm"
          aria-expanded={aboutOpen}
          aria-label="Open About ARPIVA and Founder Mahipal Singh Deora details"
          onClick={() => setAboutOpen(true)}
        >
          About ARPIVA
        </button>
      </div>
      <div>
        <span className="badge" style={{ background: 'rgba(233,185,110,0.2)', color: '#e9b96e', marginBottom: 14 }}>
          TRUSTED DONATION ECOSYSTEM • FOUNDER: MAHIPAL SINGH DEORA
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
            <div style={{ fontSize: 18, marginBottom: 4 }}>📍</div>
            <strong style={{ fontSize: 13 }}>50 km Proof-Verified Pickups</strong>
            <div style={{ fontSize: 12, opacity: 0.78, marginTop: 2 }}>GPS matching & photo proof to NGO receipt</div>
          </div>
        </div>
        <div className="auth-showcase-card" style={{ marginTop: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#e9b96e', letterSpacing: 0.8 }}>ABOUT US • FOUNDED BY</div>
            <strong style={{ fontSize: 15 }}>Mahipal Singh Deora</strong>
            <div style={{ fontSize: 12, opacity: 0.82 }}>Building transparent community giving, real-time relief & animal care.</div>
          </div>
          <button type="button" className="btn btn-outline btn-sm" style={{ color: '#fff', borderColor: 'rgba(255,255,255,0.45)' }} onClick={() => setAboutOpen(true)}>
            Read More →
          </button>
        </div>
      </div>
      <div style={{ fontSize: 12.5, opacity: 0.75 }}>ARPIVA • Founded by Mahipal Singh Deora • MongoDB • Express • React • Node.js</div>

      {aboutOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="About ARPIVA"
          style={{ color: 'var(--text)' }}
          onClick={() => setAboutOpen(false)}
        >
          <div className="modal-card" style={{ maxWidth: 860 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h2 style={{ margin: 0, color: 'var(--primary)' }}>About ARPIVA</h2>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setAboutOpen(false)}>Close</button>
            </div>
            <AboutUsView roleLabel="Platform Overview" />
          </div>
        </div>
      )}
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
  const [city, setCity] = useState('');
  const [latStr, setLatStr] = useState('');
  const [lngStr, setLngStr] = useState('');
  const [locBusy, setLocBusy] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const detectRegGps = async () => {
    setError('');
    setLocBusy(true);
    try {
      const gps = await detectBrowserGps();
      setLatStr(String(gps.latitude));
      setLngStr(String(gps.longitude));
      if (gps.city && !city.trim()) setCity(gps.city);
    } catch (err: any) {
      setError(err?.message || 'Could not detect GPS location.');
    } finally {
      setLocBusy(false);
    }
  };

  const lookupRegCity = async () => {
    setError('');
    if (!city.trim()) {
      setError('Enter your city or pincode first to find coordinates.');
      return;
    }
    setLocBusy(true);
    try {
      const found = await lookupPlaceCoordinates(city);
      if (!found) {
        setError('Could not find coordinates for that city. Try another city name or enter lat/lng.');
      } else {
        setLatStr(String(found.latitude));
        setLngStr(String(found.longitude));
      }
    } finally {
      setLocBusy(false);
    }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password !== confirmPwd) {
      setError('Passwords do not match.');
      return;
    }
    const coords = parseLatLng(latStr, lngStr);
    if ((latStr.trim() || lngStr.trim()) && !coords) {
      setError('Enter valid latitude (-90 to 90) and longitude (-180 to 180) coordinates.');
      return;
    }
    setBusy(true);
    try {
      await register({
        fullName,
        email,
        mobile,
        password,
        role,
        city: city.trim() || undefined,
        ...(coords ? { latitude: coords.lat, longitude: coords.lng } : {}),
      });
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
          <div style={{ background: '#f7f5ef', borderRadius: 12, padding: 12, marginBottom: 14 }}>
            <label className="label" style={{ marginBottom: 6 }}>Your Location (Used to show NGOs within 50 km)</label>
            <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
              <input
                className="input"
                placeholder="City / Pincode (e.g. Jaipur 302015)"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
              <button type="button" className="btn btn-outline btn-sm" onClick={lookupRegCity} disabled={locBusy}>
                Find
              </button>
            </div>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={detectRegGps} disabled={locBusy}>
                {locBusy ? 'Detecting...' : '📍 Use My GPS'}
              </button>
              <input
                className="input"
                style={{ flex: 1, minWidth: 100 }}
                placeholder="Lat"
                value={latStr}
                onChange={(e) => setLatStr(e.target.value)}
              />
              <input
                className="input"
                style={{ flex: 1, minWidth: 100 }}
                placeholder="Lng"
                value={lngStr}
                onChange={(e) => setLngStr(e.target.value)}
              />
            </div>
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
