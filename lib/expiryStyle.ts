export type ExpiryTone = 'expired' | 'soon' | 'ok' | 'none';

export function getExpiryTone(expiryDate?: string | null, secondaryDate?: string | null): ExpiryTone {
  const dates = [expiryDate, secondaryDate].filter(Boolean) as string[];
  if (!dates.length) return 'none';

  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const in30 = new Date(now);
  in30.setDate(now.getDate() + 30);

  let worst: ExpiryTone = 'ok';
  for (const d of dates) {
    const exp = new Date(d);
    exp.setHours(0, 0, 0, 0);
    if (exp < now) return 'expired';
    if (exp <= in30) worst = 'soon';
  }
  return worst;
}

export const ExpiryColors = {
  expired: { bg: '#FFEBEE', text: '#C62828', label: 'Expired' },
  soon: { bg: '#FFF8E1', text: '#F9A825', label: 'Attention' },
  ok: { bg: '#E8F5E9', text: '#2E7D32', label: 'Ready' },
  none: { bg: '#F5F5F5', text: '#8B8790', label: '' },
};

export function formatDateIN(iso?: string | null) {
  if (!iso) return 'No expiry';
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
