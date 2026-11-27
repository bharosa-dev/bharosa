/**
 * Portfolio export scaffold.
 * Install later: expo-print / react-native-html-to-pdf
 */
export async function buildPortfolioHtml(docs: any[]): Promise<string> {
  const rows = docs
    .map(
      (d) =>
        `<tr><td>${d.title || ''}</td><td>${d.category || ''}</td><td>${d.expiry_date || ''}</td><td>${d.issuer || ''}</td></tr>`
    )
    .join('');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"/><style>
  body{font-family:sans-serif;padding:24px} h1{color:#1A2744}
  table{width:100%;border-collapse:collapse} td,th{border:1px solid #ddd;padding:8px;font-size:12px}
  </style></head><body>
  <h1>Bharosa portfolio</h1>
  <p>Generated ${new Date().toLocaleString()}</p>
  <table><thead><tr><th>Title</th><th>Category</th><th>Expiry</th><th>Issuer</th></tr></thead>
  <tbody>${rows}</tbody></table>
  <p style="color:#666;font-size:11px">Sensitive documents should use step-up auth before export in production.</p>
  </body></html>`;
}

export async function exportPortfolioPdf(docs: any[]) {
  const html = await buildPortfolioHtml(docs);
  try {
    const Print = require('expo-print');
    const Sharing = require('expo-sharing');
    const { uri } = await Print.printToFileAsync({ html });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri);
    }
    return uri;
  } catch (e: any) {
    throw new Error(
      e?.message || 'Install expo-print and expo-sharing to export PDF'
    );
  }
}


export async function portfolioSummaryText() {
  const { listDocuments } = await import('./documents');
  const docs = await listDocuments('all');
  const lines = ['Bharosa portfolio summary', ''];
  for (const d of docs || []) {
    lines.push(`${d.title} | ${d.category} | exp ${d.expiry_date || '—'} | ${d.issuer || ''}`);
  }
  return lines.join('\n');
}
