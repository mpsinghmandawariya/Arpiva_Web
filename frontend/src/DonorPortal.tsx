import React, { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { api } from './api';
import { useAuth } from './AuthContext';
import {
  ArpivaMark,
  AuthImage,
  DonationJourneyBar,
  ImpactCertificateModal,
  LightboxModal,
  NotificationBell,
  ProductVisual,
  StatusBadge,
} from './components';

interface DraftItem {
  categoryName: string;
  itemName: string;
  description: string;
  quantity: number;
  unit: string;
  condition: 'NEW' | 'GOOD' | 'USABLE';
}

interface UploadedPhoto {
  id: string;
  url: string;
  preview: string;
}

export function DonorPortal() {
  const { user, logout, refreshUser } = useAuth();
  const [tab, setTab] = useState<'explore' | 'relief' | 'animals' | 'marketplace' | 'donate' | 'money' | 'history' | 'profile' | 'support'>('explore');
  const [animalAmt, setAnimalAmt] = useState(250);
  const [animalNote, setAnimalNote] = useState('');
  const [ngos, setNgos] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [donations, setDonations] = useState<any[]>([]);
  const [moneyHistory, setMoneyHistory] = useState<any[]>([]);
  const [addresses, setAddresses] = useState<any[]>([]);
  const [complaints, setComplaints] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [mktOrders, setMktOrders] = useState<any[]>([]);
  const [incidents, setIncidents] = useState<any[]>([]);
  const [myReliefContribs, setMyReliefContribs] = useState<any[]>([]);
  const [publicSettings, setPublicSettings] = useState<{ minMoneyDonationInr: number; maxMoneyDonationInr: number }>({
    minMoneyDonationInr: 1,
    maxMoneyDonationInr: 100000,
  });

  // Incident Relief state
  const [incFilter, setIncFilter] = useState('ALL');
  const [incSearch, setIncSearch] = useState('');
  const [activeIncident, setActiveIncident] = useState<any>(null);
  const [reliefAmt, setReliefAmt] = useState(500);
  const [reliefMsg, setReliefMsg] = useState('');
  const [reliefAnon, setReliefAnon] = useState(false);
  const [reliefPayMethod, setReliefPayMethod] = useState<'RELIEF_DIRECT' | 'UPI_QR'>('RELIEF_DIRECT');
  const [reliefReceipt, setReliefReceipt] = useState<any>(null);
  const [submittingRelief, setSubmittingRelief] = useState(false);
  const [reportIncOpen, setReportIncOpen] = useState(false);
  const [repTitle, setRepTitle] = useState('');
  const [repType, setRepType] = useState('FLOOD');
  const [repLoc, setRepLoc] = useState('');
  const [repFamilies, setRepFamilies] = useState(1);
  const [repGoal, setRepGoal] = useState(50000);
  const [repBeneficiary, setRepBeneficiary] = useState('');
  const [repStory, setRepStory] = useState('');
  const [repPhotoUrl, setRepPhotoUrl] = useState('');

  // Marketplace state
  const [mktSearch, setMktSearch] = useState('');
  const [mktCategory, setMktCategory] = useState('All');
  const [onlyRequested, setOnlyRequested] = useState(false);
  const [qtyDraft, setQtyDraft] = useState<Record<string, number>>({});
  const [cart, setCart] = useState<{ product: any; quantity: number; requirementDriveId?: string | null }[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [mktPayMethod, setMktPayMethod] = useState<'UPI_QR' | 'CHECKOUT_SIMULATED'>('UPI_QR');
  const [mktNote, setMktNote] = useState('');
  const [mktOrderReceipt, setMktOrderReceipt] = useState<any>(null);
  const [placingOrder, setPlacingOrder] = useState(false);

  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  // Explore
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [detailNgo, setDetailNgo] = useState<any>(null);

  // Item Donation Wizard
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [selectedNgoId, setSelectedNgoId] = useState('');
  const [basket, setBasket] = useState<DraftItem[]>([]);
  const [itemName, setItemName] = useState('');
  const [itemDesc, setItemDesc] = useState('');
  const [categoryName, setCategoryName] = useState('Clothes');
  const [quantity, setQuantity] = useState(1);
  const [unit, setUnit] = useState('pieces');
  const [condition, setCondition] = useState<'NEW' | 'GOOD' | 'USABLE'>('GOOD');
  const [photos, setPhotos] = useState<UploadedPhoto[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [donationDesc, setDonationDesc] = useState('');

  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [landmark, setLandmark] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pincode, setPincode] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [pickupDate, setPickupDate] = useState(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [pickupTimeSlot, setPickupTimeSlot] = useState('10:00 AM - 12:00 PM');
  const [submitting, setSubmitting] = useState(false);

  // Money QR
  const [amountInr, setAmountInr] = useState(100);
  const [donorNote, setDonorNote] = useState('');
  const [qrResult, setQrResult] = useState<any>(null);

  // History & Tracking & Certificate
  const [historyFilter, setHistoryFilter] = useState<'ALL' | 'PENDING' | 'ACTIVE' | 'COMPLETED'>('ALL');
  const [historySearch, setHistorySearch] = useState('');
  const [trackingData, setTrackingData] = useState<any>(null);
  const [certDonation, setCertDonation] = useState<any>(null);

  // Profile
  const [profName, setProfName] = useState('');
  const [profMobile, setProfMobile] = useState('');
  const [profCity, setProfCity] = useState('');
  const [profVillage, setProfVillage] = useState('');
  const [profPincode, setProfPincode] = useState('');
  const [profBloodGroup, setProfBloodGroup] = useState('');
  const [profLanguage, setProfLanguage] = useState('English');
  const [profAbout, setProfAbout] = useState('');
  const [profImage, setProfImage] = useState<string>('');

  // Support Complaints
  const [cmpCategory, setCmpCategory] = useState('Pickup Delay');
  const [cmpSubject, setCmpSubject] = useState('');
  const [cmpDesc, setCmpDesc] = useState('');
  const [cmpDonationId, setCmpDonationId] = useState('');

  const toastTimer = useRef<number | null>(null);
  const showToast = (text: string, isError = false) => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast({ text, isError });
    toastTimer.current = window.setTimeout(() => setToast(null), 4000);
  };

  const loadAll = async () => {
    try {
      const [n, c, d, a, m, cmp, ps, me, prods, mo, incs, rc] = await Promise.all([
        api.get('/ngos'),
        api.get('/categories'),
        api.get('/donations'),
        api.get('/addresses'),
        api.get('/donations/money-qr/my').catch(() => ({ data: [] })),
        api.get('/complaints/my').catch(() => ({ data: [] })),
        api.get('/settings/public').catch(() => ({ data: { minMoneyDonationInr: 1, maxMoneyDonationInr: 100000 } })),
        api.get('/users/me').catch(() => ({ data: null })),
        api.get('/products').catch(() => ({ data: [] })),
        api.get('/marketplace/orders/my').catch(() => ({ data: [] })),
        api.get('/incidents').catch(() => ({ data: [] })),
        api.get('/incidents/contributions/my').catch(() => ({ data: [] })),
      ]);
      setNgos(n.data || []);
      setCategories(c.data || []);
      setDonations(d.data || []);
      setAddresses(a.data || []);
      setMoneyHistory(m.data || []);
      setComplaints(cmp.data || []);
      setPublicSettings(ps.data || { minMoneyDonationInr: 1, maxMoneyDonationInr: 100000 });
      setProducts(prods.data || []);
      setMktOrders(mo.data || []);
      setIncidents(incs.data || []);
      setMyReliefContribs(rc.data || []);

      if (n.data?.length > 0 && !selectedNgoId) setSelectedNgoId(n.data[0].id);
      if (a.data?.length > 0 && !selectedAddressId) {
        const def = a.data.find((x: any) => x.isDefault) || a.data[0];
        setSelectedAddressId(def._id);
      }
      if (me.data) {
        setProfName(me.data.fullName || '');
        setProfMobile(me.data.mobile || '');
        setProfCity(me.data.profile?.city || '');
        setProfVillage(me.data.profile?.village || '');
        setProfPincode(me.data.profile?.pincode || '');
        setProfBloodGroup(me.data.profile?.bloodGroup || '');
        setProfLanguage(me.data.profile?.language || 'English');
        setProfAbout(me.data.profile?.about || '');
        setProfImage(me.data.profile?.profileImage || '');
      }
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Could not load portal data. Please retry.', true);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const filteredNgos = ngos.filter((n) => {
    const matchesCat = activeCategory === 'All' || (n.acceptedCategories || []).includes(activeCategory);
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      n.organizationName?.toLowerCase().includes(q) ||
      n.location?.toLowerCase().includes(q) ||
      n.description?.toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  const handlePhotoUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingPhoto(true);
    try {
      for (const file of Array.from(files)) {
        const form = new FormData();
        form.append('file', file);
        form.append('evidenceType', 'ITEM_PHOTO');
        const res = await api.post('/uploads', form, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        setPhotos((prev) => [
          ...prev,
          { id: res.data.id, url: res.data.url, preview: URL.createObjectURL(file) },
        ]);
      }
      showToast('Item photo(s) uploaded!');
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Image upload failed (JPEG/PNG/WEBP, max 5MB).', true);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const addItemToBasket = () => {
    if (!itemName.trim()) {
      showToast('Enter an item name first.', true);
      return;
    }
    setBasket((prev) => [
      ...prev,
      {
        categoryName,
        itemName: itemName.trim(),
        description: itemDesc.trim(),
        quantity: Number(quantity) || 1,
        unit: unit.trim() || 'pieces',
        condition,
      },
    ]);
    setItemName('');
    setItemDesc('');
    setQuantity(1);
  };

  const startDonationFromRequirement = (ngoId: string, reqItem: any) => {
    setSelectedNgoId(ngoId);
    setCategoryName(reqItem.categoryName || 'Clothes');
    setItemName(reqItem.itemName || '');
    setUnit(reqItem.unit || 'pieces');
    const remaining = Math.max(1, (reqItem.requiredQuantity || 1) - (reqItem.receivedQuantity || 0));
    setQuantity(Math.min(remaining, 10));
    setDetailNgo(null);
    setStep(1);
    setTab('donate');
  };

  const submitItemDonation = async () => {
    setSubmitting(true);
    try {
      const itemsToSend =
        basket.length > 0
          ? basket
          : itemName.trim()
            ? [
              {
                categoryName,
                itemName: itemName.trim(),
                description: itemDesc.trim(),
                quantity: Number(quantity) || 1,
                unit: unit.trim() || 'pieces',
                condition,
              },
            ]
            : [];
      if (itemsToSend.length === 0) {
        showToast('Please add at least one item before submitting.', true);
        setSubmitting(false);
        return;
      }

      let addrId = selectedAddressId;
      if (!addrId) {
        if (!addressLine.trim() || !city.trim() || !stateName.trim() || !pincode.trim()) {
          showToast('Complete all required pickup address fields.', true);
          setSubmitting(false);
          return;
        }
        const createdAddr = await api.post('/addresses', {
          addressLine,
          landmark,
          city,
          state: stateName,
          pincode,
          contactNumber,
          isDefault: addresses.length === 0,
        });
        addrId = createdAddr.data._id;
      }

      await api.post('/donations', {
        ngoId: selectedNgoId,
        addressId: addrId,
        description: donationDesc,
        pickupDate,
        pickupTimeSlot,
        items: itemsToSend,
        evidenceFileIds: photos.map((p) => p.id),
      });

      photos.forEach((p) => URL.revokeObjectURL(p.preview));
      setBasket([]);
      setPhotos([]);
      setItemName('');
      setItemDesc('');
      setDonationDesc('');
      setStep(1);
      showToast('Donation submitted! Awaiting NGO review.');
      await loadAll();
      setTab('history');
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Failed to submit donation.', true);
    } finally {
      setSubmitting(false);
    }
  };

  const generateMoneyQr = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post('/donations/money-qr', {
        ngoId: selectedNgoId,
        amountInr: Number(amountInr),
        donorNote: donorNote.trim() || undefined,
      });
      setQrResult(res.data);
      showToast(`Generated UPI QR intent ${res.data.referenceCode}`);
      await loadAll();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Could not generate UPI QR.', true);
    }
  };

  const openTracking = async (donationId: string) => {
    try {
      const res = await api.get(`/donations/${donationId}/tracking`);
      setTrackingData(res.data);
    } catch {
      showToast('Could not load tracking details.', true);
    }
  };

  const cancelPending = async (id: string) => {
    try {
      await api.delete(`/donations/${id}`);
      showToast('Pending donation cancelled.');
      await loadAll();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Could not cancel donation.', true);
    }
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.patch('/users/me', {
        fullName: profName,
        mobile: profMobile,
        city: profCity,
        village: profVillage,
        pincode: profPincode,
        bloodGroup: profBloodGroup,
        language: profLanguage,
        about: profAbout,
      });
      await refreshUser();
      await loadAll();
      showToast('Profile saved successfully.');
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Failed to save profile.', true);
    }
  };

  const uploadAvatar = async (file: File | undefined) => {
    if (!file) return;
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.post('/users/me/avatar', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setProfImage(res.data.url);
      await refreshUser();
      showToast('Profile photo updated.');
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Avatar upload failed.', true);
    }
  };

  const addNewAddressFromProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/addresses', { addressLine, landmark, city, state: stateName, pincode, contactNumber, isDefault: addresses.length === 0 });
      setAddressLine('');
      setLandmark('');
      setCity('');
      setStateName('');
      setPincode('');
      setContactNumber('');
      showToast('Saved new pickup address.');
      await loadAll();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Could not add address.', true);
    }
  };

  const setDefaultAddr = async (id: string) => {
    try {
      await api.patch(`/addresses/${id}/default`);
      showToast('Default address updated.');
      await loadAll();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Could not update default address.', true);
    }
  };

  const deleteAddr = async (id: string) => {
    try {
      await api.delete(`/addresses/${id}`);
      if (selectedAddressId === id) setSelectedAddressId('');
      showToast('Address removed.');
      await loadAll();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Could not remove address.', true);
    }
  };

  const submitComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/complaints', {
        category: cmpCategory,
        subject: cmpSubject,
        description: cmpDesc,
        donationId: cmpDonationId || undefined,
      });
      setCmpSubject('');
      setCmpDesc('');
      setCmpDonationId('');
      showToast('Support complaint submitted.');
      await loadAll();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Could not submit complaint.', true);
    }
  };

  const filteredDonations = donations.filter((d) => {
    const matchesTab =
      historyFilter === 'ALL'
        ? true
        : historyFilter === 'PENDING'
          ? d.status === 'PENDING'
          : historyFilter === 'COMPLETED'
            ? ['RECEIPT_CONFIRMED', 'DISTRIBUTED', 'COMPLETED', 'CANCELLED', 'REJECTED'].includes(d.status)
            : !['PENDING', 'RECEIPT_CONFIRMED', 'DISTRIBUTED', 'COMPLETED', 'CANCELLED', 'REJECTED'].includes(d.status);
    const q = historySearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      d.donationCode?.toLowerCase().includes(q) ||
      d.ngoId?.organizationName?.toLowerCase().includes(q);
    return matchesTab && matchesSearch;
  });

  const filteredProducts = products.filter((p) => {
    const matchesCat = mktCategory === 'All' || p.categoryName === mktCategory;
    const matchesReq = !onlyRequested || (p.requestedByNgos || []).length > 0;
    const q = mktSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      p.name?.toLowerCase().includes(q) ||
      p.description?.toLowerCase().includes(q) ||
      p.categoryName?.toLowerCase().includes(q);
    return matchesCat && matchesReq && matchesSearch;
  });

  const cartQtyCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartTotal = cart.reduce((sum, item) => sum + (item.product?.priceInr || 0) * item.quantity, 0);

  const addToCart = (product: any, qty = 1, targetNgoId?: string, reqDriveId?: string | null) => {
    if (targetNgoId) setSelectedNgoId(targetNgoId);
    const safeQty = Math.max(1, Math.min(product.stockQty || 1, qty));
    setCart((prev) => {
      const existing = prev.find((c) => c.product.id === product.id);
      if (existing) {
        return prev.map((c) =>
          c.product.id === product.id
            ? { ...c, quantity: Math.min(product.stockQty || 100, c.quantity + safeQty), requirementDriveId: reqDriveId ?? c.requirementDriveId }
            : c,
        );
      }
      return [...prev, { product, quantity: safeQty, requirementDriveId: reqDriveId || null }];
    });
    showToast(`Added ${safeQty} × ${product.name} to Donation Cart.`);
  };

  const updateCartItemQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.product.id === productId ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0),
    );
  };

  const checkoutMarketplace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    setPlacingOrder(true);
    try {
      const res = await api.post('/marketplace/orders', {
        ngoId: selectedNgoId,
        paymentMethod: mktPayMethod,
        donorNote: mktNote,
        items: cart.map((c) => ({
          productId: c.product.id,
          quantity: c.quantity,
          requirementDriveId: c.requirementDriveId || null,
        })),
      });
      setCart([]);
      setCartOpen(false);
      setMktNote('');
      setMktOrderReceipt(res.data);
      showToast(`Order ${res.data.orderCode} placed & sent to NGO!`);
      await loadAll();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Marketplace checkout failed.', true);
    } finally {
      setPlacingOrder(false);
    }
  };

  const submitIncidentDonation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeIncident) return;
    setSubmittingRelief(true);
    try {
      const res = await api.post(`/incidents/${activeIncident.id}/donate`, {
        amountInr: Number(reliefAmt),
        paymentMethod: reliefPayMethod,
        message: reliefMsg,
        isAnonymous: reliefAnon,
      });
      setReliefReceipt({ ...res.data.contribution, campaignTitle: activeIncident.title });
      setActiveIncident(null);
      setReliefMsg('');
      setReliefAnon(false);
      showToast(`Thank you! ₹${reliefAmt} contributed to affected families.`);
      await loadAll();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Relief contribution failed.', true);
    } finally {
      setSubmittingRelief(false);
    }
  };

  const uploadIncidentPhoto = async (file: File | undefined) => {
    if (!file) return;
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.post('/uploads', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setRepPhotoUrl(res.data.url);
      showToast('Incident photo uploaded.');
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Incident photo upload failed.', true);
    }
  };

  const submitIncidentReport = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/incidents/report', {
        title: repTitle,
        incidentType: repType,
        location: repLoc,
        affectedFamiliesCount: Number(repFamilies),
        goalAmountInr: Number(repGoal),
        beneficiarySummary: repBeneficiary,
        story: repStory,
        photoUrl: repPhotoUrl || undefined,
      });
      setReportIncOpen(false);
      setRepTitle(''); setRepLoc(''); setRepBeneficiary(''); setRepStory(''); setRepPhotoUrl('');
      showToast('Incident relief appeal submitted for Admin verification!');
      await loadAll();
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Could not submit appeal.', true);
    }
  };

  const filteredIncidents = incidents.filter((inc) => {
    const matchesType = incFilter === 'ALL' || inc.incidentType === incFilter;
    const q = incSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      inc.title?.toLowerCase().includes(q) ||
      inc.location?.toLowerCase().includes(q) ||
      inc.beneficiarySummary?.toLowerCase().includes(q);
    return matchesType && matchesSearch;
  });

  const animalNgos = ngos.filter((n) => (n.acceptedCategories || []).includes('Animals & Birds'));
  const animalProducts = products.filter((p) => p.categoryName === 'Animals & Birds');
  const animalCampaign = incidents.find((i) => i.incidentType === 'ANIMAL_WELFARE');

  const donateAnimalCareAmount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (animalCampaign) {
      setSubmittingRelief(true);
      try {
        const res = await api.post(`/incidents/${animalCampaign.id}/donate`, {
          amountInr: Number(animalAmt),
          paymentMethod: animalCampaign.upiId || animalCampaign.managingNgoId?.upiId ? 'UPI_QR' : 'RELIEF_DIRECT',
          message: animalNote.trim() || 'For stray animals & birds food and medical care',
        });
        setReliefReceipt({ ...res.data.contribution, campaignTitle: animalCampaign.title });
        setAnimalNote('');
        showToast(`Thank you! ₹${animalAmt} contributed for Animals & Birds.`);
        await loadAll();
      } catch (err: any) {
        showToast(err?.response?.data?.message || 'Could not process animal welfare donation.', true);
      } finally {
        setSubmittingRelief(false);
      }
    } else if (animalNgos[0]) {
      setSelectedNgoId(animalNgos[0].id);
      setAmountInr(animalAmt);
      setTab('money');
    }
  };

  const completedCount = donations.filter((d) => ['RECEIPT_CONFIRMED', 'DISTRIBUTED', 'COMPLETED'].includes(d.status)).length;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <ArpivaMark /> ARPIVA • Donor
        </div>
        <button className={`nav-btn ${tab === 'explore' ? 'active' : ''}`} onClick={() => setTab('explore')}>
          Explore NGOs
        </button>
        <button className={`nav-btn ${tab === 'relief' ? 'active' : ''}`} onClick={() => setTab('relief')}>
          Incident Relief {incidents.length > 0 && <span className="nav-pill-count">{incidents.length}</span>}
        </button>
        <button className={`nav-btn ${tab === 'animals' ? 'active' : ''}`} onClick={() => setTab('animals')}>
          Animals & Birds
        </button>
        <button className={`nav-btn ${tab === 'marketplace' ? 'active' : ''}`} onClick={() => setTab('marketplace')}>
          Marketplace {cartQtyCount > 0 && <span className="nav-pill-count">{cartQtyCount}</span>}
        </button>
        <button className={`nav-btn ${tab === 'donate' ? 'active' : ''}`} onClick={() => setTab('donate')}>
          Donate Items {basket.length > 0 && <span className="nav-pill-count">{basket.length}</span>}
        </button>
        <button className={`nav-btn ${tab === 'money' ? 'active' : ''}`} onClick={() => setTab('money')}>
          Money QR (₹{publicSettings.minMoneyDonationInr}+)
        </button>
        <button className={`nav-btn ${tab === 'history' ? 'active' : ''}`} onClick={() => setTab('history')}>
          History & Track {donations.length > 0 && <span className="nav-pill-count">{donations.length}</span>}
        </button>
        <button className={`nav-btn ${tab === 'profile' ? 'active' : ''}`} onClick={() => setTab('profile')}>
          Profile & Addresses
        </button>
        <button className={`nav-btn ${tab === 'support' ? 'active' : ''}`} onClick={() => setTab('support')}>
          Support & Help {complaints.length > 0 && <span className="nav-pill-count">{complaints.length}</span>}
        </button>

        <div style={{ marginTop: 'auto', paddingTop: 16 }}>
          <div style={{ fontSize: 13, opacity: 0.85, marginBottom: 8 }}>{user?.fullName}</div>
          <button
            className="btn btn-outline"
            style={{ width: '100%', color: '#fff', borderColor: 'rgba(255,255,255,0.3)' }}
            onClick={logout}
          >
            Sign Out
          </button>
        </div>
      </aside>

      <div className="main-wrap">
        <header className="topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="badge badge-success">DONOR PORTAL</span>
            <span style={{ fontSize: 13, color: 'var(--muted)' }}>
              {donations.length} Donations • {completedCount} Confirmed
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <NotificationBell />
            <button className="btn btn-outline btn-sm" onClick={() => setTab('profile')}>
              {user?.fullName}
            </button>
          </div>
        </header>

        <main className="main-area fade-in">
          {tab === 'explore' && (
            <>
              <div className="hero-banner">
                <div>
                  <div style={{ fontSize: 13, opacity: 0.85, marginBottom: 6 }}>Hello, {user?.fullName}</div>
                  <h1 style={{ margin: '0 0 8px', fontSize: 30 }}>Give with care. Spark real impact.</h1>
                  <p style={{ margin: 0, opacity: 0.88, maxWidth: 540 }}>
                    Explore verified NGOs, purchase Marketplace supplies, support disaster-affected families, or feed stray animals & birds.
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button className="btn btn-accent" onClick={() => setTab('marketplace')}>Explore Marketplace</button>
                  <button className="btn btn-danger" onClick={() => setTab('relief')}>
                    🚨 Emergency Relief ({incidents.length})
                  </button>
                </div>
              </div>

              <div className="cause-strip">
                <button type="button" className="cause-tile" onClick={() => setTab('marketplace')}>
                  <span className="cause-icon-badge" style={{ background: '#e7f0ed' }}>🛒</span>
                  <div>
                    <strong style={{ fontSize: 13.5, display: 'block' }}>Marketplace</strong>
                    <span style={{ fontSize: 12, color: 'var(--muted)' }}>{products.length} essentials ready</span>
                  </div>
                </button>
                <button type="button" className="cause-tile" onClick={() => setTab('relief')}>
                  <span className="cause-icon-badge" style={{ background: '#fee4e2' }}>🚨</span>
                  <div>
                    <strong style={{ fontSize: 13.5, display: 'block' }}>Incident Relief</strong>
                    <span style={{ fontSize: 12, color: 'var(--muted)' }}>{incidents.length} active drives</span>
                  </div>
                </button>
                <button type="button" className="cause-tile" onClick={() => setTab('animals')}>
                  <span className="cause-icon-badge" style={{ background: '#e0f2fe' }}>🐾</span>
                  <div>
                    <strong style={{ fontSize: 13.5, display: 'block' }}>Animals & Birds</strong>
                    <span style={{ fontSize: 12, color: 'var(--muted)' }}>Feed, bowls & vet care</span>
                  </div>
                </button>
                <button type="button" className="cause-tile" onClick={() => setTab('donate')}>
                  <span className="cause-icon-badge" style={{ background: '#fef5e7' }}>📦</span>
                  <div>
                    <strong style={{ fontSize: 13.5, display: 'block' }}>Donate Items</strong>
                    <span style={{ fontSize: 12, color: 'var(--muted)' }}>Schedule free pickup</span>
                  </div>
                </button>
              </div>

              <div style={{ display: 'flex', gap: 12, marginBottom: 14, flexWrap: 'wrap', alignItems: 'center' }}>
                <input
                  className="input"
                  style={{ maxWidth: 380 }}
                  placeholder="Search NGOs, cities, or causes..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
                <button className={`chip ${activeCategory === 'All' ? 'active' : ''}`} onClick={() => setActiveCategory('All')}>
                  All Causes
                </button>
                {categories.map((c) => (
                  <button
                    key={c._id}
                    className={`chip ${activeCategory === c.categoryName ? 'active' : ''}`}
                    onClick={() => setActiveCategory(c.categoryName)}
                  >
                    {c.categoryName}
                  </button>
                ))}
              </div>

              {filteredNgos.length === 0 ? (
                <div className="card" style={{ textAlign: 'center', color: 'var(--muted)' }}>
                  No verified NGOs match "{search}". Clear filters to see all NGOs.
                </div>
              ) : (
                <div className="grid-2">
                  {filteredNgos.map((ngo) => (
                    <div key={ngo.id} className="card card-hover">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                          {ngo.imageUrl ? (
                            <AuthImage src={ngo.imageUrl} alt={ngo.organizationName} className="preview-thumb" style={{ width: 52, height: 52 }} onZoom={setLightboxUrl} />
                          ) : (
                            <div className="brand-mark" style={{ width: 52, height: 52, borderRadius: 14 }}>
                              {ngo.organizationName?.slice(0, 1) || 'N'}
                            </div>
                          )}
                          <div>
                            <h3 style={{ margin: 0 }}>{ngo.organizationName}</h3>
                            <div style={{ color: 'var(--muted)', fontSize: 13 }}>{ngo.location}</div>
                          </div>
                        </div>
                        {ngo.isVerified && <span className="badge badge-success">✓ Verified</span>}
                      </div>

                      <p style={{ fontSize: 13.5, lineHeight: 1.5, margin: '12px 0' }}>{ngo.description}</p>

                      {(ngo.activeRequirements || []).length > 0 && (
                        <div style={{ background: '#f7f5ef', borderRadius: 12, padding: 10, marginBottom: 12 }}>
                          <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--primary)', marginBottom: 6 }}>
                            ACTIVE NEED: {ngo.activeRequirements[0].title}
                          </div>
                          {(ngo.activeRequirements[0].items || []).slice(0, 2).map((reqIt: any, i: number) => {
                            const pct = Math.min(100, Math.round(((reqIt.receivedQuantity || 0) / (reqIt.requiredQuantity || 1)) * 100));
                            return (
                              <div key={i} style={{ marginBottom: 6 }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                                  <span>{reqIt.itemName}</span>
                                  <strong>{reqIt.receivedQuantity}/{reqIt.requiredQuantity} {reqIt.unit}</strong>
                                </div>
                                <div className="progress-track" style={{ marginTop: 4 }}>
                                  <div className="progress-fill" style={{ width: `${pct}%` }} />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
                        {(ngo.acceptedCategories || []).map((cat: string) => (
                          <span key={cat} className="badge badge-neutral">{cat}</span>
                        ))}
                      </div>

                      <div style={{ display: 'flex', gap: 8 }}>
                        <button className="btn btn-primary" onClick={() => { setSelectedNgoId(ngo.id); setTab('donate'); }}>
                          Donate Items
                        </button>
                        <button className="btn btn-outline" onClick={() => setDetailNgo(ngo)}>
                          Requirements & Info
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {tab === 'relief' && (
            <>
              <div className="incident-hero">
                <div>
                  <div style={{ fontSize: 12, opacity: 0.9, letterSpacing: 1, textTransform: 'uppercase' }}>
                    EMERGENCY FAMILY RELIEF & INCIDENT AID
                  </div>
                  <h1 style={{ margin: '6px 0 8px', fontSize: 27 }}>Stand beside families in their hardest hour.</h1>
                  <p style={{ margin: 0, opacity: 0.9, maxWidth: 590, fontSize: 14 }}>
                    When floods submerge homes, rail accidents strike, or unexpected tragedies occur, ARPIVA opens dedicated verified relief panels so donors can send immediate aid.
                  </p>
                </div>
                <button className="btn btn-accent" onClick={() => setReportIncOpen(true)}>
                  + Submit Incident Relief Appeal
                </button>
              </div>

              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', marginBottom: 14 }}>
                <input
                  className="input"
                  style={{ maxWidth: 360 }}
                  placeholder="Search floods, train accidents, cities..."
                  value={incSearch}
                  onChange={(e) => setIncSearch(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
                {[
                  ['ALL', 'All Incidents'],
                  ['FLOOD', '🌊 Flooded Homes'],
                  ['TRAIN_ACCIDENT', '🚆 Train Accidents'],
                  ['FIRE', '🔥 Fire Relief'],
                  ['MEDICAL_TRAGEDY', '🏥 Medical / Tragedy'],
                  ['NATURAL_DISASTER', '🌪️ Natural Disaster'],
                  ['ANIMAL_WELFARE', '🐾 Animals & Birds'],
                ].map(([val, label]) => (
                  <button key={val} className={`chip ${incFilter === val ? 'active' : ''}`} onClick={() => setIncFilter(val)}>
                    {label}
                  </button>
                ))}
              </div>

              {filteredIncidents.length === 0 ? (
                <div className="card" style={{ textAlign: 'center', color: 'var(--muted)' }}>
                  No verified emergency campaigns match that filter right now.
                </div>
              ) : (
                <div className="grid-2">
                  {filteredIncidents.map((inc) => {
                    const pct = Math.min(100, Math.round(((inc.raisedAmountInr || 0) / (inc.goalAmountInr || 1)) * 100));
                    const typeIcon =
                      inc.incidentType === 'FLOOD' ? '🌊 Flood Relief'
                        : inc.incidentType === 'TRAIN_ACCIDENT' ? '🚆 Train Accident Aid'
                          : inc.incidentType === 'FIRE' ? '🔥 Fire Relief'
                            : inc.incidentType === 'MEDICAL_TRAGEDY' ? '🏥 Medical Aid'
                              : inc.incidentType === 'ANIMAL_WELFARE' ? '🐾 Animals & Birds Aid'
                                : '🆘 Emergency Aid';
                    return (
                      <div key={inc.id} className="incident-card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span className="urgency-critical">● {inc.urgency} • {typeIcon}</span>
                          <span className="badge badge-success">✓ Verified Relief</span>
                        </div>

                        <h3 style={{ margin: '4px 0 0', fontSize: 18 }}>{inc.title}</h3>
                        <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                          {inc.location} • <strong>{inc.affectedFamiliesCount} families affected</strong> • {new Date(inc.incidentDate).toLocaleDateString()}
                        </div>

                        {inc.photoUrl && (
                          <div className="preview-grid" style={{ marginTop: 4 }}>
                            <AuthImage src={inc.photoUrl} alt={inc.title} style={{ width: '100%', height: 140 }} onZoom={setLightboxUrl} />
                          </div>
                        )}

                        <p style={{ fontSize: 13.5, lineHeight: 1.5, margin: '4px 0' }}>{inc.story}</p>

                        {inc.neededItemsSummary && (
                          <div style={{ fontSize: 12, background: '#fbfaf5', padding: '7px 10px', borderRadius: 8, border: '1px solid var(--border)' }}>
                            <strong>Urgent Supplies Needed:</strong> {inc.neededItemsSummary}
                          </div>
                        )}

                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
                            <span><strong>₹{(inc.raisedAmountInr || 0).toLocaleString()}</strong> raised</span>
                            <span style={{ color: 'var(--muted)' }}>Goal ₹{(inc.goalAmountInr || 0).toLocaleString()} • {inc.supportersCount} donors</span>
                          </div>
                          <div className="progress-track">
                            <div className="progress-fill" style={{ width: `${pct}%`, background: 'linear-gradient(90deg, #b42318 0%, #e9b96e 100%)' }} />
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                          <button
                            className="btn btn-danger"
                            style={{ flex: 1 }}
                            onClick={() => {
                              setActiveIncident(inc);
                              setReliefAmt(500);
                              setReliefPayMethod(inc.upiId || inc.managingNgoId?.upiId ? 'UPI_QR' : 'RELIEF_DIRECT');
                            }}
                          >
                            Open Donation Panel →
                          </button>
                          {inc.managingNgoId && (
                            <button
                              className="btn btn-outline btn-sm"
                              onClick={() => {
                                setSelectedNgoId(inc.managingNgoId._id || inc.managingNgoId.id);
                                setTab('marketplace');
                              }}
                            >
                              Send Supplies
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {myReliefContribs.length > 0 && (
                <div className="card" style={{ marginTop: 24 }}>
                  <h3 style={{ marginTop: 0 }}>My Emergency Relief Contributions ({myReliefContribs.length})</h3>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead><tr><th>Ref</th><th>Incident Campaign</th><th>Amount</th><th>Message</th><th>Status</th><th>Date</th></tr></thead>
                      <tbody>
                        {myReliefContribs.map((rc) => (
                          <tr key={rc._id}>
                            <td><strong>{rc.contributionCode}</strong></td>
                            <td>{rc.campaignId?.title || 'Relief Drive'}</td>
                            <td><strong>₹{rc.amountInr}</strong></td>
                            <td>{rc.message || '-'}</td>
                            <td><StatusBadge status={rc.status} /></td>
                            <td>{new Date(rc.createdAt).toLocaleString()}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}

          {tab === 'animals' && (
            <>
              <div className="hero-banner" style={{ background: 'linear-gradient(135deg, #1b4d3e 0%, #2d6a4f 100%)' }}>
                <div>
                  <div style={{ fontSize: 12, opacity: 0.88, letterSpacing: 1, textTransform: 'uppercase' }}>
                    CARE FOR STRAY ANIMALS & BIRDS
                  </div>
                  <h1 style={{ margin: '6px 0 8px', fontSize: 27 }}>Feed hungry animals, hydrate birds, and fund rescues.</h1>
                  <p style={{ margin: 0, opacity: 0.9, maxWidth: 600, fontSize: 14 }}>
                    Donate bird grains, terracotta water bowls, pet food, or directly contribute funds for verified animal shelters & wildlife sanctuaries.
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button
                    className="btn btn-accent"
                    onClick={() => {
                      setCategoryName('Animals & Birds');
                      setItemName('Bird Feed / Pet Food');
                      if (animalNgos[0]) setSelectedNgoId(animalNgos[0].id);
                      setStep(1);
                      setTab('donate');
                    }}
                  >
                    Donate Own Animal Items
                  </button>
                </div>
              </div>

              <div className="grid-2" style={{ marginBottom: 24 }}>
                <form className="card" onSubmit={donateAnimalCareAmount}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h2 style={{ marginTop: 0 }}>Donate Amount for Animals & Birds</h2>
                    <span className="badge badge-success">🐾 Verified Care Fund</span>
                  </div>
                  {animalCampaign && (
                    <div style={{ marginBottom: 14, background: '#fbfaf5', padding: 12, borderRadius: 12 }}>
                      <strong style={{ fontSize: 14 }}>{animalCampaign.title}</strong>
                      <div style={{ fontSize: 12.5, color: 'var(--muted)', margin: '4px 0 8px' }}>{animalCampaign.beneficiarySummary}</div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
                        <span><strong>₹{(animalCampaign.raisedAmountInr || 0).toLocaleString()}</strong> raised</span>
                        <span>Goal ₹{(animalCampaign.goalAmountInr || 0).toLocaleString()}</span>
                      </div>
                      <div className="progress-track">
                        <div
                          className="progress-fill"
                          style={{ width: `${Math.min(100, Math.round(((animalCampaign.raisedAmountInr || 0) / (animalCampaign.goalAmountInr || 1)) * 100))}%` }}
                        />
                      </div>
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
                    {[50, 100, 250, 500, 1000].map((amt) => (
                      <button type="button" key={amt} className={`chip ${animalAmt === amt ? 'active' : ''}`} onClick={() => setAnimalAmt(amt)}>
                        ₹{amt}
                      </button>
                    ))}
                  </div>
                  <div className="grid-2" style={{ marginBottom: 12 }}>
                    <div>
                      <label className="label">Amount (INR)</label>
                      <input className="input" type="number" min={1} value={animalAmt} onChange={(e) => setAnimalAmt(Number(e.target.value))} required />
                    </div>
                    <div>
                      <label className="label">Dedication / Purpose</label>
                      <input className="input" value={animalNote} onChange={(e) => setAnimalNote(e.target.value)} placeholder="Bird grains & rescue" />
                    </div>
                  </div>
                  <button className="btn btn-primary" disabled={submittingRelief}>
                    {submittingRelief ? 'Contributing...' : `Donate ₹${animalAmt} for Animals & Birds`}
                  </button>
                </form>

                <div className="card">
                  <h2 style={{ marginTop: 0 }}>Verified Animal & Bird Sanctuaries ({animalNgos.length})</h2>
                  {animalNgos.length === 0 ? (
                    <p style={{ color: 'var(--muted)' }}>Verified sanctuaries will appear here.</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      {animalNgos.map((n) => (
                        <div key={n.id} className="card" style={{ padding: 14, background: '#fbfaf5' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <strong>{n.organizationName}</strong>
                            <StatusBadge status="VERIFIED" />
                          </div>
                          <div style={{ fontSize: 12.5, color: 'var(--muted)', margin: '4px 0 8px' }}>{n.location}</div>
                          <p style={{ fontSize: 13, margin: '0 0 10px' }}>{n.description}</p>
                          <div style={{ display: 'flex', gap: 8 }}>
                            <button
                              className="btn btn-primary btn-sm"
                              onClick={() => {
                                setCategoryName('Animals & Birds');
                                setSelectedNgoId(n.id);
                                setStep(1);
                                setTab('donate');
                              }}
                            >
                              Donate Items to Sanctuary
                            </button>
                            <button className="btn btn-outline btn-sm" onClick={() => setDetailNgo(n)}>
                              View Needs
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <h2 style={{ marginTop: 0 }}>Buy & Donate Animal & Bird Care Supplies ({animalProducts.length})</h2>
              <div className="product-grid">
                {animalProducts.map((p) => {
                  const q = qtyDraft[p.id] ?? 1;
                  const firstReq = p.requestedByNgos?.[0];
                  return (
                    <div key={p.id} className="product-card">
                      <ProductVisual product={p} onZoom={setLightboxUrl} />
                      <div className="product-body">
                        <h3 style={{ margin: 0, fontSize: 16 }}>{p.name}</h3>
                        <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)', flex: 1 }}>{p.description}</p>
                        {firstReq && (
                          <div className="wishlist-box">
                            <strong>Needed by {firstReq.organizationName}</strong> ({firstReq.remainingQuantity} {p.unit} left)
                          </div>
                        )}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div>
                            <span className="price-tag">₹{p.priceInr}</span>
                            <span style={{ fontSize: 12, color: 'var(--muted)' }}> / {p.unit}</span>
                          </div>
                          <div className="qty-stepper">
                            <button type="button" onClick={() => setQtyDraft((prev) => ({ ...prev, [p.id]: Math.max(1, q - 1) }))}>-</button>
                            <span>{q}</span>
                            <button type="button" onClick={() => setQtyDraft((prev) => ({ ...prev, [p.id]: Math.min(p.stockQty || 99, q + 1) }))}>+</button>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => {
                            addToCart(p, q, firstReq?.ngoId || animalNgos[0]?.id, firstReq?.requirementDriveId);
                            setCartOpen(true);
                          }}
                        >
                          Buy & Donate • ₹{p.priceInr * q}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {tab === 'marketplace' && (
            <>
              <div className="hero-banner">
                <div>
                  <div style={{ fontSize: 12, opacity: 0.85, letterSpacing: 1, textTransform: 'uppercase' }}>ARPIVA SUPPLY MARKETPLACE</div>
                  <h2 style={{ margin: '4px 0' }}>Buy essentials & deliver straight to verified NGOs.</h2>
                  <p style={{ margin: 0, opacity: 0.88, maxWidth: 580, fontSize: 14 }}>
                    Select verified supplies, adjust quantities, pay the transparent total, and ARPIVA delivers your order directly to your chosen NGO.
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button className="btn btn-accent" onClick={() => setCartOpen(true)}>
                    Donation Cart ({cartQtyCount}) • ₹{cartTotal}
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', marginBottom: 14 }}>
                <input
                  className="input"
                  style={{ maxWidth: 360 }}
                  placeholder="Search Marketplace products..."
                  value={mktSearch}
                  onChange={(e) => setMktSearch(e.target.value)}
                />
                <button
                  className={`chip ${onlyRequested ? 'active' : ''}`}
                  onClick={() => setOnlyRequested(!onlyRequested)}
                >
                  ★ NGO Requested Only
                </button>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
                <button className={`chip ${mktCategory === 'All' ? 'active' : ''}`} onClick={() => setMktCategory('All')}>All Products</button>
                {categories.map((c) => (
                  <button
                    key={c._id}
                    className={`chip ${mktCategory === c.categoryName ? 'active' : ''}`}
                    onClick={() => setMktCategory(c.categoryName)}
                  >
                    {c.categoryName}
                  </button>
                ))}
              </div>

              {filteredProducts.length === 0 ? (
                <div className="card" style={{ textAlign: 'center', color: 'var(--muted)' }}>
                  No marketplace products match your current filter.
                </div>
              ) : (
                <div className="product-grid">
                  {filteredProducts.map((p) => {
                    const q = qtyDraft[p.id] ?? 1;
                    const firstReq = p.requestedByNgos?.[0];
                    return (
                      <div key={p.id} className="product-card">
                        <ProductVisual product={p} onZoom={setLightboxUrl} />
                        <div className="product-body">
                          <h3 style={{ margin: 0, fontSize: 16 }}>{p.name}</h3>
                          <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)', lineHeight: 1.45, flex: 1 }}>
                            {p.description}
                          </p>

                          {firstReq && (
                            <div className="wishlist-box">
                              <div>
                                <strong>Requested by {firstReq.organizationName}</strong>
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                                <span>{firstReq.remainingQuantity} {p.unit} still needed</span>
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  style={{ padding: '3px 8px', fontSize: 11 }}
                                  onClick={() => addToCart(p, q, firstReq.ngoId, firstReq.requirementDriveId)}
                                >
                                  Donate to NGO
                                </button>
                              </div>
                            </div>
                          )}

                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
                            <div>
                              <span className="price-tag">₹{p.priceInr}</span>
                              <span style={{ fontSize: 12, color: 'var(--muted)' }}> / {p.unit}</span>
                            </div>
                            <div className="qty-stepper">
                              <button type="button" onClick={() => setQtyDraft((prev) => ({ ...prev, [p.id]: Math.max(1, q - 1) }))}>-</button>
                              <span>{q}</span>
                              <button type="button" onClick={() => setQtyDraft((prev) => ({ ...prev, [p.id]: Math.min(p.stockQty || 99, q + 1) }))}>+</button>
                            </div>
                          </div>

                          <button
                            type="button"
                            className="btn btn-primary"
                            style={{ width: '100%', marginTop: 4 }}
                            disabled={(p.stockQty || 0) <= 0}
                            onClick={() => addToCart(p, q, firstReq?.ngoId, firstReq?.requirementDriveId)}
                          >
                            Add to Cart • ₹{p.priceInr * q}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {cart.length > 0 && (
                <div className="cart-dock">
                  <div>
                    <div style={{ fontSize: 12, opacity: 0.85 }}>DONATION CART READY</div>
                    <strong style={{ fontSize: 17 }}>{cartQtyCount} item(s) • Total ₹{cartTotal}</strong>
                  </div>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button className="btn btn-outline" style={{ color: '#fff', borderColor: 'rgba(255,255,255,0.4)' }} onClick={() => setCart([])}>
                      Clear
                    </button>
                    <button className="btn btn-accent" onClick={() => setCartOpen(true)}>
                      Review & Pay ₹{cartTotal} →
                    </button>
                  </div>
                </div>
              )}

              {mktOrders.length > 0 && (
                <div className="card" style={{ marginTop: 24 }}>
                  <h3 style={{ marginTop: 0 }}>My Marketplace Supply Orders ({mktOrders.length})</h3>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead><tr><th>Order Code</th><th>NGO Recipient</th><th>Items</th><th>Total Paid</th><th>Delivery Status</th></tr></thead>
                      <tbody>
                        {mktOrders.map((o) => (
                          <tr key={o._id}>
                            <td><strong>{o.orderCode}</strong></td>
                            <td>{o.ngoId?.organizationName || 'NGO'}</td>
                            <td>{(o.items || []).map((it: any) => `${it.quantity}× ${it.name}`).join(', ')}</td>
                            <td><strong>₹{o.totalAmountInr}</strong></td>
                            <td><StatusBadge status={o.status} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}

          {tab === 'donate' && (
            <div className="card" style={{ maxWidth: 740 }}>
              <h2 style={{ marginTop: 0 }}>Item Donation Wizard</h2>
              <div className="stepper">
                {[
                  [1, '1. Items & Photos'],
                  [2, '2. Pickup Address & Slot'],
                  [3, '3. Select Verified NGO'],
                  [4, '4. Review & Submit'],
                ].map(([num, label]) => (
                  <span key={num} className={`step-pill ${step === num ? 'active' : step > Number(num) ? 'done' : ''}`}>
                    {label}
                  </span>
                ))}
              </div>

              {step === 1 && (
                <>
                  <div className="grid-2" style={{ marginBottom: 12 }}>
                    <div>
                      <label className="label">Category</label>
                      <select className="input" value={categoryName} onChange={(e) => setCategoryName(e.target.value)}>
                        {categories.map((c) => <option key={c._id} value={c.categoryName}>{c.categoryName}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="label">Condition</label>
                      <select className="input" value={condition} onChange={(e) => setCondition(e.target.value as any)}>
                        <option value="NEW">New</option>
                        <option value="GOOD">Good</option>
                        <option value="USABLE">Usable</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid-2" style={{ marginBottom: 12 }}>
                    <div>
                      <label className="label">Item Name</label>
                      <input className="input" value={itemName} onChange={(e) => setItemName(e.target.value)} placeholder="e.g. Winter Jackets" />
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <div style={{ flex: 1 }}>
                        <label className="label">Quantity</label>
                        <input className="input" type="number" min={1} value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} />
                      </div>
                      <div style={{ flex: 1 }}>
                        <label className="label">Unit</label>
                        <input className="input" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="pieces / kits" />
                      </div>
                    </div>
                  </div>
                  <div style={{ marginBottom: 12 }}>
                    <label className="label">Item Note (Optional)</label>
                    <input className="input" value={itemDesc} onChange={(e) => setItemDesc(e.target.value)} placeholder="Sizes, age group, or packaging details..." />
                  </div>
                  <button type="button" className="btn btn-outline" style={{ marginBottom: 16 }} onClick={addItemToBasket}>
                    + Add Item to Basket ({basket.length})
                  </button>

                  {basket.length > 0 && (
                    <div className="card" style={{ background: '#fbfaf5', padding: 14, marginBottom: 16 }}>
                      <div className="label">Donation Basket ({basket.length} items)</div>
                      {basket.map((b, idx) => (
                        <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: 13.5 }}>
                          <span>
                            <strong>{b.itemName}</strong> — {b.quantity} {b.unit} ({b.categoryName}, {b.condition})
                          </span>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => setBasket((prev) => prev.filter((_, i) => i !== idx))}
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div style={{ marginBottom: 18 }}>
                    <label className="label">Upload Item Photographs (JPEG / PNG / WEBP)</label>
                    <label className="upload-dropzone" style={{ display: 'block' }}>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        multiple
                        style={{ display: 'none' }}
                        onChange={(e) => {
                          handlePhotoUpload(e.target.files);
                          e.target.value = '';
                        }}
                        disabled={uploadingPhoto}
                      />
                      <div style={{ fontWeight: 700, color: 'var(--primary)' }}>
                        {uploadingPhoto ? 'Uploading images...' : '+ Click to Upload Item Photos'}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
                        Clear photos help NGOs verify item condition faster.
                      </div>
                    </label>
                    {photos.length > 0 && (
                      <div className="preview-grid">
                        {photos.map((p) => (
                          <AuthImage
                            key={p.id}
                            src={p.preview}
                            alt="Item photo"
                            onZoom={setLightboxUrl}
                            onRemove={() => {
                              URL.revokeObjectURL(p.preview);
                              setPhotos((prev) => prev.filter((x) => x.id !== p.id));
                            }}
                          />
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      if (basket.length === 0 && !itemName.trim()) {
                        showToast('Please enter an item name or add an item to your basket.', true);
                        return;
                      }
                      setStep(2);
                    }}
                  >
                    Next: Pickup Address & Slot
                  </button>
                </>
              )}

              {step === 2 && (
                <>
                  {addresses.length > 0 && (
                    <div style={{ marginBottom: 14 }}>
                      <label className="label">Pickup Address</label>
                      <select className="input" value={selectedAddressId} onChange={(e) => setSelectedAddressId(e.target.value)}>
                        {addresses.map((a) => (
                          <option key={a._id} value={a._id}>
                            {a.addressLine}, {a.city}, {a.state} ({a.pincode}) {a.isDefault ? '★ Default' : ''}
                          </option>
                        ))}
                        <option value="">+ Enter a new pickup address</option>
                      </select>
                    </div>
                  )}
                  {!selectedAddressId && (
                    <>
                      <div style={{ marginBottom: 12 }}>
                        <label className="label">Street Address</label>
                        <input className="input" value={addressLine} onChange={(e) => setAddressLine(e.target.value)} required />
                      </div>
                      <div className="grid-2" style={{ marginBottom: 12 }}>
                        <div><label className="label">Landmark (Optional)</label><input className="input" value={landmark} onChange={(e) => setLandmark(e.target.value)} /></div>
                        <div><label className="label">Contact Number</label><input className="input" value={contactNumber} onChange={(e) => setContactNumber(e.target.value)} /></div>
                      </div>
                      <div className="grid-3" style={{ marginBottom: 12 }}>
                        <div><label className="label">City</label><input className="input" value={city} onChange={(e) => setCity(e.target.value)} required /></div>
                        <div><label className="label">State</label><input className="input" value={stateName} onChange={(e) => setStateName(e.target.value)} required /></div>
                        <div><label className="label">Pincode</label><input className="input" value={pincode} onChange={(e) => setPincode(e.target.value)} required /></div>
                      </div>
                    </>
                  )}
                  <div className="grid-2" style={{ marginBottom: 12 }}>
                    <div>
                      <label className="label">Preferred Pickup Date</label>
                      <input className="input" type="date" value={pickupDate} onChange={(e) => setPickupDate(e.target.value)} />
                    </div>
                    <div>
                      <label className="label">Preferred Time Slot</label>
                      <select className="input" value={pickupTimeSlot} onChange={(e) => setPickupTimeSlot(e.target.value)}>
                        <option>10:00 AM - 12:00 PM</option>
                        <option>12:00 PM - 02:00 PM</option>
                        <option>02:00 PM - 04:00 PM</option>
                        <option>04:00 PM - 06:00 PM</option>
                      </select>
                    </div>
                  </div>
                  <div style={{ marginBottom: 16 }}>
                    <label className="label">Pickup Instructions for Picker (Optional)</label>
                    <textarea className="input" rows={2} value={donationDesc} onChange={(e) => setDonationDesc(e.target.value)} placeholder="Gate code, floor number, best call time..." />
                  </div>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button type="button" className="btn btn-outline" onClick={() => setStep(1)}>Back</button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => {
                        if (!selectedAddressId && (!addressLine.trim() || !city.trim() || !stateName.trim() || !pincode.trim())) {
                          showToast('Select a saved address or complete all required pickup address fields.', true);
                          return;
                        }
                        setStep(3);
                      }}
                    >
                      Next: Select NGO
                    </button>
                  </div>
                </>
              )}

              {step === 3 && (
                <>
                  <div className="grid-2" style={{ marginBottom: 16 }}>
                    {ngos.map((n) => (
                      <div
                        key={n.id}
                        className="card card-hover"
                        style={{
                          cursor: 'pointer',
                          borderColor: selectedNgoId === n.id ? 'var(--primary)' : 'var(--border)',
                          background: selectedNgoId === n.id ? 'var(--primary-light)' : '#fff',
                        }}
                        onClick={() => setSelectedNgoId(n.id)}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <strong>{n.organizationName}</strong>
                          <StatusBadge status={selectedNgoId === n.id ? 'ACTIVE' : 'VERIFIED'} />
                        </div>
                        <div style={{ fontSize: 12.5, color: 'var(--muted)', margin: '4px 0' }}>{n.location}</div>
                        <div style={{ fontSize: 12 }}>{(n.acceptedCategories || []).join(', ')}</div>
                      </div>
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button type="button" className="btn btn-outline" onClick={() => setStep(2)}>Back</button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => {
                        if (!selectedNgoId) {
                          showToast('Please select a verified NGO recipient.', true);
                          return;
                        }
                        setStep(4);
                      }}
                    >
                      Next: Review
                    </button>
                  </div>
                </>
              )}

              {step === 4 && (
                <>
                  <div className="card" style={{ background: '#fbfaf5', marginBottom: 16 }}>
                    <p style={{ marginTop: 0 }}><strong>Selected NGO:</strong> {ngos.find((n) => n.id === selectedNgoId)?.organizationName}</p>
                    <p><strong>Pickup Schedule:</strong> {pickupDate} ({pickupTimeSlot})</p>
                    <p><strong>Items:</strong> {basket.length > 0 ? basket.map((b) => `${b.itemName} (${b.quantity} ${b.unit})`).join(', ') : `${itemName} (${quantity} ${unit})`}</p>
                    {donationDesc && <p><strong>Notes:</strong> {donationDesc}</p>}
                    <p style={{ marginBottom: 8 }}><strong>Uploaded Photos:</strong> {photos.length}</p>
                    {photos.length > 0 && (
                      <div className="preview-grid">
                        {photos.map((p) => <AuthImage key={p.id} src={p.preview} alt="Review item" onZoom={setLightboxUrl} />)}
                      </div>
                    )}
                  </div>
                  <p style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                    Note: Submitting lists your donation as PENDING until the NGO accepts it and a Picker is assigned.
                  </p>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button type="button" className="btn btn-outline" onClick={() => setStep(3)}>Back</button>
                    <button type="button" className="btn btn-primary" disabled={submitting} onClick={submitItemDonation}>
                      {submitting ? 'Submitting...' : 'Confirm & Submit Donation'}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {tab === 'money' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div className="grid-2">
                <form className="card" onSubmit={generateMoneyQr}>
                  <h2 style={{ marginTop: 0 }}>Money Donation (UPI QR)</h2>
                  <p style={{ fontSize: 13, color: 'var(--muted)' }}>
                    Minimum INR {publicSettings.minMoneyDonationInr} • Max INR {publicSettings.maxMoneyDonationInr}. Uses Admin-verified NGO UPI IDs.
                  </p>
                  <div style={{ marginBottom: 12 }}>
                    <label className="label">Verified NGO</label>
                    <select className="input" value={selectedNgoId} onChange={(e) => { setSelectedNgoId(e.target.value); setQrResult(null); }}>
                      {ngos.map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.organizationName} {n.upiId ? `(${n.upiId})` : '— UPI not configured by Admin yet'}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div style={{ marginBottom: 12, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {[1, 10, 50, 100, 500].map((amt) => (
                      <button type="button" key={amt} className={`chip ${amountInr === amt ? 'active' : ''}`} onClick={() => setAmountInr(amt)}>
                        ₹{amt}
                      </button>
                    ))}
                  </div>
                  <div style={{ marginBottom: 12 }}>
                    <label className="label">Amount (INR)</label>
                    <input
                      className="input"
                      type="number"
                      min={publicSettings.minMoneyDonationInr}
                      max={publicSettings.maxMoneyDonationInr}
                      value={amountInr}
                      onChange={(e) => setAmountInr(Number(e.target.value))}
                      required
                    />
                  </div>
                  <div style={{ marginBottom: 16 }}>
                    <label className="label">Donor Note (Optional)</label>
                    <input className="input" value={donorNote} onChange={(e) => setDonorNote(e.target.value)} placeholder="For notebooks & school kits" />
                  </div>
                  <button className="btn btn-primary">Generate UPI QR</button>
                </form>

                {qrResult ? (
                  <div className="card" style={{ textAlign: 'center' }}>
                    <h3 style={{ marginTop: 0 }}>{qrResult.upiMerchantName}</h3>
                    <p><strong>INR {qrResult.amountInr}</strong> • Ref: {qrResult.referenceCode}</p>
                    <div style={{ padding: 16, background: '#fff', display: 'inline-block', borderRadius: 14, border: '1px solid var(--border)' }}>
                      <QRCodeSVG value={qrResult.upiUri} size={190} />
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 8 }}>UPI ID: {qrResult.upiIdUsed}</div>
                    <p style={{ fontSize: 12, color: 'var(--warning)', marginTop: 12, background: 'var(--warning-bg)', padding: 10, borderRadius: 10 }}>
                      {qrResult.disclaimer}
                    </p>
                  </div>
                ) : (
                  <div className="card" style={{ display: 'grid', placeItems: 'center', color: 'var(--muted)', textAlign: 'center' }}>
                    Select an NGO with an Admin-configured UPI ID and click Generate UPI QR to pay via any UPI app.
                  </div>
                )}
              </div>

              <div className="card">
                <h3 style={{ marginTop: 0 }}>My UPI QR Intent History ({moneyHistory.length})</h3>
                {moneyHistory.length === 0 ? (
                  <p style={{ color: 'var(--muted)', marginBottom: 0 }}>No UPI QR intents generated yet.</p>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr><th>Reference</th><th>NGO</th><th>Amount</th><th>Status</th><th>Date</th></tr>
                      </thead>
                      <tbody>
                        {moneyHistory.map((m) => (
                          <tr key={m.id || m._id}>
                            <td><strong>{m.referenceCode}</strong></td>
                            <td>{m.ngo?.organizationName || 'NGO'}</td>
                            <td>₹{m.amountInr}</td>
                            <td><StatusBadge status={m.status} /></td>
                            <td>{new Date(m.createdAt).toLocaleString()}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'history' && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
                <h2 style={{ margin: 0 }}>My Donation History & Tracking</h2>
                <input
                  className="input"
                  style={{ maxWidth: 280 }}
                  placeholder="Search donation code or NGO..."
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 18 }}>
                {(['ALL', 'PENDING', 'ACTIVE', 'COMPLETED'] as const).map((f) => (
                  <button key={f} className={`chip ${historyFilter === f ? 'active' : ''}`} onClick={() => setHistoryFilter(f)}>
                    {f}
                  </button>
                ))}
              </div>
              {filteredDonations.length === 0 ? (
                <div className="card" style={{ textAlign: 'center', color: 'var(--muted)' }}>
                  <p>No donations in this filter yet.</p>
                  <button className="btn btn-primary" onClick={() => setTab('donate')}>Start Donating</button>
                </div>
              ) : (
                <div className="grid-2">
                  {filteredDonations.map((d) => {
                    const eligibleCert = ['RECEIPT_CONFIRMED', 'DISTRIBUTED', 'COMPLETED'].includes(d.status);
                    const picker = d.activeAssignment?.pickerId;
                    return (
                      <div key={d._id} className="card card-hover">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <strong>{d.donationCode}</strong>
                          <StatusBadge status={d.status} />
                        </div>
                        <p style={{ fontSize: 14, margin: '8px 0 4px' }}>
                          NGO: <strong>{d.ngoId?.organizationName || 'Assigned NGO'}</strong>
                        </p>
                        {picker && (
                          <div style={{ fontSize: 12.5, color: 'var(--info)', marginBottom: 6 }}>
                            Picker: <strong>{picker.fullName}</strong> ({picker.mobile})
                          </div>
                        )}
                        <p style={{ fontSize: 13, color: 'var(--muted)', margin: '0 0 8px' }}>
                          {(d.items || []).map((i: any) => `${i.itemName} (${i.quantity} ${i.unit})`).join(', ')}
                        </p>

                        <DonationJourneyBar status={d.status} />

                        {d.itemPhotos && d.itemPhotos.length > 0 && (
                          <div className="preview-grid" style={{ marginBottom: 12 }}>
                            {d.itemPhotos.map((p: any) => (
                              <AuthImage key={p.id} src={p.url} alt={p.originalFilename} onZoom={setLightboxUrl} />
                            ))}
                          </div>
                        )}

                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                          <button className="btn btn-primary btn-sm" onClick={() => openTracking(d._id)}>Track Timeline & Proofs</button>
                          {eligibleCert && (
                            <button className="btn btn-accent btn-sm" onClick={() => setCertDonation(d)}>
                              Impact Certificate
                            </button>
                          )}
                          {d.status === 'PENDING' && (
                            <button className="btn btn-danger btn-sm" onClick={() => cancelPending(d._id)}>Cancel</button>
                          )}
                          <button
                            className="btn btn-outline btn-sm"
                            onClick={() => {
                              setCmpDonationId(d._id);
                              setCmpSubject(`Issue with ${d.donationCode}`);
                              setTab('support');
                            }}
                          >
                            Report Issue
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {tab === 'profile' && (
            <div className="grid-2">
              <form className="card" onSubmit={saveProfile}>
                <h2 style={{ marginTop: 0 }}>My Donor Profile</h2>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16 }}>
                  {profImage ? (
                    <AuthImage src={profImage} alt="Profile avatar" style={{ width: 68, height: 68, borderRadius: '50%' }} onZoom={setLightboxUrl} />
                  ) : (
                    <div className="brand-mark" style={{ width: 68, height: 68, borderRadius: '50%', fontSize: 24 }}>
                      {profName.slice(0, 1) || 'D'}
                    </div>
                  )}
                  <div>
                    <label className="btn btn-outline btn-sm">
                      Upload Photo
                      <input type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => uploadAvatar(e.target.files?.[0])} />
                    </label>
                    <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>{user?.email}</div>
                  </div>
                </div>
                <div className="grid-2" style={{ marginBottom: 12 }}>
                  <div><label className="label">Full Name</label><input className="input" value={profName} onChange={(e) => setProfName(e.target.value)} required /></div>
                  <div><label className="label">Mobile</label><input className="input" value={profMobile} onChange={(e) => setProfMobile(e.target.value)} /></div>
                </div>
                <div className="grid-3" style={{ marginBottom: 12 }}>
                  <div><label className="label">City</label><input className="input" value={profCity} onChange={(e) => setProfCity(e.target.value)} /></div>
                  <div><label className="label">Village</label><input className="input" value={profVillage} onChange={(e) => setProfVillage(e.target.value)} /></div>
                  <div><label className="label">Pincode</label><input className="input" value={profPincode} onChange={(e) => setProfPincode(e.target.value)} /></div>
                </div>
                <div className="grid-2" style={{ marginBottom: 12 }}>
                  <div><label className="label">Blood Group</label><input className="input" value={profBloodGroup} onChange={(e) => setProfBloodGroup(e.target.value)} placeholder="e.g. O+" /></div>
                  <div><label className="label">Preferred Language</label><input className="input" value={profLanguage} onChange={(e) => setProfLanguage(e.target.value)} /></div>
                </div>
                <div style={{ marginBottom: 16 }}>
                  <label className="label">About</label>
                  <textarea className="input" rows={2} value={profAbout} onChange={(e) => setProfAbout(e.target.value)} />
                </div>
                <button className="btn btn-primary">Save Profile</button>
              </form>

              <div className="card">
                <h2 style={{ marginTop: 0 }}>Saved Pickup Addresses ({addresses.length})</h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 18 }}>
                  {addresses.map((a) => (
                    <div key={a._id} className="card" style={{ padding: 12, background: a.isDefault ? 'var(--primary-light)' : '#fff' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong>{a.addressLine}</strong>
                        {a.isDefault && <span className="badge badge-success">Default</span>}
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--muted)', margin: '4px 0 8px' }}>
                        {a.landmark ? `${a.landmark}, ` : ''}{a.city}, {a.state} {a.pincode}
                      </div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        {!a.isDefault && <button className="btn btn-outline btn-sm" onClick={() => setDefaultAddr(a._id)}>Set Default</button>}
                        <button className="btn btn-danger btn-sm" onClick={() => deleteAddr(a._id)}>Delete</button>
                      </div>
                    </div>
                  ))}
                </div>
                <form onSubmit={addNewAddressFromProfile}>
                  <h4 style={{ margin: '0 0 10px' }}>Add New Address</h4>
                  <div style={{ marginBottom: 8 }}><input className="input" placeholder="Street Address" value={addressLine} onChange={(e) => setAddressLine(e.target.value)} required /></div>
                  <div className="grid-2" style={{ marginBottom: 8 }}>
                    <input className="input" placeholder="Landmark" value={landmark} onChange={(e) => setLandmark(e.target.value)} />
                    <input className="input" placeholder="Contact Number" value={contactNumber} onChange={(e) => setContactNumber(e.target.value)} />
                  </div>
                  <div className="grid-3" style={{ marginBottom: 10 }}>
                    <input className="input" placeholder="City" value={city} onChange={(e) => setCity(e.target.value)} required />
                    <input className="input" placeholder="State" value={stateName} onChange={(e) => setStateName(e.target.value)} required />
                    <input className="input" placeholder="Pincode" value={pincode} onChange={(e) => setPincode(e.target.value)} required />
                  </div>
                  <button className="btn btn-primary btn-sm">Add Address</button>
                </form>
              </div>
            </div>
          )}

          {tab === 'support' && (
            <div className="grid-2">
              <form className="card" onSubmit={submitComplaint}>
                <h2 style={{ marginTop: 0 }}>Raise Support Ticket</h2>
                <div style={{ marginBottom: 12 }}>
                  <label className="label">Category</label>
                  <select className="input" value={cmpCategory} onChange={(e) => setCmpCategory(e.target.value)}>
                    <option>Pickup Delay</option>
                    <option>Picker Behavior</option>
                    <option>NGO Verification Concern</option>
                    <option>UPI QR Issue</option>
                    <option>Other</option>
                  </select>
                </div>
                <div style={{ marginBottom: 12 }}>
                  <label className="label">Related Donation (Optional)</label>
                  <select className="input" value={cmpDonationId} onChange={(e) => setCmpDonationId(e.target.value)}>
                    <option value="">None / General inquiry</option>
                    {donations.map((d) => <option key={d._id} value={d._id}>{d.donationCode} ({d.ngoId?.organizationName})</option>)}
                  </select>
                </div>
                <div style={{ marginBottom: 12 }}>
                  <label className="label">Subject</label>
                  <input className="input" value={cmpSubject} onChange={(e) => setCmpSubject(e.target.value)} required placeholder="Short summary of the issue" />
                </div>
                <div style={{ marginBottom: 16 }}>
                  <label className="label">Description</label>
                  <textarea className="input" rows={4} value={cmpDesc} onChange={(e) => setCmpDesc(e.target.value)} required placeholder="Describe what happened..." />
                </div>
                <button className="btn btn-primary">Submit Complaint</button>
              </form>

              <div className="card">
                <h2 style={{ marginTop: 0 }}>My Support Tickets ({complaints.length})</h2>
                {complaints.length === 0 ? (
                  <p style={{ color: 'var(--muted)' }}>No support complaints submitted.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {complaints.map((c) => (
                      <div key={c._id} className="card" style={{ padding: 14 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <strong>{c.complaintCode} • {c.subject}</strong>
                          <StatusBadge status={c.status} />
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--muted)', margin: '4px 0' }}>{c.category}</div>
                        <p style={{ fontSize: 13.5, margin: '6px 0' }}>{c.description}</p>
                        {c.resolutionNotes && (
                          <div style={{ background: 'var(--success-bg)', color: 'var(--success)', padding: 8, borderRadius: 8, fontSize: 12.5 }}>
                            Resolution: {c.resolutionNotes}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {detailNgo && (
            <div className="modal-backdrop" onClick={() => setDetailNgo(null)}>
              <div className="modal-card" onClick={(e) => e.stopPropagation()}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h2 style={{ margin: 0 }}>{detailNgo.organizationName}</h2>
                  {detailNgo.isVerified && <span className="badge badge-success">Verified</span>}
                </div>
                <p style={{ color: 'var(--muted)' }}>{detailNgo.location} {detailNgo.addressText ? `• ${detailNgo.addressText}` : ''}</p>
                <p>{detailNgo.description}</p>
                {detailNgo.website && <p style={{ fontSize: 13 }}><strong>Website:</strong> {detailNgo.website}</p>}
                {detailNgo.contactPhone && <p style={{ fontSize: 13 }}><strong>Contact:</strong> {detailNgo.contactPhone}</p>}
                <p style={{ fontSize: 13 }}><strong>Accepted:</strong> {(detailNgo.acceptedCategories || []).join(', ')}</p>

                {(detailNgo.activeRequirements || []).length > 0 && (
                  <div style={{ marginTop: 14 }}>
                    <h4 style={{ margin: '0 0 8px' }}>Active NGO Requirements</h4>
                    {detailNgo.activeRequirements.map((req: any, idx: number) => (
                      <div key={idx} className="card" style={{ padding: 12, marginBottom: 10, background: '#fbfaf5' }}>
                        <strong>{req.title}</strong>
                        <p style={{ fontSize: 12.5, color: 'var(--muted)', margin: '4px 0 8px' }}>{req.description}</p>
                        {(req.items || []).map((ri: any, j: number) => {
                          const linkedProduct = products.find((p) => p.id === ri.productId);
                          return (
                            <div key={j} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13, marginBottom: 6, gap: 8, flexWrap: 'wrap' }}>
                              <span>{ri.itemName} ({ri.receivedQuantity}/{ri.requiredQuantity} {ri.unit})</span>
                              <div style={{ display: 'flex', gap: 6 }}>
                                {linkedProduct && (
                                  <button
                                    className="btn btn-accent btn-sm"
                                    onClick={() => {
                                      addToCart(linkedProduct, 1, detailNgo.id, req._id);
                                      setDetailNgo(null);
                                      setTab('marketplace');
                                      setCartOpen(true);
                                    }}
                                  >
                                    Buy & Donate (₹{linkedProduct.priceInr})
                                  </button>
                                )}
                                <button
                                  className="btn btn-primary btn-sm"
                                  onClick={() => startDonationFromRequirement(detailNgo.id, ri)}
                                >
                                  Donate Own
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                )}

                <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
                  <button className="btn btn-primary" onClick={() => { setSelectedNgoId(detailNgo.id); setDetailNgo(null); setTab('donate'); }}>
                    Donate Items to NGO
                  </button>
                  <button className="btn btn-outline" onClick={() => setDetailNgo(null)}>Close</button>
                </div>
              </div>
            </div>
          )}

          {trackingData && (
            <div className="modal-backdrop" onClick={() => setTrackingData(null)}>
              <div className="modal-card" onClick={(e) => e.stopPropagation()}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h2 style={{ margin: 0 }}>Tracking • {trackingData.donationCode}</h2>
                  <StatusBadge status={trackingData.status} />
                </div>
                <p style={{ color: 'var(--muted)', fontSize: 13 }}>
                  NGO: <strong>{trackingData.ngo?.organizationName}</strong> • Scheduled: {new Date(trackingData.pickupDate).toLocaleDateString()} ({trackingData.pickupTimeSlot})
                </p>

                {trackingData.activeAssignment?.pickerId && (
                  <div className="card" style={{ padding: 12, marginBottom: 14, background: 'var(--info-bg)' }}>
                    <strong>Assigned Picker:</strong> {trackingData.activeAssignment.pickerId.fullName} ({trackingData.activeAssignment.pickerId.mobile}) • {trackingData.activeAssignment.pickerId.city}
                  </div>
                )}

                <DonationJourneyBar status={trackingData.status} />

                <h4 style={{ marginBottom: 10 }}>Chronological Events</h4>
                <div>
                  {(trackingData.statusEvents || []).map((ev: any, idx: number) => (
                    <div key={idx} className="timeline-item">
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                        <strong>{ev.status.replace(/_/g, ' ')}</strong>
                        <span style={{ color: 'var(--muted)', fontSize: 11.5 }}>{ev.createdAt ? new Date(ev.createdAt).toLocaleString() : ''}</span>
                      </div>
                      <div style={{ fontSize: 13, color: 'var(--muted)' }}>{ev.remarks}</div>
                    </div>
                  ))}
                </div>

                {(trackingData.itemPhotos?.length > 0 || trackingData.pickupProofPhotos?.length > 0 || trackingData.deliveryProofPhotos?.length > 0 || trackingData.distributionProofPhotos?.length > 0) && (
                  <div style={{ marginTop: 14 }}>
                    <h4 style={{ margin: '0 0 8px' }}>Evidence Gallery</h4>
                    {trackingData.itemPhotos?.length > 0 && (
                      <div style={{ marginBottom: 8 }}>
                        <div className="label">Donor Item Photos</div>
                        <div className="preview-grid">
                          {trackingData.itemPhotos.map((p: any) => <AuthImage key={p.id} src={p.url} alt="Item" onZoom={setLightboxUrl} />)}
                        </div>
                      </div>
                    )}
                    {trackingData.pickupProofPhotos?.length > 0 && (
                      <div style={{ marginBottom: 8 }}>
                        <div className="label">Picker Pickup Proof</div>
                        <div className="preview-grid">
                          {trackingData.pickupProofPhotos.map((p: any) => <AuthImage key={p.id} src={p.url} alt="Pickup Proof" onZoom={setLightboxUrl} />)}
                        </div>
                      </div>
                    )}
                    {trackingData.deliveryProofPhotos?.length > 0 && (
                      <div style={{ marginBottom: 8 }}>
                        <div className="label">Picker Delivery Proof</div>
                        <div className="preview-grid">
                          {trackingData.deliveryProofPhotos.map((p: any) => <AuthImage key={p.id} src={p.url} alt="Delivery Proof" onZoom={setLightboxUrl} />)}
                        </div>
                      </div>
                    )}
                    {trackingData.distributionProofPhotos?.length > 0 && (
                      <div style={{ marginBottom: 8 }}>
                        <div className="label">NGO Distribution Proof</div>
                        <div className="preview-grid">
                          {trackingData.distributionProofPhotos.map((p: any) => <AuthImage key={p.id} src={p.url} alt="Distribution Proof" onZoom={setLightboxUrl} />)}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {trackingData.distributions?.length > 0 && (
                  <div style={{ marginTop: 12 }}>
                    <h4 style={{ margin: '0 0 8px' }}>NGO Distribution Records</h4>
                    {trackingData.distributions.map((dist: any, i: number) => (
                      <div key={i} className="card" style={{ padding: 10, fontSize: 13, background: 'var(--success-bg)' }}>
                        <strong>{dist.itemName}</strong>: Distributed {dist.distributedQuantity} {dist.unit} • {dist.beneficiarySummary || 'Beneficiaries reached'}
                      </div>
                    ))}
                  </div>
                )}

                <div style={{ marginTop: 16, textAlign: 'right' }}>
                  <button className="btn btn-outline" onClick={() => setTrackingData(null)}>Close</button>
                </div>
              </div>
            </div>
          )}

          {cartOpen && (
            <div className="modal-backdrop" onClick={() => setCartOpen(false)}>
              <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={checkoutMarketplace}>
                <h2 style={{ marginTop: 0 }}>Marketplace Donation Checkout</h2>
                {cart.length === 0 ? (
                  <p style={{ color: 'var(--muted)' }}>Your Donation Cart is empty.</p>
                ) : (
                  <>
                    <div style={{ marginBottom: 14 }}>
                      <label className="label">Deliver Items Directly To (Verified NGO)</label>
                      <select className="input" value={selectedNgoId} onChange={(e) => setSelectedNgoId(e.target.value)} required>
                        {ngos.map((n) => (
                          <option key={n.id} value={n.id}>
                            {n.organizationName} ({n.location}) {n.upiId ? '• UPI Configured' : ''}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="card" style={{ padding: 12, marginBottom: 14, background: '#fbfaf5' }}>
                      {cart.map((c) => (
                        <div key={c.product.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid var(--border)', gap: 8 }}>
                          <div>
                            <strong style={{ fontSize: 13.5 }}>{c.product.name}</strong>
                            <div style={{ fontSize: 12, color: 'var(--muted)' }}>₹{c.product.priceInr} / {c.product.unit}</div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <div className="qty-stepper">
                              <button type="button" onClick={() => updateCartItemQty(c.product.id, -1)}>-</button>
                              <span>{c.quantity}</span>
                              <button type="button" onClick={() => updateCartItemQty(c.product.id, 1)}>+</button>
                            </div>
                            <strong style={{ minWidth: 60, textAlign: 'right' }}>₹{c.product.priceInr * c.quantity}</strong>
                          </div>
                        </div>
                      ))}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, fontSize: 17 }}>
                        <strong>Total Payable</strong>
                        <strong style={{ color: 'var(--primary)' }}>₹{cartTotal}</strong>
                      </div>
                    </div>

                    <div style={{ marginBottom: 12 }}>
                      <label className="label">Payment Method</label>
                      <select className="input" value={mktPayMethod} onChange={(e) => setMktPayMethod(e.target.value as any)}>
                        <option value="UPI_QR">UPI QR / Instant Transfer (uses NGO UPI if configured)</option>
                        <option value="CHECKOUT_SIMULATED">Direct Marketplace Checkout</option>
                      </select>
                    </div>

                    <div style={{ marginBottom: 16 }}>
                      <label className="label">Dedication / Message to NGO (Optional)</label>
                      <input className="input" value={mktNote} onChange={(e) => setMktNote(e.target.value)} placeholder="Hope these supplies help your students!" />
                    </div>
                  </>
                )}
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                  <button type="button" className="btn btn-outline" onClick={() => setCartOpen(false)}>Close</button>
                  {cart.length > 0 && (
                    <button className="btn btn-primary" disabled={placingOrder}>
                      {placingOrder ? 'Processing...' : `Pay ₹${cartTotal} & Donate`}
                    </button>
                  )}
                </div>
              </form>
            </div>
          )}

          {mktOrderReceipt && (
            <div className="modal-backdrop" onClick={() => setMktOrderReceipt(null)}>
              <div className="modal-card" style={{ textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                <span className="badge badge-success">MARKETPLACE ORDER CONFIRMED</span>
                <h2 style={{ margin: '10px 0 4px' }}>{mktOrderReceipt.orderCode}</h2>
                <p style={{ color: 'var(--muted)', fontSize: 13.5 }}>
                  Delivering to <strong>{mktOrderReceipt.ngoId?.organizationName}</strong> • Ref: {mktOrderReceipt.paymentReference}
                </p>
                <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--primary)', marginBottom: 12 }}>
                  Total ₹{mktOrderReceipt.totalAmountInr}
                </div>
                {mktOrderReceipt.upiUri && (
                  <div style={{ padding: 14, background: '#fff', borderRadius: 12, border: '1px solid var(--border)', display: 'inline-block', marginBottom: 12 }}>
                    <QRCodeSVG value={mktOrderReceipt.upiUri} size={170} />
                    <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 6 }}>Scan with any UPI App ({mktOrderReceipt.upiIdUsed})</div>
                  </div>
                )}
                <div style={{ textAlign: 'left', background: '#fbfaf5', borderRadius: 12, padding: 12, marginBottom: 14, fontSize: 13 }}>
                  {(mktOrderReceipt.items || []).map((it: any, i: number) => (
                    <div key={i}>• {it.quantity} × {it.name} — ₹{it.lineTotalInr}</div>
                  ))}
                </div>
                <button className="btn btn-primary" onClick={() => setMktOrderReceipt(null)}>Done</button>
              </div>
            </div>
          )}

          {activeIncident && (
            <div className="modal-backdrop" onClick={() => setActiveIncident(null)}>
              <div className="modal-card" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <span className="urgency-critical">{activeIncident.urgency} • {activeIncident.campaignCode}</span>
                  <span className="badge badge-success">Verified Family Relief</span>
                </div>
                <h2 style={{ margin: '10px 0 4px' }}>{activeIncident.title}</h2>
                <p style={{ color: 'var(--muted)', fontSize: 13, marginTop: 0 }}>
                  {activeIncident.location} • {activeIncident.affectedFamiliesCount} families affected
                  {activeIncident.managingNgoId ? ` • Coordinated by ${activeIncident.managingNgoId.organizationName}` : ''}
                </p>

                <div className="card" style={{ padding: 14, background: '#fbfaf5', marginBottom: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 6 }}>
                    <strong>₹{(activeIncident.raisedAmountInr || 0).toLocaleString()} raised</strong>
                    <span>Goal ₹{(activeIncident.goalAmountInr || 0).toLocaleString()} ({activeIncident.supportersCount} supporters)</span>
                  </div>
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{
                        width: `${Math.min(100, Math.round(((activeIncident.raisedAmountInr || 0) / (activeIncident.goalAmountInr || 1)) * 100))}%`,
                        background: 'linear-gradient(90deg, #b42318 0%, #e9b96e 100%)',
                      }}
                    />
                  </div>
                  <p style={{ fontSize: 13.5, lineHeight: 1.5, marginBottom: 0, marginTop: 10 }}>{activeIncident.story}</p>
                </div>

                <form onSubmit={submitIncidentDonation}>
                  <label className="label">Select Support Amount (INR)</label>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                    {[100, 500, 1000, 2500, 5000].map((amt) => (
                      <button type="button" key={amt} className={`chip ${reliefAmt === amt ? 'active' : ''}`} onClick={() => setReliefAmt(amt)}>
                        ₹{amt}
                      </button>
                    ))}
                  </div>
                  <div className="grid-2" style={{ marginBottom: 10 }}>
                    <div>
                      <label className="label">Custom Amount (INR)</label>
                      <input className="input" type="number" min={1} value={reliefAmt} onChange={(e) => setReliefAmt(Number(e.target.value))} required />
                    </div>
                    <div>
                      <label className="label">Contribution Mode</label>
                      <select className="input" value={reliefPayMethod} onChange={(e) => setReliefPayMethod(e.target.value as any)}>
                        {(activeIncident.upiId || activeIncident.managingNgoId?.upiId) && (
                          <option value="UPI_QR">UPI QR Direct Transfer</option>
                        )}
                        <option value="RELIEF_DIRECT">Direct Emergency Relief Contribution</option>
                      </select>
                    </div>
                  </div>
                  <div style={{ marginBottom: 10 }}>
                    <label className="label">Message of Support to Family (Optional)</label>
                    <input className="input" value={reliefMsg} onChange={(e) => setReliefMsg(e.target.value)} placeholder="Sending strength and support to the families..." />
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, marginBottom: 14 }}>
                    <input type="checkbox" checked={reliefAnon} onChange={(e) => setReliefAnon(e.target.checked)} />
                    Show my name as "Kind Supporter" publicly
                  </label>

                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <button className="btn btn-danger" style={{ flex: 1 }} disabled={submittingRelief}>
                      {submittingRelief ? 'Contributing...' : `Donate ₹${reliefAmt} to Family Relief`}
                    </button>
                    <button type="button" className="btn btn-outline" onClick={() => setActiveIncident(null)}>Close</button>
                  </div>
                </form>

                {(activeIncident.recentSupporters || []).length > 0 && (
                  <div style={{ marginTop: 18 }}>
                    <h4 style={{ margin: '0 0 8px' }}>Recent Supporters</h4>
                    <div className="supporter-feed">
                      {activeIncident.recentSupporters.map((s: any, i: number) => (
                        <div key={i} className="supporter-pill">
                          <strong>{s.donorDisplayName}</strong> donated <strong>₹{s.amountInr}</strong>
                          {s.message && <div style={{ color: 'var(--muted)', marginTop: 2 }}>"{s.message}"</div>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {reliefReceipt && (
            <div className="modal-backdrop" onClick={() => setReliefReceipt(null)}>
              <div className="modal-card" style={{ textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                <span className="badge badge-success">EMERGENCY RELIEF RECORDED</span>
                <h2 style={{ margin: '10px 0 4px' }}>{reliefReceipt.contributionCode}</h2>
                <p style={{ color: 'var(--muted)', fontSize: 13.5 }}>{reliefReceipt.campaignTitle}</p>
                <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--primary)', marginBottom: 10 }}>
                  ₹{reliefReceipt.amountInr}
                </div>
                {reliefReceipt.upiUri && (
                  <div style={{ padding: 14, background: '#fff', borderRadius: 12, border: '1px solid var(--border)', display: 'inline-block', marginBottom: 12 }}>
                    <QRCodeSVG value={reliefReceipt.upiUri} size={170} />
                    <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 6 }}>Scan with UPI App ({reliefReceipt.upiIdUsed})</div>
                  </div>
                )}
                <p style={{ fontSize: 13, color: 'var(--muted)' }}>Thank you for standing with affected families during this crisis.</p>
                <button className="btn btn-primary" onClick={() => setReliefReceipt(null)}>Done</button>
              </div>
            </div>
          )}

          {reportIncOpen && (
            <div className="modal-backdrop" onClick={() => setReportIncOpen(false)}>
              <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={submitIncidentReport}>
                <h2 style={{ marginTop: 0 }}>Request Emergency Incident Relief</h2>
                <p style={{ fontSize: 13, color: 'var(--muted)' }}>
                  Submit details about a flooded home, rail/road accident, fire, or local crisis. An Admin will verify and open the donation panel.
                </p>
                <div style={{ marginBottom: 10 }}><label className="label">Campaign Title</label><input className="input" value={repTitle} onChange={(e) => setRepTitle(e.target.value)} required placeholder="e.g. Support for Flood-Affected Colony Families" /></div>
                <div className="grid-2" style={{ marginBottom: 10 }}>
                  <div>
                    <label className="label">Incident Type</label>
                    <select className="input" value={repType} onChange={(e) => setRepType(e.target.value)}>
                      <option value="FLOOD">Flooded Homes</option>
                      <option value="TRAIN_ACCIDENT">Train Accident</option>
                      <option value="FIRE">Fire / Shelter Loss</option>
                      <option value="NATURAL_DISASTER">Natural Disaster</option>
                      <option value="MEDICAL_TRAGEDY">Medical / Bereavement Tragedy</option>
                      <option value="OTHER">Other Crisis</option>
                    </select>
                  </div>
                  <div><label className="label">Location</label><input className="input" value={repLoc} onChange={(e) => setRepLoc(e.target.value)} required placeholder="City, District, State" /></div>
                </div>
                <div className="grid-2" style={{ marginBottom: 10 }}>
                  <div><label className="label">Affected Families</label><input className="input" type="number" min={1} value={repFamilies} onChange={(e) => setRepFamilies(Number(e.target.value))} required /></div>
                  <div><label className="label">Goal Amount (INR)</label><input className="input" type="number" min={500} value={repGoal} onChange={(e) => setRepGoal(Number(e.target.value))} required /></div>
                </div>
                <div style={{ marginBottom: 10 }}><label className="label">Beneficiary Summary</label><input className="input" value={repBeneficiary} onChange={(e) => setRepBeneficiary(e.target.value)} required placeholder="12 families displaced by flooding" /></div>
                <div style={{ marginBottom: 10 }}><label className="label">Incident Story & Immediate Needs</label><textarea className="input" rows={3} value={repStory} onChange={(e) => setRepStory(e.target.value)} required /></div>
                <div style={{ marginBottom: 14 }}>
                  <label className="label">Upload Incident Photo (Optional)</label>
                  <input type="file" accept="image/*" onChange={(e) => uploadIncidentPhoto(e.target.files?.[0])} />
                  {repPhotoUrl && <div className="preview-grid"><AuthImage src={repPhotoUrl} alt="Incident" onZoom={setLightboxUrl} /></div>}
                </div>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                  <button type="button" className="btn btn-outline" onClick={() => setReportIncOpen(false)}>Cancel</button>
                  <button className="btn btn-primary">Submit for Verification</button>
                </div>
              </form>
            </div>
          )}

          <ImpactCertificateModal donation={certDonation} donorName={user?.fullName || 'Donor'} onClose={() => setCertDonation(null)} />
          <LightboxModal url={lightboxUrl} onClose={() => setLightboxUrl(null)} />
          {toast && <div className={`toast ${toast.isError ? 'error' : ''}`}>{toast.text}</div>}
        </main>
      </div>
    </div>
  );
}
