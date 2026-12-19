import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Plus, Search, Pin, Trash2, NotebookPen,
  Bold, Italic, List, ListOrdered, Heading1, Heading2, Table2,
  CheckCircle, AlertCircle, Loader2, ChevronLeft
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import type { BusinessNote } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useMobile } from '../../hooks/useMobile';
import { format, formatDistanceToNow } from 'date-fns';

// ─── helpers ───────────────────────────────────────────────────────────────

function htmlToPlainText(html: string): string {
  const div = document.createElement('div');
  div.innerHTML = html;

  const serializeNode = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      return node.textContent || '';
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    const el = node as HTMLElement;
    const tag = el.tagName.toUpperCase();

    if (tag === 'BR') return '\n';
    if (tag === 'TABLE') {
      const rows = Array.from(el.querySelectorAll('tr'));
      const lines = rows
        .map(tr => {
          const cells = Array.from(tr.querySelectorAll('th, td')).map(c =>
            (c.textContent || '').replace(/\s+/g, ' ').trim()
          );
          return cells.length ? `| ${cells.join(' | ')} |` : '';
        })
        .filter(Boolean);
      return lines.length ? `\n${lines.join('\n')}\n` : '';
    }

    const inner = Array.from(el.childNodes).map(serializeNode).join('');
    if (tag === 'LI') return `- ${inner.trim()}\n`;
    if (['P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'UL', 'OL'].includes(tag)) {
      return inner.trim() ? `${inner.trim()}\n` : '\n';
    }
    return inner;
  };

  return Array.from(div.childNodes)
    .map(serializeNode)
    .join('')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function formatTimestamp(iso: string) {
  try {
    const d = new Date(iso);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    if (diffMs < 60_000) return 'just now';
    if (diffMs < 86_400_000) return formatDistanceToNow(d, { addSuffix: true });
    return format(d, 'd MMM yyyy');
  } catch {
    return '';
  }
}

function generateNoteId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'note_' + Date.now() + '_' + Math.random().toString(36).slice(2, 9);
}

function getLocalNotes(key: string): BusinessNote[] {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalNotes(key: string, list: BusinessNote[]) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch (e) {
    console.warn('Notes storage error:', e);
  }
}

// ─── Empty state ────────────────────────────────────────────────────────────

function EmptyState({ onNew }: { onNew: () => void }) {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      justifyContent: 'center', flex: 1, gap: 16, padding: 40, textAlign: 'center'
    }}>
      <div style={{
        width: 72, height: 72, borderRadius: 20,
        background: 'var(--accent-primary)', opacity: 0.12,
        display: 'flex', alignItems: 'center', justifyContent: 'center'
      }}>
        <NotebookPen size={36} style={{ color: 'var(--accent-primary)', opacity: 1 }} />
      </div>
      <div>
        <h3 style={{ margin: 0, fontSize: 18, fontWeight: 600, color: 'var(--text-primary)' }}>
          No notes yet
        </h3>
        <p style={{ margin: '8px 0 0', color: 'var(--text-muted)', fontSize: 14 }}>
          Create your first note to capture ideas, plans, or anything you need to remember.
        </p>
      </div>
      <button
        onClick={onNew}
        style={{
          display: 'flex', alignItems: 'center', gap: 8,
          padding: '10px 20px', borderRadius: 8, border: 'none',
          background: 'var(--accent-primary)', color: '#fff',
          fontSize: 14, fontWeight: 600, cursor: 'pointer'
        }}
      >
        <Plus size={16} /> New Note
      </button>
    </div>
  );
}

// ─── Toolbar button ──────────────────────────────────────────────────────────

function ToolBtn({
  onClick, title, children, active
}: {
  onClick: () => void; title: string; children: React.ReactNode; active?: boolean;
}) {
  return (
    <button
      onMouseDown={e => { e.preventDefault(); onClick(); }}
      title={title}
      style={{
        width: 32, height: 32, border: 'none', borderRadius: 6, cursor: 'pointer',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: active ? 'var(--accent-primary)' : 'transparent',
        color: active ? '#fff' : 'var(--text-muted)',
        transition: 'background 0.15s, color 0.15s'
      }}
    >
      {children}
    </button>
  );
}

// ─── Main component ──────────────────────────────────────────────────────────

export default function NotesPage() {
  const { user } = useAuth();
  const isMobile = useMobile(1024);

  const storageKey = `rova_notes_${user?.id || 'default'}`;

  const [notes, setNotes] = useState<BusinessNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<BusinessNote | null>(null);
  const [search, setSearch] = useState('');
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const [inTable, setInTable] = useState(false);
  const [showTablePicker, setShowTablePicker] = useState(false);
  const [tableRowsInput, setTableRowsInput] = useState(1);
  const [tableColsInput, setTableColsInput] = useState(2);

  const editorRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selectedRef = useRef<BusinessNote | null>(null);
  const activeCellRef = useRef<HTMLTableCellElement | null>(null);
  const savedRangeRef = useRef<Range | null>(null);
  selectedRef.current = selected;

  // ── Load notes (Immediate local storage + silent cloud sync) ──────────────────

  useEffect(() => {
    const local = getLocalNotes(storageKey);
    setNotes(local);
    setLoading(false);

    if (user?.id) {
      (async () => {
        try {
          const { data, error } = await supabase
            .from('business_notes')
            .select('*')
            .eq('user_id', user.id)
            .order('is_pinned', { ascending: false })
            .order('updated_at', { ascending: false });
          if (error) return;

          const remoteList = (data || []) as BusinessNote[];
          const remoteIds = new Set(remoteList.map(n => n.id));
          const unsyncedLocal = local.filter(n => !remoteIds.has(n.id));

          if (unsyncedLocal.length > 0) {
            await supabase.from('business_notes').upsert(
              unsyncedLocal.map(n => ({
                id: n.id,
                user_id: user.id,
                title: n.title || '',
                content: n.content_html ? htmlToPlainText(n.content_html) : (n.content || ''),
                content_html: n.content_html || '',
                is_pinned: Boolean(n.is_pinned),
                color: n.color || 'default',
                tags: Array.isArray(n.tags) ? n.tags : [],
                created_at: n.created_at,
                updated_at: n.updated_at,
              }))
            );
          }

          const merged = [...remoteList, ...unsyncedLocal].sort((a, b) => {
            if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
            return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
          });
          setNotes(merged);
          saveLocalNotes(storageKey, merged);
        } catch {
          // If table not found or network error, silently fall back to local storage
        }
      })();
    }
  }, [user?.id, storageKey]);

  // ── Populate editor when selected note changes ───────────────────────────

  useEffect(() => {
    activeCellRef.current = null;
    setInTable(false);
    if (!selected) {
      if (editorRef.current) editorRef.current.innerHTML = '';
      if (titleRef.current) titleRef.current.value = '';
      return;
    }
    if (titleRef.current) titleRef.current.value = selected.title;
    if (editorRef.current) editorRef.current.innerHTML = selected.content_html || '';
  }, [selected?.id]);

  // ── Auto-save (debounced 600ms) ──────────────────────────────────────────

  const scheduleSave = useCallback(() => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    setSaveStatus('saving');
    saveTimer.current = setTimeout(() => { doSave(); }, 600);
  }, []);

  async function doSave() {
    const note = selectedRef.current;
    if (!note) return;
    const title = titleRef.current?.value ?? '';
    const content_html = editorRef.current?.innerHTML ?? '';
    const content = htmlToPlainText(content_html);
    const updated_at = new Date().toISOString();

    const updatedNote: BusinessNote = {
      ...note,
      title,
      content,
      content_html,
      updated_at
    };

    setNotes(prev => {
      const next = prev.map(n => n.id === note.id ? updatedNote : n);
      saveLocalNotes(storageKey, next);
      return next;
    });
    selectedRef.current = updatedNote;
    setSelected(s => s?.id === note.id ? updatedNote : s);
    setSaveStatus('saved');
    setTimeout(() => setSaveStatus('idle'), 1500);

    // Silent background sync to DB if available
    if (user?.id) {
      try {
        await supabase
          .from('business_notes')
          .upsert({
            id: note.id,
            user_id: user.id,
            title,
            content,
            content_html,
            is_pinned: note.is_pinned,
            updated_at
          });
      } catch {
        // Silently keep in local storage
      }
    }
  }

  // ── Create note (Instant 0-delay creation) ────────────────────────────────

  function createNote() {
    const newNote: BusinessNote = {
      id: generateNoteId(),
      user_id: user?.id || 'user',
      title: '',
      content: '',
      content_html: '',
      is_pinned: false,
      color: 'default',
      tags: [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    setNotes(prev => {
      const next = [newNote, ...prev];
      saveLocalNotes(storageKey, next);
      return next;
    });

    setSelected(newNote);
    setShowEditor(true);
    setSaveStatus('idle');

    setTimeout(() => {
      if (titleRef.current) {
        titleRef.current.focus();
      }
    }, 50);

    // Silent background sync
    if (user?.id) {
      Promise.resolve(
        supabase
          .from('business_notes')
          .insert({
            id: newNote.id,
            user_id: user.id,
            title: '',
            content: '',
            content_html: '',
            is_pinned: false,
            color: 'default',
            tags: []
          })
      ).catch(() => {});
    }
  }

  // ── Delete note ──────────────────────────────────────────────────────────

  function deleteNote(id: string) {
    setNotes(prev => {
      const next = prev.filter(n => n.id !== id);
      saveLocalNotes(storageKey, next);
      return next;
    });

    if (selected?.id === id) {
      setSelected(null);
      setShowEditor(false);
    }
    setDeleteConfirm(null);

    if (user?.id) {
      Promise.resolve(supabase.from('business_notes').delete().eq('id', id)).catch(() => {});
    }
  }

  // ── Pin toggle ───────────────────────────────────────────────────────────

  function togglePin(note: BusinessNote) {
    const is_pinned = !note.is_pinned;
    const updatedNote = { ...note, is_pinned };

    setNotes(prev => {
      const next = prev
        .map(n => n.id === note.id ? updatedNote : n)
        .sort((a, b) => {
          if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
          return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
        });
      saveLocalNotes(storageKey, next);
      return next;
    });

    if (selected?.id === note.id) setSelected(updatedNote);

    if (user?.id) {
      Promise.resolve(supabase.from('business_notes').update({ is_pinned }).eq('id', note.id)).catch(() => {});
    }
  }

  // ── Rich-text commands ───────────────────────────────────────────────────

  function exec(cmd: string, value?: string) {
    editorRef.current?.focus();
    document.execCommand(cmd, false, value);
    scheduleSave();
  }

  // ── Table editing helpers ────────────────────────────────────────────────

  function focusCell(cell: HTMLTableCellElement | null) {
    if (!cell) return;
    activeCellRef.current = cell;
    setInTable(true);
    const range = document.createRange();
    range.selectNodeContents(cell);
    range.collapse(false);
    const sel = window.getSelection();
    if (sel) {
      sel.removeAllRanges();
      sel.addRange(range);
    }
  }

  function syncActiveTableCell(target?: EventTarget | null) {
    const editor = editorRef.current;
    if (!editor) return;
    let node: Node | null = (target as Node) || null;
    if (!node || !editor.contains(node)) {
      node = window.getSelection()?.anchorNode || null;
    }
    const el = node?.nodeType === Node.ELEMENT_NODE ? (node as HTMLElement) : node?.parentElement;
    const cell = el?.closest('td, th') as HTMLTableCellElement | null;
    if (cell && editor.contains(cell)) {
      activeCellRef.current = cell;
      setInTable(true);
    } else {
      activeCellRef.current = null;
      setInTable(false);
    }
  }

  function getTargetTableContext(): {
    table: HTMLTableElement;
    row: HTMLTableRowElement;
    cell: HTMLTableCellElement;
    colIndex: number;
  } | null {
    const editor = editorRef.current;
    if (!editor) return null;
    let cell = activeCellRef.current;
    if (!cell || !editor.contains(cell)) {
      const tables = editor.querySelectorAll('table');
      const lastTable = tables[tables.length - 1] as HTMLTableElement | undefined;
      if (!lastTable || lastTable.rows.length === 0) return null;
      const lastRow = lastTable.rows[lastTable.rows.length - 1];
      cell = (lastRow.cells[lastRow.cells.length - 1] as HTMLTableCellElement) || null;
    }
    if (!cell) return null;
    const row = cell.closest('tr') as HTMLTableRowElement | null;
    const table = cell.closest('table') as HTMLTableElement | null;
    if (!row || !table) return null;
    return { table, row, cell, colIndex: cell.cellIndex };
  }

  function insertTable(cols = 1, rows = 1) {
    const editor = editorRef.current;
    if (!editor) return;
    const safeCols = Math.max(1, Math.min(20, Math.round(Number(cols) || 1)));
    const safeRows = Math.max(1, Math.min(50, Math.round(Number(rows) || 1)));

    const table = document.createElement('table');
    table.className = 'rova-note-table';
    let firstCell: HTMLTableCellElement | null = null;

    if (safeRows === 1) {
      const tbody = document.createElement('tbody');
      const tr = document.createElement('tr');
      for (let c = 0; c < safeCols; c++) {
        const td = document.createElement('td');
        td.innerHTML = '<br>';
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
      table.appendChild(tbody);
      firstCell = tr.cells[0] as HTMLTableCellElement;
    } else {
      const thead = document.createElement('thead');
      const headRow = document.createElement('tr');
      for (let c = 0; c < safeCols; c++) {
        const th = document.createElement('th');
        th.textContent = `Column ${c + 1}`;
        headRow.appendChild(th);
      }
      thead.appendChild(headRow);
      table.appendChild(thead);
      firstCell = headRow.cells[0] as HTMLTableCellElement;

      const tbody = document.createElement('tbody');
      for (let r = 0; r < safeRows - 1; r++) {
        const tr = document.createElement('tr');
        for (let c = 0; c < safeCols; c++) {
          const td = document.createElement('td');
          td.innerHTML = '<br>';
          tr.appendChild(td);
        }
        tbody.appendChild(tr);
      }
      table.appendChild(tbody);
    }

    const afterP = document.createElement('p');
    afterP.innerHTML = '<br>';

    editor.focus();
    const sel = window.getSelection();
    const range =
      savedRangeRef.current && editor.contains(savedRangeRef.current.commonAncestorContainer)
        ? savedRangeRef.current
        : sel && sel.rangeCount > 0 && editor.contains(sel.getRangeAt(0).commonAncestorContainer)
          ? sel.getRangeAt(0)
          : null;

    if (range) {
      range.deleteContents();
      range.insertNode(afterP);
      range.insertNode(table);
    } else {
      editor.appendChild(table);
      editor.appendChild(afterP);
    }

    savedRangeRef.current = null;
    setShowTablePicker(false);
    focusCell(firstCell);
    scheduleSave();
  }

  function toggleTablePicker() {
    const editor = editorRef.current;
    const sel = window.getSelection();
    if (!showTablePicker && editor && sel && sel.rangeCount > 0 && editor.contains(sel.getRangeAt(0).commonAncestorContainer)) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
    }
    setShowTablePicker(prev => !prev);
  }

  function addTableRow() {
    const ctx = getTargetTableContext();
    if (!ctx) {
      insertTable(1, 1);
      return;
    }
    const { table, row } = ctx;
    const colCount = Math.max(1, table.rows[0]?.cells.length || 3);
    const newRow = document.createElement('tr');
    for (let c = 0; c < colCount; c++) {
      const td = document.createElement('td');
      td.innerHTML = '<br>';
      newRow.appendChild(td);
    }

    const inHead = row.parentElement?.tagName === 'THEAD';
    if (inHead) {
      let tbody = table.tBodies[0];
      if (!tbody) {
        tbody = document.createElement('tbody');
        table.appendChild(tbody);
      }
      tbody.insertBefore(newRow, tbody.firstChild);
    } else {
      row.parentElement?.insertBefore(newRow, row.nextSibling);
    }

    focusCell(newRow.cells[0] as HTMLTableCellElement);
    scheduleSave();
  }

  function addTableColumn() {
    const ctx = getTargetTableContext();
    if (!ctx) {
      insertTable(1, 1);
      return;
    }
    const { table, row, colIndex } = ctx;
    let targetFocusCell: HTMLTableCellElement | null = null;
    const insertIdx = colIndex + 1;

    for (const tr of Array.from(table.rows)) {
      const isHeaderRow =
        tr.parentElement?.tagName === 'THEAD' ||
        (tr.rowIndex === 0 && tr.cells[0]?.tagName === 'TH');
      const newCell = document.createElement(isHeaderRow ? 'th' : 'td') as HTMLTableCellElement;
      if (isHeaderRow) {
        newCell.textContent = `Column ${tr.cells.length + 1}`;
      } else {
        newCell.innerHTML = '<br>';
      }
      const refCell = tr.cells[insertIdx] || null;
      tr.insertBefore(newCell, refCell);
      if (tr === row) targetFocusCell = newCell;
    }

    focusCell(targetFocusCell);
    scheduleSave();
  }

  function removeTableRow() {
    const ctx = getTargetTableContext();
    if (!ctx) return;
    const { table, row } = ctx;
    if (table.rows.length <= 1) {
      table.remove();
      activeCellRef.current = null;
      setInTable(false);
    } else {
      const nextRow = (row.nextElementSibling || row.previousElementSibling) as HTMLTableRowElement | null;
      row.remove();
      if (nextRow?.cells[0]) focusCell(nextRow.cells[0] as HTMLTableCellElement);
      else syncActiveTableCell();
    }
    scheduleSave();
  }

  function removeTableColumn() {
    const ctx = getTargetTableContext();
    if (!ctx) return;
    const { table, row, colIndex } = ctx;
    const colCount = table.rows[0]?.cells.length || 0;
    if (colCount <= 1) {
      table.remove();
      activeCellRef.current = null;
      setInTable(false);
    } else {
      for (const tr of Array.from(table.rows)) {
        tr.cells[colIndex]?.remove();
      }
      const nextCell = row.cells[Math.min(colIndex, row.cells.length - 1)] as HTMLTableCellElement | undefined;
      if (nextCell) focusCell(nextCell);
      else syncActiveTableCell();
    }
    scheduleSave();
  }

  function handleEditorKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key !== 'Tab') return;
    const ctx = getTargetTableContext();
    const active = activeCellRef.current;
    if (!ctx || !active || !ctx.table.contains(active)) return;

    e.preventDefault();
    const allCells = Array.from(ctx.table.querySelectorAll('th, td')) as HTMLTableCellElement[];
    const idx = allCells.indexOf(active);
    if (idx === -1) return;

    if (e.shiftKey) {
      if (idx > 0) focusCell(allCells[idx - 1]);
    } else if (idx + 1 < allCells.length) {
      focusCell(allCells[idx + 1]);
    } else {
      addTableRow();
    }
  }

  // ── Filtered notes ───────────────────────────────────────────────────────

  const filtered = notes.filter(n => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (n.title || '').toLowerCase().includes(q) || (n.content || '').toLowerCase().includes(q);
  });

  const pinned = filtered.filter(n => n.is_pinned);
  const unpinned = filtered.filter(n => !n.is_pinned);

  // ─── Shared styles ────────────────────────────────────────────────────────

  const panelStyle: React.CSSProperties = {
    background: 'var(--bg-card)',
    borderRadius: 12,
    border: '1px solid var(--bg-border)',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden'
  };

  // ─── Note card ─────────────────────────────────────────────────────────────

  function NoteCard({ note }: { note: BusinessNote }) {
    const isActive = selected?.id === note.id;
    return (
      <div
        onClick={() => { setSelected(note); setShowEditor(true); setSaveStatus('idle'); }}
        style={{
          padding: '12px 14px',
          borderRadius: 8,
          cursor: 'pointer',
          background: isActive ? 'var(--accent-primary)' : 'transparent',
          transition: 'background 0.15s',
          position: 'relative',
          marginBottom: 4
        }}
        onMouseEnter={e => { if (!isActive) (e.currentTarget as HTMLElement).style.background = 'var(--bg-elevated)'; }}
        onMouseLeave={e => { if (!isActive) (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{
              margin: 0, fontWeight: 600, fontSize: 14,
              color: isActive ? '#fff' : 'var(--text-primary)',
              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'
            }}>
              {note.title.trim() ? note.title : 'Untitled note'}
            </p>
            <p style={{
              margin: '4px 0 0', fontSize: 12,
              color: isActive ? 'rgba(255,255,255,0.75)' : 'var(--text-muted)',
              display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
              overflow: 'hidden', lineHeight: 1.4
            }}>
              {note.content.trim() ? note.content : 'No additional text'}
            </p>
            <p style={{
              margin: '6px 0 0', fontSize: 11,
              color: isActive ? 'rgba(255,255,255,0.6)' : 'var(--text-muted)'
            }}>
              {formatTimestamp(note.updated_at)}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 2, flexShrink: 0 }}>
            <button
              onClick={e => { e.stopPropagation(); togglePin(note); }}
              title={note.is_pinned ? 'Unpin' : 'Pin'}
              style={{
                width: 26, height: 26, border: 'none', borderRadius: 4,
                background: 'transparent', cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: note.is_pinned
                  ? (isActive ? '#fff' : 'var(--accent-primary)')
                  : (isActive ? 'rgba(255,255,255,0.6)' : 'var(--text-muted)')
              }}
            >
              <Pin size={13} fill={note.is_pinned ? 'currentColor' : 'none'} />
            </button>
            <button
              onClick={e => { e.stopPropagation(); setDeleteConfirm(note.id); }}
              title="Delete"
              style={{
                width: 26, height: 26, border: 'none', borderRadius: 4,
                background: 'transparent', cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: isActive ? 'rgba(255,255,255,0.6)' : 'var(--text-muted)'
              }}
            >
              <Trash2 size={13} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ─── List panel ────────────────────────────────────────────────────────────

  const ListPanel = (
    <div style={{ ...panelStyle, flex: isMobile ? 1 : '0 0 320px', minWidth: 0 }}>
      {/* Header */}
      <div style={{ padding: '16px 16px 12px', borderBottom: '1px solid var(--bg-border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>Notes Pad</h2>
          <button
            onClick={createNote}
            title="New note"
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '7px 14px', borderRadius: 8, border: 'none',
              background: 'var(--accent-primary)', color: '#fff',
              fontSize: 13, fontWeight: 600, cursor: 'pointer'
            }}
          >
            <Plus size={14} /> New Note
          </button>
        </div>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
          padding: '8px 10px', borderRadius: 8,
          background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)'
        }}>
          <Search size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
          <input
            type="text"
            placeholder="Search notes…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{
              flex: 1, border: 'none', background: 'transparent', outline: 'none',
              fontSize: 13, color: 'var(--text-primary)'
            }}
          />
        </div>
      </div>

      {/* Note list */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '10px 10px' }}>
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 32 }}>
            <Loader2 size={22} style={{ color: 'var(--text-muted)', animation: 'spin 1s linear infinite' }} />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState onNew={createNote} />
        ) : (
          <>
            {pinned.length > 0 && (
              <>
                <p style={{ margin: '4px 6px 6px', fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  Pinned
                </p>
                {pinned.map(n => <NoteCard key={n.id} note={n} />)}
                {unpinned.length > 0 && (
                  <p style={{ margin: '12px 6px 6px', fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                    All Notes
                  </p>
                )}
              </>
            )}
            {unpinned.map(n => <NoteCard key={n.id} note={n} />)}
          </>
        )}
      </div>
    </div>
  );

  // ─── Editor panel ───────────────────────────────────────────────────────────

  const EditorPanel = (
    <div style={{ ...panelStyle, flex: 1, minWidth: 0 }}>
      {selected ? (
        <>
          {/* Editor header */}
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '12px 16px', borderBottom: '1px solid var(--bg-border)', gap: 8, flexWrap: 'wrap'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1 }}>
              {isMobile && (
                <button
                  onClick={() => setShowEditor(false)}
                  style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex', padding: 4 }}
                >
                  <ChevronLeft size={18} />
                </button>
              )}
              {/* Formatting toolbar */}
              <div style={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
                <ToolBtn onClick={() => exec('bold')} title="Bold (Ctrl+B)"><Bold size={14} /></ToolBtn>
                <ToolBtn onClick={() => exec('italic')} title="Italic (Ctrl+I)"><Italic size={14} /></ToolBtn>
                <div style={{ width: 1, background: 'var(--bg-border)', margin: '4px 2px', alignSelf: 'stretch' }} />
                <ToolBtn onClick={() => exec('formatBlock', 'h1')} title="Heading 1"><Heading1 size={14} /></ToolBtn>
                <ToolBtn onClick={() => exec('formatBlock', 'h2')} title="Heading 2"><Heading2 size={14} /></ToolBtn>
                <div style={{ width: 1, background: 'var(--bg-border)', margin: '4px 2px', alignSelf: 'stretch' }} />
                <ToolBtn onClick={() => exec('insertUnorderedList')} title="Bullet list"><List size={14} /></ToolBtn>
                <ToolBtn onClick={() => exec('insertOrderedList')} title="Numbered list"><ListOrdered size={14} /></ToolBtn>
                <div style={{ width: 1, background: 'var(--bg-border)', margin: '4px 2px', alignSelf: 'stretch' }} />
                <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
                  <ToolBtn onClick={toggleTablePicker} title="Insert table (choose rows & columns)" active={showTablePicker}><Table2 size={14} /></ToolBtn>
                  {showTablePicker && (
                    <div
                      onMouseDown={e => e.stopPropagation()}
                      style={{
                        position: 'absolute', top: 'calc(100% + 6px)', left: 0, zIndex: 40,
                        background: 'var(--bg-card)', border: '1px solid var(--bg-border)',
                        borderRadius: 10, padding: 12, width: 236,
                        boxShadow: '0 10px 28px rgba(0,0,0,0.22)'
                      }}
                    >
                      <p style={{ margin: '0 0 8px', fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>
                        Insert Table
                      </p>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 10 }}>
                        {[
                          [1, 1, '1×1'],
                          [1, 2, '1 row × 2 col'],
                          [1, 3, '1 row × 3 col'],
                          [2, 1, '2 row × 1 col'],
                          [3, 1, '3 row × 1 col'],
                          [2, 2, '2×2'],
                        ].map(([r, c, label]) => (
                          <button
                            key={String(label)}
                            type="button"
                            onMouseDown={e => { e.preventDefault(); insertTable(Number(c), Number(r)); }}
                            style={{
                              padding: '4px 7px', borderRadius: 6,
                              border: '1px solid var(--bg-border)', background: 'var(--bg-elevated)',
                              color: 'var(--text-primary)', fontSize: 11, fontWeight: 600, cursor: 'pointer'
                            }}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}>
                        <label style={{ flex: 1, fontSize: 11, color: 'var(--text-muted)' }}>
                          Rows
                          <input
                            type="number"
                            min={1}
                            max={50}
                            value={tableRowsInput}
                            onChange={e => setTableRowsInput(Math.max(1, Number(e.target.value) || 1))}
                            style={{
                              width: '100%', marginTop: 3, padding: '5px 7px', borderRadius: 6,
                              border: '1px solid var(--bg-border)', background: 'var(--bg-elevated)',
                              color: 'var(--text-primary)', fontSize: 12, boxSizing: 'border-box'
                            }}
                          />
                        </label>
                        <label style={{ flex: 1, fontSize: 11, color: 'var(--text-muted)' }}>
                          Columns
                          <input
                            type="number"
                            min={1}
                            max={20}
                            value={tableColsInput}
                            onChange={e => setTableColsInput(Math.max(1, Number(e.target.value) || 1))}
                            style={{
                              width: '100%', marginTop: 3, padding: '5px 7px', borderRadius: 6,
                              border: '1px solid var(--bg-border)', background: 'var(--bg-elevated)',
                              color: 'var(--text-primary)', fontSize: 12, boxSizing: 'border-box'
                            }}
                          />
                        </label>
                      </div>
                      <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                        <button
                          type="button"
                          onClick={() => setShowTablePicker(false)}
                          style={{
                            padding: '5px 10px', borderRadius: 6, border: '1px solid var(--bg-border)',
                            background: 'transparent', color: 'var(--text-muted)', fontSize: 12, cursor: 'pointer'
                          }}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => insertTable(tableColsInput, tableRowsInput)}
                          style={{
                            padding: '5px 12px', borderRadius: 6, border: 'none',
                            background: 'var(--accent-primary)', color: '#fff',
                            fontSize: 12, fontWeight: 600, cursor: 'pointer'
                          }}
                        >
                          Create
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                <button
                  onMouseDown={e => { e.preventDefault(); addTableRow(); }}
                  title="Add table row"
                  style={{
                    height: 28, padding: '0 8px', borderRadius: 6,
                    border: '1px solid var(--bg-border)', background: 'var(--bg-elevated)',
                    color: 'var(--text-primary)', fontSize: 11, fontWeight: 600, cursor: 'pointer'
                  }}
                >
                  + Row
                </button>
                <button
                  onMouseDown={e => { e.preventDefault(); addTableColumn(); }}
                  title="Add table column"
                  style={{
                    height: 28, padding: '0 8px', borderRadius: 6,
                    border: '1px solid var(--bg-border)', background: 'var(--bg-elevated)',
                    color: 'var(--text-primary)', fontSize: 11, fontWeight: 600, cursor: 'pointer'
                  }}
                >
                  + Col
                </button>
                {inTable && (
                  <>
                    <button
                      onMouseDown={e => { e.preventDefault(); removeTableRow(); }}
                      title="Delete current row"
                      style={{
                        height: 28, padding: '0 8px', borderRadius: 6,
                        border: '1px solid var(--bg-border)', background: 'transparent',
                        color: 'var(--text-muted)', fontSize: 11, fontWeight: 600, cursor: 'pointer'
                      }}
                    >
                      − Row
                    </button>
                    <button
                      onMouseDown={e => { e.preventDefault(); removeTableColumn(); }}
                      title="Delete current column"
                      style={{
                        height: 28, padding: '0 8px', borderRadius: 6,
                        border: '1px solid var(--bg-border)', background: 'transparent',
                        color: 'var(--text-muted)', fontSize: 11, fontWeight: 600, cursor: 'pointer'
                      }}
                    >
                      − Col
                    </button>
                  </>
                )}
              </div>
            </div>
            {/* Save status */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
              {saveStatus === 'saving' && (
                <><Loader2 size={13} style={{ color: 'var(--text-muted)', animation: 'spin 1s linear infinite' }} />
                <span style={{ color: 'var(--text-muted)' }}>Saving…</span></>
              )}
              {saveStatus === 'saved' && (
                <><CheckCircle size={13} style={{ color: 'var(--success, #10b981)' }} />
                <span style={{ color: 'var(--success, #10b981)' }}>Saved</span></>
              )}
              {saveStatus === 'error' && (
                <><AlertCircle size={13} style={{ color: 'var(--error, #ef4444)' }} />
                <span style={{ color: 'var(--error, #ef4444)' }}>Error saving</span></>
              )}
            </div>
          </div>

          {/* Title input */}
          <input
            ref={titleRef}
            type="text"
            placeholder="Note title…"
            defaultValue={selected.title}
            onChange={scheduleSave}
            style={{
              width: '100%', border: 'none', borderBottom: '1px solid var(--bg-border)',
              background: 'transparent', outline: 'none', padding: '14px 20px',
              fontSize: 20, fontWeight: 700, color: 'var(--text-primary)',
              boxSizing: 'border-box'
            }}
          />

          {/* Rich text editor */}
          <div
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            onInput={scheduleSave}
            onClick={e => syncActiveTableCell(e.target)}
            onKeyUp={e => syncActiveTableCell(e.target)}
            onMouseUp={e => syncActiveTableCell(e.target)}
            onFocus={e => syncActiveTableCell(e.target)}
            onKeyDown={handleEditorKeyDown}
            style={{
              flex: 1, padding: '16px 20px', outline: 'none', overflowY: 'auto',
              color: 'var(--text-primary)', fontSize: 15, lineHeight: 1.7,
              minHeight: 300
            }}
            data-placeholder="Start typing your note here…"
          />

          {/* Created timestamp */}
          <div style={{
            padding: '8px 20px', borderTop: '1px solid var(--bg-border)',
            fontSize: 11, color: 'var(--text-muted)'
          }}>
            Created {format(new Date(selected.created_at), "d MMM yyyy 'at' HH:mm")}
          </div>
        </>
      ) : (
        <div style={{
          flex: 1, display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center', gap: 12, opacity: 0.6
        }}>
          <NotebookPen size={40} style={{ color: 'var(--text-muted)' }} />
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 14 }}>
            Select a note or click "New Note" to start writing
          </p>
        </div>
      )}
    </div>
  );

  // ─── Delete confirm modal ───────────────────────────────────────────────────

  const DeleteModal = deleteConfirm && (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000
    }}>
      <div style={{
        background: 'var(--bg-card)', borderRadius: 12, padding: 28,
        maxWidth: 360, width: '90%', border: '1px solid var(--bg-border)'
      }}>
        <h3 style={{ margin: '0 0 8px', fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>
          Delete note?
        </h3>
        <p style={{ margin: '0 0 20px', color: 'var(--text-muted)', fontSize: 14 }}>
          This action cannot be undone.
        </p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <button
            onClick={() => setDeleteConfirm(null)}
            style={{
              padding: '8px 16px', borderRadius: 8, border: '1px solid var(--bg-border)',
              background: 'transparent', color: 'var(--text-primary)', cursor: 'pointer', fontSize: 14
            }}
          >
            Cancel
          </button>
          <button
            onClick={() => deleteNote(deleteConfirm)}
            style={{
              padding: '8px 16px', borderRadius: 8, border: 'none',
              background: 'var(--error, #ef4444)', color: '#fff', cursor: 'pointer', fontSize: 14, fontWeight: 600
            }}
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <>
      <style>{`
        [contenteditable]:empty:before {
          content: attr(data-placeholder);
          color: var(--text-muted);
          pointer-events: none;
        }
        [contenteditable] h1 { font-size: 1.5em; margin: 0.5em 0; }
        [contenteditable] h2 { font-size: 1.25em; margin: 0.5em 0; }
        [contenteditable] ul, [contenteditable] ol { padding-left: 1.5em; margin: 0.4em 0; }
        [contenteditable] li { margin: 0.2em 0; }
        [contenteditable] table {
          width: 100%;
          border-collapse: collapse;
          margin: 0.85em 0;
          font-size: 14px;
          table-layout: auto;
        }
        [contenteditable] th,
        [contenteditable] td {
          border: 1px solid var(--bg-border);
          padding: 8px 12px;
          min-width: 80px;
          vertical-align: top;
          text-align: left;
        }
        [contenteditable] th {
          background: var(--bg-elevated);
          font-weight: 600;
        }
        [contenteditable] th:focus,
        [contenteditable] td:focus {
          outline: 2px solid var(--accent-primary);
          outline-offset: -2px;
        }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>

      <div style={{
        display: 'flex', flexDirection: 'column',
        height: '100%', padding: '20px', gap: 16, boxSizing: 'border-box',
        maxWidth: 1300, margin: '0 auto', width: '100%'
      }}>
        {/* Page title */}
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: 'var(--text-primary)' }}>
            Notes Pad
          </h1>
          <p style={{ margin: '4px 0 0', color: 'var(--text-muted)', fontSize: 14 }}>
            Capture and organise your business notes, thoughts, and ideas.
          </p>
        </div>

        {/* Two-panel layout */}
        <div style={{ display: 'flex', gap: 16, flex: 1, minHeight: 0 }}>
          {isMobile ? (
            showEditor ? EditorPanel : ListPanel
          ) : (
            <>{ListPanel}{EditorPanel}</>
          )}
        </div>
      </div>

      {DeleteModal}
    </>
  );
}
