import { DocumentRow } from './documents';

/**
 * Score 0–100 focused on actionable readiness.
 * Expired docs reduce score heavily (user complaint: all expired still 85).
 */
export function computeVaultScore(input: {
  docs: DocumentRow[];
  uid: string | null;
  hasFamily: boolean;
}): { score: number; tips: string[] } {
  const tips: string[] = [];
  const uid = input.uid;
  const mine = uid
    ? input.docs.filter((d) => d.owner_user_id === uid)
    : input.docs;

  if (mine.length === 0) {
    return { score: 5, tips: ['Add your first document'] };
  }

  const today = new Date();
  today.setHours(12, 0, 0, 0);

  let expired = 0;
  let expiring30 = 0;
  let withFile = 0;
  let withExpiry = 0;
  let confirmed = 0;
  let withItemName = 0;

  for (const d of mine) {
    if (d.file_path) withFile++;
    if (d.item_name) withItemName++;
    if (d.confirmation_status === 'user_confirmed') confirmed++;
    if (d.expiry_date) {
      withExpiry++;
      const exp = new Date(d.expiry_date + 'T12:00:00');
      const days = Math.ceil(
        (exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
      );
      if (days < 0) expired++;
      else if (days <= 30) expiring30++;
    }
  }

  const n = mine.length;
  let score = 40; // base for having any docs

  // Diversity / volume (cap)
  score += Math.min(15, n * 3);

  // Files attached
  score += Math.round((withFile / n) * 15);

  // Item names (remember appliance, not only company)
  score += Math.round((withItemName / n) * 5);

  // Expiry hygiene — this is the main fix
  if (withExpiry === 0) {
    score -= 10;
    tips.push('Add expiry or warranty dates');
  } else {
    score += Math.round((withExpiry / n) * 10);
  }

  // Expired: strong penalty
  if (expired > 0) {
    score -= Math.min(40, expired * 12);
    tips.push(`${expired} document(s) expired — renew or update dates`);
  }

  if (expiring30 > 0) {
    score -= Math.min(15, expiring30 * 5);
    tips.push(`${expiring30} due within 30 days`);
  }

  // Confirmed
  score += Math.round((confirmed / n) * 10);

  if (input.hasFamily) score += 8;
  else tips.push('Add family people for sharing');

  score = Math.max(0, Math.min(100, Math.round(score)));

  if (score >= 80 && tips.length === 0) {
    tips.push('Vault looks healthy');
  }

  return { score, tips: tips.slice(0, 4) };
}
