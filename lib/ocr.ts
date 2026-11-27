/**
 * OCR helper — production: wire Google Vision / AWS Textract via Edge Function.
 * Client only returns empty suggestions until configured.
 */
export type OcrSuggestion = {
  title?: string;
  issuer?: string;
  expiry_date?: string;
  secondary_date?: string;
  reference_number?: string;
  notes?: string;
};

export async function suggestFieldsFromImage(_localUri: string): Promise<OcrSuggestion> {
  // Placeholder: no network OCR until Edge Function URL is set
  const edge = process.env.EXPO_PUBLIC_OCR_EDGE_URL;
  if (!edge) {
    return {};
  }
  try {
    // Future: upload + POST to edge
    return {};
  } catch {
    return {};
  }
}
