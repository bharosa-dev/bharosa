/**
 * WhatsApp inbound integration (Phase design)
 * -----------------------------------------
 * Flow:
 * 1. User saves admin WhatsApp Business number and sends document image
 * 2. Meta webhook → Edge Function verifies sender phone against profiles.phone
 * 3. OCR extracts fields → insert document with source='whatsapp', confirmation_status='pending_review'
 * 4. track_on_score=true even before confirm (score includes pending)
 * 5. Home "Needs attention" shows pending confirm items
 *
 * Not fully live until Meta Business verification + webhook URL.
 * This module prepares client tagging only.
 */
export const WHATSAPP_ADMIN_NUMBER = '+91XXXXXXXXXX'; // set when ready

export function whatsappSetupStatus() {
  return {
    ready: false,
    steps: [
      'Meta WhatsApp Business API account',
      'Webhook Edge Function on Supabase',
      'Map phone → user profile',
      'OCR pipeline on inbound media',
      'Insert pending_review documents',
    ],
  };
}
