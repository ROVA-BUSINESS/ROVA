import { supabase } from './supabase';
import type { AiDocumentBuilderSpec, ChatAction } from './deepseekClient';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  actions?: ChatAction[];
  requiresConfirmation?: boolean;
  confirmationSummary?: string;
  pendingToolCall?: { name: string; parameters: Record<string, any> } | null;
  pendingTransactions?: any[];
  recordedTransactions?: any[];
  documentBuilder?: AiDocumentBuilderSpec;
  toolExecuted?: boolean;
  // Media attachments
  mediaType?: 'voice' | 'image' | 'document' | 'none';
  mediaUrl?: string;
  mediaMetadata?: {
    fileName?: string;
    durationSeconds?: number;
    fileSizeBytes?: number;
    mimeType?: string;
    transcriptionConfidence?: number;
    ocrExtractedFields?: Record<string, any>;
  };
  // Status tracking for retry & streaming
  status?: 'sending' | 'streaming' | 'sent' | 'error';
  errorMessage?: string;
  isTyping?: boolean;
}

export interface Conversation {
  id: string;
  userId: string;
  title: string;
  createdAt: Date;
  updatedAt: Date;
  isPinned?: boolean;
  messages: ChatMessage[];
}

const STORAGE_PREFIX = 'rova_ai_conversations_';
const ACTIVE_CONV_PREFIX = 'rova_active_conv_id_';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Tracks message IDs already persisted to normalized `chat_messages` in this session
const syncedMessageIdsByConv = new Map<string, Set<string>>();

function isValidUuid(value?: string | null): boolean {
  return Boolean(value && UUID_RE.test(value));
}

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function isMissingTableError(error: any): boolean {
  const code = String(error?.code || '');
  const msg = String(error?.message || '').toLowerCase();
  return code === '42P01' || code === 'PGRST205' || msg.includes('chat_messages') && msg.includes('does not exist');
}

export const INITIAL_WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  content:
    "Hello! I'm ROVA AI, an intelligent, helpful, and friendly AI assistant powered by DeepSeek.\n\nYou can ask me anything—whether you want explanations, help solving problems, brainstorming ideas, casual conversations, or discussing general topics, technology, science, education, or business concepts.",
  timestamp: new Date(),
};

// ── Token Budget Estimator & Summarizer ──────────────────────────────────────

/**
 * Fast estimation of token count for a text string (~4 chars per token).
 */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.ceil(text.length / 4);
}

/**
 * Prepares the conversation history for the AI prompt within a token budget.
 * Automatically summarizes older messages when the history exceeds the budget.
 */
export function prepareMessagesWithinBudget(
  messages: ChatMessage[],
  maxTokens: number = 3200
): { role: 'user' | 'assistant' | 'system'; content: string }[] {
  // Filter out pending or typing states
  const validMessages = messages.filter((m) => !m.isTyping && m.status !== 'error');

  if (validMessages.length <= 4) {
    return validMessages.map((m) => ({
      role: m.role,
      content: m.content,
    }));
  }

  // Calculate tokens from newest to oldest
  let tokenCount = 0;
  const recentMessages: ChatMessage[] = [];
  const olderMessages: ChatMessage[] = [];

  for (let i = validMessages.length - 1; i >= 0; i--) {
    const msg = validMessages[i];
    const msgTokens = estimateTokens(msg.content);

    if (tokenCount + msgTokens < maxTokens || recentMessages.length < 4) {
      tokenCount += msgTokens;
      recentMessages.unshift(msg);
    } else {
      olderMessages.unshift(msg);
    }
  }

  // If we had to truncate older messages, generate a concise summary header
  if (olderMessages.length > 0) {
    const summarySnippets = olderMessages
      .slice(-6)
      .map((m) => `${m.role === 'user' ? 'User' : 'ROVA'}: ${m.content.slice(0, 80).replace(/\n/g, ' ')}`)
      .join(' | ');

    const summaryMessage = {
      role: 'system' as const,
      content: `[Previous conversation summary (${olderMessages.length} earlier turns): ${summarySnippets}]`,
    };

    return [summaryMessage, ...recentMessages.map((m) => ({ role: m.role, content: m.content }))];
  }

  return recentMessages.map((m) => ({ role: m.role, content: m.content }));
}

// ── Conversation Storage & Persistence ───────────────────────────────────────

/**
 * Loads all conversations for an authenticated user.
 */
export async function loadUserConversations(userId: string): Promise<Conversation[]> {
  if (!userId) return [];

  // Step 1: Check localStorage cache first for instant UI responsiveness
  const localKey = `${STORAGE_PREFIX}${userId}`;
  let localConvs: Conversation[] = [];
  try {
    const raw = localStorage.getItem(localKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        localConvs = parsed.map((c: any) => ({
          ...c,
          createdAt: new Date(c.createdAt || c.created_at || Date.now()),
          updatedAt: new Date(c.updatedAt || c.updated_at || Date.now()),
          messages: (c.messages || []).map((m: any) => ({
            ...m,
            timestamp: new Date(m.timestamp || Date.now()),
          })),
        }));
      }
    }
  } catch (err) {
    console.warn('Failed to parse local conversations cache:', err);
  }

  // Step 2: Attempt to load from Supabase (`chat_conversations` + normalized `chat_messages`)
  try {
    const { data: dbData, error } = await supabase
      .from('chat_conversations')
      .select('id, user_id, title, is_pinned, created_at, updated_at, messages')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false });

    if (!error && Array.isArray(dbData) && dbData.length > 0) {
      const convIds = dbData.map((d: any) => d.id).filter(isValidUuid);
      const messagesByConv = new Map<string, ChatMessage[]>();

      if (convIds.length > 0) {
        const { data: msgRows, error: msgErr } = await supabase
          .from('chat_messages')
          .select('id, conversation_id, role, content, metadata, created_at')
          .in('conversation_id', convIds)
          .order('created_at', { ascending: true });

        if (!msgErr && Array.isArray(msgRows)) {
          for (const row of msgRows as any[]) {
            const meta = (row.metadata && typeof row.metadata === 'object') ? row.metadata : {};
            const msgId = meta.client_id || row.id;
            const list = messagesByConv.get(row.conversation_id) || [];
            list.push({
              id: msgId,
              role: row.role,
              content: row.content,
              timestamp: new Date(row.created_at),
              ...(meta.actions ? { actions: meta.actions } : {}),
              ...(meta.mediaType ? { mediaType: meta.mediaType } : {}),
              ...(meta.mediaUrl ? { mediaUrl: meta.mediaUrl } : {}),
              ...(meta.mediaMetadata ? { mediaMetadata: meta.mediaMetadata } : {}),
            });
            messagesByConv.set(row.conversation_id, list);

            const synced = syncedMessageIdsByConv.get(row.conversation_id) || new Set<string>();
            synced.add(msgId);
            synced.add(row.id);
            syncedMessageIdsByConv.set(row.conversation_id, synced);
          }
        }
      }

      const convList: Conversation[] = dbData.map((d: any) => {
        const normalized = messagesByConv.get(d.id);
        const legacy = Array.isArray(d.messages)
          ? d.messages.map((m: any) => ({
              ...m,
              timestamp: new Date(m.timestamp || Date.now()),
            }))
          : [];
        return {
          id: d.id,
          userId: d.user_id,
          title: d.title || 'Conversation',
          createdAt: new Date(d.created_at),
          updatedAt: new Date(d.updated_at),
          isPinned: Boolean(d.is_pinned),
          messages: normalized && normalized.length > 0 ? normalized : legacy,
        };
      });

      // Update local cache
      saveConversationsToLocal(userId, convList);
      return convList;
    }
  } catch {
    // Graceful fallback to local storage
  }

  if (localConvs.length === 0) {
    // Create an initial default conversation with a valid UUID
    const defaultConv: Conversation = {
      id: generateUuid(),
      userId,
      title: 'New Conversation',
      createdAt: new Date(),
      updatedAt: new Date(),
      messages: [INITIAL_WELCOME_MESSAGE],
    };
    localConvs = [defaultConv];
    saveConversationsToLocal(userId, localConvs);
  }

  return localConvs;
}

/**
 * Saves conversations to local storage.
 */
export function saveConversationsToLocal(userId: string, conversations: Conversation[]): void {
  if (!userId) return;
  try {
    const localKey = `${STORAGE_PREFIX}${userId}`;
    const serialized = conversations.map((c) => ({
      ...c,
      messages: c.messages.filter((m) => !m.isTyping).slice(-60), // keep last 60 per conv
    }));
    localStorage.setItem(localKey, JSON.stringify(serialized));
  } catch (err) {
    console.warn('Failed to save conversations to local storage:', err);
  }
}

/**
 * Saves or updates a specific conversation in local storage and Supabase.
 */
export async function persistConversation(
  userId: string,
  conversation: Conversation
): Promise<void> {
  if (!userId || !conversation) return;

  // 1. Update local cache
  try {
    const existing = await loadUserConversations(userId);
    const index = existing.findIndex((c) => c.id === conversation.id);
    if (index >= 0) {
      existing[index] = conversation;
    } else {
      existing.unshift(conversation);
    }
    saveConversationsToLocal(userId, existing);
  } catch (err) {
    console.warn('Local persist error:', err);
  }

  // 2. Sync to Supabase using normalized `chat_messages` (avoids rewriting full JSONB messages array)
  if (!isValidUuid(conversation.id)) return;
  try {
    const nowIso = new Date().toISOString();
    const { error: convErr } = await supabase.from('chat_conversations').upsert({
      id: conversation.id,
      user_id: userId,
      title: conversation.title,
      is_pinned: Boolean(conversation.isPinned),
      updated_at: nowIso,
    });
    if (convErr) {
      console.warn('[ConversationService] chat_conversations upsert warning:', convErr.message);
      return;
    }

    const synced = syncedMessageIdsByConv.get(conversation.id) || new Set<string>();
    const persistable = conversation.messages.filter(
      (m) => !m.isTyping && m.status !== 'sending' && m.status !== 'streaming' && !synced.has(m.id)
    );

    if (persistable.length > 0) {
      const rows = persistable.map((m) => ({
        conversation_id: conversation.id,
        user_id: userId,
        role: m.role,
        content: m.content || '',
        metadata: {
          client_id: m.id,
          ...(m.actions ? { actions: m.actions } : {}),
          ...(m.mediaType ? { mediaType: m.mediaType } : {}),
          ...(m.mediaUrl ? { mediaUrl: m.mediaUrl } : {}),
          ...(m.mediaMetadata ? { mediaMetadata: m.mediaMetadata } : {}),
        },
        created_at: (m.timestamp instanceof Date ? m.timestamp : new Date(m.timestamp || Date.now())).toISOString(),
      }));

      const { error: msgErr } = await supabase.from('chat_messages').insert(rows);
      if (!msgErr) {
        for (const m of persistable) synced.add(m.id);
        syncedMessageIdsByConv.set(conversation.id, synced);
      } else if (isMissingTableError(msgErr)) {
        // Graceful fallback until Tier 4 SQL migration is applied
        const { error: legacyErr } = await supabase.from('chat_conversations').upsert({
          id: conversation.id,
          user_id: userId,
          title: conversation.title,
          messages: conversation.messages.filter((m) => !m.isTyping).slice(-60),
          updated_at: nowIso,
        });
        if (legacyErr) {
          console.warn('[ConversationService] Legacy fallback upsert warning:', legacyErr.message);
        }
      } else {
        console.warn('[ConversationService] chat_messages insert warning:', msgErr.message);
      }
    }
  } catch (syncErr) {
    console.warn('[ConversationService] Background sync skipped:', syncErr);
  }
}

/**
 * Deletes a conversation from storage and Supabase.
 */
export async function deleteConversationById(
  userId: string,
  conversationId: string
): Promise<void> {
  if (!userId || !conversationId) return;

  try {
    const existing = await loadUserConversations(userId);
    const filtered = existing.filter((c) => c.id !== conversationId);
    saveConversationsToLocal(userId, filtered);
  } catch (err) {
    console.warn('Delete local error:', err);
  }

  try {
    await supabase
      .from('chat_conversations')
      .delete()
      .eq('id', conversationId)
      .eq('user_id', userId);
  } catch {
    // ignore
  }
}

/**
 * Gets the active conversation ID for a user.
 */
export function getActiveConversationId(userId: string): string | null {
  if (!userId) return null;
  return localStorage.getItem(`${ACTIVE_CONV_PREFIX}${userId}`);
}

/**
 * Sets the active conversation ID for a user.
 */
export function setActiveConversationId(userId: string, conversationId: string): void {
  if (!userId) return;
  localStorage.setItem(`${ACTIVE_CONV_PREFIX}${userId}`, conversationId);
}

/**
 * Generates an automatic title for a conversation based on the first user message.
 */
export function generateConversationTitle(firstUserMessage: string): string {
  const clean = firstUserMessage.replace(/^[#\s\d.-]+/, '').trim();
  if (!clean) return 'New Conversation';
  const firstSentence = clean.split(/[.?!;\n]/)[0].trim();
  if (firstSentence.length <= 40) return firstSentence;
  return firstSentence.substring(0, 37) + '…';
}
