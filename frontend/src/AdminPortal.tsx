import React, { useEffect, useRef, useState } from 'react';
import { api } from './api';
import { useAuth } from './AuthContext';
import { AboutUsView, ArpivaMark, AuthImage, DonationJourneyBar, FormErrorBanner, LightboxModal, NotificationBell, StatusBadge } from './components';
import { detectBrowserGps, lookupPlaceCoordinates, parseLatLng } from './geo';

export function AdminPortal() {
  const { user, logout } = useAuth();
  const [tab, setTab] = useState<'dashboard' | 'users' | 'ngos' | 'pickers' | 'donations' | 'marketplace' | 'incidents' | 'categories' | 'complaints' | 'reports' | 'settings' | 'about'>('dashboard');
  const [metrics, setMetrics] = useState<any>({});
  const [charts, setCharts] = useState<any>({});
  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [ngos, setNgos] = useState<any[]>([]);
  const [pickers, setPickers] = useState<any[]>([]);
  const [donations, setDonations] = useState<any[]>([]);
  const [mktProducts, setMktProducts] = useState<any[]>([]);
  const [mktOrders, setMktOrders] = useState<any[]>([]);
  const [incidents, setIncidents] = useState<any[]>([]);
  const [incTitle, setIncTitle] = useState('');
  const [incType, setIncType] = useState('FLOOD');
  const [incUrgency, setIncUrgency] = useState('CRITICAL');
  const [incLoc, setIncLoc] = useState('');
  const [incLat, setIncLat] = useState('');
  const [incLng, setIncLng] = useState('');
  const [streamConnected, setStreamConnected] = useState(false);
  const [respondTarget, setRespondTarget] = useState<any>(null);
  const [respStatus, setRespStatus] = useState<'RESPONDING' | 'RELIEF_DISPATCHED' | 'ON_SITE' | 'RESOLVED'>('RESPONDING');
  const [respMsg, setRespMsg] = useState('');
  const [respLat, setRespLat] = useState('');
  const [respLng, setRespLng] = useState('');
  const [incFamilies, setIncFamilies] = useState(10);
  const [incGoal, setIncGoal] = useState(100000);
  const [incBeneficiary, setIncBeneficiary] = useState('');
  const [incStory, setIncStory] = useState('');
  const [incUpi, setIncUpi] = useState('');
  const [categories, setCategories] = useState<any[]>([]);
  const [complaints, setComplaints] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [moneyLogs, setMoneyLogs] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>({ minMoneyDonationInr: 1, maxMoneyDonationInr: 100000, maxUploadSizeMb: 5, maintenanceMode: false });

  // New Marketplace product form
  const [prodName, setProdName] = useState('');
  const [prodCat, setProdCat] = useState('Stationery');
  const [prodPrice, setProdPrice] = useState(250);
  const [prodUnit, setProdUnit] = useState('kit');
  const [prodStock, setProdStock] = useState(100);
  const [prodTag, setProdTag] = useState('Featured');
  const [prodDesc, setProdDesc] = useState('');
  const [prodImageUrl, setProdImageUrl] = useState('');

  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  // Filters & Modals
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [donSearch, setDonSearch] = useState('');
  const [donFilter, setDonFilter] = useState('ALL');

  const [upiModalNgo, setUpiModalNgo] = useState<any>(null);
  const [upiInput, setUpiInput] = useState('');
  const [upiMerchantInput, setUpiMerchantInput] = useState('');

  // Assign/Reassign picker modal
  const [dispatchDon, setDispatchDon] = useState<any>(null);
  const [dispatchPickerId, setDispatchPickerId] = useState('');
  const [dispatchNote, setDispatchNote] = useState('');

  // Reason prompt modal (verify NGO/Picker or suspend user)
  const [reasonModal, setReasonModal] = useState<{ title: string; placeholder: string; onConfirm: (reason: string) => Promise<void> } | null>(null);
  const [reasonText, setReasonText] = useState('');

  // Category creation
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');

  // Complaint modal
  const [cmpModal, setCmpModal] = useState<any>(null);
  const [cmpStatus, setCmpStatus] = useState('UNDER_REVIEW');
  const [cmpInternal, setCmpInternal] = useState('');
  const [cmpResolution, setCmpResolution] = useState('');

  // Reports filter
  const [repStatus, setRepStatus] = useState('ALL');
  const [repCategory, setRepCategory] = useState('ALL');
  const [repRows, setRepRows] = useState<any[]>([]);

  const [formError, setFormError] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);
  const showToast = (text: string, isError = false) => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast({ text, isError });
    if (isError) {
      setFormError(text);
    } else {
      setFormError(null);
    }
    toastTimer.current = window.setTimeout(() => setToast(null), isError ? 7500 : 4000);
  };

  useEffect(() => {
    setFormError(null);
  }, [tab]);

  const load = async () => {
    try {
      const [d, u, n, p, don, s, cat, cmp, aud, mny, rep, mp, mo, incs] = await Promise.all([
        api.get('/admin/dashboard'),
        api.get('/admin/users'),
        api.get('/admin/ngos'),
        api.get('/admin/pickers'),
        api.get('/admin/donations'),
        api.get('/admin/settings'),
        api.get('/admin/categories'),
        api.get('/admin/complaints'),
        api.get('/admin/audit-logs'),
        api.get('/admin/money-qr').catch(() => ({ data: [] })),
        api.get('/admin/reports').catch(() => ({ data: { rows: [] } })),
        api.get('/admin/products').catch(() => ({ data: [] })),
        api.get('/admin/marketplace-orders').catch(() => ({ data: [] })),
        api.get('/admin/incidents').catch(() => ({ data: [] })),
      ]);
      setMetrics(d.data.metrics || {});
      setCharts(d.data.charts || {});
      setRecentActivity(d.data.recentActivity || []);
      setUsers(u.data.items || []);
      setNgos(n.data || []);
      setPickers(p.data || []);
      setDonations(don.data.items || []);
      setSettings(s.data || {});
      setCategories(cat.data || []);
      setComplaints(cmp.data || []);
      setAuditLogs(aud.data.items || []);
      setMoneyLogs(mny.data || []);
      setRepRows(rep.data.rows || []);
      setMktProducts(mp.data || []);
      setMktOrders(mo.data || []);
      setIncidents(incs.data || []);
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Could not load admin dashboard.', true);
    }
  };

  useEffect(() => {
    load();
    const es = new EventSource('/api/v1/incidents/stream');
    es.addEventListener('connected', () => setStreamConnected(true));
    const refreshIncidents = (notice?: string) => {
      if (notice) showToast(notice);
      api.get('/admin/incidents').then((r) => setIncidents(r.data || [])).catch(() => {});
    };
    es.addEventListener('incident_reported', () => refreshIncidents('🚨 New community emergency appeal received for review!'));
    es.addEventListener('incident_created', () => refreshIncidents());
    es.addEventListener('incident_verified', () => refreshIncidents());
    es.addEventListener('incident_response', () => refreshIncidents('🚑 Live responder update posted on incident.'));
    es.addEventListener('incident_donation', () => refreshIncidents());
    es.onerror = () => setStreamConnected(false);
    return () => es.close();
  }, []);

  const verifyNgo = async (id: string, status: 'VERIFIED' | 'REJECTED' | 'MORE_INFO_REQUIRED', reason = 'Admin review') => {
    try {
      await api.post(`/admin/ngos/${id}/verify`, { status, reason });
      showToast(`NGO marked ${status}`);
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'NGO update failed.', true);
    }
  };

  const toggleNgoActive = async (n: any) => {
    try {
      await api.patch(`/admin/ngos/${n._id}/status`, { isActive: !n.isActive, reason: 'Admin status toggle' });
      showToast(`NGO ${!n.isActive ? 'activated' : 'suspended'}`);
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'NGO status update failed.', true);
    }
  };

  const saveNgoUpi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!upiModalNgo || !upiInput.trim()) return;
    try {
      await api.patch(`/admin/ngos/${upiModalNgo._id}/upi`, {
        upiId: upiInput.trim(),
        upiMerchantName: upiMerchantInput.trim() || undefined,
      });
      showToast(`Configured UPI for ${upiModalNgo.organizationName}`);
      setUpiModalNgo(null);
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Invalid UPI ID', true);
    }
  };

  const verifyPicker = async (id: string, status: 'VERIFIED' | 'REJECTED', reason = 'Admin review') => {
    try {
      await api.post(`/admin/pickers/${id}/verify`, { status, reason });
      showToast(`Picker marked ${status}`);
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Picker update failed.', true);
    }
  };

  const togglePickerActive = async (p: any) => {
    try {
      await api.patch(`/admin/pickers/${p._id}/status`, { isActive: !p.isActive, reason: 'Admin status toggle' });
      showToast(`Picker ${!p.isActive ? 'activated' : 'suspended'}`);
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Picker status update failed.', true);
    }
  };

  const toggleUser = async (u: any, reason: string) => {
    try {
      await api.patch(`/admin/users/${u._id}/status`, { active: !u.active, reason });
      showToast(`User ${!u.active ? 'activated' : 'suspended'}`);
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'User status update failed.', true);
    }
  };

  const submitDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dispatchDon || !dispatchPickerId) return;
    try {
      if (dispatchDon.status === 'PICKER_ASSIGNED') {
        await api.post(`/admin/assignments/${dispatchDon._id}/reassign`, { pickerId: dispatchPickerId, reason: dispatchNote || 'Reassigned by Admin' });
        showToast('Reassigned picker!');
      } else {
        await api.post(`/admin/donations/${dispatchDon._id}/assign-picker`, { pickerId: dispatchPickerId, notes: dispatchNote || 'Assigned by Admin' });
        showToast('Picker assigned & notified!');
      }
      setDispatchDon(null);
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Dispatch failed.', true);
    }
  };

  const cancelDispatch = async (donationId: string) => {
    try {
      await api.post(`/admin/assignments/${donationId}/cancel`, { reason: 'Cancelled by Admin' });
      showToast('Assignment cancelled.');
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Could not cancel assignment.', true);
    }
  };

  const addCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admin/categories', { categoryName: newCatName, description: newCatDesc });
      setNewCatName('');
      setNewCatDesc('');
      showToast('Category added.');
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Could not add category.', true);
    }
  };

  const toggleCategory = async (c: any) => {
    try {
      await api.patch(`/admin/categories/${c._id}`, { isActive: !c.isActive });
      showToast('Category updated.');
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Could not update category.', true);
    }
  };

  const deleteCategory = async (c: any) => {
    try {
      await api.delete(`/admin/categories/${c._id}`);
      showToast('Category deleted.');
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Cannot delete referenced category.', true);
    }
  };

  const saveComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cmpModal) return;
    try {
      await api.patch(`/admin/complaints/${cmpModal._id}`, {
        status: cmpStatus,
        internalNotes: cmpInternal,
        resolutionNotes: cmpResolution,
      });
      showToast('Complaint updated.');
      setCmpModal(null);
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Could not update complaint.', true);
    }
  };

  const loadReports = async (status = repStatus, category = repCategory) => {
    try {
      const res = await api.get('/admin/reports', { params: { status, category } });
      setRepRows(res.data.rows || []);
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Failed to load reports.', true);
    }
  };

  const downloadCsvReport = async () => {
    try {
      const res = await api.get('/admin/reports', {
        params: { status: repStatus, category: repCategory, format: 'csv' },
        responseType: 'blob',
      });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `arpiva-report-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('CSV report downloaded.');
    } catch {
      showToast('Could not download CSV report.', true);
    }
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.patch('/admin/settings', {
        minMoneyDonationInr: Number(settings.minMoneyDonationInr),
        maxMoneyDonationInr: Number(settings.maxMoneyDonationInr),
        maxUploadSizeMb: Number(settings.maxUploadSizeMb),
        maintenanceMode: Boolean(settings.maintenanceMode),
      });
      showToast('Platform settings saved.');
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Could not save settings.', true);
    }
  };

  const uploadProductPhoto = async (file: File | undefined) => {
    if (!file) return;
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.post('/uploads', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setProdImageUrl(res.data.url);
      showToast('Product image uploaded.');
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Product image upload failed.', true);
    }
  };

  const createMarketplaceProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admin/products', {
        name: prodName,
        categoryName: prodCat,
        priceInr: Number(prodPrice),
        unit: prodUnit,
        stockQty: Number(prodStock),
        tag: prodTag,
        description: prodDesc,
        imageUrl: prodImageUrl || undefined,
      });
      setProdName(''); setProdDesc(''); setProdImageUrl('');
      showToast('Marketplace product added!');
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Failed to add product.', true);
    }
  };

  const updateMktOrderStatus = async (orderId: string, status: 'DISPATCHED_TO_NGO' | 'DELIVERED_TO_NGO') => {
    try {
      await api.post(`/admin/marketplace-orders/${orderId}/status`, { status });
      showToast(`Order marked ${status}`);
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Order status update failed.', true);
    }
  };

  const createAdminIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    const coords = parseLatLng(incLat, incLng);
    if ((incLat.trim() || incLng.trim()) && !coords) {
      showToast('Enter valid latitude and longitude coordinates.', true);
      return;
    }
    try {
      await api.post('/admin/incidents', {
        title: incTitle,
        incidentType: incType,
        urgency: incUrgency,
        location: incLoc,
        ...(coords ? { latitude: coords.lat, longitude: coords.lng } : {}),
        affectedFamiliesCount: Number(incFamilies),
        goalAmountInr: Number(incGoal),
        beneficiarySummary: incBeneficiary,
        story: incStory,
        upiId: incUpi.trim() || undefined,
      });
      setIncTitle(''); setIncLoc(''); setIncLat(''); setIncLng(''); setIncBeneficiary(''); setIncStory(''); setIncUpi('');
      showToast('Incident relief panel verified & broadcast live!');
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Failed to open incident relief.', true);
    }
  };

  const submitAdminLiveResponse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!respondTarget) return;
    const coords = parseLatLng(respLat, respLng);
    if ((respLat.trim() || respLng.trim()) && !coords) {
      showToast('Enter valid responder latitude/longitude.', true);
      return;
    }
    try {
      await api.post(`/incidents/${respondTarget._id}/respond`, {
        status: respStatus,
        message: respMsg,
        ...(coords ? { latitude: coords.lat, longitude: coords.lng } : {}),
      });
      showToast(`Broadcasted real-time command response (${respStatus})!`);
      setRespondTarget(null);
      setRespMsg('');
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Failed to send response.', true);
    }
  };

  const verifyIncident = async (id: string, status: 'VERIFIED' | 'REJECTED' | 'CLOSED') => {
    try {
      await api.post(`/admin/incidents/${id}/verify`, { status });
      showToast(`Incident campaign marked ${status}.`);
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Incident update failed.', true);
    }
  };

  const verifiedActivePickers = pickers.filter((p) => p.verificationStatus === 'VERIFIED' && p.isActive);

  const filteredUsers = users.filter((u) => {
    const matchesRole = roleFilter === 'ALL' || u.role === roleFilter;
    const q = userSearch.trim().toLowerCase();
    const matchesSearch = !q || (u.fullName || '').toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q);
    return matchesRole && matchesSearch;
  });

  const filteredDonations = donations.filter((d) => {
    const matchesStatus = donFilter === 'ALL' || d.status === donFilter;
    const q = donSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      d.donationCode?.toLowerCase().includes(q) ||
      d.donorId?.fullName?.toLowerCase().includes(q) ||
      d.ngoId?.organizationName?.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const maxStatusCount = Math.max(1, ...(charts.donationsByStatus || []).map((x: any) => x.count));
  const maxCatCount = Math.max(1, ...(charts.donationsByCategory || []).map((x: any) => x.count));

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button type="button" className="sidebar-brand sidebar-brand-btn" title="Go to Dashboard" onClick={() => setTab('dashboard')}>
          <ArpivaMark /> ARPIVA • Admin
        </button>
        <button className={`nav-btn ${tab === 'dashboard' ? 'active' : ''}`} onClick={() => setTab('dashboard')}>Dashboard & Analytics</button>
        <button className={`nav-btn ${tab === 'users' ? 'active' : ''}`} onClick={() => setTab('users')}>Users ({users.length})</button>
        <button className={`nav-btn ${tab === 'ngos' ? 'active' : ''}`} onClick={() => setTab('ngos')}>
          NGOs & UPI {metrics.pendingNgoVerifications > 0 && <span className="nav-pill-count">{metrics.pendingNgoVerifications}</span>}
        </button>
        <button className={`nav-btn ${tab === 'pickers' ? 'active' : ''}`} onClick={() => setTab('pickers')}>
          Pickers {metrics.pendingPickerVerifications > 0 && <span className="nav-pill-count">{metrics.pendingPickerVerifications}</span>}
        </button>
        <button className={`nav-btn ${tab === 'donations' ? 'active' : ''}`} onClick={() => setTab('donations')}>
          Donations & Dispatch {metrics.awaitingPickerAssignment > 0 && <span className="nav-pill-count">{metrics.awaitingPickerAssignment}</span>}
        </button>
        <button className={`nav-btn ${tab === 'marketplace' ? 'active' : ''}`} onClick={() => setTab('marketplace')}>
          Marketplace {mktOrders.filter((o) => o.status === 'ORDERED').length > 0 && <span className="nav-pill-count">{mktOrders.filter((o) => o.status === 'ORDERED').length}</span>}
        </button>
        <button className={`nav-btn ${tab === 'incidents' ? 'active' : ''}`} onClick={() => setTab('incidents')}>
          Incident Relief {incidents.filter((i) => i.verificationStatus === 'PENDING').length > 0 && <span className="nav-pill-count">{incidents.filter((i) => i.verificationStatus === 'PENDING').length}</span>}
        </button>
        <button className={`nav-btn ${tab === 'categories' ? 'active' : ''}`} onClick={() => setTab('categories')}>Categories</button>
        <button className={`nav-btn ${tab === 'complaints' ? 'active' : ''}`} onClick={() => setTab('complaints')}>
          Complaints {metrics.pendingComplaints > 0 && <span className="nav-pill-count">{metrics.pendingComplaints}</span>}
        </button>
        <button className={`nav-btn ${tab === 'reports' ? 'active' : ''}`} onClick={() => setTab('reports')}>Reports, QR & Audit</button>
        <button className={`nav-btn ${tab === 'settings' ? 'active' : ''}`} onClick={() => setTab('settings')}>Settings</button>
        <button className={`nav-btn ${tab === 'about' ? 'active' : ''}`} onClick={() => setTab('about')}>About Us</button>

        <div style={{ marginTop: 'auto', paddingTop: 16 }}>
          <div style={{ fontSize: 12.5, opacity: 0.85, marginBottom: 8 }}>{user?.email}</div>
          <button className="btn btn-outline" style={{ width: '100%', color: '#fff', borderColor: 'rgba(255,255,255,0.3)' }} onClick={logout}>
            Sign Out
          </button>
        </div>
      </aside>

      <div className="main-wrap">
        <header className="topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="badge badge-danger">ADMIN CONTROL</span>
            <span style={{ fontSize: 13, color: 'var(--muted)' }}>
              {metrics.awaitingPickerAssignment ?? 0} awaiting dispatch • {metrics.pendingComplaints ?? 0} open tickets
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <NotificationBell />
          </div>
        </header>

        <main className="main-area fade-in">
          <FormErrorBanner error={formError} onDismiss={() => setFormError(null)} />
          {tab === 'dashboard' && (
            <>
              <div className="hero-banner">
                <div>
                  <div style={{ fontSize: 12, opacity: 0.85, textTransform: 'uppercase', letterSpacing: 1 }}>Platform Administration</div>
                  <h2 style={{ margin: '4px 0' }}>ARPIVA Live Operations Overview</h2>
                  <div style={{ fontSize: 14, opacity: 0.9 }}>Real-time MongoDB metrics, verification queues, picker dispatch, and compliance logs.</div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn btn-accent" onClick={() => setTab('donations')}>Dispatch Pickers</button>
                  <button className="btn btn-outline" style={{ color: '#fff', borderColor: 'rgba(255,255,255,0.4)' }} onClick={() => setTab('reports')}>Reports & CSV</button>
                </div>
              </div>

              <div className="grid-4" style={{ marginBottom: 20 }}>
                <div className="stat-card"><div className="label">Donors</div><div className="stat-value">{metrics.totalDonors ?? 0}</div></div>
                <div className="stat-card"><div className="label">NGOs ({metrics.pendingNgoVerifications ?? 0} pending)</div><div className="stat-value">{metrics.totalNgos ?? 0}</div></div>
                <div className="stat-card"><div className="label">Pickers ({metrics.pendingPickerVerifications ?? 0} pending)</div><div className="stat-value">{metrics.totalPickers ?? 0}</div></div>
                <div className="stat-card"><div className="label">Donations ({metrics.completedDonations ?? 0} confirmed)</div><div className="stat-value">{metrics.totalPhysicalDonations ?? 0}</div></div>
              </div>

              <div className="grid-2" style={{ marginBottom: 20 }}>
                <div className="card">
                  <h3 style={{ marginTop: 0 }}>Donations by Status</h3>
                  {(charts.donationsByStatus || []).length === 0 ? (
                    <p style={{ color: 'var(--muted)' }}>No donations recorded yet.</p>
                  ) : (
                    (charts.donationsByStatus || []).map((row: any) => (
                      <div key={row.status} style={{ marginBottom: 10 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 4 }}>
                          <strong>{row.status}</strong>
                          <span>{row.count}</span>
                        </div>
                        <div className="progress-track">
                          <div className="progress-fill" style={{ width: `${Math.round((row.count / maxStatusCount) * 100)}%` }} />
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="card">
                  <h3 style={{ marginTop: 0 }}>Donations by Category</h3>
                  {(charts.donationsByCategory || []).length === 0 ? (
                    <p style={{ color: 'var(--muted)' }}>No category breakdown yet.</p>
                  ) : (
                    (charts.donationsByCategory || []).map((row: any) => (
                      <div key={row.categoryName} style={{ marginBottom: 10 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 4 }}>
                          <strong>{row.categoryName}</strong>
                          <span>{row.count} items ({row.quantity} qty)</span>
                        </div>
                        <div className="progress-track">
                          <div className="progress-fill" style={{ width: `${Math.round((row.count / maxCatCount) * 100)}%`, background: 'var(--accent)' }} />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="card">
                <h3 style={{ marginTop: 0 }}>Recent Audit Activity</h3>
                {recentActivity.length === 0 ? (
                  <p style={{ color: 'var(--muted)', marginBottom: 0 }}>No recent admin activity.</p>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead><tr><th>Action</th><th>Entity</th><th>Details</th><th>Time</th></tr></thead>
                      <tbody>
                        {recentActivity.map((a) => (
                          <tr key={a._id}>
                            <td><strong>{a.action}</strong></td>
                            <td>{a.entityType}</td>
                            <td>{a.details || '-'}</td>
                            <td>{new Date(a.createdAt).toLocaleString()}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}

          {tab === 'users' && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
                <h2 style={{ margin: 0 }}>User Management</h2>
                <input className="input" style={{ maxWidth: 280 }} placeholder="Search name or email..." value={userSearch} onChange={(e) => setUserSearch(e.target.value)} />
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
                {['ALL', 'DONOR', 'NGO', 'PICKER', 'ADMIN'].map((r) => (
                  <button key={r} className={`chip ${roleFilter === r ? 'active' : ''}`} onClick={() => setRoleFilter(r)}>{r}</button>
                ))}
              </div>
              <div className="user-compact-grid">
                {filteredUsers.map((u) => (
                  <div key={u._id} className="user-compact-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <strong style={{ fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.fullName}</strong>
                      <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                        <StatusBadge status={u.role} />
                        <StatusBadge status={u.active ? 'ACTIVE' : 'SUSPENDED'} />
                      </div>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {u.email}{u.mobile ? ` • ${u.mobile}` : ''}
                    </div>
                    {u.suspensionReason && !u.active && (
                      <div style={{ fontSize: 11.5, color: 'var(--danger)' }}>Reason: {u.suspensionReason}</div>
                    )}
                    {u.role !== 'ADMIN' && (
                      <div style={{ marginTop: 2 }}>
                        <button
                          className={`btn btn-sm ${u.active ? 'btn-danger' : 'btn-primary'}`}
                          style={{ padding: '4px 10px', fontSize: 11.5 }}
                          onClick={() => {
                            setReasonText('');
                            setReasonModal({
                              title: `${u.active ? 'Suspend' : 'Activate'} ${u.fullName}`,
                              placeholder: 'Enter audit reason...',
                              onConfirm: (r) => toggleUser(u, r),
                            });
                          }}
                        >
                          {u.active ? 'Suspend' : 'Activate'}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'ngos' && (
            <>
              <h2 style={{ marginTop: 0 }}>NGO Verification & UPI Management</h2>
              <div className="grid-2">
                {ngos.map((n) => (
                  <div key={n._id} className="card card-hover">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong>{n.organizationName}</strong>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <StatusBadge status={n.verificationStatus} />
                        {!n.isActive && <StatusBadge status="SUSPENDED" />}
                      </div>
                    </div>
                    <p style={{ fontSize: 13, color: 'var(--muted)', margin: '6px 0' }}>
                      {n.location} • Reg: {n.registrationNumber || 'N/A'} • UPI: <strong>{n.upiId || 'Not set'}</strong>
                      {' '}• {n.latitude != null && n.longitude != null ? `📍 ${n.latitude}, ${n.longitude}` : '⚠️ Location Coords Missing'}
                    </p>
                    <p style={{ fontSize: 13 }}>{n.description}</p>
                    {(n.imageUrl || n.documents?.length > 0) && (
                      <div className="preview-grid" style={{ marginBottom: 12 }}>
                        {n.imageUrl && <AuthImage src={n.imageUrl} alt="Logo" onZoom={setLightboxUrl} />}
                        {(n.documents || [])
                          .filter((d: any) => d.documentType !== 'ORGANIZATION_LOGO')
                          .map((doc: any) => (
                            <AuthImage key={doc.id} src={doc.url} alt={doc.documentType} mimeType={doc.mimeType} onZoom={setLightboxUrl} />
                          ))}
                      </div>
                    )}
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {n.verificationStatus === 'VERIFIED' ? (
                        <button type="button" className="btn btn-outline btn-sm" disabled style={{ color: 'var(--success)', borderColor: 'var(--success)' }}>
                          ✓ Approved
                        </button>
                      ) : (
                        <button className="btn btn-primary btn-sm" onClick={() => verifyNgo(n._id, 'VERIFIED')}>Approve</button>
                      )}
                      <button
                        className="btn btn-outline btn-sm"
                        onClick={() => {
                          setReasonText('');
                          setReasonModal({
                            title: `Request Info • ${n.organizationName}`,
                            placeholder: 'Specify what document or detail is missing...',
                            onConfirm: (r) => verifyNgo(n._id, 'MORE_INFO_REQUIRED', r),
                          });
                        }}
                      >
                        Request Info
                      </button>
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => {
                          setReasonText('');
                          setReasonModal({
                            title: `Reject ${n.organizationName}`,
                            placeholder: 'Rejection reason...',
                            onConfirm: (r) => verifyNgo(n._id, 'REJECTED', r),
                          });
                        }}
                      >
                        Reject
                      </button>
                      <button
                        className="btn btn-accent btn-sm"
                        onClick={() => {
                          setUpiModalNgo(n);
                          setUpiInput(n.upiId || '');
                          setUpiMerchantInput(n.upiMerchantName || n.organizationName || '');
                        }}
                      >
                        Set UPI
                      </button>
                      <button className="btn btn-outline btn-sm" onClick={() => toggleNgoActive(n)}>
                        {n.isActive ? 'Suspend' : 'Activate'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'pickers' && (
            <>
              <h2 style={{ marginTop: 0 }}>Picker Verification & Status</h2>
              <div className="grid-2">
                {pickers.map((p) => (
                  <div key={p._id} className="card card-hover">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong>{p.fullName}</strong>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <StatusBadge status={p.verificationStatus} />
                        <StatusBadge status={p.isAvailable ? 'ACTIVE' : 'PENDING'} />
                      </div>
                    </div>
                    <p style={{ fontSize: 13, color: 'var(--muted)', margin: '6px 0 10px' }}>{p.city} ({p.pincode}) • {p.mobile}</p>
                    {p.documents?.length > 0 && (
                      <div className="preview-grid" style={{ marginBottom: 12 }}>
                        {p.documents.map((doc: any) => (
                          <AuthImage key={doc.id} src={doc.url} alt={doc.documentType} mimeType={doc.mimeType} onZoom={setLightboxUrl} />
                        ))}
                      </div>
                    )}
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {p.verificationStatus === 'VERIFIED' ? (
                        <button type="button" className="btn btn-outline btn-sm" disabled style={{ color: 'var(--success)', borderColor: 'var(--success)' }}>
                          ✓ Approved
                        </button>
                      ) : (
                        <button className="btn btn-primary btn-sm" onClick={() => verifyPicker(p._id, 'VERIFIED')}>Approve</button>
                      )}
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => {
                          setReasonText('');
                          setReasonModal({
                            title: `Reject Picker • ${p.fullName}`,
                            placeholder: 'Rejection reason...',
                            onConfirm: (r) => verifyPicker(p._id, 'REJECTED', r),
                          });
                        }}
                      >
                        Reject
                      </button>
                      <button className="btn btn-outline btn-sm" onClick={() => togglePickerActive(p)}>
                        {p.isActive ? 'Suspend' : 'Activate'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'donations' && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
                <h2 style={{ margin: 0 }}>Physical Donations & Picker Dispatch</h2>
                <input className="input" style={{ maxWidth: 280 }} placeholder="Search code, donor, or NGO..." value={donSearch} onChange={(e) => setDonSearch(e.target.value)} />
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 16 }}>
                {['ALL', 'PENDING', 'ACCEPTED', 'FAILED_PICKUP', 'PICKER_ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'RECEIPT_CONFIRMED', 'COMPLETED'].map((s) => (
                  <button key={s} className={`chip ${donFilter === s ? 'active' : ''}`} onClick={() => setDonFilter(s)}>{s.replace(/_/g, ' ')}</button>
                ))}
              </div>
              <div className="grid-2">
                {filteredDonations.map((d) => (
                  <div key={d._id} className="card card-hover">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong>{d.donationCode}</strong>
                      <StatusBadge status={d.status} />
                    </div>
                    <p style={{ fontSize: 13.5, margin: '6px 0' }}>
                      <strong>{d.donorId?.fullName || 'Donor'}</strong> → <strong>{d.ngoId?.organizationName || 'NGO'}</strong>
                    </p>
                    <p style={{ fontSize: 12.5, color: 'var(--muted)', margin: '0 0 6px' }}>
                      {d.pickupAddress?.city} • Slot: {d.pickupTimeSlot}
                    </p>
                    {d.activeAssignment?.pickerId && (
                      <div style={{ fontSize: 12.5, color: 'var(--info)', marginBottom: 6 }}>
                        Picker: <strong>{d.activeAssignment.pickerId.fullName}</strong> ({d.activeAssignment.status})
                      </div>
                    )}
                    <DonationJourneyBar status={d.status} />
                    {(d.itemPhotos?.length > 0 || d.pickupProofPhotos?.length > 0 || d.deliveryProofPhotos?.length > 0) && (
                      <div className="preview-grid" style={{ marginBottom: 10 }}>
                        {d.itemPhotos.map((p: any) => <AuthImage key={p.id} src={p.url} alt="Item" onZoom={setLightboxUrl} />)}
                        {d.pickupProofPhotos.map((p: any) => <AuthImage key={p.id} src={p.url} alt="Pickup" onZoom={setLightboxUrl} />)}
                        {d.deliveryProofPhotos.map((p: any) => <AuthImage key={p.id} src={p.url} alt="Delivery" onZoom={setLightboxUrl} />)}
                      </div>
                    )}
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {['ACCEPTED', 'FAILED_PICKUP', 'PICKER_ASSIGNED'].includes(d.status) && (
                        <button
                          className="btn btn-primary btn-sm"
                          onClick={() => {
                            setDispatchDon(d);
                            setDispatchPickerId(verifiedActivePickers[0]?._id || '');
                            setDispatchNote('');
                          }}
                        >
                          {d.status === 'PICKER_ASSIGNED' ? 'Reassign Picker' : 'Assign Picker'}
                        </button>
                      )}
                      {d.status === 'PICKER_ASSIGNED' && (
                        <button className="btn btn-danger btn-sm" onClick={() => cancelDispatch(d._id)}>Cancel Assignment</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'marketplace' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div className="grid-2">
                <form className="card" onSubmit={createMarketplaceProduct}>
                  <h2 style={{ marginTop: 0 }}>Add Marketplace Product</h2>
                  <div className="grid-2" style={{ marginBottom: 10 }}>
                    <div><label className="label">Product Name</label><input className="input" value={prodName} onChange={(e) => setProdName(e.target.value)} required /></div>
                    <div>
                      <label className="label">Category</label>
                      <select className="input" value={prodCat} onChange={(e) => setProdCat(e.target.value)}>
                        {categories.map((c) => <option key={c._id} value={c.categoryName}>{c.categoryName}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="grid-3" style={{ marginBottom: 10 }}>
                    <div><label className="label">Price (INR)</label><input className="input" type="number" min={1} value={prodPrice} onChange={(e) => setProdPrice(Number(e.target.value))} required /></div>
                    <div><label className="label">Unit</label><input className="input" value={prodUnit} onChange={(e) => setProdUnit(e.target.value)} required /></div>
                    <div><label className="label">Stock Qty</label><input className="input" type="number" min={1} value={prodStock} onChange={(e) => setProdStock(Number(e.target.value))} required /></div>
                  </div>
                  <div style={{ marginBottom: 10 }}><label className="label">Tag Badge</label><input className="input" value={prodTag} onChange={(e) => setProdTag(e.target.value)} /></div>
                  <div style={{ marginBottom: 10 }}><label className="label">Description</label><textarea className="input" rows={2} value={prodDesc} onChange={(e) => setProdDesc(e.target.value)} /></div>
                  <div style={{ marginBottom: 14 }}>
                    <label className="label">Product Photo (Optional)</label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        uploadProductPhoto(f);
                      }}
                    />
                    {prodImageUrl && <div className="preview-grid"><AuthImage src={prodImageUrl} alt="Product" onZoom={setLightboxUrl} /></div>}
                  </div>
                  <button className="btn btn-primary">Publish Product to Marketplace</button>
                </form>

                <div className="card">
                  <h2 style={{ marginTop: 0 }}>Catalog ({mktProducts.length} products)</h2>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 420, overflowY: 'auto' }}>
                    {mktProducts.map((p) => (
                      <div key={p._id} className="card" style={{ padding: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <strong>{p.name}</strong>
                          <div style={{ fontSize: 12, color: 'var(--muted)' }}>{p.categoryName} • ₹{p.priceInr}/{p.unit} • Stock: {p.stockQty}</div>
                        </div>
                        <StatusBadge status={p.isActive ? 'ACTIVE' : 'SUSPENDED'} />
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="card">
                <h2 style={{ marginTop: 0 }}>Marketplace Supply Orders ({mktOrders.length})</h2>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th>Order</th><th>Donor</th><th>NGO Recipient</th><th>Items</th><th>Total</th><th>Status</th><th>Action</th></tr></thead>
                    <tbody>
                      {mktOrders.map((o) => (
                        <tr key={o._id}>
                          <td><strong>{o.orderCode}</strong></td>
                          <td>{o.donorId?.fullName || 'Donor'}</td>
                          <td>{o.ngoId?.organizationName || 'NGO'}</td>
                          <td>{(o.items || []).map((i: any) => `${i.quantity}× ${i.name}`).join(', ')}</td>
                          <td><strong>₹{o.totalAmountInr}</strong></td>
                          <td><StatusBadge status={o.status} /></td>
                          <td>
                            <div style={{ display: 'flex', gap: 6 }}>
                              {o.status === 'ORDERED' && (
                                <button className="btn btn-primary btn-sm" onClick={() => updateMktOrderStatus(o._id, 'DISPATCHED_TO_NGO')}>
                                  Dispatch
                                </button>
                              )}
                              {o.status === 'DISPATCHED_TO_NGO' && (
                                <button className="btn btn-accent btn-sm" onClick={() => updateMktOrderStatus(o._id, 'DELIVERED_TO_NGO')}>
                                  Mark Delivered
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === 'incidents' && (
            <div className="grid-2">
              <form className="card" onSubmit={createAdminIncident}>
                <h2 style={{ marginTop: 0 }}>Open Verified Incident Relief Panel</h2>
                <div style={{ marginBottom: 10 }}><label className="label">Incident Title</label><input className="input" value={incTitle} onChange={(e) => setIncTitle(e.target.value)} required /></div>
                <div className="grid-2" style={{ marginBottom: 10 }}>
                  <div>
                    <label className="label">Type</label>
                    <select className="input" value={incType} onChange={(e) => setIncType(e.target.value)}>
                      <option value="FLOOD">FLOOD</option>
                      <option value="TRAIN_ACCIDENT">TRAIN_ACCIDENT</option>
                      <option value="FIRE">FIRE</option>
                      <option value="NATURAL_DISASTER">NATURAL_DISASTER</option>
                      <option value="MEDICAL_TRAGEDY">MEDICAL_TRAGEDY</option>
                      <option value="ANIMAL_WELFARE">ANIMAL_WELFARE</option>
                      <option value="OTHER">OTHER</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">Urgency</label>
                    <select className="input" value={incUrgency} onChange={(e) => setIncUrgency(e.target.value)}>
                      <option value="CRITICAL">CRITICAL</option>
                      <option value="HIGH">HIGH</option>
                      <option value="MODERATE">MODERATE</option>
                    </select>
                  </div>
                </div>
                <div className="grid-3" style={{ marginBottom: 10 }}>
                  <div><label className="label">Location</label><input className="input" value={incLoc} onChange={(e) => setIncLoc(e.target.value)} required /></div>
                  <div><label className="label">Families</label><input className="input" type="number" min={1} value={incFamilies} onChange={(e) => setIncFamilies(Number(e.target.value))} required /></div>
                  <div><label className="label">Goal (INR)</label><input className="input" type="number" min={500} value={incGoal} onChange={(e) => setIncGoal(Number(e.target.value))} required /></div>
                </div>
                <div style={{ background: '#f7f5ef', borderRadius: 10, padding: 10, marginBottom: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
                    <label className="label" style={{ marginBottom: 0 }}>Incident GPS Coordinates (Live Proximity Alerts)</label>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={async () => {
                          try {
                            const gps = await detectBrowserGps();
                            setIncLat(String(gps.latitude));
                            setIncLng(String(gps.longitude));
                            if (gps.city && !incLoc.trim()) setIncLoc([gps.city, gps.state].filter(Boolean).join(', '));
                          } catch (err: any) { showToast(err?.message || 'GPS failed.', true); }
                        }}
                      >
                        📍 Detect GPS
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={async () => {
                          if (!incLoc.trim()) return;
                          const f = await lookupPlaceCoordinates(incLoc);
                          if (f) { setIncLat(String(f.latitude)); setIncLng(String(f.longitude)); }
                        }}
                      >
                        🔍 Find
                      </button>
                    </div>
                  </div>
                  <div className="grid-2">
                    <input className="input" placeholder="Latitude (optional)" value={incLat} onChange={(e) => setIncLat(e.target.value)} />
                    <input className="input" placeholder="Longitude (optional)" value={incLng} onChange={(e) => setIncLng(e.target.value)} />
                  </div>
                </div>
                <div style={{ marginBottom: 10 }}><label className="label">Beneficiary Summary</label><input className="input" value={incBeneficiary} onChange={(e) => setIncBeneficiary(e.target.value)} required /></div>
                <div style={{ marginBottom: 10 }}><label className="label">UPI ID (Optional)</label><input className="input" value={incUpi} onChange={(e) => setIncUpi(e.target.value)} placeholder="relief@okicici" /></div>
                <div style={{ marginBottom: 14 }}><label className="label">Story & Verification Note</label><textarea className="input" rows={3} value={incStory} onChange={(e) => setIncStory(e.target.value)} required /></div>
                <button className="btn btn-primary">Verify & Publish Relief Panel</button>
              </form>

              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <h2 style={{ margin: 0 }}>All Incident Campaigns ({incidents.length})</h2>
                  <span className={`badge ${streamConnected ? 'badge-success' : 'badge-neutral'}`}>
                    {streamConnected ? '🟢 LIVE FEED' : 'CONNECTING'}
                  </span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {incidents.map((inc) => (
                    <div key={inc._id} className="incident-card" style={{ padding: 14 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <strong>{inc.title}</strong>
                        <div style={{ display: 'flex', gap: 6 }}>
                          {inc.responseStatus && <span className="badge badge-info">{inc.responseStatus}</span>}
                          <StatusBadge status={inc.verificationStatus} />
                        </div>
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                        {inc.campaignCode} • {inc.incidentType} • {inc.location}
                        {inc.latitude != null && inc.longitude != null ? ` • 📍 ${inc.latitude}, ${inc.longitude}` : ''}
                      </div>
                      <div style={{ fontSize: 13 }}>
                        <strong>₹{inc.raisedAmountInr}</strong> / ₹{inc.goalAmountInr} ({inc.supportersCount} donors)
                      </div>
                      {(inc.liveResponses || [])[0] && (
                        <div style={{ fontSize: 12, background: '#f7f5ef', padding: '6px 8px', borderRadius: 8 }}>
                          <strong>{inc.liveResponses[0].responderName}:</strong> {inc.liveResponses[0].message}
                        </div>
                      )}
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {inc.verificationStatus === 'VERIFIED' ? (
                          <button type="button" className="btn btn-outline btn-sm" disabled style={{ color: 'var(--success)', borderColor: 'var(--success)' }}>
                            ✓ Approved
                          </button>
                        ) : (
                          <button className="btn btn-primary btn-sm" onClick={() => verifyIncident(inc._id, 'VERIFIED')}>Approve / Open</button>
                        )}
                        <button
                          className="btn btn-accent btn-sm"
                          onClick={() => {
                            setRespondTarget(inc);
                            setRespStatus('RESPONDING');
                            setRespMsg('');
                            setRespLat(inc.latitude != null ? String(inc.latitude) : '');
                            setRespLng(inc.longitude != null ? String(inc.longitude) : '');
                          }}
                        >
                          🚑 Live Response
                        </button>
                        <button className="btn btn-outline btn-sm" onClick={() => verifyIncident(inc._id, 'CLOSED')}>Close</button>
                        <button className="btn btn-danger btn-sm" onClick={() => verifyIncident(inc._id, 'REJECTED')}>Reject</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'categories' && (
            <div className="grid-2">
              <form className="card" onSubmit={addCategory}>
                <h2 style={{ marginTop: 0 }}>Create Donation Category</h2>
                <div style={{ marginBottom: 12 }}><label className="label">Category Name</label><input className="input" value={newCatName} onChange={(e) => setNewCatName(e.target.value)} required /></div>
                <div style={{ marginBottom: 14 }}><label className="label">Description</label><textarea className="input" rows={2} value={newCatDesc} onChange={(e) => setNewCatDesc(e.target.value)} /></div>
                <button className="btn btn-primary">Add Category</button>
              </form>
              <div className="card">
                <h2 style={{ marginTop: 0 }}>All Categories ({categories.length})</h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {categories.map((c) => (
                    <div key={c._id} className="card" style={{ padding: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong>{c.categoryName}</strong>
                        <StatusBadge status={c.isActive ? 'ACTIVE' : 'SUSPENDED'} />
                      </div>
                      <p style={{ fontSize: 12.5, color: 'var(--muted)', margin: '4px 0 8px' }}>{c.description}</p>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button className="btn btn-outline btn-sm" onClick={() => toggleCategory(c)}>{c.isActive ? 'Deactivate' : 'Activate'}</button>
                        <button className="btn btn-danger btn-sm" onClick={() => deleteCategory(c)}>Delete</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'complaints' && (
            <>
              <h2 style={{ marginTop: 0 }}>Complaints & Support Management ({complaints.length})</h2>
              {complaints.length === 0 ? (
                <div className="card" style={{ color: 'var(--muted)' }}>No support complaints submitted yet.</div>
              ) : (
                <div className="grid-2">
                  {complaints.map((c) => (
                    <div key={c._id} className="card card-hover">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong>{c.complaintCode} • {c.subject}</strong>
                        <StatusBadge status={c.status} />
                      </div>
                      <p style={{ fontSize: 12.5, color: 'var(--muted)', margin: '6px 0' }}>
                        From: {c.userId?.fullName} ({c.userId?.role}) • {c.category}
                      </p>
                      <p style={{ fontSize: 13.5 }}>{c.description}</p>
                      {c.resolutionNotes && <div style={{ fontSize: 12.5, color: 'var(--success)', marginBottom: 8 }}>Resolution: {c.resolutionNotes}</div>}
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          setCmpModal(c);
                          setCmpStatus(c.status);
                          setCmpInternal(c.internalNotes || '');
                          setCmpResolution(c.resolutionNotes || '');
                        }}
                      >
                        Update Status & Notes
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {tab === 'reports' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
                  <h2 style={{ margin: 0 }}>Filtered Donation Reports ({repRows.length})</h2>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <select className="input" style={{ width: 'auto' }} value={repStatus} onChange={(e) => { setRepStatus(e.target.value); loadReports(e.target.value, repCategory); }}>
                      <option value="ALL">All Statuses</option>
                      {['PENDING', 'ACCEPTED', 'PICKER_ASSIGNED', 'PICKED_UP', 'DELIVERED', 'RECEIPT_CONFIRMED', 'COMPLETED'].map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                    <select className="input" style={{ width: 'auto' }} value={repCategory} onChange={(e) => { setRepCategory(e.target.value); loadReports(repStatus, e.target.value); }}>
                      <option value="ALL">All Categories</option>
                      {categories.map((c) => <option key={c._id} value={c.categoryName}>{c.categoryName}</option>)}
                    </select>
                    <button className="btn btn-primary" onClick={downloadCsvReport}>Export CSV</button>
                  </div>
                </div>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th>Code</th><th>Status</th><th>Donor</th><th>NGO</th><th>City</th><th>Items</th><th>Pickup Date</th></tr></thead>
                    <tbody>
                      {repRows.map((r, i) => (
                        <tr key={i}>
                          <td><strong>{r.donationCode}</strong></td>
                          <td><StatusBadge status={r.status} /></td>
                          <td>{r.donorName}</td>
                          <td>{r.ngoName}</td>
                          <td>{r.city}</td>
                          <td>{r.itemsSummary}</td>
                          <td>{r.pickupDate}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="card">
                <h3 style={{ marginTop: 0 }}>Money QR Intents Log ({moneyLogs.length})</h3>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th>Ref</th><th>Donor</th><th>NGO</th><th>Amount</th><th>UPI Used</th><th>Date</th></tr></thead>
                    <tbody>
                      {moneyLogs.map((m) => (
                        <tr key={m._id}>
                          <td><strong>{m.referenceCode}</strong></td>
                          <td>{m.donorId?.fullName || '-'}</td>
                          <td>{m.ngoId?.organizationName || '-'}</td>
                          <td>₹{m.amountInr}</td>
                          <td>{m.upiIdUsed}</td>
                          <td>{new Date(m.createdAt).toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="card">
                <h3 style={{ marginTop: 0 }}>Audit Logs ({auditLogs.length})</h3>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th>Actor</th><th>Action</th><th>Entity</th><th>Details</th><th>Timestamp</th></tr></thead>
                    <tbody>
                      {auditLogs.map((a) => (
                        <tr key={a._id}>
                          <td>{a.actorId?.fullName || a.actorRole}</td>
                          <td><strong>{a.action}</strong></td>
                          <td>{a.entityType}</td>
                          <td>{a.details || '-'}</td>
                          <td>{new Date(a.createdAt).toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === 'settings' && (
            <form className="card" style={{ maxWidth: 480 }} onSubmit={saveSettings}>
              <h2 style={{ marginTop: 0 }}>Platform Settings</h2>
              <div style={{ marginBottom: 12 }}>
                <label className="label">Minimum Money Donation (INR)</label>
                <input className="input" type="number" min={1} value={settings.minMoneyDonationInr ?? 1} onChange={(e) => setSettings({ ...settings, minMoneyDonationInr: e.target.value })} />
              </div>
              <div style={{ marginBottom: 12 }}>
                <label className="label">Maximum Money Donation (INR)</label>
                <input className="input" type="number" min={1} value={settings.maxMoneyDonationInr ?? 100000} onChange={(e) => setSettings({ ...settings, maxMoneyDonationInr: e.target.value })} />
              </div>
              <div style={{ marginBottom: 12 }}>
                <label className="label">Max Upload Size (MB)</label>
                <input className="input" type="number" min={1} max={10} value={settings.maxUploadSizeMb ?? 5} onChange={(e) => setSettings({ ...settings, maxUploadSizeMb: e.target.value })} />
              </div>
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, fontWeight: 600 }}>
                  <input type="checkbox" checked={Boolean(settings.maintenanceMode)} onChange={(e) => setSettings({ ...settings, maintenanceMode: e.target.checked })} />
                  Maintenance Mode
                </label>
              </div>
              <button className="btn btn-primary">Save Settings</button>
            </form>
          )}

          {tab === 'about' && <AboutUsView roleLabel="Admin" />}

          {upiModalNgo && (
            <div className="modal-backdrop" onClick={() => setUpiModalNgo(null)}>
              <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={saveNgoUpi}>
                <h3 style={{ marginTop: 0 }}>Configure UPI ID • {upiModalNgo.organizationName}</h3>
                <div style={{ marginBottom: 12 }}>
                  <label className="label">Verified UPI ID</label>
                  <input className="input" placeholder="e.g. seva@okicici" value={upiInput} onChange={(e) => setUpiInput(e.target.value)} required />
                </div>
                <div style={{ marginBottom: 16 }}>
                  <label className="label">Merchant Display Name</label>
                  <input className="input" value={upiMerchantInput} onChange={(e) => setUpiMerchantInput(e.target.value)} />
                </div>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                  <button type="button" className="btn btn-outline" onClick={() => setUpiModalNgo(null)}>Cancel</button>
                  <button className="btn btn-primary">Save UPI</button>
                </div>
              </form>
            </div>
          )}

          {dispatchDon && (
            <div className="modal-backdrop" onClick={() => setDispatchDon(null)}>
              <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={submitDispatch}>
                <h3 style={{ marginTop: 0 }}>Dispatch Picker • {dispatchDon.donationCode}</h3>
                <div style={{ marginBottom: 12 }}>
                  <label className="label">Verified Active Picker</label>
                  <select className="input" value={dispatchPickerId} onChange={(e) => setDispatchPickerId(e.target.value)} required>
                    {verifiedActivePickers.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.fullName} ({p.city} • {p.isAvailable ? 'Available' : 'Busy'})
                      </option>
                    ))}
                  </select>
                </div>
                <div style={{ marginBottom: 16 }}>
                  <label className="label">Dispatch Notes</label>
                  <input className="input" value={dispatchNote} onChange={(e) => setDispatchNote(e.target.value)} placeholder="Priority pickup instruction" />
                </div>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                  <button type="button" className="btn btn-outline" onClick={() => setDispatchDon(null)}>Cancel</button>
                  <button className="btn btn-primary" disabled={verifiedActivePickers.length === 0}>Confirm Dispatch</button>
                </div>
              </form>
            </div>
          )}

          {cmpModal && (
            <div className="modal-backdrop" onClick={() => setCmpModal(null)}>
              <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={saveComplaint}>
                <h3 style={{ marginTop: 0 }}>Manage Ticket • {cmpModal.complaintCode}</h3>
                <div style={{ marginBottom: 12 }}>
                  <label className="label">Status</label>
                  <select className="input" value={cmpStatus} onChange={(e) => setCmpStatus(e.target.value)}>
                    {['OPEN', 'UNDER_REVIEW', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div style={{ marginBottom: 12 }}>
                  <label className="label">Internal Admin Notes</label>
                  <textarea className="input" rows={2} value={cmpInternal} onChange={(e) => setCmpInternal(e.target.value)} />
                </div>
                <div style={{ marginBottom: 16 }}>
                  <label className="label">Resolution Summary (shown to user)</label>
                  <textarea className="input" rows={2} value={cmpResolution} onChange={(e) => setCmpResolution(e.target.value)} />
                </div>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                  <button type="button" className="btn btn-outline" onClick={() => setCmpModal(null)}>Cancel</button>
                  <button className="btn btn-primary">Save Ticket</button>
                </div>
              </form>
            </div>
          )}

          {reasonModal && (
            <div className="modal-backdrop" onClick={() => setReasonModal(null)}>
              <form
                className="modal-card"
                onClick={(e) => e.stopPropagation()}
                onSubmit={async (e) => {
                  e.preventDefault();
                  await reasonModal.onConfirm(reasonText.trim() || 'Admin action');
                  setReasonModal(null);
                }}
              >
                <h3 style={{ marginTop: 0 }}>{reasonModal.title}</h3>
                <div style={{ marginBottom: 14 }}>
                  <label className="label">Reason / Remarks</label>
                  <textarea className="input" rows={3} value={reasonText} onChange={(e) => setReasonText(e.target.value)} required placeholder={reasonModal.placeholder} />
                </div>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                  <button type="button" className="btn btn-outline" onClick={() => setReasonModal(null)}>Cancel</button>
                  <button className="btn btn-primary">Confirm</button>
                </div>
              </form>
            </div>
          )}

          {respondTarget && (
            <div className="modal-backdrop" onClick={() => setRespondTarget(null)}>
              <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={submitAdminLiveResponse}>
                <h3 style={{ marginTop: 0 }}>Broadcast Real-Time Command Response</h3>
                <p style={{ fontSize: 13, color: 'var(--muted)' }}>{respondTarget.title}</p>
                <div style={{ marginBottom: 10 }}>
                  <label className="label">Response Stage</label>
                  <select className="input" value={respStatus} onChange={(e) => setRespStatus(e.target.value as any)}>
                    <option value="RESPONDING">RESPONDING</option>
                    <option value="RELIEF_DISPATCHED">RELIEF_DISPATCHED</option>
                    <option value="ON_SITE">ON_SITE</option>
                    <option value="RESOLVED">RESOLVED</option>
                  </select>
                </div>
                <div style={{ marginBottom: 10 }}>
                  <label className="label">Real-Time Update</label>
                  <textarea className="input" rows={3} value={respMsg} onChange={(e) => setRespMsg(e.target.value)} required placeholder="Relief coordinator dispatched with emergency funds..." />
                </div>
                <div style={{ marginBottom: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <label className="label" style={{ marginBottom: 0 }}>Responder GPS (Optional)</label>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={async () => {
                        try {
                          const gps = await detectBrowserGps();
                          setRespLat(String(gps.latitude));
                          setRespLng(String(gps.longitude));
                        } catch (err: any) { showToast(err?.message || 'GPS failed.', true); }
                      }}
                    >
                      📍 Stamp Live GPS
                    </button>
                  </div>
                  <div className="grid-2">
                    <input className="input" placeholder="Lat" value={respLat} onChange={(e) => setRespLat(e.target.value)} />
                    <input className="input" placeholder="Lng" value={respLng} onChange={(e) => setRespLng(e.target.value)} />
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                  <button type="button" className="btn btn-outline" onClick={() => setRespondTarget(null)}>Cancel</button>
                  <button className="btn btn-danger">Send Live Update</button>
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
