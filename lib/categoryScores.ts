import { listDocuments } from './documents';
import { Categories } from '../constants/theme';
import { pendingVaccinesBoard } from './familyPeople';

function daysUntil(iso?: string | null): number | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return Math.ceil((d.getTime() - Date.now()) / 86400000);
}

function scoreForDocs(docs: any[]) {
  const tracked = docs.filter((d) => d.track_on_score !== false && (d.expiry_date || d.secondary_date));
  if (!tracked.length) return { total: 100, count: docs.length, expired: 0, soon: 0 };
  let expired = 0, soon = 0, ok = 0;
  for (const d of tracked) {
    const vals = [daysUntil(d.expiry_date), daysUntil(d.secondary_date)].filter((x) => x != null) as number[];
    if (!vals.length) { ok++; continue; }
    const m = Math.min(...vals);
    if (m < 0) expired++;
    else if (m <= 30) soon++;
    else ok++;
  }
  let total = 100 - expired * 15 - soon * 8;
  total = Math.max(0, Math.min(100, total));
  return { total, count: docs.length, expired, soon };
}

export async function scoresByCategory() {
  const result = [];
  for (const c of Categories) {
    if (c.key === 'vaccines') {
      try {
        const board = await pendingVaccinesBoard();
        let done = 0, total = 0;
        for (const b of board) {
          done += b.doneCount || 0;
          total += b.total || 0;
        }
        const pct = total ? Math.round((done / total) * 100) : 100;
        result.push({ key: c.key, label: c.label, total: pct, count: total, expired: 0, soon: total - done });
      } catch {
        result.push({ key: c.key, label: c.label, total: 100, count: 0, expired: 0, soon: 0 });
      }
      continue;
    }
    const docs = await listDocuments(c.key);
    const s = scoreForDocs(docs);
    result.push({ key: c.key, label: c.label, ...s });
  }
  return result;
}
