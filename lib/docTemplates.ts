export type FieldDef = {
  key: string;
  label: string;
  placeholder?: string;
  required?: boolean;
};

export type DocTemplate = {
  id: string;
  label: string;
  category: string;
  fields: FieldDef[];
  /** Suggest user may attach file */
  attachHint: string;
};

export const DOC_TEMPLATES: DocTemplate[] = [
  {
    id: 'appliance',
    label: 'Appliance (TV, washing machine, AC…)',
    category: 'appliance',
    fields: [
      { key: 'item_name', label: 'Item name', placeholder: 'Washing machine', required: true },
      { key: 'issuer', label: 'Company / brand', placeholder: 'LG / Samsung' },
      { key: 'model', label: 'Model', placeholder: 'Model number' },
      { key: 'purchase_date', label: 'Purchase date (YYYY-MM-DD)' },
      { key: 'warranty_until', label: 'Warranty until (YYYY-MM-DD)' },
      { key: 'amc_until', label: 'AMC until (YYYY-MM-DD)' },
      { key: 'expiry_date', label: 'Main reminder date (warranty/AMC)' },
    ],
    attachHint: 'Optional: invoice or warranty card photo',
  },
  {
    id: 'vehicle',
    label: 'Vehicle (car / bike)',
    category: 'vehicle',
    fields: [
      { key: 'item_name', label: 'Vehicle name', placeholder: 'Family car', required: true },
      { key: 'issuer', label: 'Maker / company', placeholder: 'Maruti / Honda' },
      { key: 'model', label: 'Model', placeholder: 'Swift VXI' },
      { key: 'reg_no', label: 'Registration number' },
      { key: 'insurance_until', label: 'Insurance expiry (YYYY-MM-DD)', required: true },
      { key: 'puc_until', label: 'PUC expiry (YYYY-MM-DD)' },
      { key: 'warranty_until', label: 'Warranty until' },
      { key: 'expiry_date', label: 'Main reminder (usually insurance)' },
    ],
    attachHint: 'Optional: RC, insurance policy, PUC',
  },
  {
    id: 'education',
    label: 'Education certificate',
    category: 'education',
    fields: [
      { key: 'item_name', label: 'Certificate name', placeholder: '10th marks sheet', required: true },
      { key: 'issuer', label: 'School / college' },
      { key: 'board', label: 'Board / university' },
      { key: 'year', label: 'Year of passing' },
      { key: 'roll_no', label: 'Roll / enrollment no' },
    ],
    attachHint: 'Optional: scan of certificate',
  },
  {
    id: 'insurance',
    label: 'Insurance policy',
    category: 'insurance',
    fields: [
      { key: 'item_name', label: 'What is covered', placeholder: 'Health / Term / Car', required: true },
      { key: 'issuer', label: 'Insurer company', required: true },
      { key: 'policy_no', label: 'Policy number' },
      { key: 'expiry_date', label: 'Policy end / renewal date', required: true },
    ],
    attachHint: 'Optional: policy PDF or photo',
  },
  {
    id: 'id',
    label: 'ID document',
    category: 'id',
    fields: [
      { key: 'item_name', label: 'ID type', placeholder: 'Aadhaar / PAN / Passport', required: true },
      { key: 'issuer', label: 'Issuing authority' },
      { key: 'id_last4', label: 'Last 4 digits only (optional)' },
      { key: 'expiry_date', label: 'Expiry if any (passport)' },
    ],
    attachHint: 'Optional: clear photo (mask sensitive numbers)',
  },
  {
    id: 'medicine_doc',
    label: 'Prescription / medicine note',
    category: 'health',
    fields: [
      { key: 'item_name', label: 'Title', placeholder: 'Dr prescription Jan', required: true },
      { key: 'issuer', label: 'Doctor / hospital' },
      { key: 'notes', label: 'Medicine names / notes' },
    ],
    attachHint: 'Optional: prescription image — schedules live under Meds tab',
  },
  {
    id: 'other',
    label: 'Other document',
    category: 'other',
    fields: [
      { key: 'item_name', label: 'Name', placeholder: 'What is this?', required: true },
      { key: 'issuer', label: 'Company / place' },
      { key: 'expiry_date', label: 'Reminder date if any' },
      { key: 'notes', label: 'Notes' },
    ],
    attachHint: 'Optional attachment',
  },
];

export function templateById(id: string): DocTemplate {
  return DOC_TEMPLATES.find((t) => t.id === id) || DOC_TEMPLATES[DOC_TEMPLATES.length - 1];
}
