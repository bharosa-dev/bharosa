import { Share } from 'react-native';
import { getMyProfile } from './profile';
import { listDocuments } from './documents';

export async function shareEmergencyCard() {
  const profile = await getMyProfile();
  const docs = await listDocuments('insurance');
  const healthIns = (docs || []).find((d: any) =>
    /health/i.test(`${d.doc_type || ''} ${d.title || ''}`)
  );
  const message = [
    'BHAROSA EMERGENCY CARD',
    `Name: ${profile?.full_name || '—'}`,
    `Phone: ${profile?.phone || '—'}`,
    `Blood group: ${profile?.blood_group || '—'}`,
    `DOB: ${profile?.date_of_birth || '—'}`,
    healthIns
      ? `Health insurance: ${healthIns.issuer || healthIns.title} · Card/Policy: ${healthIns.reference_number || healthIns.policy_number || '—'}`
      : 'Health insurance: not on file',
    '',
    'Shared from Bharosa — verify identity before acting.',
  ].join('\n');
  await Share.share({ message, title: 'Emergency card' });
  return message;
}
