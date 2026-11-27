import { saveLabVisitWithResults } from './labResults';
import { LAB_TESTS } from '../constants/labTests';

/** Quick-save a few common panel values for a lab document */
export async function saveSimpleLabPanel(
  documentId: string,
  collectedOn: string,
  values: Record<string, number | null>,
  notes?: string
) {
  const results = Object.entries(values)
    .filter(([, v]) => v != null)
    .map(([codeOrName, value]) => {
      const def = LAB_TESTS.find((t) => t.code === codeOrName || t.name === codeOrName);
      return {
        testCode: def?.code,
        testName: def?.name || codeOrName,
        value: value as number,
        unit: def?.unit,
      };
    });
  return saveLabVisitWithResults({
    documentId,
    collectedOn,
    notes,
    results,
  });
}

export const COMMON_LAB_CODES = [
  'LAB-1001', // Hb male - UI may map
  'LAB-1031', // Fasting glucose
  'LAB-1033', // HbA1c
  'LAB-1051', // Cholesterol
  'LAB-1086', // TSH
  'LAB-1170', // Vit D
];
