import { DocumentRow, displayTitle } from './documents';

const SYNONYMS: Record<string, string[]> = {
  washing: ['wash', 'washer', 'laundry', 'washing machine'],
  car: ['vehicle', 'auto', 'rc', 'insurance'],
  insurance: ['policy', 'premium'],
  aadhaar: ['aadhar', 'uid'],
  pan: ['tax'],
};

export function filterDocumentsBySearch(
  docs: DocumentRow[],
  query: string
): DocumentRow[] {
  const q = query.trim().toLowerCase();
  if (!q) return docs;
  const tokens = q.split(/\s+/).filter(Boolean);
  const terms = new Set(tokens);
  for (const t of tokens) {
    (SYNONYMS[t] || []).forEach((s) => terms.add(s));
  }
  return docs.filter((d) => {
    const hay =
      `${displayTitle(d)} ${d.title} ${d.doc_type} ${d.issuer || ''} ${d.notes || ''}`.toLowerCase();
    return Array.from(terms).some((t) => hay.includes(t));
  });
}
