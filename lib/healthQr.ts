/** Flexible emergency / health QR payload */
export function buildHealthQrPayload(
  a?: any,
  b?: any,
  c?: any
) {
  // Object form: buildHealthQrPayload({ name, blood, phone, insurance, policy })
  if (a && typeof a === 'object' && !Array.isArray(a) && ('name' in a || 'blood' in a || 'phone' in a)) {
    return [
      'BHAROSA-EMERGENCY',
      `N:${a.name || ''}`,
      `B:${a.blood || ''}`,
      `P:${a.phone || ''}`,
      `I:${a.insurance || ''}`,
      `C:${a.policy || ''}`,
    ].join('|');
  }
  // Legacy: profile, insuranceDoc, care
  const profile = a || {};
  const insuranceDoc = b || {};
  const care = c || {};
  return JSON.stringify({
    v: 1,
    app: 'Bharosa',
    name: profile?.full_name || profile?.name || '',
    blood: profile?.blood_group || profile?.blood || '',
    dob: profile?.date_of_birth || '',
    phone: profile?.phone || '',
    insurer: insuranceDoc?.issuer || '',
    policy: insuranceDoc?.reference_number || insuranceDoc?.title || '',
    help: care?.phone || '',
  });
}
