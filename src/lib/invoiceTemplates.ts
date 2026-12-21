export type InvoiceTemplateId =
  | 'classic-minimal'
  | 'corporate-slate'
  | 'executive-navy'
  | 'swiss-editorial'
  | 'ledger-green'
  | 'warm-linen'
  | 'steel-blue'
  | 'burgundy-heritage'
  | 'modern-purple';

export interface InvoiceTemplateConfig {
  id: InvoiceTemplateId;
  name: string;
  tagline: string;
  headerStyle: 'banner' | 'split-bar' | 'minimal';
  primary: string;
  primaryDark: string;
  accent: string;
  softBg: string;
  softBorder: string;
  tableHeaderBg: string;
  tableHeaderText: string;
  headerText: string;
  headerSubText: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  swatchGradient: string;
}

export const INVOICE_TEMPLATES: InvoiceTemplateConfig[] = [
  {
    id: 'classic-minimal',
    name: 'Classic Print',
    tagline: 'Pure black & white, timeless ink-friendly',
    headerStyle: 'minimal',
    primary: '#000000',
    primaryDark: '#000000',
    accent: '#000000',
    softBg: '#fafafa',
    softBorder: '#d4d4d8',
    tableHeaderBg: '#f4f4f5',
    tableHeaderText: '#000000',
    headerText: '#000000',
    headerSubText: '#3f3f46',
    badgeBg: '#f4f4f5',
    badgeText: '#000000',
    badgeBorder: '#000000',
    swatchGradient: '#111827',
  },
  {
    id: 'corporate-slate',
    name: 'Corporate Slate',
    tagline: 'Solid charcoal header, crisp B2B layout',
    headerStyle: 'banner',
    primary: '#1f2937',
    primaryDark: '#111827',
    accent: '#374151',
    softBg: '#f9fafb',
    softBorder: '#d1d5db',
    tableHeaderBg: '#1f2937',
    tableHeaderText: '#ffffff',
    headerText: '#ffffff',
    headerSubText: '#d1d5db',
    badgeBg: 'rgba(255,255,255,0.14)',
    badgeText: '#ffffff',
    badgeBorder: 'rgba(255,255,255,0.4)',
    swatchGradient: '#1f2937',
  },
  {
    id: 'executive-navy',
    name: 'Executive Navy',
    tagline: 'Solid deep navy, banking & corporate style',
    headerStyle: 'banner',
    primary: '#1e293b',
    primaryDark: '#0f172a',
    accent: '#334155',
    softBg: '#f8fafc',
    softBorder: '#cbd5e1',
    tableHeaderBg: '#0f172a',
    tableHeaderText: '#ffffff',
    headerText: '#ffffff',
    headerSubText: '#cbd5e1',
    badgeBg: 'rgba(255,255,255,0.14)',
    badgeText: '#ffffff',
    badgeBorder: 'rgba(255,255,255,0.4)',
    swatchGradient: '#0f172a',
  },
  {
    id: 'swiss-editorial',
    name: 'Swiss Editorial',
    tagline: 'Clean white page with refined crimson rule',
    headerStyle: 'split-bar',
    primary: '#991b1b',
    primaryDark: '#7f1d1d',
    accent: '#991b1b',
    softBg: '#fafafa',
    softBorder: '#e5e7eb',
    tableHeaderBg: '#f4f4f5',
    tableHeaderText: '#000000',
    headerText: '#000000',
    headerSubText: '#52525b',
    badgeBg: '#fafafa',
    badgeText: '#000000',
    badgeBorder: '#991b1b',
    swatchGradient: '#991b1b',
  },
  {
    id: 'ledger-green',
    name: 'Accounting Ledger',
    tagline: 'Traditional forest green accounting bar',
    headerStyle: 'split-bar',
    primary: '#14532d',
    primaryDark: '#14532d',
    accent: '#166534',
    softBg: '#f8fafc',
    softBorder: '#d4d4d8',
    tableHeaderBg: '#14532d',
    tableHeaderText: '#ffffff',
    headerText: '#000000',
    headerSubText: '#3f3f46',
    badgeBg: '#f4f4f5',
    badgeText: '#000000',
    badgeBorder: '#14532d',
    swatchGradient: '#14532d',
  },
  {
    id: 'warm-linen',
    name: 'Warm Linen',
    tagline: 'Espresso ink & warm stone editorial cards',
    headerStyle: 'split-bar',
    primary: '#44403c',
    primaryDark: '#292524',
    accent: '#78716c',
    softBg: '#f5f5f4',
    softBorder: '#d6d3d1',
    tableHeaderBg: '#292524',
    tableHeaderText: '#ffffff',
    headerText: '#1c1917',
    headerSubText: '#57534e',
    badgeBg: '#f5f5f4',
    badgeText: '#1c1917',
    badgeBorder: '#78716c',
    swatchGradient: '#44403c',
  },
  {
    id: 'steel-blue',
    name: 'Commercial Blue',
    tagline: 'Classic commercial blue top bar & clean grid',
    headerStyle: 'split-bar',
    primary: '#1e40af',
    primaryDark: '#1e3a8a',
    accent: '#1d4ed8',
    softBg: '#f8fafc',
    softBorder: '#cbd5e1',
    tableHeaderBg: '#1e3a8a',
    tableHeaderText: '#ffffff',
    headerText: '#000000',
    headerSubText: '#3f3f46',
    badgeBg: '#f8fafc',
    badgeText: '#000000',
    badgeBorder: '#1e40af',
    swatchGradient: '#1e40af',
  },
  {
    id: 'burgundy-heritage',
    name: 'Heritage Burgundy',
    tagline: 'Deep solid burgundy header for hospitality & law',
    headerStyle: 'banner',
    primary: '#7f1d1d',
    primaryDark: '#450a0a',
    accent: '#991b1b',
    softBg: '#fafafa',
    softBorder: '#d4d4d8',
    tableHeaderBg: '#450a0a',
    tableHeaderText: '#ffffff',
    headerText: '#ffffff',
    headerSubText: '#fecaca',
    badgeBg: 'rgba(255,255,255,0.14)',
    badgeText: '#ffffff',
    badgeBorder: 'rgba(255,255,255,0.4)',
    swatchGradient: '#7f1d1d',
  },
  {
    id: 'modern-purple',
    name: 'Royal Plum',
    tagline: 'Solid deep plum header with clean white body',
    headerStyle: 'banner',
    primary: '#4c1d95',
    primaryDark: '#3b0764',
    accent: '#5b21b6',
    softBg: '#fafafa',
    softBorder: '#d4d4d8',
    tableHeaderBg: '#3b0764',
    tableHeaderText: '#ffffff',
    headerText: '#ffffff',
    headerSubText: '#e9d5ff',
    badgeBg: 'rgba(255,255,255,0.14)',
    badgeText: '#ffffff',
    badgeBorder: 'rgba(255,255,255,0.4)',
    swatchGradient: '#4c1d95',
  },
];

export const DEFAULT_INVOICE_TEMPLATE: InvoiceTemplateId = 'classic-minimal';
export const DEFAULT_RECEIPT_TEMPLATE: InvoiceTemplateId = 'classic-minimal';

export function getInvoiceTemplate(id?: string | null): InvoiceTemplateConfig {
  return (
    INVOICE_TEMPLATES.find((t) => t.id === id) ||
    INVOICE_TEMPLATES[0]
  );
}

export function loadSavedInvoiceTemplate(userId?: string | null): InvoiceTemplateId {
  if (typeof window === 'undefined') return DEFAULT_INVOICE_TEMPLATE;
  try {
    const key = userId ? `rova_invoice_template_${userId}` : 'rova_invoice_template';
    const saved = window.localStorage.getItem(key);
    if (saved && INVOICE_TEMPLATES.some((t) => t.id === saved)) {
      return saved as InvoiceTemplateId;
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_INVOICE_TEMPLATE;
}

export function saveInvoiceTemplate(templateId: InvoiceTemplateId, userId?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    const key = userId ? `rova_invoice_template_${userId}` : 'rova_invoice_template';
    window.localStorage.setItem(key, templateId);
  } catch {
    // ignore storage errors
  }
}

export function loadSavedReceiptTemplate(userId?: string | null): InvoiceTemplateId {
  if (typeof window === 'undefined') return DEFAULT_RECEIPT_TEMPLATE;
  try {
    const key = userId ? `rova_receipt_template_${userId}` : 'rova_receipt_template';
    const saved = window.localStorage.getItem(key);
    if (saved && INVOICE_TEMPLATES.some((t) => t.id === saved)) {
      return saved as InvoiceTemplateId;
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_RECEIPT_TEMPLATE;
}

export function saveReceiptTemplate(templateId: InvoiceTemplateId, userId?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    const key = userId ? `rova_receipt_template_${userId}` : 'rova_receipt_template';
    window.localStorage.setItem(key, templateId);
  } catch {
    // ignore storage errors
  }
}

export function getBusinessInitials(name?: string | null): string {
  const clean = (name || 'ROVA').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase() || 'RB';
}
