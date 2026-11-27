import { Share, Platform } from 'react-native';
import { listDocuments } from './documents';
import { ensureMyProfile } from './profile';

export async function sharePortfolioSummary() {
  const [profile, docs] = await Promise.all([ensureMyProfile(), listDocuments('all')]);
  const lines = [
    'BHAROSA — Portfolio summary',
    `Name: ${profile?.full_name || '—'}`,
    `Generated: ${new Date().toISOString().slice(0, 10)}`,
    '',
    'Documents:',
  ];
  for (const d of docs || []) {
    lines.push(
      `• ${d.title} [${d.category}] exp:${d.expiry_date || '—'} issuer:${d.issuer || '—'}`
    );
  }
  lines.push('', 'Shared from Bharosa app.');
  await Share.share({
    message: lines.join('\n'),
    title: 'Bharosa portfolio',
  });
}
