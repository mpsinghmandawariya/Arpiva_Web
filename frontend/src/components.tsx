import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { QRCodeSVG } from 'qrcode.react';
import { api } from './api';
import { resolveMediaUrl } from './cdn';

export function FormErrorBanner({
  error,
  fieldErrors,
  onDismiss,
}: {
  error?: string | null;
  fieldErrors?: Record<string, string>;
  onDismiss?: () => void;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const entries = Object.entries(fieldErrors || {}).filter(([, v]) => Boolean(v));

  useEffect(() => {
    if (error && ref.current) {
      ref.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [error]);

  if (!error && entries.length === 0) return null;

  return (
    <div ref={ref} className="form-error-banner" role="alert" aria-live="assertive">
      <div>
        <strong>⚠ {error || 'Please fix the highlighted form errors:'}</strong>
        {entries.length > 0 && (
          <ul className="form-error-list">
            {entries.map(([field, msg]) => (
              <li key={field}>
                <strong>{field}:</strong> {msg}
              </li>
            ))}
          </ul>
        )}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss error"
          style={{
            background: 'transparent',
            border: '1px solid #fecdca',
            color: 'var(--danger)',
            borderRadius: 6,
            padding: '2px 8px',
            cursor: 'pointer',
            fontWeight: 700,
          }}
        >
          ×
        </button>
      )}
    </div>
  );
}

export function ArpivaMark({ size = 34 }: { size?: number }) {
  return (
    <span className="brand-mark" style={{ width: size, height: size }}>
      <svg width={size * 0.58} height={size * 0.58} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M12 21s-7-4.5-9-9.5C1.5 7.5 4.8 4 8.5 4c2 0 3.5 1.1 3.5 2.4C12 5.1 13.5 4 15.5 4 19.2 4 22.5 7.5 21 11.5 19 16.5 12 21 12 21Z"
          fill="#123d32"
        />
        <path d="M12 8.5v7M8.5 12h7" stroke="#e9b96e" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    </span>
  );
}

export function EmptyState({
  icon = '🌿',
  title,
  subtitle,
  action,
}: {
  icon?: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="empty-state">
      <div style={{ fontSize: 38, marginBottom: 8 }}>{icon}</div>
      <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)', marginBottom: 4 }}>{title}</div>
      {subtitle && <div style={{ fontSize: 13.5, maxWidth: 420, margin: '0 auto 14px' }}>{subtitle}</div>}
      {action}
    </div>
  );
}

export function resolveApiRelative(url: string) {
  if (url.startsWith('/api/v1/')) return url.replace(/^\/api\/v1/, '');
  return url;
}

export function StatusBadge({ status }: { status?: string }) {
  const s = (status || 'PENDING').toUpperCase();
  let cls = 'badge-warning';
  if (['VERIFIED', 'COMPLETED', 'RECEIPT_CONFIRMED', 'DISTRIBUTED', 'RESOLVED', 'CLOSED', 'DELIVERED', 'ACTIVE'].includes(s)) {
    cls = 'badge-success';
  } else if (['REJECTED', 'CANCELLED', 'FAILED', 'FAILED_PICKUP', 'SUSPENDED'].includes(s)) {
    cls = 'badge-danger';
  } else if (['PICKER_ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'ACCEPTED', 'ARRIVED_PICKUP', 'ARRIVED_DELIVERY', 'UNDER_REVIEW', 'IN_PROGRESS'].includes(s)) {
    cls = 'badge-info';
  }
  return <span className={`badge ${cls}`}>{s.replace(/_/g, ' ')}</span>;
}

const PIPELINE = [
  { key: 'PENDING', label: 'Submitted' },
  { key: 'ACCEPTED', label: 'Accepted' },
  { key: 'PICKER_ASSIGNED', label: 'Picker Set' },
  { key: 'PICKED_UP', label: 'Picked Up' },
  { key: 'IN_TRANSIT', label: 'In Transit' },
  { key: 'DELIVERED', label: 'Delivered' },
  { key: 'RECEIPT_CONFIRMED', label: 'Confirmed' },
  { key: 'COMPLETED', label: 'Completed' },
];

export function DonationJourneyBar({ status }: { status: string }) {
  if (['CANCELLED', 'REJECTED', 'FAILED_PICKUP'].includes(status)) {
    return (
      <div style={{ margin: '10px 0' }}>
        <StatusBadge status={status} />
      </div>
    );
  }
  const normalized = status === 'DISTRIBUTED' ? 'COMPLETED' : status;
  const idx = Math.max(0, PIPELINE.findIndex((p) => p.key === normalized));
  return (
    <div className="journey-track">
      {PIPELINE.map((stage, i) => (
        <div
          key={stage.key}
          className={`journey-node ${i < idx ? 'done' : i === idx ? 'current' : ''}`}
          title={stage.label}
        >
          {i < idx ? '✓ ' : ''}
          {stage.label}
        </div>
      ))}
    </div>
  );
}

export function AuthImage({
  src,
  alt,
  mimeType,
  className = 'preview-thumb',
  style,
  onRemove,
  onZoom,
}: {
  src: string;
  alt?: string;
  mimeType?: string;
  className?: string;
  style?: React.CSSProperties;
  onRemove?: () => void;
  onZoom?: (resolvedUrl: string) => void;
}) {
  const [blobUrl, setBlobUrl] = useState<string>('');
  const [isPdf, setIsPdf] = useState(mimeType === 'application/pdf');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let created: string | null = null;
    setFailed(false);
    setBlobUrl('');
    setIsPdf(mimeType === 'application/pdf');
    if (!src) return;
    const normalizedSrc = resolveMediaUrl(src);
    if (
      normalizedSrc.startsWith('blob:') ||
      normalizedSrc.startsWith('data:') ||
      (normalizedSrc.includes('/ngos/') && normalizedSrc.includes('/logo'))
    ) {
      setBlobUrl(normalizedSrc);
      return;
    }
    api
      .get(resolveApiRelative(normalizedSrc), { responseType: 'blob' })
      .then((res) => {
        if (!active) return;
        const type = res.data?.type || mimeType || '';
        if (type === 'application/pdf') setIsPdf(true);
        created = URL.createObjectURL(res.data);
        setBlobUrl(created);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      if (created) URL.revokeObjectURL(created);
    };
  }, [src, mimeType]);

  return (
    <div
      className={className}
      style={style}
      onClick={() => {
        if (blobUrl && !isPdf && onZoom) onZoom(blobUrl);
        else if (blobUrl && isPdf) window.open(blobUrl, '_blank', 'noopener,noreferrer');
      }}
      title={alt || 'Attachment'}
    >
      {failed ? (
        <span style={{ fontSize: 11, color: 'var(--muted)' }}>Unavailable</span>
      ) : !blobUrl ? (
        <span style={{ fontSize: 11, color: 'var(--muted)' }}>...</span>
      ) : isPdf ? (
        <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--primary)', textAlign: 'center', padding: 4 }}>
          PDF Doc
        </div>
      ) : (
        <img src={blobUrl} alt={alt || 'Uploaded photo'} />
      )}
      {onRemove && (
        <button
          type="button"
          className="preview-remove"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
        >
          ×
        </button>
      )}
    </div>
  );
}

export function LightboxModal({ url, onClose }: { url: string | null; onClose: () => void }) {
  if (!url) return null;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: 760, textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
        <img src={url} alt="Preview" style={{ maxWidth: '100%', maxHeight: '72vh', borderRadius: 12 }} />
        <div style={{ marginTop: 14 }}>
          <button className="btn btn-outline" onClick={onClose}>Close Preview</button>
        </div>
      </div>
    </div>
  );
}

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<any[]>([]);

  const load = async () => {
    try {
      const res = await api.get('/notifications');
      setItems(res.data || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    load();
    const timer = setInterval(load, 20000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const unread = items.filter((i) => !i.isRead).length;

  const markRead = async (id: string) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setItems((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
    } catch {
      // ignore transient network errors
    }
  };

  const markAll = async () => {
    try {
      await api.patch('/notifications/read-all');
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // ignore transient network errors
    }
  };

  return (
    <>
      <button
        type="button"
        className="btn btn-outline btn-sm"
        aria-expanded={open}
        aria-label={`Notifications (${unread} unread)`}
        onClick={() => {
          load();
          setOpen((prev) => !prev);
        }}
        style={{ position: 'relative' }}
      >
        🔔 Notifications {unread > 0 && <span className="nav-pill-count">{unread}</span>}
      </button>
      {open &&
        createPortal(
          <div
            className="modal-backdrop"
            style={{ zIndex: 90 }}
            role="dialog"
            aria-modal="true"
            aria-label="Notifications"
            onClick={(e) => {
              if (!(e.target as HTMLElement).closest('.notification-action-btn')) {
                setOpen(false);
              }
            }}
          >
            <div className="modal-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <h3 style={{ margin: 0 }}>Notifications ({unread} unread)</h3>
                <div style={{ display: 'flex', gap: 8 }}>
                  {unread > 0 && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm notification-action-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        markAll();
                      }}
                    >
                      Mark all read
                    </button>
                  )}
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setOpen(false)}>
                    Close
                  </button>
                </div>
              </div>
              <p style={{ fontSize: 12, color: 'var(--muted)', margin: '0 0 12px' }}>
                Click anywhere on the screen or press Esc to close notifications.
              </p>
              {items.length === 0 ? (
                <p style={{ color: 'var(--muted)' }}>No notifications yet.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {items.map((n) => (
                    <div
                      key={n._id}
                      className="card"
                      style={{
                        padding: 14,
                        background: n.isRead ? '#fff' : 'var(--primary-light)',
                        borderColor: n.isRead ? 'var(--border)' : 'var(--primary)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <strong style={{ fontSize: 14 }}>{n.title}</strong>
                        {!n.isRead && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm notification-action-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              markRead(n._id);
                            }}
                          >
                            Mark read
                          </button>
                        )}
                      </div>
                      <p style={{ margin: '6px 0 4px', fontSize: 13 }}>{n.message}</p>
                      <div style={{ fontSize: 11, color: 'var(--muted)' }}>{new Date(n.createdAt).toLocaleString()}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

export function ImpactCertificateModal({
  donation,
  donorName,
  onClose,
}: {
  donation: any;
  donorName: string;
  onClose: () => void;
}) {
  if (!donation) return null;
  const certId = `CERT-${donation.donationCode}`;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
        <div className="certificate-frame">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--secondary)', letterSpacing: 1.4 }}>ARPIVA VERIFIED IMPACT</div>
              <h2 style={{ margin: '4px 0', color: 'var(--primary)' }}>Certificate of Donation</h2>
            </div>
            <QRCodeSVG value={`https://arpiva.local/verify/${certId}`} size={68} />
          </div>
          <p style={{ fontSize: 14, color: 'var(--muted)' }}>
            Certificate ID: <strong>{certId}</strong> • Donation Ref: <strong>{donation.donationCode}</strong>
          </p>
          <p style={{ fontSize: 16, lineHeight: 1.6 }}>
            This certifies that <strong>{donorName}</strong> generously donated items to verified NGO{' '}
            <strong>{donation.ngoId?.organizationName || 'Partner NGO'}</strong>, and receipt has been confirmed on the ARPIVA platform.
          </p>
          <div style={{ background: '#f7f5ef', borderRadius: 12, padding: 14, margin: '14px 0' }}>
            <div className="label" style={{ marginBottom: 6 }}>Donated Items Summary</div>
            {(donation.items || []).map((it: any, i: number) => (
              <div key={i} style={{ fontSize: 13.5, marginBottom: 3 }}>
                • {it.itemName} — {it.quantity} {it.unit} ({it.categoryName})
              </div>
            ))}
          </div>
          <p style={{ fontSize: 11.5, color: 'var(--muted)', marginBottom: 0 }}>
            Disclaimer: Issued for transparency and recognition only. This certificate does not constitute a tax-deductible valuation.
          </p>
        </div>
        <div className="no-print" style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
          <button className="btn btn-outline" onClick={onClose}>Close</button>
          <button className="btn btn-primary" onClick={() => window.print()}>Print / Save PDF</button>
        </div>
      </div>
    </div>
  );
}

const ART_THEMES: Record<string, { bg: string; emoji: string; accent: string }> = {
  stationery: { bg: 'linear-gradient(135deg, #e7f0ed 0%, #cde0d8 100%)', emoji: '📓', accent: '#123d32' },
  bag: { bg: 'linear-gradient(135deg, #fef5e7 0%, #f5dfb8 100%)', emoji: '🎒', accent: '#7c4d09' },
  blanket: { bg: 'linear-gradient(135deg, #ede9f6 0%, #d8cfee 100%)', emoji: '🧣', accent: '#42307d' },
  hygiene: { bg: 'linear-gradient(135deg, #e8f3fb 0%, #cce5f7 100%)', emoji: '🧼', accent: '#1d5d8c' },
  food: { bg: 'linear-gradient(135deg, #fef0e6 0%, #f8d8c0 100%)', emoji: '🌾', accent: '#9a3412' },
  clothes: { bg: 'linear-gradient(135deg, #e8f5ee 0%, #c6e6d4 100%)', emoji: '🧥', accent: '#1f7a4c' },
  books: { bg: 'linear-gradient(135deg, #f3efe4 0%, #e5dcc5 100%)', emoji: '📚', accent: '#5c4b23' },
  toys: { bg: 'linear-gradient(135deg, #fdeef4 0%, #f8d2e2 100%)', emoji: '🧩', accent: '#9d174d' },
  utensils: { bg: 'linear-gradient(135deg, #eef2f5 0%, #d5dde4 100%)', emoji: '🍽️', accent: '#334155' },
  lamp: { bg: 'linear-gradient(135deg, #fef9c3 0%, #fde68a 100%)', emoji: '💡', accent: '#854d0e' },
  bird: { bg: 'linear-gradient(135deg, #e0f2fe 0%, #bae6fd 100%)', emoji: '🕊️', accent: '#0369a1' },
  paw: { bg: 'linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%)', emoji: '🐾', accent: '#047857' },
  household: { bg: 'linear-gradient(135deg, #f3f4f6 0%, #e5e7eb 100%)', emoji: '🏠', accent: '#374151' },
  package: { bg: 'linear-gradient(135deg, #e7f0ed 0%, #f3efe4 100%)', emoji: '📦', accent: '#123d32' },
};

export function ProductVisual({ product, onZoom }: { product: any; onZoom?: (url: string) => void }) {
  const theme = ART_THEMES[product?.iconKey || 'package'] || ART_THEMES.package;
  return (
    <div className="product-art" style={{ background: theme.bg }}>
      {product?.tag && <span className="product-tag">{product.tag}</span>}
      <span className="product-stock-pill">{product?.stockQty ?? 0} in stock</span>
      {product?.imageUrl ? (
        <AuthImage
          src={product.imageUrl}
          alt={product.name}
          style={{ width: '100%', height: '100%', borderRadius: 0, border: 'none' }}
          onZoom={onZoom}
        />
      ) : (
        <div style={{ textAlign: 'center', color: theme.accent }}>
          <div style={{ fontSize: 44, lineHeight: 1 }}>{theme.emoji}</div>
          <div style={{ fontSize: 11, fontWeight: 800, marginTop: 6, textTransform: 'uppercase', letterSpacing: 0.8, opacity: 0.8 }}>
            {product?.categoryName}
          </div>
        </div>
      )}
    </div>
  );
}

export function AboutUsView({ roleLabel }: { roleLabel?: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="hero-banner" style={{ marginBottom: 0 }}>
        <div>
          <span className="badge" style={{ background: 'rgba(233,185,110,0.22)', color: '#e9b96e', marginBottom: 10 }}>
            ABOUT ARPIVA {roleLabel ? `• ${roleLabel.toUpperCase()} EDITION` : ''}
          </span>
          <h1 style={{ margin: '0 0 8px', fontSize: 28 }}>Give with care. Make a verified difference.</h1>
          <p style={{ margin: 0, opacity: 0.9, maxWidth: 660, fontSize: 14.5, lineHeight: 1.6 }}>
            ARPIVA is a transparent, human-centered smart donation, relief logistics, and community welfare platform connecting{' '}
            <strong>Donors</strong>, <strong>Verified NGOs</strong>, <strong>Field Pickers</strong>, and{' '}
            <strong>Administrators</strong> from doorstep pickup to verified distribution.
          </p>
        </div>
      </div>

      <div className="grid-2">
        <div className="card" style={{ borderTop: '4px solid var(--accent)' }}>
          <div className="label" style={{ color: 'var(--secondary)' }}>FOUNDER & ARCHITECT</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, margin: '8px 0 12px' }}>
            <div className="brand-mark" style={{ width: 52, height: 52, borderRadius: 14, fontSize: 20 }}>M</div>
            <div>
              <h2 style={{ margin: 0, fontSize: 20, color: 'var(--primary)' }}>Mahipal Singh Deora</h2>
              <div style={{ fontSize: 13, color: 'var(--muted)' }}>Founder of ARPIVA</div>
            </div>
          </div>
          <p style={{ fontSize: 13.5, lineHeight: 1.6, margin: 0, color: 'var(--text)' }}>
            Founded by <strong>Mahipal Singh Deora</strong> with a clear mission: ensure that every unused household item,
            rupee of relief aid, and emergency community appeal reaches verified grassroots organizations within your local
            community with photographic proof, real-time tracking, and zero guesswork.
          </p>
        </div>

        <div className="card" style={{ borderTop: '4px solid var(--primary)' }}>
          <div className="label" style={{ color: 'var(--secondary)' }}>HOW ARPIVA WORKS</div>
          <ul style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: 13.5, lineHeight: 1.7, color: 'var(--text)' }}>
            <li><strong>50 km Geo-Verified Matching:</strong> Connects Donors directly to Admin-verified NGOs within a 50 km radius using live GPS & Haversine distance filtering.</li>
            <li><strong>End-to-End Photo Proof:</strong> Tracks item photos, Picker collection proof, delivery proof, NGO receipt confirmation, and distribution records.</li>
            <li><strong>NGO Supply Marketplace:</strong> Buy requested notebooks, dry rations, winter blankets, and solar lamps straight for partner NGOs.</li>
            <li><strong>Real-Time Emergency Relief:</strong> Stream live flood, rail accident, fire, medical, and disaster alerts with instant responder status updates.</li>
            <li><strong>Animals & Birds Sanctuary Aid:</strong> Support bird grain sacks, rooftop water bowls, pet nutrition, and rescue care.</li>
          </ul>
        </div>
      </div>

      <div className="grid-3">
        <div className="stat-card">
          <div className="label">LOCAL PROXIMITY RULE</div>
          <strong style={{ fontSize: 18, color: 'var(--primary)' }}>50 km Verified Radius</strong>
          <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>Fast, low-carbon neighborhood pickups matched accurately via GPS.</span>
        </div>
        <div className="stat-card">
          <div className="label">MULTI-ROLE GOVERNANCE</div>
          <strong style={{ fontSize: 18, color: 'var(--primary)' }}>4 Dedicated Portals</strong>
          <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>Donor, NGO, Picker & Admin workspaces secured by Argon2id & RBAC.</span>
        </div>
        <div className="stat-card">
          <div className="label">TRANSPARENCY PROMISE</div>
          <strong style={{ fontSize: 18, color: 'var(--primary)' }}>Audit-Backed Impact</strong>
          <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>Manual UPI QR verification notices, evidence galleries & impact certificates.</span>
        </div>
      </div>
    </div>
  );
}
