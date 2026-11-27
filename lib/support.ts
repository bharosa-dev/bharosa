import { supabase } from './supabase';
import { Linking } from 'react-native';

export const SUPPORT_PHONE = '+91 9912068678';
export const SUPPORT_EMAIL = 'murali.bharosa@gmail.com';

export async function createSupportTicket(subject: string, message: string) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');
  if (!message.trim()) throw new Error('Message required');

  const expires = new Date();
  expires.setDate(expires.getDate() + 10);

  const { data, error } = await supabase
    .from('support_tickets')
    .insert({
      user_id: user.id,
      subject: subject.trim() || 'App support',
      message: message.trim(),
      status: 'open',
      expires_at: expires.toISOString(),
      user_email: user.email,
    })
    .select()
    .single();
  if (error) {
    // older schema without expires_at
    const { data: data2, error: error2 } = await supabase
      .from('support_tickets')
      .insert({
        user_id: user.id,
        subject: subject.trim() || 'App support',
        message: message.trim(),
        status: 'open',
      })
      .select()
      .single();
    if (error2) throw error2;
    await openMailComposer(subject, message, user.email || '');
    return data2;
  }

  await openMailComposer(subject, message, user.email || '');
  return data;
}

async function openMailComposer(subject: string, message: string, fromEmail: string) {
  const body = encodeURIComponent(
    `From: ${fromEmail}\n\n${message}\n\n---\nSent from Bharosa app`
  );
  const sub = encodeURIComponent(`[Bharosa Support] ${subject || 'Help'}`);
  const url = `mailto:${SUPPORT_EMAIL}?subject=${sub}&body=${body}`;
  try {
    await Linking.openURL(url);
  } catch {}
}

export async function listMyTickets() {
  const since = new Date();
  since.setDate(since.getDate() - 10);
  const { data, error } = await supabase
    .from('support_tickets')
    .select('*')
    .gte('created_at', since.toISOString())
    .order('created_at', { ascending: false })
    .limit(30);
  if (error) throw error;
  return data || [];
}
