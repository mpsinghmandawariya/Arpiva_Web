import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { api } from './api';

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
    if (src.startsWith('blob:') || src.startsWith('data:') || (src.includes('/ngos/') && src.includes('/logo'))) {
      setBlobUrl(src);
      return;
    }
    api
      .get(resolveApiRelative(src), { responseType: 'blob' })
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
      <button className="btn btn-outline btn-sm" onClick={() => { load(); setOpen(true); }} style={{ position: 'relative' }}>
        🔔 Notifications {unread > 0 && <span className="nav-pill-count">{unread}</span>}
      </button>
      {open && (
        <div className="modal-backdrop" onClick={() => setOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>Notifications ({unread} unread)</h3>
              <div style={{ display: 'flex', gap: 8 }}>
                {unread > 0 && <button className="btn btn-outline btn-sm" onClick={markAll}>Mark all read</button>}
                <button className="btn btn-outline btn-sm" onClick={() => setOpen(false)}>Close</button>
              </div>
            </div>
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
                        <button className="btn btn-primary btn-sm" onClick={() => markRead(n._id)}>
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
        </div>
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
