/**
 * Expiry notification cadence:
 * - 30..8 days before: once every 7 days
 * - 7..3 days before: daily
 * - 2..0 days before: every 6 hours
 * - After expiry: no push (Needs attention only)
 */
import { scheduleLocalReminder } from './notifications';

export async function scheduleExpiryCadence(opts: {
  docId: string;
  title: string;
  expiryIso: string;
}) {
  const exp = new Date(opts.expiryIso).getTime();
  if (Number.isNaN(exp)) return;
  const now = Date.now();
  const days = Math.ceil((exp - now) / 86400000);
  if (days < 0) return; // no push after expiry

  const fires: Date[] = [];
  if (days > 7) {
    // weekly until day 7
    for (let d = days; d > 7; d -= 7) {
      const t = new Date(exp - d * 86400000);
      if (t.getTime() > now) fires.push(t);
    }
  }
  if (days >= 3) {
    for (let d = Math.min(days, 7); d >= 3; d -= 1) {
      const t = new Date(exp - d * 86400000);
      if (t.getTime() > now) fires.push(t);
    }
  }
  if (days <= 2) {
    // every 6h until expiry
    let t = now + 6 * 3600000;
    while (t < exp) {
      fires.push(new Date(t));
      t += 6 * 3600000;
    }
  }

  // limit to next 5 local schedules
  for (const [i, fire] of fires.slice(0, 5).entries()) {
    await scheduleLocalReminder({
      id: `exp-${opts.docId}-${i}`,
      title: 'Bharosa',
      body: `${opts.title} needs attention soon`,
      fireDate: fire,
      channelId: 'reminders',
    });
  }
}
