import React, { useEffect, useRef, useState } from 'react';
import { api } from './api';
import { useAuth } from './AuthContext';
import { AboutUsView, ArpivaMark, AuthImage, DonationJourneyBar, FormErrorBanner, LightboxModal, NotificationBell, StatusBadge } from './components';

export function PickerPortal() {
  const { user, logout } = useAuth();
  const [tab, setTab] = useState<'dashboard' | 'active' | 'pool' | 'proofs' | 'history' | 'profile' | 'about'>('dashboard');
  const [picker, setPicker] = useState<any>(null);
  const [openJobs, setOpenJobs] = useState<any[]>([]);
  const [myJobs, setMyJobs] = useState<any[]>([]);

  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // Registration & Profile fields
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [city, setCity] = useState('');
  const [pincode, setPincode] = useState('');
  const [docType, setDocType] = useState('DRIVING_LICENSE');

  // Failed pickup modal
  const [failTarget, setFailTarget] = useState<any>(null);
  const [failReason, setFailReason] = useState('');

  const toastTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  const showToast = (text: string, isError = false) => {
    setToast({ text, isError });
    if (isError) {
      setFormError(text);
    } else {
      setFormError(null);
    }
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), isError ? 7500 : 4000);
  };

  useEffect(() => {
    setFormError(null);
  }, [tab]);

  const load = async () => {
    try {
      const me = await api.get('/pickers/me');
      setPicker(me.data);
      if (me.data) {
        setFullName(me.data.fullName || '');
        setMobile(me.data.mobile || '');
        setAddressLine(me.data.addressLine || '');
        setCity(me.data.city || '');
        setPincode(me.data.pincode || '');
        const [avail, mine] = await Promise.all([
          api.get('/pickers/available-donations').catch(() => ({ data: [] })),
          api.get('/pickers/me/assignments').catch(() => ({ data: [] })),
        ]);
        setOpenJobs(avail.data || []);
        setMyJobs(mine.data || []);
      } else {
        setFullName(user?.fullName || '');
        setMobile(user?.mobile || '');
      }
    } catch (err: any) {
      if (!picker || err?.response?.status === 404) {
        setPicker(null);
      }
      if (!err?.response) {
        showToast('Network error loading picker data.', true);
      } else if (err.response.status !== 404) {
        showToast(err.response?.data?.message || 'Could not load picker workspace.', true);
      }
    }
  };

  useEffect(() => {
    load();
  }, []);

  const registerPicker = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/pickers/register', { fullName: fullName || user?.fullName, mobile, addressLine, city, pincode });
      showToast('Picker profile submitted! Now upload an ID document for Admin approval.');
      await load();
      setTab('profile');
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Registration failed.', true);
    }
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.patch('/pickers/me', { fullName, mobile, addressLine, city, pincode });
      showToast('Picker profile updated.');
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Update failed.', true);
    }
  };

  const toggleAvailability = async () => {
    if (!picker) return;
    try {
      await api.patch('/pickers/me/availability', { isAvailable: !picker.isAvailable });
      showToast(!picker.isAvailable ? 'You are now AVAILABLE for pickups.' : 'You are now OFFLINE.');
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Could not update availability.', true);
    }
  };

  const uploadIdDoc = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('documentType', docType);
      await api.post('/pickers/me/documents', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      showToast('Identity document uploaded!');
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Upload failed (JPEG/PNG/WEBP/PDF max 5MB).', true);
    } finally {
      setUploading(false);
    }
  };

  const pickJob = async (donationId: string) => {
    try {
      await api.post(`/pickers/donations/${donationId}/pick`, {});
      showToast('Pickup job claimed! Follow the collection steps.');
      await load();
      setTab('active');
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Could not claim job.', true);
    }
  };

  const runStage = async (donationId: string, endpoint: string, successText: string, body: any = {}) => {
    try {
      await api.post(`/pickers/assignments/${donationId}/${endpoint}`, body);
      showToast(successText);
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Step transition failed.', true);
    }
  };

  const uploadJobProof = async (donationId: string, type: 'pickup-proof' | 'delivery-proof', file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      await api.post(`/pickers/assignments/${donationId}/${type}`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      showToast(type === 'pickup-proof' ? 'Pickup proof uploaded!' : 'Delivery proof uploaded!');
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Proof upload failed.', true);
    } finally {
      setUploading(false);
    }
  };

  const submitFail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!failTarget) return;
    try {
      await api.post(`/pickers/assignments/${failTarget._id}/fail`, { reason: failReason });
      showToast('Failed pickup reported.');
      setFailTarget(null);
      setFailReason('');
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Could not report failed pickup.', true);
    }
  };

  const activeJobs = myJobs.filter((j) =>
    ['PICKER_ASSIGNED', 'PICKED_UP', 'IN_TRANSIT'].includes(j.status)
  );
  const completedHistory = myJobs.filter((j) =>
    !['PICKER_ASSIGNED', 'PICKED_UP', 'IN_TRANSIT'].includes(j.status)
  );

  const renderJobActions = (job: any) => {
    const aStatus = job.activeAssignment?.status || 'ACCEPTED';
    const hasPickupProof = (job.pickupProofPhotos || []).length > 0;
    const hasDeliveryProof = (job.deliveryProofPhotos || []).length > 0;

    return (
      <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
        <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 8, color: 'var(--primary)' }}>
          Assignment Stage: {aStatus.replace(/_/g, ' ')}
        </div>

        {/* Step 1: Confirm Admin assignment */}
        {aStatus === 'ASSIGNED' && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-primary btn-sm" onClick={() => runStage(job._id, 'confirm', 'Assignment confirmed!')}>
              1. Confirm Assignment
            </button>
          </div>
        )}

        {/* Step 2: Arrived at donor pickup */}
        {aStatus === 'ACCEPTED' && job.status === 'PICKER_ASSIGNED' && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-primary btn-sm" onClick={() => runStage(job._id, 'arrive-pickup', 'Marked arrived at donor pickup!')}>
              2. Mark Arrived at Donor
            </button>
          </div>
        )}

        {/* Step 3: Mandatory Pickup Proof + Confirm Collection */}
        {(aStatus === 'ARRIVED_PICKUP' || aStatus === 'ACCEPTED') && job.status === 'PICKER_ASSIGNED' && (
          <div style={{ marginTop: 10 }}>
            <label className="label">Mandatory Pickup Photo Proof</label>
            <label className="upload-dropzone" style={{ display: 'block', padding: 10, marginBottom: 8 }}>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                style={{ display: 'none' }}
                disabled={uploading}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  uploadJobProof(job._id, 'pickup-proof', f);
                }}
              />
              <strong style={{ fontSize: 12.5 }}>{uploading ? 'Uploading...' : '+ Upload Pickup Photo'}</strong>
            </label>
            {hasPickupProof && (
              <div className="preview-grid" style={{ marginBottom: 8 }}>
                {job.pickupProofPhotos.map((p: any) => <AuthImage key={p.id} src={p.url} alt="Pickup Proof" onZoom={setLightboxUrl} />)}
              </div>
            )}
            <button
              className="btn btn-primary btn-sm"
              disabled={!hasPickupProof || uploading}
              onClick={() => runStage(job._id, 'confirm-pickup', 'Collection confirmed with pickup proof!')}
            >
              3. Confirm Items Picked Up
            </button>
          </div>
        )}

        {/* Step 4: Start Transit */}
        {job.status === 'PICKED_UP' && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
            <button className="btn btn-primary btn-sm" onClick={() => runStage(job._id, 'start-transit', 'Started transit to NGO!')}>
              4. Start Transit to NGO
            </button>
          </div>
        )}

        {/* Step 5: Arrived at NGO + Mandatory Delivery Proof + Confirm Delivery */}
        {['PICKED_UP', 'IN_TRANSIT'].includes(job.status) && (
          <div style={{ marginTop: 10 }}>
            {job.status === 'IN_TRANSIT' && aStatus !== 'ARRIVED_DELIVERY' && (
              <button
                className="btn btn-outline btn-sm"
                style={{ marginBottom: 10 }}
                onClick={() => runStage(job._id, 'arrive-delivery', 'Marked arrived at NGO!')}
              >
                5. Mark Arrived at NGO
              </button>
            )}
            <label className="label">Mandatory Delivery Photo Proof</label>
            <label className="upload-dropzone" style={{ display: 'block', padding: 10, marginBottom: 8 }}>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                style={{ display: 'none' }}
                disabled={uploading}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  uploadJobProof(job._id, 'delivery-proof', f);
                }}
              />
              <strong style={{ fontSize: 12.5 }}>{uploading ? 'Uploading...' : '+ Upload Delivery Photo'}</strong>
            </label>
            {hasDeliveryProof && (
              <div className="preview-grid" style={{ marginBottom: 8 }}>
                {job.deliveryProofPhotos.map((p: any) => <AuthImage key={p.id} src={p.url} alt="Delivery Proof" onZoom={setLightboxUrl} />)}
              </div>
            )}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                className="btn btn-primary btn-sm"
                disabled={!hasDeliveryProof || uploading}
                onClick={() => runStage(job._id, 'confirm-delivery', 'Delivery confirmed! Awaiting NGO receipt.')}
              >
                6. Confirm Delivery to NGO
              </button>
            </div>
          </div>
        )}

        {['PICKER_ASSIGNED', 'PICKED_UP', 'IN_TRANSIT'].includes(job.status) && (
          <div style={{ marginTop: 10 }}>
            <button className="btn btn-danger btn-sm" onClick={() => { setFailTarget(job); setFailReason(''); }}>
              Report Failed Pickup
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button type="button" className="sidebar-brand sidebar-brand-btn" title="Go to Dashboard" onClick={() => setTab('dashboard')}>
          <ArpivaMark /> ARPIVA • Picker
        </button>
        <button className={`nav-btn ${tab === 'dashboard' ? 'active' : ''}`} onClick={() => setTab('dashboard')}>Dashboard</button>
        <button className={`nav-btn ${tab === 'active' ? 'active' : ''}`} onClick={() => setTab('active')}>
          Assigned & Active {activeJobs.length > 0 && <span className="nav-pill-count">{activeJobs.length}</span>}
        </button>
        <button className={`nav-btn ${tab === 'pool' ? 'active' : ''}`} onClick={() => setTab('pool')}>
          Available Pickups {openJobs.length > 0 && <span className="nav-pill-count">{openJobs.length}</span>}
        </button>
        <button className={`nav-btn ${tab === 'proofs' ? 'active' : ''}`} onClick={() => setTab('proofs')}>
          Pickup & Delivery Proof
        </button>
        <button className={`nav-btn ${tab === 'history' ? 'active' : ''}`} onClick={() => setTab('history')}>
          History ({completedHistory.length})
        </button>
        <button className={`nav-btn ${tab === 'profile' ? 'active' : ''}`} onClick={() => setTab('profile')}>
          Profile & ID Docs
        </button>
        <button className={`nav-btn ${tab === 'about' ? 'active' : ''}`} onClick={() => setTab('about')}>
          About Us
        </button>
        <div style={{ marginTop: 'auto', paddingTop: 16 }}>
          <div style={{ fontSize: 13, opacity: 0.85, marginBottom: 8 }}>{user?.fullName}</div>
          <button className="btn btn-outline" style={{ width: '100%', color: '#fff', borderColor: 'rgba(255,255,255,0.3)' }} onClick={logout}>
            Sign Out
          </button>
        </div>
      </aside>

      <div className="main-wrap">
        <header className="topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="badge badge-info">PICKER HUB</span>
            {picker && <StatusBadge status={picker.verificationStatus} />}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {picker && (
              <button className={`btn btn-sm ${picker.isAvailable ? 'btn-primary' : 'btn-outline'}`} onClick={toggleAvailability}>
                {picker.isAvailable ? '● Online / Available' : '○ Offline'}
              </button>
            )}
            <NotificationBell />
          </div>
        </header>

        <main className="main-area fade-in">
          <FormErrorBanner error={formError} onDismiss={() => setFormError(null)} />
          {tab === 'about' ? (
            <AboutUsView roleLabel="Picker" />
          ) : !picker ? (
            <form className="card" style={{ maxWidth: 560 }} onSubmit={registerPicker}>
              <h2 style={{ marginTop: 0 }}>Complete Picker Registration</h2>
              <p style={{ color: 'var(--muted)', fontSize: 14 }}>
                Register your details first, then upload an identity document for Admin verification.
              </p>
              <div className="grid-2" style={{ marginBottom: 12 }}>
                <div><label className="label">Full Name</label><input className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} required /></div>
                <div><label className="label">Mobile</label><input className="input" value={mobile} onChange={(e) => setMobile(e.target.value)} required /></div>
              </div>
              <div style={{ marginBottom: 12 }}><label className="label">Address</label><input className="input" value={addressLine} onChange={(e) => setAddressLine(e.target.value)} required /></div>
              <div className="grid-2" style={{ marginBottom: 16 }}>
                <div><label className="label">City</label><input className="input" value={city} onChange={(e) => setCity(e.target.value)} required /></div>
                <div><label className="label">Pincode</label><input className="input" value={pincode} onChange={(e) => setPincode(e.target.value)} required /></div>
              </div>
              <button className="btn btn-primary">Submit Picker Profile & Upload ID</button>
            </form>
          ) : (
            <>
              {picker.verificationStatus !== 'VERIFIED' && (
                <div className="card" style={{ marginBottom: 18, background: 'var(--warning-bg)', borderColor: 'var(--warning)' }}>
                  <strong>Verification Status: {picker.verificationStatus}</strong>
                  <div style={{ fontSize: 13.5, marginTop: 4 }}>
                    {picker.rejectionReason || 'Upload your ID proof in Profile & ID Docs so an Admin can approve your picker account.'}
                  </div>
                </div>
              )}

              {tab === 'dashboard' && (
                <>
                  <div className="hero-banner">
                    <div>
                      <div style={{ fontSize: 12, opacity: 0.85, textTransform: 'uppercase', letterSpacing: 1 }}>Picker Hub</div>
                      <h2 style={{ margin: '4px 0' }}>{picker.fullName}</h2>
                      <div style={{ fontSize: 13, opacity: 0.9 }}>{picker.city} ({picker.pincode}) • {picker.mobile}</div>
                    </div>
                    <div style={{ display: 'flex', gap: 10 }}>
                      <button className="btn btn-accent" onClick={() => setTab('active')}>
                        Active Deliveries ({activeJobs.length})
                      </button>
                      <button className="btn btn-outline" style={{ color: '#fff', borderColor: 'rgba(255,255,255,0.4)' }} onClick={() => setTab('pool')}>
                        Open Pool ({openJobs.length})
                      </button>
                    </div>
                  </div>

                  <div className="grid-4" style={{ marginBottom: 20 }}>
                    <div className="stat-card"><div className="label">Open Pickup Pool</div><div className="stat-value">{openJobs.length}</div></div>
                    <div className="stat-card"><div className="label">Assigned / Active</div><div className="stat-value">{activeJobs.length}</div></div>
                    <div className="stat-card"><div className="label">Delivered / Completed</div><div className="stat-value">{completedHistory.filter((j) => ['DELIVERED', 'RECEIPT_CONFIRMED', 'DISTRIBUTED', 'COMPLETED'].includes(j.status)).length}</div></div>
                    <div className="stat-card"><div className="label">Availability</div><div className="stat-value" style={{ fontSize: 20 }}>{picker.isAvailable ? 'ONLINE' : 'OFFLINE'}</div></div>
                  </div>

                  {activeJobs.length > 0 && (
                    <div className="card">
                      <h3 style={{ marginTop: 0 }}>Current Active Assignment ({activeJobs[0].donationCode})</h3>
                      <p style={{ fontSize: 13.5, color: 'var(--muted)' }}>
                        Pickup: {activeJobs[0].pickupAddress?.addressLine}, {activeJobs[0].pickupAddress?.city} → Delivery: {activeJobs[0].ngoId?.organizationName}
                      </p>
                      <button className="btn btn-primary" onClick={() => setTab('active')}>Manage Active Pickup & Delivery</button>
                    </div>
                  )}
                </>
              )}

              {tab === 'pool' && (
                <>
                  <h2 style={{ marginTop: 0 }}>Available Pickups</h2>
                  {openJobs.length === 0 ? (
                    <div className="card" style={{ color: 'var(--muted)' }}>No open pickup requests awaiting pickers right now.</div>
                  ) : (
                    <div className="grid-2">
                      {openJobs.map((job) => (
                        <div key={job.id} className="card card-hover">
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <strong>{job.donationCode}</strong>
                            <StatusBadge status={job.status} />
                          </div>
                          <p style={{ fontSize: 13.5, margin: '8px 0 4px' }}>
                            Area: <strong>{job.pickupArea}</strong>
                          </p>
                          <p style={{ fontSize: 13, color: 'var(--muted)', margin: '0 0 8px' }}>
                            NGO: {job.ngo?.organizationName} • Slot: {job.pickupTimeSlot}
                          </p>
                          <p style={{ fontSize: 13 }}>
                            Items: {(job.items || []).map((i: any) => `${i.itemName} (${i.quantity} ${i.unit})`).join(', ')}
                          </p>
                          {job.itemPhotos?.length > 0 && (
                            <div className="preview-grid" style={{ marginBottom: 10 }}>
                              {job.itemPhotos.map((p: any) => <AuthImage key={p.id} src={p.url} alt="Item" onZoom={setLightboxUrl} />)}
                            </div>
                          )}
                          <button className="btn btn-primary" disabled={!picker.isVerified || !picker.isAvailable} onClick={() => pickJob(job.id)}>
                            Claim This Pickup
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              {tab === 'active' && (
                <>
                  <h2 style={{ marginTop: 0 }}>Assigned & Active Deliveries ({activeJobs.length})</h2>
                  {activeJobs.length === 0 ? (
                    <div className="card" style={{ color: 'var(--muted)' }}>
                      No active pickup tasks right now. Check the Available Pickups pool or wait for Admin dispatch.
                    </div>
                  ) : (
                    <div className="grid-2">
                      {activeJobs.map((job) => (
                        <div key={job._id} className="card">
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <strong>{job.donationCode}</strong>
                            <StatusBadge status={job.status} />
                          </div>
                          <DonationJourneyBar status={job.status} />
                          <div className="route-ticket">
                            <div style={{ fontSize: 12.5 }}>
                              <div style={{ fontSize: 10.5, fontWeight: 800, color: 'var(--muted)', textTransform: 'uppercase' }}>Pickup From</div>
                              <strong>{job.donorId?.fullName || 'Donor'}</strong>
                              <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                                {job.pickupAddress?.addressLine}, {job.pickupAddress?.city} ({job.donorId?.mobile || job.pickupAddress?.contactNumber})
                              </div>
                            </div>
                            <div className="route-arrow">🚚 →</div>
                            <div style={{ fontSize: 12.5, textAlign: 'right' }}>
                              <div style={{ fontSize: 10.5, fontWeight: 800, color: 'var(--muted)', textTransform: 'uppercase' }}>Deliver To</div>
                              <strong>{job.ngoId?.organizationName}</strong>
                              <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                                {job.ngoId?.addressText || job.ngoId?.location}
                              </div>
                            </div>
                          </div>
                          <div style={{ fontSize: 13, color: 'var(--muted)' }}>
                            Items: {(job.items || []).map((i: any) => `${i.itemName} (${i.quantity} ${i.unit})`).join(', ')}
                          </div>
                          {job.itemPhotos?.length > 0 && (
                            <div className="preview-grid">
                              {job.itemPhotos.map((p: any) => <AuthImage key={p.id} src={p.url} alt="Item" onZoom={setLightboxUrl} />)}
                            </div>
                          )}
                          {renderJobActions(job)}
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              {tab === 'proofs' && (
                <>
                  <h2 style={{ marginTop: 0 }}>Uploaded Pickup & Delivery Proofs</h2>
                  {myJobs.filter((j) => j.pickupProofPhotos?.length > 0 || j.deliveryProofPhotos?.length > 0).length === 0 ? (
                    <div className="card" style={{ color: 'var(--muted)' }}>
                      No pickup or delivery proof photos uploaded yet. Upload proofs inside your Active Deliveries tab.
                    </div>
                  ) : (
                    <div className="grid-2">
                      {myJobs.filter((j) => j.pickupProofPhotos?.length > 0 || j.deliveryProofPhotos?.length > 0).map((job) => (
                      <div key={job._id} className="card">
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <strong>{job.donationCode}</strong>
                          <StatusBadge status={job.status} />
                        </div>
                        {job.pickupProofPhotos?.length > 0 && (
                          <div style={{ marginTop: 8 }}>
                            <div className="label">Pickup Proof</div>
                            <div className="preview-grid">
                              {job.pickupProofPhotos.map((p: any) => <AuthImage key={p.id} src={p.url} alt="Pickup" onZoom={setLightboxUrl} />)}
                            </div>
                          </div>
                        )}
                        {job.deliveryProofPhotos?.length > 0 && (
                          <div style={{ marginTop: 8 }}>
                            <div className="label">Delivery Proof</div>
                            <div className="preview-grid">
                              {job.deliveryProofPhotos.map((p: any) => <AuthImage key={p.id} src={p.url} alt="Delivery" onZoom={setLightboxUrl} />)}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                    </div>
                  )}
                </>
              )}

              {tab === 'history' && (
                <>
                  <h2 style={{ marginTop: 0 }}>Assignment History ({completedHistory.length})</h2>
                  {completedHistory.length === 0 ? (
                    <div className="card" style={{ color: 'var(--muted)' }}>No completed or past assignments yet.</div>
                  ) : (
                    <div className="grid-2">
                      {completedHistory.map((job) => (
                        <div key={job._id} className="card card-hover">
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <strong>{job.donationCode}</strong>
                            <StatusBadge status={job.status} />
                          </div>
                          <p style={{ fontSize: 13.5, margin: '6px 0' }}>NGO: {job.ngoId?.organizationName}</p>
                          <p style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                            {(job.items || []).map((i: any) => `${i.itemName} (${i.quantity} ${i.unit})`).join(', ')}
                          </p>
                          <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>Updated: {new Date(job.updatedAt).toLocaleString()}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              {tab === 'profile' && (
                <div className="grid-2">
                  <form className="card" onSubmit={saveProfile}>
                    <h2 style={{ marginTop: 0 }}>My Picker Profile</h2>
                    <div className="grid-2" style={{ marginBottom: 10 }}>
                      <div><label className="label">Full Name</label><input className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} required /></div>
                      <div><label className="label">Mobile</label><input className="input" value={mobile} onChange={(e) => setMobile(e.target.value)} required /></div>
                    </div>
                    <div style={{ marginBottom: 10 }}><label className="label">Address</label><input className="input" value={addressLine} onChange={(e) => setAddressLine(e.target.value)} required /></div>
                    <div className="grid-2" style={{ marginBottom: 16 }}>
                      <div><label className="label">City</label><input className="input" value={city} onChange={(e) => setCity(e.target.value)} required /></div>
                      <div><label className="label">Pincode</label><input className="input" value={pincode} onChange={(e) => setPincode(e.target.value)} required /></div>
                    </div>
                    <button className="btn btn-primary">Save Profile</button>
                  </form>

                  <div className="card">
                    <h2 style={{ marginTop: 0 }}>Identity Verification Documents</h2>
                    <div style={{ marginBottom: 12 }}>
                      <label className="label">Document Type</label>
                      <select className="input" value={docType} onChange={(e) => setDocType(e.target.value)}>
                        <option value="DRIVING_LICENSE">Driving License</option>
                        <option value="AADHAAR_ID">National / Aadhaar ID</option>
                        <option value="PROFILE_SELFIE">Profile Photo</option>
                      </select>
                    </div>
                    <label className="upload-dropzone" style={{ display: 'block', marginBottom: 14 }}>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,application/pdf"
                        style={{ display: 'none' }}
                        disabled={uploading}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          uploadIdDoc(f);
                        }}
                      />
                      <strong>{uploading ? 'Uploading...' : '+ Upload Identity Document (Image/PDF)'}</strong>
                    </label>
                    <div className="preview-grid">
                      {(picker.documents || []).map((d: any) => (
                        <AuthImage key={d.id} src={d.url} alt={d.documentType} mimeType={d.mimeType} onZoom={setLightboxUrl} />
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {failTarget && (
            <div className="modal-backdrop" onClick={() => setFailTarget(null)}>
              <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={submitFail}>
                <h3 style={{ marginTop: 0 }}>Report Failed Pickup • {failTarget.donationCode}</h3>
                <FormErrorBanner error={formError} onDismiss={() => setFormError(null)} />
                <div style={{ marginBottom: 14 }}>
                  <label className="label">Failure Reason (required)</label>
                  <textarea className="input" rows={3} value={failReason} onChange={(e) => setFailReason(e.target.value)} required placeholder="Donor unavailable at address / invalid contact" />
                </div>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                  <button type="button" className="btn btn-outline" onClick={() => setFailTarget(null)}>Cancel</button>
                  <button className="btn btn-danger">Confirm Failed Pickup</button>
                </div>
              </form>
            </div>
          )}

          <LightboxModal url={lightboxUrl} onClose={() => setLightboxUrl(null)} />
          {toast && (
            <div className={`toast ${toast.isError ? 'error' : ''}`} role={toast.isError ? 'alert' : 'status'}>
              <span>{toast.text}</span>
              <button type="button" className="toast-close" aria-label="Dismiss message" onClick={() => setToast(null)}>
                ×
              </button>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
