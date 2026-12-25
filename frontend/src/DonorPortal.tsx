import React, { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { api } from './api';
import { useAuth } from './AuthContext';
import {
  AboutUsView,
  ArpivaMark,
  AuthImage,
  DonationJourneyBar,
  FormErrorBanner,
  ImpactCertificateModal,
  LightboxModal,
  NotificationBell,
  ProductVisual,
  StatusBadge,
} from './components';
import { DONATION_RADIUS_KM, detectBrowserGps, haversineKm, lookupPlaceCoordinates, parseLatLng, watchBrowserGps } from './geo';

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
  const [tab, setTab] = useState<'explore' | 'relief' | 'animals' | 'marketplace' | 'donate' | 'money' | 'history' | 'profile' | 'support' | 'about'>('explore');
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
  const [repLat, setRepLat] = useState('');
  const [repLng, setRepLng] = useState('');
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
  const [donorLocation, setDonorLocation] = useState<{ lat: number; lng: number; label: string } | null>(null);
  const [nearbyNgos, setNearbyNgos] = useState<any[]>([]);
  const [pickupNgos, setPickupNgos] = useState<any[]>([]);
  const [locQuery, setLocQuery] = useState('');
  const [locBusy, setLocBusy] = useState(false);
  const [showLocChanger, setShowLocChanger] = useState(false);
  const [liveGpsActive, setLiveGpsActive] = useState(false);
  const [gpsLastSync, setGpsLastSync] = useState<string | null>(null);
  const [streamConnected, setStreamConnected] = useState(false);
  const donorLocRef = useRef<{ lat: number; lng: number; label: string } | null>(null);
  const lastWatchCoordsRef = useRef<{ lat: number; lng: number } | null>(null);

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
  const [addrLat, setAddrLat] = useState('');
  const [addrLng, setAddrLng] = useState('');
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
  const [profLat, setProfLat] = useState('');
  const [profLng, setProfLng] = useState('');
  const [profBloodGroup, setProfBloodGroup] = useState('');
  const [profLanguage, setProfLanguage] = useState('English');
  const [profAbout, setProfAbout] = useState('');
  const [profImage, setProfImage] = useState<string>('');

  // Support Complaints
  const [cmpCategory, setCmpCategory] = useState('Pickup Delay');
  const [cmpSubject, setCmpSubject] = useState('');
  const [cmpDesc, setCmpDesc] = useState('');
  const [cmpDonationId, setCmpDonationId] = useState('');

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

  const applyIncidentCoords = (list: any[], loc: { lat: number; lng: number } | null) => {
    if (!loc) return list;
    return list
      .map((inc) => {
        const coords = parseLatLng(inc.latitude, inc.longitude);
        const distanceKm = coords ? haversineKm(loc.lat, loc.lng, coords.lat, coords.lng) : null;
        return {
          ...inc,
          distanceKm,
          within50Km: distanceKm !== null ? distanceKm <= DONATION_RADIUS_KM : false,
        };
      })
      .sort((a, b) => {
        if (a.distanceKm != null && b.distanceKm != null) return a.distanceKm - b.distanceKm;
        if (a.distanceKm != null) return -1;
        if (b.distanceKm != null) return 1;
        return 0;
      });
  };

  useEffect(() => {
    donorLocRef.current = donorLocation;
  }, [donorLocation]);

  useEffect(() => {
    const es = new EventSource('/api/v1/incidents/stream');
    es.addEventListener('connected', () => setStreamConnected(true));
    es.addEventListener('incident_created', (evt) => {
      try {
        const created = JSON.parse(evt.data);
        setIncidents((prev) =>
          applyIncidentCoords(
            [created, ...prev.filter((i) => (i.id || i._id) !== (created.id || created._id))],
            donorLocRef.current,
          ),
        );
        const cCoords = parseLatLng(created.latitude, created.longitude);
        const dKm =
          donorLocRef.current && cCoords
            ? haversineKm(donorLocRef.current.lat, donorLocRef.current.lng, cCoords.lat, cCoords.lng)
            : null;
        showToast(
          dKm !== null && dKm <= DONATION_RADIUS_KM
            ? `🚨 NEARBY ALERT (${dKm} km away): ${created.title}`
            : `🚨 Live Incident Alert: ${created.title}`,
        );
      } catch {
        // ignore parse error
      }
    });
    es.addEventListener('incident_verified', (evt) => {
      try {
        const verified = JSON.parse(evt.data);
        api
          .get('/incidents', donorLocRef.current ? { params: { lat: donorLocRef.current.lat, lng: donorLocRef.current.lng } } : undefined)
          .then((res) => setIncidents(res.data || []))
          .catch(() => {});
        if (verified?.verificationStatus === 'VERIFIED') {
          showToast(`🚨 Verified Emergency Appeal Open: ${verified.title}`);
        }
      } catch {
        // ignore
      }
    });
    es.addEventListener('incident_donation', (evt) => {
      try {
        const { campaign, contribution } = JSON.parse(evt.data);
        const cid = campaign.id || campaign._id;
        setIncidents((prev) =>
          prev.map((inc) =>
            (inc.id || inc._id) === cid
              ? {
                  ...inc,
                  raisedAmountInr: campaign.raisedAmountInr,
                  supportersCount: campaign.supportersCount,
                  recentSupporters: contribution ? [contribution, ...(inc.recentSupporters || [])].slice(0, 6) : inc.recentSupporters,
                }
              : inc,
          ),
        );
        setActiveIncident((prev: any) =>
          prev && (prev.id || prev._id) === cid
            ? {
                ...prev,
                raisedAmountInr: campaign.raisedAmountInr,
                supportersCount: campaign.supportersCount,
                recentSupporters: contribution ? [contribution, ...(prev.recentSupporters || [])].slice(0, 10) : prev.recentSupporters,
              }
            : prev,
        );
      } catch {
        // ignore
      }
    });
    es.addEventListener('incident_response', (evt) => {
      try {
        const updated = JSON.parse(evt.data);
        const cid = updated.id || updated._id;
        const latest = updated.liveResponses?.[0];
        setIncidents((prev) =>
          prev.map((inc) =>
            (inc.id || inc._id) === cid
              ? { ...inc, responseStatus: updated.responseStatus, liveResponses: updated.liveResponses }
              : inc,
          ),
        );
        setActiveIncident((prev: any) =>
          prev && (prev.id || prev._id) === cid
            ? { ...prev, responseStatus: updated.responseStatus, liveResponses: updated.liveResponses }
            : prev,
        );
        if (latest) {
          showToast(`🚑 ${latest.responderName} (${updated.responseStatus}): ${latest.message}`);
        }
      } catch {
        // ignore
      }
    });
    es.onerror = () => setStreamConnected(false);
    return () => es.close();
  }, []);

  useEffect(() => {
    if (!liveGpsActive) return;
    lastWatchCoordsRef.current = donorLocRef.current ? { lat: donorLocRef.current.lat, lng: donorLocRef.current.lng } : null;
    const stopWatch = watchBrowserGps(
      async ({ latitude, longitude }) => {
        setGpsLastSync(new Date().toLocaleTimeString());
        const prev = lastWatchCoordsRef.current;
        if (prev && haversineKm(prev.lat, prev.lng, latitude, longitude) < 0.05) {
          return;
        }
        lastWatchCoordsRef.current = { lat: latitude, lng: longitude };
        const label = `Live GPS (${latitude}, ${longitude})`;
        const loc = { lat: latitude, lng: longitude, label };
        setDonorLocation(loc);
        setProfLat(String(latitude));
        setProfLng(String(longitude));
        try {
          const [ngoRes, incRes] = await Promise.all([
            api.get('/ngos', { params: { lat: latitude, lng: longitude, radiusKm: DONATION_RADIUS_KM } }),
            api.get('/incidents', { params: { lat: latitude, lng: longitude } }),
          ]);
          setNearbyNgos(ngoRes.data || []);
          setPickupNgos(ngoRes.data || []);
          setIncidents(incRes.data || []);
        } catch {
          // keep previous list if transient network hiccup
        }
      },
      (errMsg) => {
        showToast(errMsg, true);
        setLiveGpsActive(false);
      },
    );
    return () => stopWatch();
  }, [liveGpsActive]);

  const fetchNearbyNgos = async (lat: number, lng: number) => {
    try {
      const [res, incRes] = await Promise.all([
        api.get('/ngos', { params: { lat, lng, radiusKm: DONATION_RADIUS_KM } }),
        api.get('/incidents', { params: { lat, lng } }).catch(() => ({ data: null })),
      ]);
      const list = res.data || [];
      setNearbyNgos(list);
      setPickupNgos(list);
      if (incRes?.data) setIncidents(incRes.data);
      if (list.length > 0 && (!selectedNgoId || !list.some((x: any) => x.id === selectedNgoId))) {
        setSelectedNgoId(list[0].id);
      } else if (list.length === 0) {
        setSelectedNgoId('');
      }
      return list;
    } catch {
      return [];
    }
  };

  const applyDonorLocation = async (
    lat: number,
    lng: number,
    label: string,
    opts?: { persistProfile?: boolean; city?: string; pincode?: string },
  ) => {
    const loc = { lat, lng, label };
    setDonorLocation(loc);
    setShowLocChanger(false);
    localStorage.setItem(`arpiva_donor_loc_${user?.id || 'guest'}`, JSON.stringify(loc));
    setProfLat(String(lat));
    setProfLng(String(lng));
    if (opts?.city && !profCity) setProfCity(opts.city);
    if (opts?.pincode && !profPincode) setProfPincode(opts.pincode);
    if (!addrLat && !addrLng) {
      setAddrLat(String(lat));
      setAddrLng(String(lng));
      if (opts?.city && !city) setCity(opts.city);
      if (opts?.pincode && !pincode) setPincode(opts.pincode);
    }
    if (opts?.persistProfile) {
      try {
        await api.patch('/users/me', {
          latitude: lat,
          longitude: lng,
          ...(opts.city ? { city: opts.city } : {}),
          ...(opts.pincode ? { pincode: opts.pincode } : {}),
        });
        await refreshUser();
      } catch {
        // non-fatal if offline/retry needed
      }
    }
    const list = await fetchNearbyNgos(lat, lng);
    showToast(`Location set to ${label}. Found ${list.length} verified NGO(s) within ${DONATION_RADIUS_KM} km.`);
  };

  const detectDonorExplorerGps = async () => {
    setLocBusy(true);
    try {
      const gps = await detectBrowserGps();
      const label = [gps.city, gps.state].filter(Boolean).join(', ') || `${gps.latitude}, ${gps.longitude}`;
      await applyDonorLocation(gps.latitude, gps.longitude, label, {
        persistProfile: true,
        city: gps.city,
        pincode: gps.pincode,
      });
    } catch (err: any) {
      showToast(err?.message || 'Could not detect GPS location.', true);
    } finally {
      setLocBusy(false);
    }
  };

  const lookupDonorExplorerPlace = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!locQuery.trim()) {
      showToast('Enter your city, area, or pincode.', true);
      return;
    }
    setLocBusy(true);
    try {
      const found = await lookupPlaceCoordinates(locQuery);
      if (!found) {
        showToast('Could not locate that place. Try a city name like Jaipur, Delhi, Mumbai, or click Detect GPS.', true);
        return;
      }
      await applyDonorLocation(found.latitude, found.longitude, found.label, {
        persistProfile: true,
        city: found.label.split(',')[0]?.trim(),
      });
      setLocQuery('');
    } finally {
      setLocBusy(false);
    }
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
        setProfLat(me.data.profile?.latitude != null ? String(me.data.profile.latitude) : '');
        setProfLng(me.data.profile?.longitude != null ? String(me.data.profile.longitude) : '');
        setProfBloodGroup(me.data.profile?.bloodGroup || '');
        setProfLanguage(me.data.profile?.language || 'English');
        setProfAbout(me.data.profile?.about || '');
        setProfImage(me.data.profile?.profileImage || '');
      }

      // Resolve Donor discovery location (existing session > profile coords > default address coords > localStorage)
      let resolvedLoc = donorLocation;
      if (!resolvedLoc) {
        const profCoords = parseLatLng(me.data?.profile?.latitude, me.data?.profile?.longitude);
        const defAddr = (a.data || []).find((x: any) => x.isDefault) || (a.data || [])[0];
        const addrCoords = parseLatLng(defAddr?.latitude, defAddr?.longitude);
        let storedLoc: { lat: number; lng: number; label: string } | null = null;
        try {
          const raw = localStorage.getItem(`arpiva_donor_loc_${me.data?._id || user?.id || 'guest'}`);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parseLatLng(parsed?.lat, parsed?.lng)) storedLoc = parsed;
          }
        } catch {
          // ignore invalid storage
        }

        if (profCoords) {
          resolvedLoc = {
            lat: profCoords.lat,
            lng: profCoords.lng,
            label: [me.data.profile?.city, me.data.profile?.pincode].filter(Boolean).join(', ') || `${profCoords.lat}, ${profCoords.lng}`,
          };
        } else if (addrCoords) {
          resolvedLoc = {
            lat: addrCoords.lat,
            lng: addrCoords.lng,
            label: `${defAddr.city}, ${defAddr.state}`,
          };
        } else if (storedLoc) {
          resolvedLoc = storedLoc;
        }
        if (resolvedLoc) setDonorLocation(resolvedLoc);
      }

      if (resolvedLoc) {
        await fetchNearbyNgos(resolvedLoc.lat, resolvedLoc.lng);
      } else {
        setNearbyNgos([]);
        setPickupNgos([]);
        if (n.data?.length > 0 && !selectedNgoId) setSelectedNgoId(n.data[0].id);
      }
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Could not load portal data. Please retry.', true);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const filteredNgos = (donorLocation ? nearbyNgos : []).filter((n) => {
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
        const coords = parseLatLng(addrLat, addrLng);
        if (!addressLine.trim() || !city.trim() || !stateName.trim() || !pincode.trim() || !coords) {
          showToast('Complete all required pickup address fields and location coordinates.', true);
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
          latitude: coords.lat,
          longitude: coords.lng,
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
    const targetNgoId = selectedNgoId || ngos[0]?.id || '';
    if (!targetNgoId) {
      showToast('No verified NGO is available yet.', true);
      return;
    }
    try {
      const res = await api.post('/donations/money-qr', {
        ngoId: targetNgoId,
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
    const coords = parseLatLng(profLat, profLng);
    if ((profLat.trim() || profLng.trim()) && !coords) {
      showToast('Enter valid latitude (-90 to 90) and longitude (-180 to 180) coordinates.', true);
      return;
    }
    try {
      await api.patch('/users/me', {
        fullName: profName,
        mobile: profMobile,
        city: profCity,
        village: profVillage,
        pincode: profPincode,
        ...(coords ? { latitude: coords.lat, longitude: coords.lng } : {}),
        bloodGroup: profBloodGroup,
        language: profLanguage,
        about: profAbout,
      });
      if (coords) {
        const label = [profCity, profPincode].filter(Boolean).join(', ') || `${coords.lat}, ${coords.lng}`;
        await applyDonorLocation(coords.lat, coords.lng, label, { persistProfile: false });
      }
      await refreshUser();
      await loadAll();
      showToast('Profile saved successfully.');
    } catch (err: any) {
      showToast(err?.response?.data?.message || 'Failed to save profile.', true);
    }
  };

  const detectAddrGps = async () => {
    setLocBusy(true);
    try {
      const gps = await detectBrowserGps();
      setAddrLat(String(gps.latitude));
      setAddrLng(String(gps.longitude));
      if (gps.city && !city.trim()) setCity(gps.city);
      if (gps.state && !stateName.trim()) setStateName(gps.state);
      if (gps.pincode && !pincode.trim()) setPincode(gps.pincode);
      showToast(`Detected pickup coordinates (${gps.latitude}, ${gps.longitude}).`);
    } catch (err: any) {
      showToast(err?.message || 'Could not detect GPS coordinates.', true);
    } finally {
      setLocBusy(false);
    }
  };

  const lookupAddrCoords = async () => {
    const q = [addressLine, city, stateName, pincode].filter((x) => x.trim()).join(', ');
    if (!q) {
      showToast('Enter city, street, or pincode first to find coordinates.', true);
      return;
    }
    setLocBusy(true);
    try {
      const found = await lookupPlaceCoordinates(q);
      if (!found) {
        showToast('Could not match coordinates for that address. Try a major city name or Detect GPS.', true);
        return;
      }
      setAddrLat(String(found.latitude));
      setAddrLng(String(found.longitude));
      showToast(`Pinned pickup coordinates for ${found.label} (${found.latitude}, ${found.longitude}).`);
    } finally {
      setLocBusy(false);
    }
  };

  const pinCoordsOnExistingAddress = async (addr: any, useGps: boolean) => {
    setLocBusy(true);
    try {
      let coords: { lat: number; lng: number } | null = null;
      if (useGps) {
        const gps = await detectBrowserGps();
        coords = { lat: gps.latitude, lng: gps.longitude };
      } else {
        const found = await lookupPlaceCoordinates(`${addr.addressLine}, ${addr.city}, ${addr.state} ${addr.pincode}`);
        if (found) coords = { lat: found.latitude, lng: found.longitude };
      }
      if (!coords) {
        showToast('Could not determine coordinates for this address.', true);
        return;
      }
      await api.patch(`/addresses/${addr._id}`, { latitude: coords.lat, longitude: coords.lng });
      showToast(`Coordinates pinned (${coords.lat}, ${coords.lng}).`);
      await loadAll();
    } catch (err: any) {
      showToast(err?.message || err?.response?.data?.message || 'Could not update address coordinates.', true);
    } finally {
      setLocBusy(false);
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
    const coords = parseLatLng(addrLat, addrLng);
    if (!coords) {
      showToast('Set address latitude and longitude (use Detect GPS or Find from Address) first.', true);
      return;
    }
    try {
      await api.post('/addresses', {
        addressLine,
        landmark,
        city,
        state: stateName,
        pincode,
        contactNumber,
        latitude: coords.lat,
        longitude: coords.lng,
        isDefault: addresses.length === 0,
      });
      setAddressLine('');
      setLandmark('');
      setCity('');
      setStateName('');
      setPincode('');
      setContactNumber('');
      setAddrLat('');
      setAddrLng('');
      showToast('Saved new pickup address with location coordinates.');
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
    if ((product?.stockQty ?? 0) <= 0) {
      showToast('This supply item is currently out of stock.', true);
      return;
    }
    if (targetNgoId) setSelectedNgoId(targetNgoId);
    const safeQty = Math.max(1, Math.min(product.stockQty, qty));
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
    const targetNgoId = selectedNgoId || ngos[0]?.id || '';
    if (!targetNgoId) {
      showToast('Please select a verified NGO recipient.', true);
      return;
    }
    setPlacingOrder(true);
    try {
      const res = await api.post('/marketplace/orders', {
        ngoId: targetNgoId,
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
    const coords = parseLatLng(repLat, repLng);
    if ((repLat.trim() || repLng.trim()) && !coords) {
      showToast('Enter valid latitude and longitude coordinates.', true);
      return;
    }
    try {
      await api.post('/incidents/report', {
        title: repTitle,
        incidentType: repType,
        location: repLoc,
        ...(coords ? { latitude: coords.lat, longitude: coords.lng } : {}),
        affectedFamiliesCount: Number(repFamilies),
        goalAmountInr: Number(repGoal),
        beneficiarySummary: repBeneficiary,
        story: repStory,
        photoUrl: repPhotoUrl || undefined,
      });
      setReportIncOpen(false);
      setRepTitle(''); setRepLoc(''); setRepLat(''); setRepLng(''); setRepBeneficiary(''); setRepStory(''); setRepPhotoUrl('');
      showToast('Geo-tagged incident appeal submitted live for Admin verification!');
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

  const animalNgos = (donorLocation ? nearbyNgos : []).filter((n) => (n.acceptedCategories || []).includes('Animals & Birds'));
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
        <button type="button" className="sidebar-brand sidebar-brand-btn" title="Go to Explore Dashboard" onClick={() => setTab('explore')}>
          <ArpivaMark /> ARPIVA • Donor
        </button>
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
        <button className={`nav-btn ${tab === 'about' ? 'active' : ''}`} onClick={() => setTab('about')}>
          About Us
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
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span className="badge badge-success">DONOR PORTAL</span>
            <span className={`badge ${streamConnected ? 'badge-info' : 'badge-neutral'}`}>
              {streamConnected ? '🟢 LIVE FEED' : 'SYNCING'}
            </span>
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
          <FormErrorBanner error={formError} onDismiss={() => setFormError(null)} />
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

              {(() => {
                const nearbyAlert = incidents.find((i) => i.within50Km);
                if (!nearbyAlert) return null;
                return (
                  <div className="card" style={{ marginBottom: 18, background: '#fee4e2', borderColor: '#b42318' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <div>
                        <strong style={{ color: '#b42318' }}>
                          🚨 NEARBY LIVE INCIDENT ({nearbyAlert.distanceKm} km away): {nearbyAlert.title}
                        </strong>
                        <div style={{ fontSize: 13, marginTop: 2 }}>
                          {nearbyAlert.location} • Status: <strong>{nearbyAlert.responseStatus || 'REPORTED'}</strong>
                          {(nearbyAlert.liveResponses || [])[0] && ` — ${nearbyAlert.liveResponses[0].message}`}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => {
                          setActiveIncident(nearbyAlert);
                          setReliefAmt(500);
                          setReliefPayMethod(nearbyAlert.upiId || nearbyAlert.managingNgoId?.upiId ? 'UPI_QR' : 'RELIEF_DIRECT');
                          setTab('relief');
                        }}
                      >
                        Respond / Donate Now →
                      </button>
                    </div>
                  </div>
                );
              })()}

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

              <div className="card" style={{ marginBottom: 18, background: donorLocation ? '#f7f5ef' : '#fef5e7', borderColor: donorLocation ? 'var(--border)' : 'var(--accent)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <div className="label" style={{ marginBottom: 4 }}>50 KM DONATION RADIUS FILTER</div>
                    {donorLocation ? (
                      <div>
                        <strong>📍 {donorLocation.label}</strong>{' '}
                        <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                          ({donorLocation.lat}, {donorLocation.lng}) • Showing only verified NGOs within <strong>{DONATION_RADIUS_KM} km</strong>
                        </span>
                      </div>
                    ) : (
                      <div style={{ fontSize: 13.5 }}>
                        <strong>Share your location</strong> so we only show verified NGOs within <strong>{DONATION_RADIUS_KM} km</strong> for item donations.
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button type="button" className="btn btn-primary btn-sm" onClick={detectDonorExplorerGps} disabled={locBusy}>
                      {locBusy ? 'Detecting...' : '📍 Detect My GPS Location'}
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${liveGpsActive ? 'btn-danger' : 'btn-outline'}`}
                      onClick={() => setLiveGpsActive(!liveGpsActive)}
                    >
                      {liveGpsActive ? `📡 Live GPS: ON${gpsLastSync ? ` (${gpsLastSync})` : ''}` : '📡 Start Live GPS Track'}
                    </button>
                    {donorLocation && (
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowLocChanger(!showLocChanger)}>
                        {showLocChanger ? 'Close' : 'Change City / Location'}
                      </button>
                    )}
                  </div>
                </div>
                {(!donorLocation || showLocChanger) && (
                  <form onSubmit={lookupDonorExplorerPlace} style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                    <input
                      className="input"
                      style={{ maxWidth: 340 }}
                      placeholder="Enter your City, Area, or Pincode (e.g. Jaipur, 302015)"
                      value={locQuery}
                      onChange={(e) => setLocQuery(e.target.value)}
                    />
                    <button type="submit" className="btn btn-outline btn-sm" disabled={locBusy}>
                      🔍 Find NGOs Within 50 km
                    </button>
                  </form>
                )}
              </div>

              <div style={{ display: 'flex', gap: 12, marginBottom: 14, flexWrap: 'wrap', alignItems: 'center' }}>
                <input
                  className="input"
                  style={{ maxWidth: 380 }}
                  placeholder="Search nearby NGOs, cities, or causes..."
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

              {!donorLocation ? (
                <div className="card" style={{ textAlign: 'center', padding: 28 }}>
                  <h3 style={{ marginTop: 0 }}>Enter or Detect Your Location First</h3>
                  <p style={{ color: 'var(--muted)', maxWidth: 520, margin: '0 auto 16px' }}>
                    ARPIVA only allows item donations to NGOs within <strong>{DONATION_RADIUS_KM} km</strong> of your pickup location. Use GPS or enter your city above to reveal nearby verified NGOs.
                  </p>
                  <button type="button" className="btn btn-primary" onClick={detectDonorExplorerGps} disabled={locBusy}>
                    {locBusy ? 'Detecting GPS...' : '📍 Detect My GPS Location'}
                  </button>
                </div>
              ) : filteredNgos.length === 0 ? (
                <div className="card" style={{ textAlign: 'center', color: 'var(--muted)' }}>
                  No verified NGOs found within {DONATION_RADIUS_KM} km of {donorLocation.label}
                  {search ? ` matching "${search}"` : ''}. Try another location or clear category filters.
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
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                          {ngo.isVerified && <span className="badge badge-success">✓ Verified</span>}
                          {ngo.distanceKm != null && (
                            <span className="badge badge-info">📏 {ngo.distanceKm} km away</span>
                          )}
                        </div>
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
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                  <span className={`badge ${streamConnected ? 'badge-success' : 'badge-neutral'}`}>
                    {streamConnected ? '🟢 LIVE REAL-TIME STREAM' : 'CONNECTING'}
                  </span>
                  <button
                    type="button"
                    className={`btn btn-sm ${liveGpsActive ? 'btn-primary' : 'btn-outline'}`}
                    style={liveGpsActive ? undefined : { color: '#fff', borderColor: 'rgba(255,255,255,0.4)' }}
                    onClick={() => setLiveGpsActive(!liveGpsActive)}
                  >
                    {liveGpsActive ? '📡 Live GPS Tracking: ON' : '📡 Enable Live GPS Track'}
                  </button>
                  <button
                    className="btn btn-accent"
                    onClick={() => {
                      if (donorLocation && !repLat && !repLng) {
                        setRepLat(String(donorLocation.lat));
                        setRepLng(String(donorLocation.lng));
                      }
                      setReportIncOpen(true);
                    }}
                  >
                    + Submit Incident Relief Appeal
                  </button>
                </div>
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
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            {inc.distanceKm != null && (
                              <span className={`badge ${inc.within50Km ? 'badge-danger' : 'badge-info'}`}>
                                📏 {inc.distanceKm} km away {inc.within50Km ? '• NEARBY' : ''}
                              </span>
                            )}
                            <span className="badge badge-info">{inc.responseStatus || 'REPORTED'}</span>
                            <span className="badge badge-success">✓ Verified Relief</span>
                          </div>
                        </div>

                        <h3 style={{ margin: '4px 0 0', fontSize: 18 }}>{inc.title}</h3>
                        <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                          {inc.location} • <strong>{inc.affectedFamiliesCount} families affected</strong> • {new Date(inc.incidentDate).toLocaleDateString()}
                        </div>

                        {(inc.liveResponses || [])[0] && (
                          <div style={{ fontSize: 12.5, background: '#f7f5ef', padding: '7px 10px', borderRadius: 8, border: '1px solid var(--border)' }}>
                            <strong>🚑 Live Field Update ({inc.liveResponses[0].responderName}):</strong> {inc.liveResponses[0].message}
                          </div>
                        )}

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
                  <h2 style={{ marginTop: 0 }}>Nearby Animal & Bird Sanctuaries Within 50 km ({animalNgos.length})</h2>
                  {!donorLocation ? (
                    <div style={{ fontSize: 13.5, color: 'var(--muted)' }}>
                      Set your location in the <strong>Explore NGOs</strong> tab or click below to view verified sanctuaries within 50 km.
                      <div style={{ marginTop: 10 }}>
                        <button type="button" className="btn btn-primary btn-sm" onClick={detectDonorExplorerGps} disabled={locBusy}>
                          {locBusy ? 'Detecting...' : '📍 Detect My GPS Location'}
                        </button>
                      </div>
                    </div>
                  ) : animalNgos.length === 0 ? (
                    <p style={{ color: 'var(--muted)' }}>No verified animal & bird sanctuaries found within {DONATION_RADIUS_KM} km of {donorLocation.label}.</p>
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
                          disabled={(p.stockQty || 0) <= 0}
                          onClick={() => {
                            addToCart(p, q, firstReq?.ngoId || animalNgos[0]?.id || ngos[0]?.id, firstReq?.requirementDriveId);
                            setCartOpen(true);
                          }}
                        >
                          {(p.stockQty || 0) <= 0 ? 'Out of Stock' : `Buy & Donate • ₹${p.priceInr * q}`}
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
                            {a.addressLine}, {a.city}, {a.state} ({a.pincode}) {a.latitude != null ? '📍' : '⚠️ No GPS'} {a.isDefault ? '★ Default' : ''}
                          </option>
                        ))}
                        <option value="">+ Enter a new pickup address</option>
                      </select>
                      {selectedAddressId && (() => {
                        const chosenAddr = addresses.find((a) => a._id === selectedAddressId);
                        if (!chosenAddr) return null;
                        if (chosenAddr.latitude != null && chosenAddr.longitude != null) {
                          return (
                            <div style={{ fontSize: 12, color: 'var(--primary)', marginTop: 6 }}>
                              ✅ Pickup location pinned ({chosenAddr.latitude}, {chosenAddr.longitude}) — eligible for NGOs within {DONATION_RADIUS_KM} km
                            </div>
                          );
                        }
                        return (
                          <div style={{ marginTop: 8, padding: 10, borderRadius: 10, background: '#fee4e2', fontSize: 12.5 }}>
                            This saved address has no coordinates yet. Pin its location to match NGOs within {DONATION_RADIUS_KM} km:
                            <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                              <button type="button" className="btn btn-outline btn-sm" onClick={() => pinCoordsOnExistingAddress(chosenAddr, true)} disabled={locBusy}>
                                📍 Use Current GPS
                              </button>
                              <button type="button" className="btn btn-outline btn-sm" onClick={() => pinCoordsOnExistingAddress(chosenAddr, false)} disabled={locBusy}>
                                🔍 Pin from "{chosenAddr.city}"
                              </button>
                            </div>
                          </div>
                        );
                      })()}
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
                      <div style={{ background: '#f7f5ef', borderRadius: 12, padding: 12, marginBottom: 12 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                          <label className="label" style={{ marginBottom: 0 }}>Pickup Coordinates (Required for 50 km NGO Radius) *</label>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            <button type="button" className="btn btn-outline btn-sm" onClick={detectAddrGps} disabled={locBusy}>
                              {locBusy ? 'Detecting...' : '📍 Detect My GPS'}
                            </button>
                            <button type="button" className="btn btn-outline btn-sm" onClick={lookupAddrCoords} disabled={locBusy}>
                              🔍 Find from Address/City
                            </button>
                          </div>
                        </div>
                        <div className="grid-2">
                          <div><label className="label">Latitude *</label><input className="input" value={addrLat} onChange={(e) => setAddrLat(e.target.value)} required placeholder="26.9124" /></div>
                          <div><label className="label">Longitude *</label><input className="input" value={addrLng} onChange={(e) => setAddrLng(e.target.value)} required placeholder="75.7873" /></div>
                        </div>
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
                      disabled={locBusy}
                      onClick={async () => {
                        let pickupCoords: { lat: number; lng: number } | null = null;
                        if (selectedAddressId) {
                          const chosenAddr = addresses.find((a) => a._id === selectedAddressId);
                          pickupCoords = parseLatLng(chosenAddr?.latitude, chosenAddr?.longitude);
                          if (!pickupCoords) {
                            showToast('Please pin coordinates on the selected pickup address first (use Detect GPS or Find from City).', true);
                            return;
                          }
                        } else {
                          if (!addressLine.trim() || !city.trim() || !stateName.trim() || !pincode.trim()) {
                            showToast('Select a saved address or complete all required pickup address fields.', true);
                            return;
                          }
                          pickupCoords = parseLatLng(addrLat, addrLng);
                          if (!pickupCoords) {
                            showToast('Enter pickup latitude and longitude (or click Detect GPS / Find from Address) first.', true);
                            return;
                          }
                        }

                        try {
                          const res = await api.get('/ngos', {
                            params: { lat: pickupCoords.lat, lng: pickupCoords.lng, radiusKm: DONATION_RADIUS_KM },
                          });
                          const matched = res.data || [];
                          setPickupNgos(matched);
                          if (selectedNgoId && !matched.some((n: any) => n.id === selectedNgoId)) {
                            setSelectedNgoId(matched[0]?.id || '');
                            showToast(`Updated NGO list to those within ${DONATION_RADIUS_KM} km of your pickup address.`);
                          } else if (matched.length > 0 && !selectedNgoId) {
                            setSelectedNgoId(matched[0].id);
                          }
                          setStep(3);
                        } catch (err: any) {
                          showToast(err?.response?.data?.message || 'Could not filter NGOs by distance.', true);
                        }
                      }}
                    >
                      Next: Select NGO (Within 50 km)
                    </button>
                  </div>
                </>
              )}

              {step === 3 && (
                <>
                  <div style={{ marginBottom: 14, padding: 12, borderRadius: 12, background: '#f7f5ef', fontSize: 13 }}>
                    Showing <strong>only verified NGOs within {DONATION_RADIUS_KM} km</strong> of your pickup location (<strong>{pickupNgos.length}</strong> found).
                  </div>
                  {pickupNgos.length === 0 ? (
                    <div className="card" style={{ marginBottom: 16, textAlign: 'center', color: 'var(--muted)' }}>
                      No verified NGOs are registered within {DONATION_RADIUS_KM} km of your selected pickup location yet. Go back to choose a different pickup location.
                    </div>
                  ) : (
                    <div className="grid-2" style={{ marginBottom: 16 }}>
                      {pickupNgos.map((n) => (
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
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                            <strong>{n.organizationName}</strong>
                            <StatusBadge status={selectedNgoId === n.id ? 'ACTIVE' : 'VERIFIED'} />
                          </div>
                          <div style={{ fontSize: 12.5, color: 'var(--muted)', margin: '4px 0' }}>
                            {n.location} {n.distanceKm != null && <strong>• 📏 {n.distanceKm} km away</strong>}
                          </div>
                          <div style={{ fontSize: 12 }}>{(n.acceptedCategories || []).join(', ')}</div>
                        </div>
                      ))}
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button type="button" className="btn btn-outline" onClick={() => setStep(2)}>Back</button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={pickupNgos.length === 0}
                      onClick={() => {
                        if (!selectedNgoId || !pickupNgos.some((n) => n.id === selectedNgoId)) {
                          showToast('Please select a verified NGO within 50 km.', true);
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
                    {(() => {
                      const chosen = pickupNgos.find((n) => n.id === selectedNgoId) || ngos.find((n) => n.id === selectedNgoId);
                      return (
                        <p style={{ marginTop: 0 }}>
                          <strong>Selected NGO:</strong> {chosen?.organizationName}{' '}
                          {chosen?.distanceKm != null && <span className="badge badge-info">📏 {chosen.distanceKm} km away</span>}
                        </p>
                      );
                    })()}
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
                    <select className="input" value={selectedNgoId || ngos[0]?.id || ''} onChange={(e) => { setSelectedNgoId(e.target.value); setQrResult(null); }}>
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

          {tab === 'about' && <AboutUsView roleLabel="Donor" />}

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
                      <input
                        type="file"
                        accept="image/*"
                        style={{ display: 'none' }}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          uploadAvatar(f);
                        }}
                      />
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
                <div style={{ background: '#f7f5ef', borderRadius: 12, padding: 12, marginBottom: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                    <label className="label" style={{ marginBottom: 0 }}>My Location Coordinates (50 km Discovery Radius)</label>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        disabled={locBusy}
                        onClick={async () => {
                          setLocBusy(true);
                          try {
                            const gps = await detectBrowserGps();
                            setProfLat(String(gps.latitude));
                            setProfLng(String(gps.longitude));
                            if (gps.city && !profCity.trim()) setProfCity(gps.city);
                            if (gps.pincode && !profPincode.trim()) setProfPincode(gps.pincode);
                            showToast(`Detected coordinates (${gps.latitude}, ${gps.longitude}). Click Save Profile.`);
                          } catch (err: any) {
                            showToast(err?.message || 'Could not detect GPS.', true);
                          } finally {
                            setLocBusy(false);
                          }
                        }}
                      >
                        📍 Detect GPS
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        disabled={locBusy}
                        onClick={async () => {
                          const q = [profCity, profVillage, profPincode].filter((x) => x.trim()).join(', ');
                          if (!q) {
                            showToast('Enter City or Pincode first.', true);
                            return;
                          }
                          setLocBusy(true);
                          try {
                            const found = await lookupPlaceCoordinates(q);
                            if (!found) {
                              showToast('Could not match city coordinates.', true);
                              return;
                            }
                            setProfLat(String(found.latitude));
                            setProfLng(String(found.longitude));
                            showToast(`Found coordinates for ${found.label}. Click Save Profile.`);
                          } finally {
                            setLocBusy(false);
                          }
                        }}
                      >
                        🔍 Find from City
                      </button>
                    </div>
                  </div>
                  <div className="grid-2">
                    <div><label className="label">Latitude</label><input className="input" value={profLat} onChange={(e) => setProfLat(e.target.value)} placeholder="26.9124" /></div>
                    <div><label className="label">Longitude</label><input className="input" value={profLng} onChange={(e) => setProfLng(e.target.value)} placeholder="75.7873" /></div>
                  </div>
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
                        {a.latitude != null && a.longitude != null ? ` • 📍 ${a.latitude}, ${a.longitude}` : ' • ⚠️ Coordinates missing'}
                      </div>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {a.latitude == null && (
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => pinCoordsOnExistingAddress(a, true)} disabled={locBusy}>
                            📍 Pin GPS Coords
                          </button>
                        )}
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
                  <div className="grid-3" style={{ marginBottom: 8 }}>
                    <input className="input" placeholder="City" value={city} onChange={(e) => setCity(e.target.value)} required />
                    <input className="input" placeholder="State" value={stateName} onChange={(e) => setStateName(e.target.value)} required />
                    <input className="input" placeholder="Pincode" value={pincode} onChange={(e) => setPincode(e.target.value)} required />
                  </div>
                  <div style={{ display: 'flex', gap: 6, marginBottom: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    <button type="button" className="btn btn-outline btn-sm" onClick={detectAddrGps} disabled={locBusy}>📍 Detect GPS</button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={lookupAddrCoords} disabled={locBusy}>🔍 Find Coords</button>
                    <input className="input" style={{ flex: 1, minWidth: 100 }} placeholder="Lat *" value={addrLat} onChange={(e) => setAddrLat(e.target.value)} required />
                    <input className="input" style={{ flex: 1, minWidth: 100 }} placeholder="Lng *" value={addrLng} onChange={(e) => setAddrLng(e.target.value)} required />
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

          {tab === 'about' && <AboutUsView roleLabel="Donor" />}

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
                      <select className="input" value={selectedNgoId || ngos[0]?.id || ''} onChange={(e) => setSelectedNgoId(e.target.value)} required>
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

                {(activeIncident.liveResponses || []).length > 0 && (
                  <div style={{ marginTop: 16 }}>
                    <h4 style={{ margin: '0 0 8px' }}>Real-Time Response Feed ({activeIncident.responseStatus || 'REPORTED'})</h4>
                    <div className="supporter-feed">
                      {activeIncident.liveResponses.map((lr: any, i: number) => (
                        <div key={i} className="supporter-pill">
                          <strong>{lr.status}</strong> • {lr.responderName}: {lr.message}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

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

          {tab === 'about' && <AboutUsView roleLabel="Donor" />}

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
                <div style={{ background: '#f7f5ef', borderRadius: 10, padding: 10, marginBottom: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
                    <label className="label" style={{ marginBottom: 0 }}>Incident GPS Coordinates (Real-Time Nearby Alerts)</label>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={async () => {
                          try {
                            const gps = await detectBrowserGps();
                            setRepLat(String(gps.latitude));
                            setRepLng(String(gps.longitude));
                            if (gps.city && !repLoc.trim()) setRepLoc([gps.city, gps.state].filter(Boolean).join(', '));
                            showToast(`Stamped live GPS (${gps.latitude}, ${gps.longitude}).`);
                          } catch (err: any) { showToast(err?.message || 'GPS failed.', true); }
                        }}
                      >
                        📍 Stamp Live GPS
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={async () => {
                          if (!repLoc.trim()) return;
                          const f = await lookupPlaceCoordinates(repLoc);
                          if (f) { setRepLat(String(f.latitude)); setRepLng(String(f.longitude)); }
                        }}
                      >
                        🔍 Find
                      </button>
                    </div>
                  </div>
                  <div className="grid-2">
                    <input className="input" placeholder="Latitude (optional)" value={repLat} onChange={(e) => setRepLat(e.target.value)} />
                    <input className="input" placeholder="Longitude (optional)" value={repLng} onChange={(e) => setRepLng(e.target.value)} />
                  </div>
                </div>
                <div className="grid-2" style={{ marginBottom: 10 }}>
                  <div><label className="label">Affected Families</label><input className="input" type="number" min={1} value={repFamilies} onChange={(e) => setRepFamilies(Number(e.target.value))} required /></div>
                  <div><label className="label">Goal Amount (INR)</label><input className="input" type="number" min={500} value={repGoal} onChange={(e) => setRepGoal(Number(e.target.value))} required /></div>
                </div>
                <div style={{ marginBottom: 10 }}><label className="label">Beneficiary Summary</label><input className="input" value={repBeneficiary} onChange={(e) => setRepBeneficiary(e.target.value)} required placeholder="12 families displaced by flooding" /></div>
                <div style={{ marginBottom: 10 }}><label className="label">Incident Story & Immediate Needs</label><textarea className="input" rows={3} value={repStory} onChange={(e) => setRepStory(e.target.value)} required /></div>
                <div style={{ marginBottom: 14 }}>
                  <label className="label">Upload Incident Photo (Optional)</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      uploadIncidentPhoto(f);
                    }}
                  />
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
