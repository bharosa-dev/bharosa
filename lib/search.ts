import { DocumentRow } from './documents';

/** Synonyms so "washing" also matches washer / washing machine docs */
const SYNONYMS: Record<string, string[]> = {
  washing: ['wash', 'washer', 'laundry', 'washing machine', 'detergent'],
  machine: ['appliance', 'device'],
  insurance: ['policy', 'premium', 'insurer'],
  health: ['medical', 'hospital', 'lab', 'report'],
  car: ['vehicle', 'auto', 'rc', 'insurance'],
  aadhaar: ['aadhar', 'uid', 'identity'],
  pan: ['tax', 'income'],
  bill: ['invoice', 'utility', 'electricity', 'water'],
  passport: ['travel', 'visa'],
};

function expandQuery(q: string): string[] {
  const tokens = q
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);
  const expanded = new Set<string>(tokens);
  for (const t of tokens) {
    const syns = SYNONYMS[t];
    if (syns) syns.forEach((s) => expanded.add(s));
    for (const [key, vals] of Object.entries(SYNONYMS)) {
      if (vals.includes(t) || key.includes(t)) {
        expanded.add(key);
        vals.forEach((s) => expanded.add(s));
      }
    }
  }
  return Array.from(expanded);
}

export function filterDocumentsBySearch(
  docs: DocumentRow[],
  query: string
): DocumentRow[] {
  const q = query.trim().toLowerCase();
  if (!q) return docs;
  const terms = expandQuery(q);
  return docs.filter((d) => {
    const hay = `${d.title} ${d.doc_type} ${d.issuer || ''} ${d.notes || ''}`.toLowerCase();
    return terms.some((t) => hay.includes(t));
  });
}
