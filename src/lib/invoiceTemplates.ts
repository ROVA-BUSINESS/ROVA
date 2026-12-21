export type InvoiceTemplateId =
  | 'modern-purple'
  | 'executive-navy'
  | 'emerald-fresh'
  | 'warm-terracotta'
  | 'classic-minimal';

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
    id: 'modern-purple',
    name: 'Modern Royal',
    tagline: 'Bold purple banner & crisp logo badge',
    headerStyle: 'banner',
    primary: '#6d28d9',
    primaryDark: '#4c1d95',
    accent: '#7c3aed',
    softBg: '#f5f3ff',
    softBorder: '#ddd6fe',
    tableHeaderBg: '#f5f3ff',
    tableHeaderText: '#4c1d95',
    headerText: '#ffffff',
    headerSubText: '#e9d5ff',
    badgeBg: 'rgba(255,255,255,0.18)',
    badgeText: '#ffffff',
    badgeBorder: 'rgba(255,255,255,0.45)',
    swatchGradient: 'linear-gradient(135deg, #4c1d95, #7c3aed)',
  },
  {
    id: 'executive-navy',
    name: 'Executive Navy',
    tagline: 'Corporate navy & warm gold accents',
    headerStyle: 'banner',
    primary: '#0f172a',
    primaryDark: '#1e3a8a',
    accent: '#d97706',
    softBg: '#f8fafc',
    softBorder: '#cbd5e1',
    tableHeaderBg: '#0f172a',
    tableHeaderText: '#ffffff',
    headerText: '#ffffff',
    headerSubText: '#cbd5e1',
    badgeBg: 'rgba(217,119,6,0.2)',
    badgeText: '#fde68a',
    badgeBorder: 'rgba(253,230,138,0.5)',
    swatchGradient: 'linear-gradient(135deg, #0f172a, #1e3a8a)',
  },
  {
    id: 'emerald-fresh',
    name: 'Fresh Emerald',
    tagline: 'Clean modern green with mint cards',
    headerStyle: 'split-bar',
    primary: '#047857',
    primaryDark: '#065f46',
    accent: '#10b981',
    softBg: '#ecfdf5',
    softBorder: '#a7f3d0',
    tableHeaderBg: '#047857',
    tableHeaderText: '#ffffff',
    headerText: '#064e3b',
    headerSubText: '#047857',
    badgeBg: '#ecfdf5',
    badgeText: '#047857',
    badgeBorder: '#6ee7b7',
    swatchGradient: 'linear-gradient(135deg, #047857, #10b981)',
  },
  {
    id: 'warm-terracotta',
    name: 'Boutique Gold',
    tagline: 'Warm luxury charcoal & amber tones',
    headerStyle: 'split-bar',
    primary: '#b45309',
    primaryDark: '#78350f',
    accent: '#d97706',
    softBg: '#fffbeb',
    softBorder: '#fde68a',
    tableHeaderBg: '#18181b',
    tableHeaderText: '#fef3c7',
    headerText: '#18181b',
    headerSubText: '#b45309',
    badgeBg: '#fef3c7',
    badgeText: '#92400e',
    badgeBorder: '#f59e0b',
    swatchGradient: 'linear-gradient(135deg, #18181b, #b45309)',
  },
  {
    id: 'classic-minimal',
    name: 'Classic Print',
    tagline: 'Timeless monochrome, ink-friendly',
    headerStyle: 'minimal',
    primary: '#111827',
    primaryDark: '#000000',
    accent: '#111827',
    softBg: '#f9fafb',
    softBorder: '#d4d4d8',
    tableHeaderBg: '#f4f4f5',
    tableHeaderText: '#111827',
    headerText: '#111827',
    headerSubText: '#52525b',
    badgeBg: '#f4f4f5',
    badgeText: '#111827',
    badgeBorder: '#111827',
    swatchGradient: 'linear-gradient(135deg, #111827, #52525b)',
  },
];

export const DEFAULT_INVOICE_TEMPLATE: InvoiceTemplateId = 'modern-purple';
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
