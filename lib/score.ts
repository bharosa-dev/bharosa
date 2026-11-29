import { DocumentRow } from './documents';

export function computeVaultScore(input: {
  docs: DocumentRow[];
  uid: string | null;
}): { score: number; tips: string[] } {
  const tips: string[] = [];
  const mine = input.uid
    ? input.docs.filter((d) => d.owner_user_id === input.uid)
    : input.docs;

  if (!mine.length) return { score: 0, tips: ['Add your first document'] };

  const today = new Date();
  today.setHours(12, 0, 0, 0);
  let expired = 0;
  let due30 = 0;
  let withFile = 0;
  let withExpiry = 0;

  for (const d of mine) {
    if (d.file_path) withFile++;
    if (d.expiry_date) {
      withExpiry++;
      const exp = new Date(d.expiry_date + 'T12:00:00');
      const days = Math.ceil(
        (exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
      );
      if (days < 0) expired++;
      else if (days <= 30) due30++;
    }
  }

  const n = mine.length;
  let score = 35 + Math.min(20, n * 4);
  score += Math.round((withFile / n) * 15);
  if (withExpiry) score += Math.round((withExpiry / n) * 15);
  else tips.push('Add expiry / warranty dates');

  score -= Math.min(45, expired * 15);
  if (expired) tips.push(`${expired} expired — update or renew`);

  score -= Math.min(20, due30 * 6);
  if (due30) tips.push(`${due30} due within 30 days`);

  score = Math.max(0, Math.min(100, Math.round(score)));
  if (score >= 75 && !tips.length) tips.push('Looking good');
  return { score, tips: tips.slice(0, 3) };
}
