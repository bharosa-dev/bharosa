import { DocumentRow, displayTitle } from './documents';

const SYNONYMS: Record<string, string[]> = {
  washing: ['wash', 'washer', 'laundry', 'washing machine', 'detergent'],
  machine: ['appliance'],
  insurance: ['policy', 'premium'],
  car: ['vehicle', 'auto', 'rc'],
  bike: ['two wheeler', 'scooter'],
  health: ['medical', 'hospital'],
  school: ['education', 'marks', 'board'],
};

function expand(q: string): string[] {
  const tokens = q.toLowerCase().split(/\s+/).filter(Boolean);
  const set = new Set(tokens);
  for (const t of tokens) {
    (SYNONYMS[t] || []).forEach((s) => set.add(s));
    for (const [k, vals] of Object.entries(SYNONYMS)) {
      if (vals.some((v) => v.includes(t) || t.includes(v))) {
        set.add(k);
        vals.forEach((v) => set.add(v));
      }
    }
  }
  return Array.from(set);
}

export function filterDocumentsBySearch(
  docs: DocumentRow[],
  query: string
): DocumentRow[] {
  const q = query.trim().toLowerCase();
  if (!q) return docs;
  const terms = expand(q);
  return docs.filter((d) => {
    const hay = `${displayTitle(d)} ${d.title} ${d.doc_type} ${d.issuer || ''} ${d.category || ''} ${JSON.stringify(d.meta || {})}`.toLowerCase();
    return terms.some((t) => hay.includes(t));
  });
}
