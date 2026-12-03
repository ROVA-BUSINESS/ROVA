import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, Sparkles, Tag, X } from 'lucide-react';
import type { Category } from '../lib/supabase';
import type { TransactionClassificationType } from '../lib/smeAccountingService';
import { getPremiumCategoryColor, partitionAndSortCategories } from '../lib/categoryOrdering';

export interface SpecialClassificationOption {
  value: TransactionClassificationType;
  label: string;
  subtitle: string;
  badgeColor: string;
}

const EXPENSE_SPECIAL_OPTIONS: SpecialClassificationOption[] = [
  {
    value: 'asset_purchase',
    label: 'Asset Purchase',
    subtitle: 'Capitalised on Balance Sheet (PPE)',
    badgeColor: '#8b5cf6',
  },
  {
    value: 'owner_drawings',
    label: "Owner's Drawings",
    subtitle: 'Reduces Equity (Not P&L)',
    badgeColor: '#f59e0b',
  },
  {
    value: 'transfer',
    label: 'Transfer / Loan',
    subtitle: 'Balance Sheet movement only',
    badgeColor: '#0ea5e9',
  },
];

const INCOME_SPECIAL_OPTIONS: SpecialClassificationOption[] = [
  {
    value: 'capital_contribution',
    label: 'Owner Capital Contribution',
    subtitle: 'Increases Equity (Not P&L)',
    badgeColor: '#10b981',
  },
  {
    value: 'loan',
    label: 'Loan Received',
    subtitle: 'Liability on Balance Sheet',
    badgeColor: '#f59e0b',
  },
  {
    value: 'transfer',
    label: 'Internal Transfer',
    subtitle: 'Balance Sheet movement only',
    badgeColor: '#0ea5e9',
  },
];

interface TransactionCategoryPickerProps {
  label?: string;
  txType: 'income' | 'expense';
  categories: Category[];
  selectedCategoryId: string;
  classification?: TransactionClassificationType;
  showSpecialClassifications?: boolean;
  onSelectCategory: (categoryId: string) => void;
  onSelectClassification?: (classification: TransactionClassificationType) => void;
}

export default function TransactionCategoryPicker({
  label = 'Category',
  txType,
  categories,
  selectedCategoryId,
  classification = 'ordinary',
  showSpecialClassifications = false,
  onSelectCategory,
  onSelectClassification,
}: TransactionCategoryPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [hoveredName, setHoveredName] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    const t = window.setTimeout(() => searchInputRef.current?.focus(), 40);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.clearTimeout(t);
    };
  }, [open]);

  const specialOptions = txType === 'expense' ? EXPENSE_SPECIAL_OPTIONS : INCOME_SPECIAL_OPTIONS;

  const { operating: sortedOperating, special: sortedSpecialCats } = useMemo(() => {
    const partitioned = partitionAndSortCategories(categories, txType);
    const hasCanonicalSales = partitioned.operating.some(
      (c) => c.name.trim().toLowerCase() === 'sales / service revenue'
    );
    const operating = hasCanonicalSales
      ? partitioned.operating.filter(
          (c) => c.name.trim().toLowerCase() !== 'sales' || c.id === selectedCategoryId
        )
      : partitioned.operating;
    return { operating, special: partitioned.special };
  }, [categories, txType, selectedCategoryId]);

  const normalizedQuery = query.trim().toLowerCase();

  const matchingCategories = useMemo(() => {
    if (!normalizedQuery) return sortedOperating;
    return sortedOperating.filter((c) => c.name.toLowerCase().includes(normalizedQuery));
  }, [sortedOperating, normalizedQuery]);

  const matchingSpecialCats = useMemo(() => {
    if (!normalizedQuery) return sortedSpecialCats;
    return sortedSpecialCats.filter((c) => c.name.toLowerCase().includes(normalizedQuery));
  }, [sortedSpecialCats, normalizedQuery]);

  const matchingSpecials = useMemo(() => {
    if (!showSpecialClassifications) return [];
    if (!normalizedQuery) return specialOptions;
    return specialOptions.filter(
      (s) =>
        s.label.toLowerCase().includes(normalizedQuery) ||
        s.subtitle.toLowerCase().includes(normalizedQuery)
    );
  }, [showSpecialClassifications, specialOptions, normalizedQuery]);

  const activeSpecial =
    showSpecialClassifications && classification !== 'ordinary'
      ? specialOptions.find((s) => s.value === classification) || null
      : null;

  const activeCategory = !activeSpecial
    ? categories.find((c) => c.id === selectedCategoryId) || null
    : null;

  const triggerLabel = activeSpecial
    ? activeSpecial.label
    : activeCategory
      ? activeCategory.name
      : 'Select category...';

  return (
    <div ref={containerRef} style={{ display: 'flex', flexDirection: 'column', gap: 6, position: 'relative' }}>
      {label && (
        <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)' }}>
          {label}
        </label>
      )}

      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        style={{
          width: '100%',
          minHeight: 42,
          padding: '9px 12px',
          background: 'var(--bg-elevated)',
          border: `1px solid ${open ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
          borderRadius: 'var(--radius-md)',
          color: activeSpecial || activeCategory ? 'var(--text-primary)' : 'var(--text-muted)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          cursor: 'pointer',
          textAlign: 'left',
          transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
          boxShadow: open ? '0 0 0 3px rgba(124, 58, 237, 0.14)' : 'none',
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1 }}>
          <span
            style={{
              width: 9,
              height: 9,
              borderRadius: '50%',
              flexShrink: 0,
              background: activeSpecial
                ? activeSpecial.badgeColor
                : activeCategory
                  ? getPremiumCategoryColor(activeCategory.name, txType)
                  : 'var(--accent-primary)',
              boxShadow: activeSpecial || activeCategory
                ? `0 0 0 3px ${(activeSpecial ? activeSpecial.badgeColor : getPremiumCategoryColor(activeCategory!.name, txType))}24`
                : 'none',
              opacity: activeSpecial || activeCategory ? 1 : 0.4,
            }}
          />
          <span
            style={{
              fontSize: 13.5,
              fontWeight: activeSpecial || activeCategory ? 600 : 400,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {triggerLabel}
          </span>
          {activeSpecial && (
            <span
              style={{
                fontSize: 11,
                fontWeight: 600,
                padding: '2px 7px',
                borderRadius: 999,
                background: 'rgba(139, 92, 246, 0.14)',
                color: 'var(--accent-light)',
                flexShrink: 0,
              }}
            >
              Special
            </span>
          )}
        </span>
        <ChevronDown
          size={15}
          style={{
            color: 'var(--text-muted)',
            flexShrink: 0,
            transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.15s ease',
          }}
        />
      </button>

      {/* Dropdown Panel */}
      {open && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: 0,
            right: 0,
            zIndex: 60,
            background: 'var(--bg-card)',
            border: '1px solid var(--bg-border)',
            borderRadius: 'var(--radius-lg)',
            boxShadow: '0 16px 40px rgba(0, 0, 0, 0.28)',
            overflow: 'hidden',
          }}
        >
          {/* Search Bar */}
          <div
            style={{
              padding: '10px 12px',
              borderBottom: '1px solid var(--bg-border)',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              background: 'var(--bg-elevated)',
            }}
          >
            <Search size={14} color="var(--text-muted)" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search categories..."
              style={{
                flex: 1,
                border: 'none',
                background: 'transparent',
                color: 'var(--text-primary)',
                fontSize: 13,
                outline: 'none',
              }}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  display: 'flex',
                  padding: 2,
                }}
              >
                <X size={13} />
              </button>
            )}
          </div>

          {/* Scrollable Organized Category Grid */}
          <div
            style={{
              maxHeight: 290,
              overflowY: 'auto',
              padding: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}
          >
            {/* Standard Operating Categories */}
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 11,
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  color: 'var(--text-muted)',
                  marginBottom: 10,
                  paddingLeft: 2,
                }}
              >
                <Tag size={11} />
                <span>
                  {txType === 'expense'
                    ? 'Expense Categories'
                    : 'Income & Sales Categories'}
                </span>
              </div>

              {matchingCategories.length === 0 ? (
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)', padding: '8px 4px' }}>
                  No matching categories
                </div>
              ) : (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(155px, 1fr))',
                    gap: 8,
                  }}
                >
                  {matchingCategories.map((cat) => {
                    const isSelected = !activeSpecial && selectedCategoryId === cat.id;
                    const dotColor = getPremiumCategoryColor(cat.name, txType);
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        title={cat.name}
                        onMouseEnter={() => setHoveredName(cat.name)}
                        onMouseLeave={() => setHoveredName(null)}
                        onClick={() => {
                          onSelectCategory(cat.id);
                          setOpen(false);
                          setQuery('');
                          setHoveredName(null);
                        }}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          padding: '10px 12px',
                          borderRadius: 'var(--radius-md)',
                          border: `1px solid ${isSelected ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
                          background: isSelected ? 'var(--accent-dim)' : 'var(--bg-elevated)',
                          color: isSelected ? 'var(--accent-light)' : 'var(--text-primary)',
                          fontSize: 12.5,
                          fontWeight: isSelected ? 700 : 500,
                          cursor: 'pointer',
                          textAlign: 'left',
                          transition: 'all 0.14s ease',
                          lineHeight: 1.3,
                        }}
                      >
                        <span style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                          <span
                            style={{
                              width: 8,
                              height: 8,
                              borderRadius: '50%',
                              background: dotColor,
                              boxShadow: `0 0 0 3px ${dotColor}22`,
                              flexShrink: 0,
                            }}
                          />
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {cat.name}
                          </span>
                        </span>
                        {isSelected && <Check size={13} style={{ flexShrink: 0 }} />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Special Accounting Classifications (always at bottom) */}
            {((showSpecialClassifications && matchingSpecials.length > 0) || matchingSpecialCats.length > 0) && (
              <div style={{ borderTop: '1px solid var(--bg-border)', paddingTop: 12 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: 11,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    color: 'var(--text-muted)',
                    marginBottom: 10,
                    paddingLeft: 2,
                  }}
                >
                  <Sparkles size={11} />
                  <span>Special Accounting Classifications</span>
                </div>

                {showSpecialClassifications && matchingSpecials.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: matchingSpecialCats.length > 0 ? 10 : 0 }}>
                    {matchingSpecials.map((opt) => {
                      const isSelected = activeSpecial?.value === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            onSelectClassification?.(opt.value);
                            setOpen(false);
                            setQuery('');
                          }}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                            padding: '10px 12px',
                            borderRadius: 'var(--radius-md)',
                            border: `1px solid ${isSelected ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
                            background: isSelected ? 'var(--accent-dim)' : 'var(--bg-elevated)',
                            cursor: 'pointer',
                            textAlign: 'left',
                            transition: 'all 0.14s ease',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, minWidth: 0 }}>
                            <span
                              style={{
                                width: 9,
                                height: 9,
                                borderRadius: '50%',
                                background: opt.badgeColor,
                                marginTop: 4,
                                flexShrink: 0,
                              }}
                            />
                            <div style={{ minWidth: 0 }}>
                              <div
                                style={{
                                  fontSize: 13,
                                  fontWeight: 600,
                                  color: isSelected ? 'var(--accent-light)' : 'var(--text-primary)',
                                  lineHeight: 1.3,
                                }}
                              >
                                {opt.label}
                              </div>
                              <div
                                style={{
                                  fontSize: 11.5,
                                  color: 'var(--text-muted)',
                                  marginTop: 2,
                                  lineHeight: 1.35,
                                }}
                              >
                                {opt.subtitle}
                              </div>
                            </div>
                          </div>
                          {isSelected && <Check size={14} color="var(--accent-light)" style={{ flexShrink: 0 }} />}
                        </button>
                      );
                    })}
                  </div>
                )}

                {matchingSpecialCats.length > 0 && (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fill, minmax(155px, 1fr))',
                      gap: 8,
                    }}
                  >
                    {matchingSpecialCats.map((cat) => {
                      const isSelected = !activeSpecial && selectedCategoryId === cat.id;
                      const dotColor = getPremiumCategoryColor(cat.name, txType);
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          title={cat.name}
                          onMouseEnter={() => setHoveredName(cat.name)}
                          onMouseLeave={() => setHoveredName(null)}
                          onClick={() => {
                            onSelectCategory(cat.id);
                            setOpen(false);
                            setQuery('');
                            setHoveredName(null);
                          }}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                            padding: '10px 12px',
                            borderRadius: 'var(--radius-md)',
                            border: `1px solid ${isSelected ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
                            background: isSelected ? 'var(--accent-dim)' : 'var(--bg-elevated)',
                            color: isSelected ? 'var(--accent-light)' : 'var(--text-primary)',
                            fontSize: 12.5,
                            fontWeight: isSelected ? 700 : 500,
                            cursor: 'pointer',
                            textAlign: 'left',
                            transition: 'all 0.14s ease',
                            lineHeight: 1.3,
                          }}
                        >
                          <span style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                            <span
                              style={{
                                width: 8,
                                height: 8,
                                borderRadius: '50%',
                                background: dotColor,
                                boxShadow: `0 0 0 3px ${dotColor}22`,
                                flexShrink: 0,
                              }}
                            />
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {cat.name}
                            </span>
                          </span>
                          {isSelected && <Check size={13} style={{ flexShrink: 0 }} />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
          {hoveredName && (
            <div
              style={{
                padding: '8px 12px',
                borderTop: '1px solid var(--bg-border)',
                background: 'var(--bg-elevated)',
                fontSize: 12,
                fontWeight: 600,
                color: 'var(--accent-light)',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Tag size={11} style={{ flexShrink: 0 }} />
              <span>{hoveredName}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
