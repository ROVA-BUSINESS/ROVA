import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  MessageSquare,
  Mic,
  NotebookPen,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useMobile } from '../../hooks/useMobile';
import { AudioRecorder, transcribeAudioBlob } from '../../lib/aiMediaService';
import { classifyTransaction } from '../../lib/deepseekClient';
import { formatCurrency } from '../../lib/format';
import { enqueueOfflineTransaction, isNetworkError } from '../../lib/offlineQueue';
import {
  fetchCachedAccounts,
  fetchCachedCategories,
  invalidateOnTransactionMutation,
  makeCacheScope,
} from '../../lib/queryClient';
import {
  getAccountingLockDate,
  getLockErrorMessage,
  isDateLocked,
} from '../../lib/smeAccountingService';
import { supabase, type Account, type BusinessNote, type Category } from '../../lib/supabase';
import {
  parseVoiceTranscriptToDrafts,
  type ParsedVoiceDraft,
} from '../../lib/voiceTranscriptParser';
import Button from '../ui/Button';
import Card from '../ui/Card';

interface DraftFormRow extends ParsedVoiceDraft {
  category_id: string;
  account_id: string;
}

interface SavedSessionItem {
  id: string;
  description: string;
  amount: number;
  type: 'income' | 'expense';
  offlineQueued: boolean;
  savedAt: string;
}

interface VoiceDictationStudioProps {
  onSendToChat?: (text: string) => void;
}

const SAMPLE_PROMPTS = [
  'Sold 3 bags of rice for 195,000 transfer, then paid 12k cash for generator fuel',
  'Customer paid 85,000 bank transfer for shop items today',
  'Spent 18,500 on dispatch rider and 6k for nylon bags cash',
];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function VoiceDictationStudio({ onSendToChat }: VoiceDictationStudioProps) {
  const { user, isStaff, staffData, isAdmin, can } = useAuth();
  const isMobile = useMobile();
  const effectiveUserId = isStaff && staffData ? staffData.owner_id : user?.id;
  const canCreateTx = isAdmin || can('transactions.create');

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  // Speech recognition / audio recorder state
  const [speechLang, setSpeechLang] = useState<'en-NG' | 'en-GB' | 'en-US'>('en-NG');
  const [speechSupported, setSpeechSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isAudioRecording, setIsAudioRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [audioDuration, setAudioDuration] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);

  const [transcript, setTranscript] = useState('');
  const [interimText, setInterimText] = useState('');
  const [drafts, setDrafts] = useState<DraftFormRow[]>([]);
  const [savedItems, setSavedItems] = useState<SavedSessionItem[]>([]);

  const [refiningAi, setRefiningAi] = useState(false);
  const [savingTx, setSavingTx] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [statusNotice, setStatusNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const recognitionRef = useRef<any>(null);
  const isListeningRef = useRef(false);
  const baseTranscriptRef = useRef('');
  const sessionFinalRef = useRef('');
  const audioRecorderRef = useRef<AudioRecorder | null>(null);

  useEffect(() => {
    if (!effectiveUserId) return;
    const scope = makeCacheScope(effectiveUserId, user?.id, isStaff);
    Promise.all([fetchCachedAccounts(scope), fetchCachedCategories(scope)]).then(([accs, cats]) => {
      setAccounts(accs);
      setCategories(cats);
    });
  }, [effectiveUserId, user?.id, isStaff]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setSpeechSupported(false);
      return;
    }

    setSpeechSupported(true);
    const rec = new SpeechRec();
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.lang = speechLang;

    rec.onresult = (event: any) => {
      let finals = '';
      let interims = '';
      for (let i = 0; i < event.results.length; ++i) {
        const piece = event.results[i][0]?.transcript || '';
        if (event.results[i].isFinal) {
          finals += piece;
        } else {
          interims += piece;
        }
      }
      sessionFinalRef.current = finals.trim();
      const combined = [baseTranscriptRef.current, finals.trim()].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
      setTranscript(combined);
      setInterimText(interims.trim());
    };

    rec.onerror = (ev: any) => {
      if (ev?.error === 'not-allowed' || ev?.error === 'service-not-allowed') {
        isListeningRef.current = false;
        setIsListening(false);
        setInterimText('');
        setStatusNotice({
          kind: 'error',
          text: 'Microphone permission was blocked. Allow microphone access in browser settings and tap Speak again.',
        });
      } else if (ev?.error && ev.error !== 'no-speech' && ev.error !== 'aborted') {
        setStatusNotice({
          kind: 'error',
          text: `Voice recognition paused (${ev.error}). Tap the mic button to resume.`,
        });
      }
    };

    rec.onend = () => {
      if (sessionFinalRef.current) {
        baseTranscriptRef.current = [baseTranscriptRef.current, sessionFinalRef.current]
          .filter(Boolean)
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();
        sessionFinalRef.current = '';
        setTranscript(baseTranscriptRef.current);
      }
      setInterimText('');
      if (isListeningRef.current) {
        try {
          rec.start();
        } catch {
          isListeningRef.current = false;
          setIsListening(false);
        }
      } else {
        setIsListening(false);
      }
    };

    recognitionRef.current = rec;
    return () => {
      isListeningRef.current = false;
      try {
        rec.stop();
      } catch {}
    };
  }, [speechLang]);

  function matchCategoryId(categoryName: string, type: 'income' | 'expense'): string {
    const target = (categoryName || '').trim().toLowerCase();
    const typedCats = categories.filter((c) => c.type === type);
    if (target) {
      const exact = typedCats.find((c) => c.name.toLowerCase() === target);
      if (exact) return exact.id;
      const partial = typedCats.find(
        (c) => c.name.toLowerCase().includes(target) || target.includes(c.name.toLowerCase())
      );
      if (partial) return partial.id;
    }
    const fallback = typedCats.find((c) =>
      type === 'income' ? /sales|revenue/i.test(c.name) : /misc|general|other/i.test(c.name)
    );
    return fallback?.id || typedCats[0]?.id || '';
  }

  function matchAccountId(paymentMethod: 'cash' | 'transfer'): string {
    if (accounts.length === 0) return '';
    if (paymentMethod === 'cash') {
      const cashAcc = accounts.find((a) => /cash/i.test(a.name) || a.type === 'cash');
      if (cashAcc) return cashAcc.id;
    } else {
      const bankAcc = accounts.find((a) => !/cash/i.test(a.name) && a.type !== 'cash');
      if (bankAcc) return bankAcc.id;
    }
    return accounts[0]?.id || '';
  }

  function extractDraftsFromText(sourceText: string, runAiRefinement = true) {
    const parsed = parseVoiceTranscriptToDrafts(sourceText);
    const enriched: DraftFormRow[] = parsed.map((d) => ({
      ...d,
      category_id: matchCategoryId(d.suggestedCategory, d.type),
      account_id: matchAccountId(d.paymentMethod),
    }));
    setDrafts(enriched);

    if (runAiRefinement && effectiveUserId && enriched.length > 0 && navigator.onLine) {
      void refineDraftsWithAi(enriched, effectiveUserId);
    }
  }

  async function refineDraftsWithAi(rows: DraftFormRow[], uid: string) {
    setRefiningAi(true);
    try {
      const updated = await Promise.all(
        rows.map(async (row) => {
          try {
            const res = await classifyTransaction(
              { description: row.description, amount: row.amount || undefined, type: row.type },
              uid,
              'preview'
            );
            if (res && res.category && (res.confidence ?? 0) >= 0.65) {
              const aiType: 'income' | 'expense' = res.type === 'income' ? 'income' : 'expense';
              const matchedId = matchCategoryId(res.category, aiType);
              return {
                ...row,
                type: aiType,
                suggestedCategory: res.category,
                category_id: matchedId || row.category_id,
              };
            }
          } catch {
            // keep instant local classification silently
          }
          return row;
        })
      );
      setDrafts(updated);
    } finally {
      setRefiningAi(false);
    }
  }

  async function toggleMicDictation() {
    setStatusNotice(null);

    if (speechSupported && recognitionRef.current) {
      if (isListening) {
        isListeningRef.current = false;
        try {
          recognitionRef.current.stop();
        } catch {}
        setIsListening(false);
        setInterimText('');
        const finalCombined = [transcript, interimText].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
        baseTranscriptRef.current = finalCombined;
        setTranscript(finalCombined);
        if (finalCombined) extractDraftsFromText(finalCombined, true);
        return;
      }

      baseTranscriptRef.current = transcript.trim();
      sessionFinalRef.current = '';
      recognitionRef.current.lang = speechLang;
      isListeningRef.current = true;
      try {
        recognitionRef.current.start();
        setIsListening(true);
      } catch (err: any) {
        isListeningRef.current = false;
        setIsListening(false);
        setStatusNotice({
          kind: 'error',
          text: err?.message || 'Could not start speech dictation. Check microphone permissions.',
        });
      }
      return;
    }

    if (isAudioRecording && audioRecorderRef.current) {
      setIsAudioRecording(false);
      setIsTranscribing(true);
      try {
        const res = await audioRecorderRef.current.stop();
        const stt = await transcribeAudioBlob(res.blob, 'voice-dictation.webm', transcript);
        if (stt.text) {
          const next = [transcript.trim(), stt.text].filter(Boolean).join(' ').trim();
          setTranscript(next);
          extractDraftsFromText(next, true);
        } else {
          setStatusNotice({
            kind: 'error',
            text: 'No speech detected in the recording. Please try speaking closer to the mic or type directly.',
          });
        }
      } catch (err: any) {
        setStatusNotice({
          kind: 'error',
          text: err?.message || 'Audio transcription failed.',
        });
      } finally {
        setIsTranscribing(false);
        setAudioDuration(0);
        setAudioLevel(0);
      }
      return;
    }

    try {
      const rec = new AudioRecorder();
      audioRecorderRef.current = rec;
      await rec.start(
        (sec) => setAudioDuration(sec),
        (lvl) => setAudioLevel(lvl)
      );
      setIsAudioRecording(true);
    } catch (err: any) {
      setStatusNotice({
        kind: 'error',
        text: err?.message || 'Microphone access failed.',
      });
    }
  }

  function handleResetAll() {
    isListeningRef.current = false;
    try {
      recognitionRef.current?.stop();
    } catch {}
    if (isAudioRecording) {
      audioRecorderRef.current?.cancel();
    }
    setIsListening(false);
    setIsAudioRecording(false);
    setInterimText('');
    baseTranscriptRef.current = '';
    sessionFinalRef.current = '';
    setTranscript('');
    setDrafts([]);
    setStatusNotice(null);
  }

  function updateDraft(id: string, patch: Partial<DraftFormRow>) {
    setDrafts((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        const next = { ...row, ...patch };
        if (patch.type && patch.type !== row.type) {
          next.category_id = matchCategoryId('', patch.type);
        }
        if (patch.paymentMethod && patch.paymentMethod !== row.paymentMethod) {
          next.account_id = matchAccountId(patch.paymentMethod);
        }
        return next;
      })
    );
  }

  function removeDraft(id: string) {
    setDrafts((prev) => prev.filter((d) => d.id !== id));
  }

  function addBlankDraft() {
    const today = new Date().toISOString().split('T')[0];
    setDrafts((prev) => [
      ...prev,
      {
        id: `manual_${Date.now()}`,
        rawSegment: '',
        type: 'expense',
        amount: 0,
        description: '',
        suggestedCategory: 'Miscellaneous Expense',
        paymentMethod: 'cash',
        date: today,
        category_id: matchCategoryId('Miscellaneous Expense', 'expense'),
        account_id: matchAccountId('cash'),
      },
    ]);
  }

  async function resolveCategoryUuid(categoryIdOrVirtual: string, type: 'income' | 'expense'): Promise<string | null> {
    if (!categoryIdOrVirtual) return null;
    if (UUID_RE.test(categoryIdOrVirtual)) return categoryIdOrVirtual;
    const selectedCat = categories.find((c) => c.id === categoryIdOrVirtual);
    if (!selectedCat || !effectiveUserId) return null;
    const realMatch = categories.find(
      (c) => UUID_RE.test(c.id) && c.name.toLowerCase() === selectedCat.name.toLowerCase() && c.type === type
    );
    if (realMatch) return realMatch.id;
    const { data } = await supabase
      .from('categories')
      .select('id')
      .or(`user_id.eq.${effectiveUserId},is_system.eq.true`)
      .ilike('name', selectedCat.name)
      .limit(1)
      .maybeSingle();
    return data?.id || null;
  }

  async function handleSaveAllTransactions() {
    if (!effectiveUserId || !canCreateTx) {
      setStatusNotice({ kind: 'error', text: 'Your account does not have permission to create transactions.' });
      return;
    }
    const validRows = drafts.filter((d) => Number(d.amount) > 0 && d.description.trim().length > 0);
    if (validRows.length === 0) {
      setStatusNotice({
        kind: 'error',
        text: 'Add a valid description and Naira amount greater than 0 before saving.',
      });
      return;
    }

    setSavingTx(true);
    setStatusNotice(null);

    const lockDate = await getAccountingLockDate(effectiveUserId);
    for (const row of validRows) {
      if (isDateLocked(row.date, lockDate)) {
        setSavingTx(false);
        setStatusNotice({ kind: 'error', text: getLockErrorMessage(row.date, lockDate!) });
        return;
      }
    }

    const actorText = isStaff ? `Staff (${user?.email || user?.id || 'member'})` : 'Admin';
    let onlineCount = 0;
    let offlineCount = 0;
    const newlySaved: SavedSessionItem[] = [];

    for (const row of validRows) {
      const resolvedCatId = await resolveCategoryUuid(row.category_id, row.type);
      const validAccId = row.account_id && UUID_RE.test(row.account_id) ? row.account_id : null;
      const payload: Record<string, any> = {
        user_id: effectiveUserId,
        description: row.description.trim(),
        amount: Number(row.amount),
        type: row.type,
        date: row.date || new Date().toISOString().split('T')[0],
        category_id: resolvedCatId,
        account_id: validAccId,
        classification_type: 'ordinary',
        notes: `[Method: ${row.paymentMethod.toUpperCase()}] | [Source: VOICE_DICTATION] | Performed by: ${actorText}`,
      };

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const queued = enqueueOfflineTransaction(effectiveUserId, user?.id || effectiveUserId, payload);
        offlineCount++;
        newlySaved.push({
          id: queued.offlineId,
          description: payload.description,
          amount: payload.amount,
          type: row.type,
          offlineQueued: true,
          savedAt: new Date().toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' }),
        });
        continue;
      }

      let txData: any = null;
      let err: any = null;
      try {
        const res = await supabase.from('transactions').insert(payload).select('id');
        txData = res.data;
        err = res.error;
      } catch (e: any) {
        err = e;
      }

      if (err && (err.code === '42703' || err.code === 'PGRST204' || /classification_type/i.test(err.message || ''))) {
        const { classification_type: _omit, ...withoutClass } = payload;
        const retry = await supabase.from('transactions').insert(withoutClass).select('id');
        txData = retry.data;
        err = retry.error;
      }

      if (err && isNetworkError(err)) {
        const queued = enqueueOfflineTransaction(effectiveUserId, user?.id || effectiveUserId, payload);
        offlineCount++;
        newlySaved.push({
          id: queued.offlineId,
          description: payload.description,
          amount: payload.amount,
          type: row.type,
          offlineQueued: true,
          savedAt: new Date().toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' }),
        });
        continue;
      }

      if (err) {
        setSavingTx(false);
        setStatusNotice({ kind: 'error', text: err.message || 'Failed to save voice transaction.' });
        return;
      }

      onlineCount++;
      const insertedId = txData?.[0]?.id || `tx_${Date.now()}`;
      newlySaved.push({
        id: insertedId,
        description: payload.description,
        amount: payload.amount,
        type: row.type,
        offlineQueued: false,
        savedAt: new Date().toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' }),
      });

      try {
        await supabase.from('activity_logs').insert({
          owner_id: effectiveUserId,
          user_id: user?.id || effectiveUserId,
          action: 'created',
          entity_type: 'transaction',
          entity_id: insertedId,
          entity_label: `${payload.description} — ₦${payload.amount.toLocaleString()} (Voice Dictation)`,
          metadata: { amount: payload.amount, type: row.type, source: 'ai_assistant_voice_dictation' },
        });
      } catch {
        // non-fatal
      }
    }

    if (onlineCount > 0) {
      invalidateOnTransactionMutation(effectiveUserId);
    }

    setSavedItems((prev) => [...newlySaved, ...prev]);
    setDrafts([]);
    setTranscript('');
    baseTranscriptRef.current = '';
    setSavingTx(false);

    const parts: string[] = [];
    if (onlineCount > 0) parts.push(`${onlineCount} saved to ledger`);
    if (offlineCount > 0) parts.push(`${offlineCount} queued offline for automatic sync`);
    setStatusNotice({
      kind: 'success',
      text: `Voice transactions recorded: ${parts.join(', ')}.`,
    });
  }

  async function handleSaveAsNote() {
    const clean = transcript.trim();
    if (!clean || !user?.id) return;
    setSavingNote(true);
    setStatusNotice(null);

    const now = new Date().toISOString();
    const id =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `note_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const noteObj: BusinessNote = {
      id,
      user_id: user.id,
      title: `Voice Note · ${new Date().toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}`,
      content: clean,
      content_html: `<p>${clean.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>`,
      is_pinned: false,
      color: '#6d28d9',
      tags: ['voice'],
      created_at: now,
      updated_at: now,
    };

    try {
      const storageKey = `rova_notes_v1_${user.id}`;
      const raw = localStorage.getItem(storageKey);
      const list = raw ? JSON.parse(raw) : [];
      localStorage.setItem(storageKey, JSON.stringify([noteObj, ...(Array.isArray(list) ? list : [])]));
    } catch {
      // ignore
    }

    try {
      await supabase.from('business_notes').upsert(noteObj, { onConflict: 'id' });
    } catch {
      // NotesPad reads local fallback safely even offline
    }

    setSavingNote(false);
    setStatusNotice({
      kind: 'success',
      text: 'Saved dictated text to your Notes Pad (/app/notes).',
    });
  }

  const activeTotal = useMemo(() => {
    const inSum = drafts.filter((d) => d.type === 'income').reduce((s, d) => s + (Number(d.amount) || 0), 0);
    const outSum = drafts.filter((d) => d.type === 'expense').reduce((s, d) => s + (Number(d.amount) || 0), 0);
    return { inSum, outSum };
  }, [drafts]);

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '8px 10px',
    borderRadius: 8,
    border: '1px solid var(--bg-border)',
    background: 'var(--bg-surface)',
    color: 'var(--text-primary)',
    fontSize: 13,
    boxSizing: 'border-box',
  };

  return (
    <div style={{ padding: isMobile ? 16 : 24, maxWidth: 920, margin: '0 auto', animation: 'fadeIn 0.25s ease' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--accent-light)', marginBottom: 4 }}>
            <Mic size={13} /> Hands-Free Dictation Recorder
          </div>
          <h2 style={{ fontSize: 21, fontWeight: 800, margin: 0 }}>Speak to Record Transactions</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13, margin: '4px 0 0' }}>
            Dictate sales, expenses, or business notes instead of typing — ROVA extracts structured entries ready to save.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <label style={{ fontSize: 12, color: 'var(--text-muted)' }} htmlFor="assistant-voice-lang">
            Accent:
          </label>
          <select
            id="assistant-voice-lang"
            value={speechLang}
            onChange={(e) => setSpeechLang(e.target.value as 'en-NG' | 'en-GB' | 'en-US')}
            style={{ ...inputStyle, width: 'auto', padding: '6px 10px', fontSize: 12.5 }}
          >
            <option value="en-NG">English (Nigeria)</option>
            <option value="en-GB">English (UK)</option>
            <option value="en-US">English (US)</option>
          </select>
        </div>
      </div>

      {/* Main Recorder Card */}
      <Card style={{ padding: isMobile ? 16 : 22, marginBottom: 18 }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, textAlign: 'center', paddingBottom: 18, borderBottom: '1px solid var(--bg-border)' }}>
          <button
            type="button"
            onClick={toggleMicDictation}
            disabled={isTranscribing}
            aria-label={isListening || isAudioRecording ? 'Stop dictation' : 'Start voice dictation'}
            style={{
              width: 82,
              height: 82,
              borderRadius: '50%',
              border: 'none',
              cursor: isTranscribing ? 'wait' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background:
                isListening || isAudioRecording
                  ? 'linear-gradient(135deg, #ef4444, #dc2626)'
                  : 'linear-gradient(135deg, var(--accent-primary), #7c3aed)',
              color: '#ffffff',
              boxShadow:
                isListening || isAudioRecording
                  ? '0 0 0 8px rgba(239,68,68,0.18)'
                  : '0 8px 24px rgba(102,45,145,0.28)',
              transition: 'all 0.2s ease',
            }}
          >
            {isListening || isAudioRecording ? <Square size={28} fill="currentColor" /> : <Mic size={32} />}
          </button>

          <div>
            <div style={{ fontSize: 15.5, fontWeight: 700, color: 'var(--text-primary)' }}>
              {isListening
                ? 'Listening — speak your transactions now…'
                : isAudioRecording
                ? `Recording audio (${audioDuration}s) — tap to transcribe…`
                : isTranscribing
                ? 'Transcribing voice recording…'
                : 'Tap microphone to start speaking'}
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 4 }}>
              {speechSupported
                ? 'Live speech-to-text active. Tap again anytime to stop & extract entries.'
                : 'Using audio capture mode (speech recognition unavailable in this browser).'}
            </div>
            {isAudioRecording && (
              <div style={{ width: 220, height: 6, borderRadius: 99, background: 'var(--bg-border)', margin: '8px auto 0', overflow: 'hidden' }}>
                <div style={{ width: `${Math.max(8, audioLevel)}%`, height: '100%', background: '#ef4444', transition: 'width 0.1s ease' }} />
              </div>
            )}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 6, maxWidth: 760 }}>
            {SAMPLE_PROMPTS.map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => {
                  baseTranscriptRef.current = sample;
                  setTranscript(sample);
                  extractDraftsFromText(sample, true);
                }}
                style={{
                  fontSize: 11.5,
                  padding: '5px 10px',
                  borderRadius: 999,
                  border: '1px solid var(--bg-border)',
                  background: 'var(--bg-elevated)',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                }}
              >
                <Volume2 size={11} style={{ marginRight: 5, verticalAlign: 'middle' }} />
                Try: “{sample.length > 52 ? `${sample.slice(0, 52)}…` : sample}”
              </button>
            ))}
          </div>
        </div>

        {/* Editable Dictation Box */}
        <div style={{ marginTop: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, flexWrap: 'wrap', gap: 8 }}>
            <label htmlFor="dictated-transcript-box" style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>
              Dictated Text Transcript
            </label>
            {interimText && (
              <span style={{ fontSize: 12, color: 'var(--accent-light)', fontStyle: 'italic' }}>
                Hearing: “{interimText}”
              </span>
            )}
          </div>
          <textarea
            id="dictated-transcript-box"
            rows={4}
            value={[transcript, interimText].filter(Boolean).join(' ')}
            onChange={(e) => {
              const val = e.target.value;
              baseTranscriptRef.current = val;
              setInterimText('');
              setTranscript(val);
            }}
            placeholder='Dictated words appear here live… e.g. "Sold 4 cartons of noodles for 32,000 cash and paid 3k for dispatch"'
            style={{
              ...inputStyle,
              resize: 'vertical',
              fontSize: 14,
              lineHeight: 1.55,
              padding: 12,
            }}
          />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Button
                variant="primary"
                size="sm"
                icon={<Sparkles size={14} />}
                loading={refiningAi}
                disabled={!transcript.trim()}
                onClick={() => extractDraftsFromText(transcript, true)}
              >
                Extract Transactions
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={<NotebookPen size={14} />}
                loading={savingNote}
                disabled={!transcript.trim()}
                onClick={handleSaveAsNote}
              >
                Save as Note
              </Button>
              {onSendToChat && (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<MessageSquare size={14} />}
                  disabled={!transcript.trim()}
                  onClick={() => onSendToChat(transcript.trim())}
                >
                  Send to AI Chat
                </Button>
              )}
            </div>
            <Button
              variant="secondary"
              size="sm"
              icon={<RotateCcw size={13} />}
              disabled={!transcript && drafts.length === 0 && !isListening}
              onClick={handleResetAll}
            >
              Clear
            </Button>
          </div>
        </div>
      </Card>

      {statusNotice && (
        <div
          style={{
            marginBottom: 16,
            padding: '12px 14px',
            borderRadius: 10,
            border: `1px solid ${statusNotice.kind === 'success' ? 'rgba(16,185,129,0.35)' : 'rgba(239,68,68,0.35)'}`,
            background: statusNotice.kind === 'success' ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)',
            color: statusNotice.kind === 'success' ? '#10b981' : '#ef4444',
            fontSize: 13,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
          <span>{statusNotice.text}</span>
        </div>
      )}

      {(drafts.length > 0 || transcript.trim()) && (
        <Card style={{ padding: isMobile ? 16 : 20, marginBottom: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
            <div>
              <h3 style={{ fontSize: 15.5, fontWeight: 700, margin: 0 }}>
                Ready to Save ({drafts.length} {drafts.length === 1 ? 'entry' : 'entries'})
              </h3>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                Money In: <strong style={{ color: '#10b981' }}>{formatCurrency(activeTotal.inSum)}</strong> · Money Out:{' '}
                <strong style={{ color: '#ef4444' }}>{formatCurrency(activeTotal.outSum)}</strong>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Button variant="secondary" size="sm" icon={<Plus size={14} />} onClick={addBlankDraft}>
                Add Row
              </Button>
              <Button
                variant="primary"
                size="sm"
                icon={<Save size={14} />}
                loading={savingTx}
                disabled={drafts.length === 0 || !canCreateTx}
                onClick={handleSaveAllTransactions}
              >
                Save All Transactions ({drafts.length})
              </Button>
            </div>
          </div>

          {drafts.length === 0 ? (
            <div style={{ padding: 14, borderRadius: 10, background: 'var(--bg-elevated)', fontSize: 13, color: 'var(--text-muted)' }}>
              No amount detected yet. Include a Naira amount (like &ldquo;25,000&rdquo; or &ldquo;50k&rdquo;) and click <strong>Extract Transactions</strong>, or click <strong>Add Row</strong>.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {drafts.map((row, idx) => {
                const filteredCats = categories.filter((c) => c.type === row.type);
                return (
                  <div
                    key={row.id}
                    style={{
                      padding: 14,
                      borderRadius: 12,
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--bg-border)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)' }}>#{idx + 1}</span>
                        <button
                          type="button"
                          onClick={() => updateDraft(row.id, { type: 'income' })}
                          style={{
                            padding: '4px 10px',
                            borderRadius: 999,
                            border: `1px solid ${row.type === 'income' ? '#10b981' : 'var(--bg-border)'}`,
                            background: row.type === 'income' ? 'rgba(16,185,129,0.14)' : 'transparent',
                            color: row.type === 'income' ? '#10b981' : 'var(--text-muted)',
                            fontSize: 12,
                            fontWeight: 600,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                          }}
                        >
                          <ArrowDownLeft size={12} /> Money In
                        </button>
                        <button
                          type="button"
                          onClick={() => updateDraft(row.id, { type: 'expense' })}
                          style={{
                            padding: '4px 10px',
                            borderRadius: 999,
                            border: `1px solid ${row.type === 'expense' ? '#ef4444' : 'var(--bg-border)'}`,
                            background: row.type === 'expense' ? 'rgba(239,68,68,0.14)' : 'transparent',
                            color: row.type === 'expense' ? '#ef4444' : 'var(--text-muted)',
                            fontSize: 12,
                            fontWeight: 600,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                          }}
                        >
                          <ArrowUpRight size={12} /> Money Out
                        </button>
                      </div>
                      <button
                        type="button"
                        aria-label="Remove entry"
                        onClick={() => removeDraft(row.id)}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: 'var(--text-muted)',
                          cursor: 'pointer',
                          padding: 4,
                        }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '2fr 1fr 1fr', gap: 10 }}>
                      <div>
                        <label style={{ display: 'block', fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>
                          Description
                        </label>
                        <input
                          type="text"
                          value={row.description}
                          onChange={(e) => updateDraft(row.id, { description: e.target.value })}
                          style={inputStyle}
                        />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>
                          Amount (₦)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={row.amount || ''}
                          onChange={(e) => updateDraft(row.id, { amount: Number(e.target.value) || 0 })}
                          style={inputStyle}
                        />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>
                          Date
                        </label>
                        <input
                          type="date"
                          value={row.date}
                          onChange={(e) => updateDraft(row.id, { date: e.target.value })}
                          style={inputStyle}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1.4fr 1fr 0.8fr', gap: 10 }}>
                      <div>
                        <label style={{ display: 'block', fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>
                          Category
                        </label>
                        <select
                          value={row.category_id}
                          onChange={(e) => updateDraft(row.id, { category_id: e.target.value })}
                          style={inputStyle}
                        >
                          <option value="">Select category…</option>
                          {filteredCats.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>
                          Account
                        </label>
                        <select
                          value={row.account_id}
                          onChange={(e) => updateDraft(row.id, { account_id: e.target.value })}
                          style={inputStyle}
                        >
                          <option value="">Default / Unassigned</option>
                          {accounts.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>
                          Method
                        </label>
                        <select
                          value={row.paymentMethod}
                          onChange={(e) =>
                            updateDraft(row.id, { paymentMethod: e.target.value as 'cash' | 'transfer' })
                          }
                          style={inputStyle}
                        >
                          <option value="cash">Cash</option>
                          <option value="transfer">Transfer / POS</option>
                        </select>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {savedItems.length > 0 && (
        <Card style={{ padding: isMobile ? 16 : 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
            <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>
              Saved This Session ({savedItems.length})
            </h3>
            <Link
              to="/app/transactions"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 13, fontWeight: 600, color: 'var(--accent-light)', textDecoration: 'none' }}
            >
              View in Transactions <ArrowRight size={14} />
            </Link>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {savedItems.map((item) => (
              <div
                key={item.id}
                style={{
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--bg-border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  fontSize: 13,
                }}
              >
                <div>
                  <strong style={{ color: 'var(--text-primary)' }}>{item.description}</strong>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                    {item.savedAt} · {item.offlineQueued ? 'Queued offline (auto-syncs when online)' : 'Synced to cloud ledger'}
                  </div>
                </div>
                <strong style={{ color: item.type === 'income' ? '#10b981' : '#ef4444', whiteSpace: 'nowrap' }}>
                  {item.type === 'income' ? '+' : '-'}
                  {formatCurrency(item.amount)}
                </strong>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
