import React, { useEffect, useRef, useState } from 'react';
import { api } from './api';
import { useAuth } from './AuthContext';
import { AboutUsView, ArpivaMark, AuthImage, DonationJourneyBar, FormErrorBanner, LightboxModal, NotificationBell, ProductVisual, StatusBadge } from './components';
import { detectBrowserGps, haversineKm, lookupPlaceCoordinates, parseLatLng } from './geo';

const ALL_CATEGORIES = [
  'Clothes', 'Food', 'Books', 'Stationery', 'Toys',
  'Daily-use essentials', 'Household items', 'Educational materials', 'Animals & Birds',
];

export function NgoPortal() {
  const { user, logout } = useAuth();
  const [tab, setTab] = useState<'dashboard' | 'marketplace' | 'relief' | 'donations' | 'pickups' | 'requirements' | 'pickers' | 'money' | 'profile' | 'about'>('dashboard');
  const [ngo, setNgo] = useState<any>(null);
  const [stats, setStats] = useState<any>(null);
  const [donations, setDonations] = useState<any[]>([]);
  const [requirements, setRequirements] = useState<any[]>([]);
  const [pickers, setPickers] = useState<any[]>([]);
  const [moneyLogs, setMoneyLogs] = useState<any>(null);
  const [mktProducts, setMktProducts] = useState<any[]>([]);
  const [mktOrders, setMktOrders] = useState<any[]>([]);
  const [ngoIncidents, setNgoIncidents] = useState<any[]>([]);
  const [liveIncidents, setLiveIncidents] = useState<any[]>([]);
  const [streamConnected, setStreamConnected] = useState(false);
  const [respondTarget, setRespondTarget] = useState<any>(null);
  const [respStatus, setRespStatus] = useState<'RESPONDING' | 'RELIEF_DISPATCHED' | 'ON_SITE' | 'RESOLVED'>('RESPONDING');
  const [respMsg, setRespMsg] = useState('');
  const [respLat, setRespLat] = useState('');
  const [respLng, setRespLng] = useState('');
  const [incTitle, setIncTitle] = useState('');
  const [incType, setIncType] = useState('FLOOD');
  const [incUrgency, setIncUrgency] = useState('CRITICAL');
  const [incLoc, setIncLoc] = useState('');
  const [incLat, setIncLat] = useState('');
  const [incLng, setIncLng] = useState('');
  const [incFamilies, setIncFamilies] = useState(5);
  const [incGoal, setIncGoal] = useState(50000);
  const [incBeneficiary, setIncBeneficiary] = useState('');
  const [incStory, setIncStory] = useState('');
  const [incNeeds, setIncNeeds] = useState('');
  const [incPhotoUrl, setIncPhotoUrl] = useState('');
  const [mktSearch, setMktSearch] = useState('');
  const [mktCat, setMktCat] = useState('All');
  const [mktQty, setMktQty] = useState<Record<string, number>>({});
  const [donationFilter, setDonationFilter] = useState<string>('ALL');

  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // NGO profile form fields
  const [orgName, setOrgName] = useState('');
  const [regNumber, setRegNumber] = useState('');
  const [orgType, setOrgType] = useState('');
  const [location, setLocation] = useState('');
  const [addressText, setAddressText] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pincode, setPincode] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [website, setWebsite] = useState('');
  const [desc, setDesc] = useState('');
  const [ngoLat, setNgoLat] = useState('');
  const [ngoLng, setNgoLng] = useState('');
  const [locBusy, setLocBusy] = useState(false);
  const [acceptedCats, setAcceptedCats] = useState<string[]>(['Clothes', 'Books']);
  const [docType, setDocType] = useState('REGISTRATION_CERTIFICATE');

  // Direct picker assignment by NGO
  const [assignDon, setAssignDon] = useState<any>(null);
  const [assignPickerId, setAssignPickerId] = useState('');
  const [assignNotes, setAssignNotes] = useState('');

  // Reject modal
  const [rejectTarget, setRejectTarget] = useState<any>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Distribute modal
  const [distTarget, setDistTarget] = useState<any>(null);
  const [distItemName, setDistItemName] = useState('');
  const [distQty, setDistQty] = useState(1);
  const [distRem, setDistRem] = useState(0);
  const [distUnit, setDistUnit] = useState('pieces');
  const [distBeneficiaries, setDistBeneficiaries] = useState('');
  const [distRemarks, setDistRemarks] = useState('');
  const [distComplete, setDistComplete] = useState(true);
  const [distProofId, setDistProofId] = useState('');
  const [distProofPreview, setDistProofPreview] = useState('');

  // Create Requirement Drive
  const [reqTitle, setReqTitle] = useState('');
  const [reqDesc, setReqDesc] = useState('');
  const [reqItems, setReqItems] = useState<{ categoryName: string; itemName: string; requiredQuantity: number; unit: string }[]>([]);
  const [newReqCat, setNewReqCat] = useState('Books');
  const [newReqItem, setNewReqItem] = useState('');
  const [newReqQty, setNewReqQty] = useState(20);
  const [newReqUnit, setNewReqUnit] = useState('pieces');

  // Add Picker by NGO
  const [pkName, setPkName] = useState('');
  const [pkEmail, setPkEmail] = useState('');
  const [pkMobile, setPkMobile] = useState('');
  const [pkPassword, setPkPassword] = useState('');
  const [pkAddress, setPkAddress] = useState('');
  const [pkCity, setPkCity] = useState('');
  const [pkPincode, setPkPincode] = useState('');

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
      const me = await api.get('/ngos/me');
      setNgo(me.data);
      if (me.data) {
        setOrgName(me.data.organizationName || '');
        setRegNumber(me.data.registrationNumber || '');
        setOrgType(me.data.organizationType || '');
        setLocation(me.data.location || '');
        setAddressText(me.data.addressText || '');
        setCity(me.data.city || '');
        setStateName(me.data.state || '');
        setPincode(me.data.pincode || '');
        setContactPerson(me.data.contactPerson || '');
        setContactEmail(me.data.contactEmail || '');
        setContactPhone(me.data.contactPhone || '');
        setWebsite(me.data.website || '');
        setDesc(me.data.description || '');
        setNgoLat(me.data.latitude != null ? String(me.data.latitude) : '');
        setNgoLng(me.data.longitude != null ? String(me.data.longitude) : '');
        setAcceptedCats(me.data.acceptedCategories || []);
      }
      const [s, d, r, p, m, prods, mo, incs, pubIncs] = await Promise.all([
        api.get('/ngos/me/dashboard'),
        api.get('/ngos/me/donations'),
        api.get('/ngos/requirements'),
        api.get('/ngos/me/pickers').catch(() => ({ data: [] })),
        api.get('/ngos/me/money-donations'),
        api.get('/products').catch(() => ({ data: [] })),
        api.get('/ngos/me/marketplace-orders').catch(() => ({ data: [] })),
        api.get('/ngos/me/incidents').catch(() => ({ data: [] })),
        api.get('/incidents').catch(() => ({ data: [] })),
      ]);
      setStats(s.data);
      setDonations(d.data || []);
      setRequirements(r.data || []);
      setPickers(p.data || []);
      setMoneyLogs(m.data);
      setMktProducts(prods.data || []);
      setMktOrders(mo.data || []);
      setNgoIncidents(incs.data || []);
      setLiveIncidents(pubIncs.data || []);
    } catch {
      setNgo(null);
    }
  };

  useEffect(() => {
    load();
    const es = new EventSource('/api/v1/incidents/stream');
    es.addEventListener('connected', () => setStreamConnected(true));
    const refreshOnEvent = (label?: string) => {
      if (label) showToast(label);
      api.get('/incidents').then((r) => setLiveIncidents(r.data || [])).catch(() => {});
      api.get('/ngos/me/incidents').then((r) => setNgoIncidents(r.data || [])).catch(() => {});
    };
    es.addEventListener('incident_created', () => refreshOnEvent('🚨 New live emergency incident opened!'));
    es.addEventListener('incident_verified', () => refreshOnEvent());
    es.addEventListener('incident_response', () => refreshOnEvent('🚑 Live incident response update received.'));
    es.addEventListener('incident_donation', () => refreshOnEvent());
    es.onerror = () => setStreamConnected(false);
    return () => es.close();
  }, []);

  const detectNgoGps = async () => {
    setLocBusy(true);
    try {
      const gps = await detectBrowserGps();
      setNgoLat(String(gps.latitude));
      setNgoLng(String(gps.longitude));
      if (gps.city && !city.trim()) setCity(gps.city);
      if (gps.state && !stateName.trim()) setStateName(gps.state);
      if (gps.pincode && !pincode.trim()) setPincode(gps.pincode);
      if ((gps.city || gps.state) && !location.trim()) {
        setLocation([gps.city, gps.state].filter(Boolean).join(', '));
      }
      showToast(`Detected NGO coordinates (${gps.latitude}, ${gps.longitude}).`);
    } catch (err: any) {
      showToast(err?.message || 'Could not detect GPS coordinates.', true);
    } finally {
      setLocBusy(false);
    }
  };

  const lookupNgoCoords = async () => {
    const q = [addressText, city, location, stateName, pincode].filter((x) => x.trim()).join(', ');
    if (!q) {
      showToast('Enter City, Location, or Pincode first to look up coordinates.', true);
      return;
    }
    setLocBusy(true);
    try {
      const found = await lookupPlaceCoordinates(q);
      if (!found) {
        showToast('Could not match coordinates for that address. Try a major city name or enter Lat/Lng.', true);
        return;
      }
      setNgoLat(String(found.latitude));
      setNgoLng(String(found.longitude));
      showToast(`Pinned location for ${found.label} (${found.latitude}, ${found.longitude}).`);
    } finally {
      setLocBusy(false);
    }
  };

  const registerNgo = async (e: React.FormEvent) => {
    e.preventDefault();
    const coords = parseLatLng(ngoLat, ngoLng);
    if (!coords) {
      showToast('Please set your NGO latitude and longitude (use GPS or Find from City/Address) so donors within 50 km can find you.', true);
      return;
    }
    try {
      await api.post('/ngos/register', {
        organizationName: orgName,
        registrationNumber: regNumber,
        organizationType: orgType,
        location,
        addressText,
        city,
        state: stateName,
        pincode,
        latitude: coords.lat,
        longitude: coords.lng,
        contactPerson,
        contactEmail,
        contactPhone,
        website,
        description: desc,
        acceptedCategories: acceptedCats,
      });
      showToast('NGO profile created! Now upload your verification documents.');
      await load();
      setTab('profile');
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Registration failed.', true);
    }
  };

  const updateNgoProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const coords = parseLatLng(ngoLat, ngoLng);
    if (!coords) {
      showToast('Please provide valid NGO latitude and longitude coordinates.', true);
      return;
    }
    try {
      await api.patch('/ngos/me', {
        organizationName: orgName,
        registrationNumber: regNumber,
        organizationType: orgType,
        location,
        addressText,
        city,
        state: stateName,
        pincode,
        latitude: coords.lat,
        longitude: coords.lng,
        contactPerson,
        contactEmail,
        contactPhone,
        website,
        description: desc,
        acceptedCategories: acceptedCats,
      });
      showToast('NGO profile & service coordinates updated.');
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Update failed.', true);
    }
  };

  const uploadLogo = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      await api.post('/ngos/me/logo', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      showToast('Organization logo uploaded.');
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Logo upload failed.', true);
    } finally {
      setUploading(false);
    }
  };

  const uploadDoc = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('documentType', docType);
      await api.post('/ngos/me/documents', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      showToast('Verification document uploaded.');
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Document upload failed (JPEG/PNG/WEBP/PDF max 5MB).', true);
    } finally {
      setUploading(false);
    }
  };

  const actDonation = async (id: string, action: 'accept' | 'confirm-receipt') => {
    try {
      await api.post(`/ngos/me/donations/${id}/${action}`, {});
      showToast(action === 'accept' ? 'Donation accepted!' : 'Delivery receipt independently confirmed!');
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Action failed.', true);
    }
  };

  const submitReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    try {
      await api.post(`/ngos/me/donations/${rejectTarget._id}/reject`, { reason: rejectReason });
      showToast('Donation rejected.');
      setRejectTarget(null);
      setRejectReason('');
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Rejection failed.', true);
    }
  };

  const closeDistModal = () => {
    if (distProofPreview) URL.revokeObjectURL(distProofPreview);
    setDistProofPreview('');
    setDistProofId('');
    setDistTarget(null);
  };

  const uploadDistProof = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('evidenceType', 'DISTRIBUTION_PROOF');
      const res = await api.post('/uploads', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setDistProofId(res.data.id);
      if (distProofPreview) URL.revokeObjectURL(distProofPreview);
      setDistProofPreview(URL.createObjectURL(file));
      showToast('Distribution photo uploaded.');
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Upload failed.', true);
    } finally {
      setUploading(false);
    }
  };

  const submitDistribution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!distTarget) return;
    try {
      await api.post(`/ngos/me/donations/${distTarget._id}/distribute`, {
        itemName: distItemName,
        distributedQuantity: Number(distQty),
        remainingQuantity: Number(distRem),
        unit: distUnit,
        beneficiarySummary: distBeneficiaries,
        remarks: distRemarks,
        markCompleted: distComplete,
        proofFileId: distProofId || undefined,
      });
      showToast(distComplete ? 'Distribution recorded & donation completed!' : 'Distribution recorded.');
      closeDistModal();
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Failed to record distribution.', true);
    }
  };

  const createRequirement = async (e: React.FormEvent) => {
    e.preventDefault();
    const itemsToSend =
      reqItems.length > 0
        ? reqItems
        : newReqItem.trim()
          ? [{ categoryName: newReqCat, itemName: newReqItem.trim(), requiredQuantity: Number(newReqQty) || 1, unit: newReqUnit }]
          : [];
    if (itemsToSend.length === 0) {
      showToast('Add at least one required item.', true);
      return;
    }
    try {
      await api.post('/ngos/requirements', { title: reqTitle, description: reqDesc, items: itemsToSend });
      setReqTitle('');
      setReqDesc('');
      setReqItems([]);
      setNewReqItem('');
      showToast('Requirement drive published!');
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Failed to create requirement.', true);
    }
  };

  const toggleReqStatus = async (reqId: string, nextStatus: 'ACTIVE' | 'CLOSED') => {
    try {
      await api.patch(`/ngos/requirements/${reqId}`, { status: nextStatus });
      showToast(`Requirement marked ${nextStatus}.`);
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Failed to update requirement status.', true);
    }
  };

  const addNgoPicker = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/ngos/me/pickers', {
        fullName: pkName, email: pkEmail, mobile: pkMobile, password: pkPassword,
        addressLine: pkAddress, city: pkCity, pincode: pkPincode,
      });
      setPkName(''); setPkEmail(''); setPkMobile(''); setPkPassword(''); setPkAddress(''); setPkCity(''); setPkPincode('');
      showToast('Verified Picker created & added to fleet!');
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Failed to add picker.', true);
    }
  };

  const addProductToWishlist = async (product: any) => {
    const qty = mktQty[product.id] ?? 10;
    try {
      await api.post('/ngos/requirements/from-marketplace', {
        productId: product.id,
        requiredQuantity: qty,
      });
      showToast(`Added ${qty} × ${product.name} to your NGO Marketplace Wishlist!`);
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Could not add Marketplace request.', true);
    }
  };

  const confirmMarketplaceDelivery = async (orderId: string) => {
    try {
      await api.post(`/ngos/me/marketplace-orders/${orderId}/confirm-delivery`, {});
      showToast('Confirmed delivery receipt of Marketplace supplies! Donor notified.');
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Confirmation failed.', true);
    }
  };

  const uploadNgoIncidentPhoto = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.post('/uploads', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setIncPhotoUrl(res.data.url);
      showToast('Relief photo uploaded.');
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Relief photo upload failed.', true);
    } finally {
      setUploading(false);
    }
  };

  const launchNgoIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    const coords = parseLatLng(incLat, incLng);
    if ((incLat.trim() || incLng.trim()) && !coords) {
      showToast('Enter valid latitude and longitude coordinates.', true);
      return;
    }
    try {
      await api.post('/ngos/me/incidents', {
        title: incTitle,
        incidentType: incType,
        urgency: incUrgency,
        location: incLoc,
        ...(coords ? { latitude: coords.lat, longitude: coords.lng } : {}),
        affectedFamiliesCount: Number(incFamilies),
        goalAmountInr: Number(incGoal),
        beneficiarySummary: incBeneficiary,
        story: incStory,
        neededItemsSummary: incNeeds,
        photoUrl: incPhotoUrl || undefined,
      });
      setIncTitle(''); setIncLoc(''); setIncLat(''); setIncLng(''); setIncBeneficiary(''); setIncStory(''); setIncNeeds(''); setIncPhotoUrl('');
      showToast('Emergency Incident Relief Panel published & broadcasted live!');
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Failed to launch relief appeal.', true);
    }
  };

  const submitLiveResponse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!respondTarget) return;
    const coords = parseLatLng(respLat, respLng);
    if ((respLat.trim() || respLng.trim()) && !coords) {
      showToast('Enter valid responder latitude/longitude.', true);
      return;
    }
    try {
      await api.post(`/incidents/${respondTarget.id || respondTarget._id}/respond`, {
        status: respStatus,
        message: respMsg,
        ...(coords ? { latitude: coords.lat, longitude: coords.lng } : {}),
      });
      showToast(`Live response broadcasted (${respStatus})!`);
      setRespondTarget(null);
      setRespMsg('');
      await load();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Could not send live response.', true);
    }
  };

  const filteredMktProducts = mktProducts.filter((p) => {
    const matchesCat = mktCat === 'All' || p.categoryName === mktCat;
    const q = mktSearch.trim().toLowerCase();
    const matchesSearch = !q || p.name?.toLowerCase().includes(q) || p.description?.toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  const filteredDonations = donations.filter((d) =>
    donationFilter === 'ALL' ? true : d.status === donationFilter
  );

  const pickupStageDonations = donations.filter((d) =>
    ['ACCEPTED', 'PICKER_ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'RECEIPT_CONFIRMED', 'DISTRIBUTED', 'COMPLETED'].includes(d.status)
  );

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button type="button" className="sidebar-brand sidebar-brand-btn" title="Go to Dashboard" onClick={() => setTab('dashboard')}>
          <ArpivaMark /> ARPIVA • NGO
        </button>
        <button className={`nav-btn ${tab === 'dashboard' ? 'active' : ''}`} onClick={() => setTab('dashboard')}>Dashboard</button>
        <button className={`nav-btn ${tab === 'marketplace' ? 'active' : ''}`} onClick={() => setTab('marketplace')}>
          Marketplace {mktOrders.filter((o) => o.status !== 'RECEIVED_BY_NGO').length > 0 && <span className="nav-pill-count">{mktOrders.filter((o) => o.status !== 'RECEIVED_BY_NGO').length}</span>}
        </button>
        <button className={`nav-btn ${tab === 'relief' ? 'active' : ''}`} onClick={() => setTab('relief')}>
          Incident Relief {ngoIncidents.length > 0 && <span className="nav-pill-count">{ngoIncidents.length}</span>}
        </button>
        <button className={`nav-btn ${tab === 'donations' ? 'active' : ''}`} onClick={() => setTab('donations')}>
          Donation Requests {stats?.pending > 0 && <span className="nav-pill-count">{stats.pending}</span>}
        </button>
        <button className={`nav-btn ${tab === 'pickups' ? 'active' : ''}`} onClick={() => setTab('pickups')}>
          Pickups & Receipt
        </button>
        <button className={`nav-btn ${tab === 'requirements' ? 'active' : ''}`} onClick={() => setTab('requirements')}>
          Requirements
        </button>
        <button className={`nav-btn ${tab === 'pickers' ? 'active' : ''}`} onClick={() => setTab('pickers')}>
          Pickers Fleet
        </button>
        <button className={`nav-btn ${tab === 'money' ? 'active' : ''}`} onClick={() => setTab('money')}>
          Money QR Logs
        </button>
        <button className={`nav-btn ${tab === 'profile' ? 'active' : ''}`} onClick={() => setTab('profile')}>
          Profile & Docs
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
            <span className="badge badge-info">NGO WORKSPACE</span>
            {ngo && <StatusBadge status={ngo.verificationStatus} />}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <NotificationBell />
            <span style={{ fontSize: 13, fontWeight: 600 }}>{ngo?.organizationName || user?.fullName}</span>
          </div>
        </header>

        <main className="main-area fade-in">
          <FormErrorBanner error={formError} onDismiss={() => setFormError(null)} />
          {tab === 'about' ? (
            <AboutUsView roleLabel="NGO" />
          ) : !ngo ? (
            <form className="card" style={{ maxWidth: 680 }} onSubmit={registerNgo}>
              <h2 style={{ marginTop: 0 }}>Register Your NGO Organization</h2>
              <p style={{ color: 'var(--muted)', fontSize: 14 }}>
                Complete your organization profile first, then upload verification certificates & organization logo for Admin approval.
              </p>
              <div className="grid-2" style={{ marginBottom: 12 }}>
                <div><label className="label">Organization Name</label><input className="input" value={orgName} onChange={(e) => setOrgName(e.target.value)} required /></div>
                <div><label className="label">Registration Number</label><input className="input" value={regNumber} onChange={(e) => setRegNumber(e.target.value)} placeholder="NGO-XX-2026-001" /></div>
              </div>
              <div className="grid-2" style={{ marginBottom: 12 }}>
                <div><label className="label">Primary Location (City, State)</label><input className="input" value={location} onChange={(e) => setLocation(e.target.value)} required placeholder="Jaipur, Rajasthan" /></div>
                <div><label className="label">Contact Phone</label><input className="input" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} /></div>
              </div>
              <div style={{ marginBottom: 12 }}><label className="label">Full Address</label><input className="input" value={addressText} onChange={(e) => setAddressText(e.target.value)} /></div>
              <div className="grid-3" style={{ marginBottom: 12 }}>
                <div><label className="label">City</label><input className="input" value={city} onChange={(e) => setCity(e.target.value)} placeholder="Jaipur" /></div>
                <div><label className="label">State</label><input className="input" value={stateName} onChange={(e) => setStateName(e.target.value)} placeholder="Rajasthan" /></div>
                <div><label className="label">Pincode</label><input className="input" value={pincode} onChange={(e) => setPincode(e.target.value)} placeholder="302015" /></div>
              </div>
              <div style={{ background: '#f7f5ef', borderRadius: 12, padding: 12, marginBottom: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                  <label className="label" style={{ marginBottom: 0 }}>NGO Service Location Coordinates (Required for 50 km Donor Radius) *</label>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button type="button" className="btn btn-outline btn-sm" onClick={detectNgoGps} disabled={locBusy}>
                      {locBusy ? 'Detecting...' : '📍 Detect My GPS'}
                    </button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={lookupNgoCoords} disabled={locBusy}>
                      🔍 Find from City/Location
                    </button>
                  </div>
                </div>
                <div className="grid-2">
                  <div><label className="label">Latitude *</label><input className="input" value={ngoLat} onChange={(e) => setNgoLat(e.target.value)} required placeholder="26.9124" /></div>
                  <div><label className="label">Longitude *</label><input className="input" value={ngoLng} onChange={(e) => setNgoLng(e.target.value)} required placeholder="75.7873" /></div>
                </div>
              </div>
              <div style={{ marginBottom: 16 }}><label className="label">Description & Mission</label><textarea className="input" rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} required /></div>
              <button className="btn btn-primary">Register Organization & Continue to Documents</button>
            </form>
          ) : (
            <>
              {ngo.verificationStatus !== 'VERIFIED' && (
                <div className="card" style={{ marginBottom: 18, background: 'var(--warning-bg)', borderColor: 'var(--warning)' }}>
                  <strong>Verification Status: {ngo.verificationStatus}</strong>
                  <div style={{ fontSize: 13.5, marginTop: 4 }}>
                    {ngo.infoRequestReason || ngo.rejectionReason || 'Upload your registration documents in Profile & Docs so an Admin can verify your organization.'}
                  </div>
                </div>
              )}

              {(ngo.latitude == null || ngo.longitude == null) && (
                <div className="card" style={{ marginBottom: 18, background: '#fee4e2', borderColor: 'var(--danger)' }}>
                  <strong>Service Coordinates Required for 50 km Donor Matching</strong>
                  <div style={{ fontSize: 13.5, marginTop: 4 }}>
                    Donors within 50 km can only see NGOs with pinned coordinates. Open{' '}
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setTab('profile')}>Profile & Docs</button>{' '}
                    to pin your NGO location.
                  </div>
                </div>
              )}

              {tab === 'dashboard' && (
                <>
                  <div className="hero-banner">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                      {ngo.imageUrl ? (
                        <AuthImage src={ngo.imageUrl} alt={ngo.organizationName} style={{ width: 68, height: 68, borderRadius: 16 }} onZoom={setLightboxUrl} />
                      ) : (
                        <div className="brand-mark" style={{ width: 68, height: 68, borderRadius: 16, fontSize: 26 }}>
                          {ngo.organizationName?.slice(0, 1)}
                        </div>
                      )}
                      <div>
                        <div style={{ fontSize: 12, opacity: 0.85, textTransform: 'uppercase', letterSpacing: 1 }}>NGO Workspace</div>
                        <h2 style={{ margin: '4px 0' }}>{ngo.organizationName}</h2>
                        <div style={{ fontSize: 13, opacity: 0.9 }}>
                          {ngo.location} • {(ngo.acceptedCategories || []).join(', ')}
                          {ngo.latitude != null && ngo.longitude != null && ` • 📍 ${ngo.latitude}, ${ngo.longitude} (50 km radius active)`}
                        </div>
                      </div>
                    </div>
                    <StatusBadge status={ngo.verificationStatus} />
                  </div>

                  <div className="grid-4" style={{ marginBottom: 20 }}>
                    <div className="stat-card"><div className="label">Total Donations</div><div className="stat-value">{stats?.total ?? 0}</div></div>
                    <div className="stat-card"><div className="label">Pending Review</div><div className="stat-value">{stats?.pending ?? 0}</div></div>
                    <div className="stat-card"><div className="label">In Transit</div><div className="stat-value">{stats?.inProgress ?? 0}</div></div>
                    <div className="stat-card"><div className="label">Marketplace Orders</div><div className="stat-value">{mktOrders.length}</div></div>
                  </div>
                  <div className="cause-strip" style={{ marginBottom: 20 }}>
                    <button type="button" className="cause-tile" onClick={() => setTab('marketplace')}>
                      <span className="cause-icon-badge" style={{ background: '#e7f0ed' }}>🛒</span>
                      <div>
                        <strong style={{ fontSize: 13.5, display: 'block' }}>Marketplace</strong>
                        <span style={{ fontSize: 12, color: 'var(--muted)' }}>Request donor-funded kits</span>
                      </div>
                    </button>
                    <button type="button" className="cause-tile" onClick={() => setTab('donations')}>
                      <span className="cause-icon-badge" style={{ background: '#fef5e7' }}>👷</span>
                      <div>
                        <strong style={{ fontSize: 13.5, display: 'block' }}>Assign Pickers</strong>
                        <span style={{ fontSize: 12, color: 'var(--muted)' }}>Dispatch directly to donors</span>
                      </div>
                    </button>
                    <button type="button" className="cause-tile" onClick={() => setTab('pickers')}>
                      <span className="cause-icon-badge" style={{ background: '#e8f3fb' }}>➕</span>
                      <div>
                        <strong style={{ fontSize: 13.5, display: 'block' }}>Add Picker</strong>
                        <span style={{ fontSize: 12, color: 'var(--muted)' }}>{pickers.length} verified in fleet</span>
                      </div>
                    </button>
                    <button type="button" className="cause-tile" onClick={() => setTab('relief')}>
                      <span className="cause-icon-badge" style={{ background: '#fee4e2' }}>🚨</span>
                      <div>
                        <strong style={{ fontSize: 13.5, display: 'block' }}>Incident Relief</strong>
                        <span style={{ fontSize: 12, color: 'var(--muted)' }}>{ngoIncidents.length} active appeals</span>
                      </div>
                    </button>
                  </div>

                  {requirements.filter((r) => r.status === 'ACTIVE').length > 0 && (
                    <div className="card">
                      <h3 style={{ marginTop: 0 }}>Active Wishlist & Requirement Progress</h3>
                      <div className="grid-2">
                        {requirements
                          .filter((r) => r.status === 'ACTIVE')
                          .slice(0, 4)
                          .map((r) => (
                            <div key={r._id} className="card" style={{ padding: 14, background: '#fbfaf5' }}>
                              <strong>{r.title}</strong>
                              <div style={{ marginTop: 8 }}>
                                {(r.items || []).slice(0, 3).map((it: any, idx: number) => {
                                  const pct = Math.min(100, Math.round(((it.receivedQuantity || 0) / (it.requiredQuantity || 1)) * 100));
                                  return (
                                    <div key={idx} style={{ marginBottom: 6 }}>
                                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                                        <span>{it.itemName}</span>
                                        <strong>{it.receivedQuantity}/{it.requiredQuantity} {it.unit}</strong>
                                      </div>
                                      <div className="progress-track" style={{ marginTop: 3 }}>
                                        <div className="progress-fill" style={{ width: `${pct}%` }} />
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              {tab === 'marketplace' && (
                <>
                  <div className="hero-banner">
                    <div>
                      <div style={{ fontSize: 12, opacity: 0.85, textTransform: 'uppercase', letterSpacing: 1 }}>NGO SUPPLY MARKETPLACE</div>
                      <h2 style={{ margin: '4px 0' }}>Explore Products & Add to Your Request Wishlist</h2>
                      <p style={{ margin: 0, opacity: 0.88, fontSize: 14, maxWidth: 560 }}>
                        Choose essential products below, specify quantities needed, and publish them to donors. Paid donor orders are delivered directly to your NGO.
                      </p>
                    </div>
                  </div>

                  {mktOrders.length > 0 && (
                    <div className="card" style={{ marginBottom: 22 }}>
                      <h3 style={{ marginTop: 0 }}>Incoming Marketplace Orders ({mktOrders.length})</h3>
                      <div className="grid-2">
                        {mktOrders.map((o) => (
                          <div key={o._id} className="card" style={{ padding: 14, background: '#fbfaf5' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <strong>{o.orderCode}</strong>
                              <StatusBadge status={o.status} />
                            </div>
                            <div style={{ fontSize: 13, margin: '6px 0' }}>
                              Funded by: <strong>{o.donorId?.fullName || 'Donor'}</strong> • Value: <strong>₹{o.totalAmountInr}</strong>
                            </div>
                            <div style={{ fontSize: 12.5, color: 'var(--muted)', marginBottom: 10 }}>
                              {(o.items || []).map((i: any) => `${i.quantity}× ${i.name}`).join(', ')}
                            </div>
                            {o.status !== 'RECEIVED_BY_NGO' && o.status !== 'CANCELLED' && (
                              <button className="btn btn-primary btn-sm" onClick={() => confirmMarketplaceDelivery(o._id)}>
                                Confirm Supplies Delivered & Received
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
                    <input className="input" style={{ maxWidth: 340 }} placeholder="Search Marketplace products..." value={mktSearch} onChange={(e) => setMktSearch(e.target.value)} />
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 18 }}>
                    <button className={`chip ${mktCat === 'All' ? 'active' : ''}`} onClick={() => setMktCat('All')}>All</button>
                    {ALL_CATEGORIES.map((c) => (
                      <button key={c} className={`chip ${mktCat === c ? 'active' : ''}`} onClick={() => setMktCat(c)}>{c}</button>
                    ))}
                  </div>

                  <div className="product-grid">
                    {filteredMktProducts.map((p) => {
                      const qty = mktQty[p.id] ?? 10;
                      return (
                        <div key={p.id} className="product-card">
                          <ProductVisual product={p} onZoom={setLightboxUrl} />
                          <div className="product-body">
                            <h3 style={{ margin: 0, fontSize: 16 }}>{p.name}</h3>
                            <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)', flex: 1 }}>{p.description}</p>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span className="price-tag" style={{ fontSize: 17 }}>₹{p.priceInr} <small style={{ fontSize: 11.5, color: 'var(--muted)' }}>/ {p.unit}</small></span>
                              <div className="qty-stepper">
                                <button type="button" onClick={() => setMktQty((prev) => ({ ...prev, [p.id]: Math.max(1, qty - 5) }))}>-</button>
                                <span>{qty}</span>
                                <button type="button" onClick={() => setMktQty((prev) => ({ ...prev, [p.id]: qty + 5 }))}>+</button>
                              </div>
                            </div>
                            <button type="button" className="btn btn-primary" style={{ width: '100%' }} onClick={() => addProductToWishlist(p)}>
                              + Add {qty} {p.unit} to NGO Request
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {tab === 'relief' && (
                <div className="grid-2">
                  <form className="card" onSubmit={launchNgoIncident}>
                    <h2 style={{ marginTop: 0 }}>Launch Emergency Incident Relief Panel</h2>
                    <p style={{ fontSize: 13, color: 'var(--muted)' }}>
                      Verified NGOs can immediately open emergency relief panels for flood-affected homes, rail accidents, fires, or local crises.
                    </p>
                    <div style={{ marginBottom: 10 }}><label className="label">Campaign Title</label><input className="input" value={incTitle} onChange={(e) => setIncTitle(e.target.value)} required placeholder="e.g. Emergency Aid for Flooded Families" /></div>
                    <div className="grid-2" style={{ marginBottom: 10 }}>
                      <div>
                        <label className="label">Incident Type</label>
                        <select className="input" value={incType} onChange={(e) => setIncType(e.target.value)}>
                          <option value="FLOOD">Flooded Homes</option>
                          <option value="TRAIN_ACCIDENT">Train Accident</option>
                          <option value="FIRE">Fire Relief</option>
                          <option value="NATURAL_DISASTER">Natural Disaster</option>
                          <option value="MEDICAL_TRAGEDY">Medical Tragedy</option>
                          <option value="ANIMAL_WELFARE">Animals & Birds Welfare</option>
                          <option value="OTHER">Other Crisis</option>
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
                      <div><label className="label">Families Affected</label><input className="input" type="number" min={1} value={incFamilies} onChange={(e) => setIncFamilies(Number(e.target.value))} required /></div>
                      <div><label className="label">Goal (INR)</label><input className="input" type="number" min={500} value={incGoal} onChange={(e) => setIncGoal(Number(e.target.value))} required /></div>
                    </div>
                    <div style={{ background: '#f7f5ef', borderRadius: 10, padding: 10, marginBottom: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
                        <label className="label" style={{ marginBottom: 0 }}>Incident GPS Coordinates (For Live Nearby Alerts)</label>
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
                    <div style={{ marginBottom: 10 }}><label className="label">Urgent Supplies Summary</label><input className="input" value={incNeeds} onChange={(e) => setIncNeeds(e.target.value)} placeholder="Blankets, rations, medical kits" /></div>
                    <div style={{ marginBottom: 10 }}><label className="label">Story & Impact Plan</label><textarea className="input" rows={3} value={incStory} onChange={(e) => setIncStory(e.target.value)} required /></div>
                    <div style={{ marginBottom: 14 }}>
                      <label className="label">Incident Photo (Optional)</label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          uploadNgoIncidentPhoto(f);
                        }}
                        disabled={uploading}
                      />
                      {incPhotoUrl && <div className="preview-grid"><AuthImage src={incPhotoUrl} alt="Relief" onZoom={setLightboxUrl} /></div>}
                    </div>
                    <button className="btn btn-danger" disabled={!ngo.isVerified || uploading}>Publish Live Relief Panel</button>
                  </form>

                  <div className="card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <h2 style={{ margin: 0 }}>Live Incidents & Real-Time Response ({liveIncidents.length})</h2>
                      <span className={`badge ${streamConnected ? 'badge-success' : 'badge-neutral'}`}>
                        {streamConnected ? '🟢 LIVE STREAM' : 'CONNECTING'}
                      </span>
                    </div>
                    {liveIncidents.length === 0 && ngoIncidents.length === 0 ? (
                      <p style={{ color: 'var(--muted)' }}>No active live relief panels yet.</p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {liveIncidents.map((inc) => {
                          const dist =
                            ngo.latitude != null && ngo.longitude != null && inc.latitude != null && inc.longitude != null
                              ? haversineKm(ngo.latitude, ngo.longitude, inc.latitude, inc.longitude)
                              : null;
                          return (
                            <div key={inc._id || inc.id} className="incident-card" style={{ padding: 14 }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                <strong>{inc.title}</strong>
                                <div style={{ display: 'flex', gap: 6 }}>
                                  {dist != null && <span className="badge badge-info">📏 {dist} km away</span>}
                                  <StatusBadge status={inc.responseStatus || inc.verificationStatus} />
                                </div>
                              </div>
                              <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                                {inc.location} • {inc.incidentType} • <strong>₹{inc.raisedAmountInr}</strong> / ₹{inc.goalAmountInr}
                              </div>
                              {(inc.liveResponses || [])[0] && (
                                <div style={{ fontSize: 12, background: '#f7f5ef', padding: '6px 8px', borderRadius: 8 }}>
                                  <strong>Latest ({inc.liveResponses[0].status}):</strong> {inc.liveResponses[0].message}
                                </div>
                              )}
                              <div style={{ marginTop: 6 }}>
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm"
                                  disabled={!ngo.isVerified}
                                  onClick={() => {
                                    setRespondTarget(inc);
                                    setRespStatus('RESPONDING');
                                    setRespMsg('');
                                    setRespLat(ngo.latitude != null ? String(ngo.latitude) : '');
                                    setRespLng(ngo.longitude != null ? String(ngo.longitude) : '');
                                  }}
                                >
                                  🚑 Dispatch Real-Time Response
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {tab === 'donations' && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
                    <h2 style={{ margin: 0 }}>Donation Requests</h2>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {['ALL', 'PENDING', 'ACCEPTED', 'PICKER_ASSIGNED', 'DELIVERED', 'RECEIPT_CONFIRMED', 'COMPLETED', 'REJECTED'].map((s) => (
                        <button key={s} className={`chip ${donationFilter === s ? 'active' : ''}`} onClick={() => setDonationFilter(s)}>
                          {s.replace(/_/g, ' ')}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid-2">
                    {filteredDonations.map((d) => (
                      <div key={d._id} className="card card-hover">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <strong>{d.donationCode}</strong>
                          <StatusBadge status={d.status} />
                        </div>
                        <p style={{ fontSize: 13.5, margin: '8px 0 4px' }}>
                          Donor: <strong>{d.donorId?.fullName || 'Donor'}</strong> ({d.donorId?.mobile || d.donorId?.email})
                        </p>
                        <p style={{ fontSize: 13, color: 'var(--muted)', margin: '0 0 8px' }}>
                          Items: {(d.items || []).map((i: any) => `${i.itemName} (${i.quantity} ${i.unit}, ${i.condition})`).join(', ')}
                        </p>
                        <div style={{ fontSize: 12.5, color: 'var(--muted)', marginBottom: 8 }}>
                          Pickup: {d.pickupAddress?.city} ({new Date(d.pickupDate).toLocaleDateString()} • {d.pickupTimeSlot})
                        </div>

                        {d.itemPhotos?.length > 0 && (
                          <div className="preview-grid" style={{ marginBottom: 12 }}>
                            {d.itemPhotos.map((p: any) => (
                              <AuthImage key={p.id} src={p.url} alt="Item" onZoom={setLightboxUrl} />
                            ))}
                          </div>
                        )}

                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                          {d.status === 'PENDING' && (
                            <>
                              <button className="btn btn-primary btn-sm" onClick={() => actDonation(d._id, 'accept')}>Accept</button>
                              <button className="btn btn-danger btn-sm" onClick={() => { setRejectTarget(d); setRejectReason(''); }}>Reject</button>
                            </>
                          )}
                          {['ACCEPTED', 'FAILED_PICKUP', 'PICKER_ASSIGNED'].includes(d.status) && (
                            <button
                              className="btn btn-accent btn-sm"
                              onClick={() => {
                                setAssignDon(d);
                                setAssignPickerId(pickers[0]?.id || '');
                                setAssignNotes('');
                              }}
                            >
                              {d.status === 'PICKER_ASSIGNED' ? 'Reassign Picker' : 'Assign Picker Directly'}
                            </button>
                          )}
                          {d.status === 'DELIVERED' && (
                            <button className="btn btn-primary btn-sm" onClick={() => actDonation(d._id, 'confirm-receipt')}>
                              Confirm Receipt
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {tab === 'pickups' && (
                <>
                  <h2 style={{ marginTop: 0 }}>Pickups, Proof Inspection & Distribution</h2>
                  <div className="grid-2">
                    {pickupStageDonations.map((d) => (
                      <div key={d._id} className="card card-hover">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <strong>{d.donationCode}</strong>
                          <StatusBadge status={d.status} />
                        </div>
                        <DonationJourneyBar status={d.status} />
                        {d.activeAssignment?.pickerId && (
                          <p style={{ fontSize: 13, margin: '6px 0' }}>
                            Picker: <strong>{d.activeAssignment.pickerId.fullName}</strong> ({d.activeAssignment.pickerId.mobile})
                          </p>
                        )}
                        <p style={{ fontSize: 13, color: 'var(--muted)' }}>
                          Items: {(d.items || []).map((i: any) => `${i.itemName} (${i.quantity} ${i.unit})`).join(', ')}
                        </p>

                        {(d.pickupProofPhotos?.length > 0 || d.deliveryProofPhotos?.length > 0) && (
                          <div className="preview-grid" style={{ marginBottom: 12 }}>
                            {d.pickupProofPhotos.map((p: any) => (
                              <AuthImage key={p.id} src={p.url} alt="Pickup Proof" onZoom={setLightboxUrl} />
                            ))}
                            {d.deliveryProofPhotos.map((p: any) => (
                              <AuthImage key={p.id} src={p.url} alt="Delivery Proof" onZoom={setLightboxUrl} />
                            ))}
                          </div>
                        )}

                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                          {['ACCEPTED', 'FAILED_PICKUP', 'PICKER_ASSIGNED'].includes(d.status) && (
                            <button
                              className="btn btn-accent btn-sm"
                              onClick={() => {
                                setAssignDon(d);
                                setAssignPickerId(pickers[0]?.id || '');
                                setAssignNotes('');
                              }}
                            >
                              {d.status === 'PICKER_ASSIGNED' ? 'Reassign Picker' : 'Assign Picker Directly'}
                            </button>
                          )}
                          {d.status === 'DELIVERED' && (
                            <button className="btn btn-primary btn-sm" onClick={() => actDonation(d._id, 'confirm-receipt')}>
                              Confirm Receipt Independently
                            </button>
                          )}
                          {['RECEIPT_CONFIRMED', 'DISTRIBUTED'].includes(d.status) && (
                            <button
                              className="btn btn-accent btn-sm"
                              onClick={() => {
                                setDistTarget(d);
                                const first = d.items?.[0];
                                setDistItemName(first?.itemName || 'Donated Items');
                                setDistQty(first?.quantity || 1);
                                setDistRem(0);
                                setDistUnit(first?.unit || 'pieces');
                                setDistBeneficiaries('');
                                setDistRemarks('');
                                setDistComplete(true);
                              }}
                            >
                              Record Distribution & Proof
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {tab === 'requirements' && (
                <div className="grid-2">
                  <form className="card" onSubmit={createRequirement}>
                    <h2 style={{ marginTop: 0 }}>Publish Item Requirement Drive</h2>
                    <div style={{ marginBottom: 12 }}>
                      <label className="label">Drive Title</label>
                      <input className="input" value={reqTitle} onChange={(e) => setReqTitle(e.target.value)} required placeholder="e.g. Monsoon Blanket Drive" />
                    </div>
                    <div style={{ marginBottom: 12 }}>
                      <label className="label">Description</label>
                      <textarea className="input" rows={2} value={reqDesc} onChange={(e) => setReqDesc(e.target.value)} />
                    </div>
                    <div className="grid-2" style={{ marginBottom: 8 }}>
                      <div>
                        <label className="label">Category</label>
                        <select className="input" value={newReqCat} onChange={(e) => setNewReqCat(e.target.value)}>
                          {ALL_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="label">Item Needed</label>
                        <input className="input" value={newReqItem} onChange={(e) => setNewReqItem(e.target.value)} placeholder="Woolen Blankets" />
                      </div>
                    </div>
                    <div className="grid-2" style={{ marginBottom: 10 }}>
                      <div><label className="label">Required Qty</label><input className="input" type="number" min={1} value={newReqQty} onChange={(e) => setNewReqQty(Number(e.target.value))} /></div>
                      <div><label className="label">Unit</label><input className="input" value={newReqUnit} onChange={(e) => setNewReqUnit(e.target.value)} /></div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      style={{ marginBottom: 12 }}
                      onClick={() => {
                        if (!newReqItem.trim()) return;
                        setReqItems((p) => [...p, { categoryName: newReqCat, itemName: newReqItem.trim(), requiredQuantity: newReqQty, unit: newReqUnit }]);
                        setNewReqItem('');
                      }}
                    >
                      + Add Item ({reqItems.length})
                    </button>
                    {reqItems.length > 0 && (
                      <div style={{ marginBottom: 12, fontSize: 13 }}>
                        {reqItems.map((it, i) => <div key={i}>• {it.itemName}: {it.requiredQuantity} {it.unit} ({it.categoryName})</div>)}
                      </div>
                    )}
                    <div><button className="btn btn-primary">Publish Requirement</button></div>
                  </form>

                  <div className="card">
                    <h2 style={{ marginTop: 0 }}>Published Drives ({requirements.length})</h2>
                    {requirements.length === 0 ? (
                      <p style={{ color: 'var(--muted)' }}>No requirement drives published yet.</p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {requirements.map((r) => (
                          <div key={r._id} className="card" style={{ padding: 14 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <strong>{r.title}</strong>
                              <StatusBadge status={r.status} />
                            </div>
                            <p style={{ fontSize: 13, color: 'var(--muted)', margin: '6px 0' }}>{r.description}</p>
                            {(r.items || []).map((it: any, idx: number) => {
                              const pct = Math.min(100, Math.round(((it.receivedQuantity || 0) / (it.requiredQuantity || 1)) * 100));
                              return (
                                <div key={idx} style={{ marginBottom: 8 }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                                    <span>{it.itemName}</span>
                                    <span>{it.receivedQuantity}/{it.requiredQuantity} {it.unit}</span>
                                  </div>
                                  <div className="progress-track" style={{ marginTop: 4 }}><div className="progress-fill" style={{ width: `${pct}%` }} /></div>
                                </div>
                              );
                            })}
                            <button
                              className="btn btn-outline btn-sm"
                              onClick={() => toggleReqStatus(r._id, r.status === 'ACTIVE' ? 'CLOSED' : 'ACTIVE')}
                            >
                              {r.status === 'ACTIVE' ? 'Close Drive' : 'Reopen Drive'}
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {tab === 'pickers' && (
                <div className="grid-2">
                  <form className="card" onSubmit={addNgoPicker}>
                    <h2 style={{ marginTop: 0 }}>Add Verified Picker to Fleet</h2>
                    <div className="grid-2" style={{ marginBottom: 10 }}>
                      <div><label className="label">Full Name</label><input className="input" value={pkName} onChange={(e) => setPkName(e.target.value)} required /></div>
                      <div><label className="label">Mobile</label><input className="input" value={pkMobile} onChange={(e) => setPkMobile(e.target.value)} required /></div>
                    </div>
                    <div className="grid-2" style={{ marginBottom: 10 }}>
                      <div><label className="label">Email</label><input className="input" type="email" value={pkEmail} onChange={(e) => setPkEmail(e.target.value)} required /></div>
                      <div><label className="label">Password</label><input className="input" type="password" value={pkPassword} onChange={(e) => setPkPassword(e.target.value)} required /></div>
                    </div>
                    <div style={{ marginBottom: 10 }}><label className="label">Address</label><input className="input" value={pkAddress} onChange={(e) => setPkAddress(e.target.value)} required /></div>
                    <div className="grid-2" style={{ marginBottom: 14 }}>
                      <div><label className="label">City</label><input className="input" value={pkCity} onChange={(e) => setPkCity(e.target.value)} required /></div>
                      <div><label className="label">Pincode</label><input className="input" value={pkPincode} onChange={(e) => setPkPincode(e.target.value)} required /></div>
                    </div>
                    <button className="btn btn-primary" disabled={!ngo.isVerified}>Add Verified Picker</button>
                  </form>

                  <div className="card">
                    <h2 style={{ marginTop: 0 }}>Verified Pickers ({pickers.length})</h2>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {pickers.map((p) => (
                        <div key={p.id} className="card" style={{ padding: 12 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <strong>{p.fullName}</strong>
                            <StatusBadge status={p.isAvailable ? 'ACTIVE' : 'PENDING'} />
                          </div>
                          <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>{p.city} • {p.mobile}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {tab === 'money' && (
                <div className="card">
                  <h2 style={{ marginTop: 0 }}>Money QR Intents</h2>
                  <p style={{ color: 'var(--muted)' }}>
                    Admin-configured UPI ID: <strong>{moneyLogs?.upiId || 'Not configured yet (contact Admin)'}</strong>
                  </p>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead><tr><th>Reference</th><th>Donor</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead>
                      <tbody>
                        {(moneyLogs?.records || []).map((r: any) => (
                          <tr key={r._id}>
                            <td><strong>{r.referenceCode}</strong></td>
                            <td>{r.donorId?.fullName || 'Donor'}</td>
                            <td>₹{r.amountInr}</td>
                            <td><StatusBadge status={r.status} /></td>
                            <td>{new Date(r.createdAt).toLocaleString()}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {tab === 'profile' && (
                <div className="grid-2">
                  <form className="card" onSubmit={updateNgoProfile}>
                    <h2 style={{ marginTop: 0 }}>Organization Profile</h2>
                    <div className="grid-2" style={{ marginBottom: 10 }}>
                      <div><label className="label">Organization Name</label><input className="input" value={orgName} onChange={(e) => setOrgName(e.target.value)} required /></div>
                      <div><label className="label">Registration Number</label><input className="input" value={regNumber} onChange={(e) => setRegNumber(e.target.value)} /></div>
                    </div>
                    <div className="grid-2" style={{ marginBottom: 10 }}>
                      <div><label className="label">Location</label><input className="input" value={location} onChange={(e) => setLocation(e.target.value)} required /></div>
                      <div><label className="label">Website</label><input className="input" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://" /></div>
                    </div>
                    <div className="grid-2" style={{ marginBottom: 10 }}>
                      <div><label className="label">Contact Email</label><input className="input" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} /></div>
                      <div><label className="label">Contact Phone</label><input className="input" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} /></div>
                    </div>
                    <div style={{ marginBottom: 10 }}><label className="label">Address</label><input className="input" value={addressText} onChange={(e) => setAddressText(e.target.value)} /></div>
                    <div className="grid-3" style={{ marginBottom: 10 }}>
                      <div><label className="label">City</label><input className="input" value={city} onChange={(e) => setCity(e.target.value)} /></div>
                      <div><label className="label">State</label><input className="input" value={stateName} onChange={(e) => setStateName(e.target.value)} /></div>
                      <div><label className="label">Pincode</label><input className="input" value={pincode} onChange={(e) => setPincode(e.target.value)} /></div>
                    </div>
                    <div style={{ background: '#f7f5ef', borderRadius: 12, padding: 12, marginBottom: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                        <label className="label" style={{ marginBottom: 0 }}>Service Coordinates (50 km Donor Matching) *</label>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <button type="button" className="btn btn-outline btn-sm" onClick={detectNgoGps} disabled={locBusy}>
                            {locBusy ? 'Detecting...' : '📍 Detect My GPS'}
                          </button>
                          <button type="button" className="btn btn-outline btn-sm" onClick={lookupNgoCoords} disabled={locBusy}>
                            🔍 Find from City/Location
                          </button>
                        </div>
                      </div>
                      <div className="grid-2">
                        <div><label className="label">Latitude *</label><input className="input" value={ngoLat} onChange={(e) => setNgoLat(e.target.value)} required /></div>
                        <div><label className="label">Longitude *</label><input className="input" value={ngoLng} onChange={(e) => setNgoLng(e.target.value)} required /></div>
                      </div>
                    </div>
                    <div style={{ marginBottom: 12 }}><label className="label">Description</label><textarea className="input" rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} required /></div>
                    <div style={{ marginBottom: 14 }}>
                      <label className="label">Accepted Categories</label>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {ALL_CATEGORIES.map((c) => {
                          const on = acceptedCats.includes(c);
                          return (
                            <button
                              type="button"
                              key={c}
                              className={`chip ${on ? 'active' : ''}`}
                              onClick={() => setAcceptedCats((prev) => (on ? prev.filter((x) => x !== c) : [...prev, c]))}
                            >
                              {c}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <button className="btn btn-primary">Save Organization Info</button>
                  </form>

                  <div className="card">
                    <h2 style={{ marginTop: 0 }}>Logo & Verification Documents</h2>
                    <div style={{ marginBottom: 18 }}>
                      <label className="label">Organization Logo</label>
                      <label className="upload-dropzone" style={{ display: 'block' }}>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            uploadLogo(f);
                          }}
                          disabled={uploading}
                        />
                        <strong>{uploading ? 'Uploading...' : '+ Upload Organization Logo'}</strong>
                      </label>
                      {ngo.imageUrl && (
                        <div className="preview-grid">
                          <AuthImage src={ngo.imageUrl} alt="Organization logo" onZoom={setLightboxUrl} />
                        </div>
                      )}
                    </div>

                    <div style={{ marginBottom: 14 }}>
                      <label className="label">Document Type</label>
                      <select className="input" value={docType} onChange={(e) => setDocType(e.target.value)}>
                        <option value="REGISTRATION_CERTIFICATE">Registration Certificate</option>
                        <option value="80G_CERTIFICATE">80G Certificate</option>
                        <option value="TRUST_DEED">Trust Deed</option>
                        <option value="PAN_CARD">Organization PAN</option>
                      </select>
                    </div>
                    <label className="upload-dropzone" style={{ display: 'block', marginBottom: 14 }}>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,application/pdf"
                        style={{ display: 'none' }}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          uploadDoc(f);
                        }}
                        disabled={uploading}
                      />
                      <strong>{uploading ? 'Uploading...' : '+ Upload Verification Document (Image/PDF)'}</strong>
                    </label>
                    <div className="preview-grid">
                      {(ngo.documents || [])
                        .filter((d: any) => d.documentType !== 'ORGANIZATION_LOGO')
                        .map((doc: any) => (
                          <AuthImage key={doc.id} src={doc.url} alt={doc.documentType} mimeType={doc.mimeType} onZoom={setLightboxUrl} />
                        ))}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {assignDon && (
            <div className="modal-backdrop" onClick={() => setAssignDon(null)}>
              <form
                className="modal-card"
                onClick={(e) => e.stopPropagation()}
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!assignPickerId) return;
                  try {
                    await api.post(`/ngos/me/donations/${assignDon._id}/assign-picker`, {
                      pickerId: assignPickerId,
                      notes: assignNotes.trim() || undefined,
                    });
                    showToast('Picker directly assigned! Donor and Picker notified.');
                    setAssignDon(null);
                    await load();
                  } catch (err: any) {
                    showToast(err?.response?.data?.message || 'Picker assignment failed.', true);
                  }
                }}
              >
                <h3 style={{ marginTop: 0 }}>Assign Picker Directly • {assignDon.donationCode}</h3>
                {pickers.length === 0 ? (
                  <p style={{ color: 'var(--muted)' }}>
                    No verified pickers available yet. Add a picker individually in the <strong>Pickers Fleet</strong> tab first.
                  </p>
                ) : (
                  <>
                    <div style={{ marginBottom: 12 }}>
                      <label className="label">Select Verified Picker</label>
                      <select className="input" value={assignPickerId} onChange={(e) => setAssignPickerId(e.target.value)} required>
                        {pickers.map((pk) => (
                          <option key={pk.id} value={pk.id}>
                            {pk.fullName} ({pk.city} • {pk.mobile}) {pk.isAvailable ? '● Available' : '○ Busy'}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div style={{ marginBottom: 16 }}>
                      <label className="label">Pickup Instructions (Optional)</label>
                      <input className="input" value={assignNotes} onChange={(e) => setAssignNotes(e.target.value)} placeholder="Collect before evening..." />
                    </div>
                  </>
                )}
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                  <button type="button" className="btn btn-outline" onClick={() => setAssignDon(null)}>Cancel</button>
                  {pickers.length > 0 && <button className="btn btn-primary">Assign Picker</button>}
                </div>
              </form>
            </div>
          )}

          {rejectTarget && (
            <div className="modal-backdrop" onClick={() => setRejectTarget(null)}>
              <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={submitReject}>
                <h3 style={{ marginTop: 0 }}>Reject Donation {rejectTarget.donationCode}</h3>
                <div style={{ marginBottom: 14 }}>
                  <label className="label">Rejection Reason (shown to Donor)</label>
                  <textarea className="input" rows={3} value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} required placeholder="e.g. Storage capacity full for this week" />
                </div>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                  <button type="button" className="btn btn-outline" onClick={() => setRejectTarget(null)}>Cancel</button>
                  <button className="btn btn-danger">Confirm Rejection</button>
                </div>
              </form>
            </div>
          )}

          {distTarget && (
            <div className="modal-backdrop" onClick={closeDistModal}>
              <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={submitDistribution}>
                <h3 style={{ marginTop: 0 }}>Record Distribution • {distTarget.donationCode}</h3>
                <div className="grid-2" style={{ marginBottom: 10 }}>
                  <div><label className="label">Item Name</label><input className="input" value={distItemName} onChange={(e) => setDistItemName(e.target.value)} required /></div>
                  <div><label className="label">Unit</label><input className="input" value={distUnit} onChange={(e) => setDistUnit(e.target.value)} required /></div>
                </div>
                <div className="grid-2" style={{ marginBottom: 10 }}>
                  <div><label className="label">Distributed Qty</label><input className="input" type="number" min={1} value={distQty} onChange={(e) => setDistQty(Number(e.target.value))} required /></div>
                  <div><label className="label">Remaining Qty</label><input className="input" type="number" min={0} value={distRem} onChange={(e) => setDistRem(Number(e.target.value))} /></div>
                </div>
                <div style={{ marginBottom: 10 }}>
                  <label className="label">Beneficiary Summary (No personal PII)</label>
                  <input className="input" value={distBeneficiaries} onChange={(e) => setDistBeneficiaries(e.target.value)} placeholder="e.g. 25 rural school children" />
                </div>
                <div style={{ marginBottom: 10 }}>
                  <label className="label">Distribution Photo Proof (Optional)</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      uploadDistProof(f);
                    }}
                    disabled={uploading}
                  />
                  {distProofPreview && <div className="preview-grid"><AuthImage src={distProofPreview} alt="Distribution Proof" onZoom={setLightboxUrl} /></div>}
                </div>
                <div style={{ marginBottom: 14 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, fontWeight: 600 }}>
                    <input type="checkbox" checked={distComplete} onChange={(e) => setDistComplete(e.target.checked)} />
                    Mark Donation Lifecycle as COMPLETED
                  </label>
                </div>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                  <button type="button" className="btn btn-outline" onClick={closeDistModal}>Cancel</button>
                  <button className="btn btn-primary" disabled={uploading}>Save Distribution</button>
                </div>
              </form>
            </div>
          )}

          {respondTarget && (
            <div className="modal-backdrop" onClick={() => setRespondTarget(null)}>
              <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={submitLiveResponse}>
                <h3 style={{ marginTop: 0 }}>Dispatch Real-Time Emergency Response</h3>
                <p style={{ fontSize: 13, color: 'var(--muted)' }}>{respondTarget.title} ({respondTarget.location})</p>
                <div style={{ marginBottom: 10 }}>
                  <label className="label">Response Stage</label>
                  <select className="input" value={respStatus} onChange={(e) => setRespStatus(e.target.value as any)}>
                    <option value="RESPONDING">RESPONDING (Team Mobilizing)</option>
                    <option value="RELIEF_DISPATCHED">RELIEF_DISPATCHED (Supplies En Route)</option>
                    <option value="ON_SITE">ON_SITE (Responders At Scene)</option>
                    <option value="RESOLVED">RESOLVED (Situation Stabilized)</option>
                  </select>
                </div>
                <div style={{ marginBottom: 10 }}>
                  <label className="label">Real-Time Update Message</label>
                  <textarea className="input" rows={3} value={respMsg} onChange={(e) => setRespMsg(e.target.value)} required placeholder="e.g. 2 rescue vans dispatched with 100 blankets & water packs" />
                </div>
                <div style={{ marginBottom: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <label className="label" style={{ marginBottom: 0 }}>Responder GPS Coordinates</label>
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
                  <button className="btn btn-danger">Broadcast Live Response</button>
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
