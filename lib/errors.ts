import { en } from '../i18n/en';

export function humanError(err: unknown): string {
  const msg =
    typeof err === 'string'
      ? err
      : err && typeof err === 'object' && 'message' in err
      ? String((err as { message: string }).message)
      : en.networkError;

  if (/network|fetch|Failed to fetch/i.test(msg)) return en.networkError;
  if (/JWT|session|not authenticated|Not signed/i.test(msg)) return en.notSignedIn;
  if (/row-level security|42501/i.test(msg))
    return 'Permission denied. Try signing out and back in.';
  if (/Not found/i.test(msg)) return 'Document not found.';
  return msg.length > 160 ? msg.slice(0, 160) + '…' : msg;
}
