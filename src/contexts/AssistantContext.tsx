import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase, type Transaction, type Account, type Expense, type Bill, type ExternalWorker, type ServiceAgreement } from '../lib/supabase';
import { useAuth } from './AuthContext';
import { isTransactionCreatedByStaff } from '../lib/staffVisibility';
import {
  classifyTransaction,
  streamChatWithAssistant,
  confirmPendingAction,
  confirmLargeTransaction,
  fetchPendingClarifications,
  resolveClarification,
  dismissClarification,
  applyPayrollIntent,
  type PendingClarification,
  type ChatAction,
} from '../lib/deepseekClient';
import { createInvoice } from '../lib/invoiceService';
import { ensureStandardAccountingCategories } from '../lib/accountingRules';
import { getNextSku } from '../lib/inventoryService';
import {
  type ChatMessage,
  type Conversation,
  INITIAL_WELCOME_MESSAGE,
  loadUserConversations,
  persistConversation,
  deleteConversationById,
  saveConversationsToLocal,
  getActiveConversationId,
  setActiveConversationId,
  generateConversationTitle,
  prepareMessagesWithinBudget,
} from '../lib/conversationService';

export type { ChatMessage, Conversation };

export type ScreenContext = {
  pathname: string;
  pageTitle: string;
};

export interface PendingMediaAttachment {
  type: 'voice' | 'image' | 'document';
  url: string;
  name: string;
  durationSeconds?: number;
  sizeBytes?: number;
  mimeType?: string;
  extractedText?: string;
  transcriptionConfidence?: number;
  parsedData?: any;
}

interface AssistantContextType {
  // Messages & active conversation
  messages: ChatMessage[];
  setMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  input: string;
  setInput: React.Dispatch<React.SetStateAction<string>>;
  typing: boolean;
  clarifications: PendingClarification[];
  pendingToolCall: { name: string; parameters: Record<string, any> } | null;
  activeInventoryFlow: any | null;
  refreshing: boolean;

  // Multi-session ChatGPT-style management
  conversations: Conversation[];
  currentConversationId: string;
  createConversation: (title?: string) => string;
  selectConversation: (id: string) => void;
  deleteConversation: (id: string) => Promise<void>;
  renameConversation: (id: string, newTitle: string) => Promise<void>;

  // Controls
  sendMessage: (
    text: string,
    screenContext?: ScreenContext,
    attachment?: PendingMediaAttachment
  ) => Promise<void>;
  stopGeneration: () => void;
  retryMessage: (messageId?: string) => Promise<void>;
  handleAction: (action: ChatAction) => Promise<void>;
  handleResolve: (id: string, answer: string, notifId: string | null) => Promise<void>;
  handleDismiss: (id: string, notifId: string | null) => Promise<void>;
  clearChat: () => void;
  handleRefresh: () => Promise<void>;
  loadData: () => Promise<void>;
  loadClarifications: () => Promise<void>;

  // Floating assistant modal states (for AppLayout)
  isFloatingOpen: boolean;
  setIsFloatingOpen: (open: boolean) => void;
  isFloatingMinimized: boolean;
  setIsFloatingMinimized: (minimized: boolean) => void;
  openFloatingWithPrompt: (prompt?: string) => void;

  // Shared business data
  transactions: Transaction[];
  accounts: Account[];
  categories: any[];
  inventoryItems: any[];
  expenses: Expense[];
  bills: Bill[];
  externalWorkers: ExternalWorker[];
  serviceAgreements: ServiceAgreement[];
}

const AssistantContext = createContext<AssistantContextType | undefined>(undefined);

export function AssistantProvider({ children }: { children: React.ReactNode }) {
  const { user, isStaff, staffData } = useAuth();
  const effectiveUserId = isStaff && staffData ? staffData.owner_id : user?.id;
  const navigate = useNavigate();

  // Financial & Business State
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [inventoryItems, setInventoryItems] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [externalWorkers, setExternalWorkers] = useState<ExternalWorker[]>([]);
  const [serviceAgreements, setServiceAgreements] = useState<ServiceAgreement[]>([]);

  const [refreshing, setRefreshing] = useState(false);
  const [clarifications, setClarifications] = useState<PendingClarification[]>([]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const [activeInventoryFlow, setActiveInventoryFlow] = useState<any | null>(null);
  const [pendingToolCall, setPendingToolCall] = useState<{ name: string; parameters: Record<string, any> } | null>(null);

  // Multi-session conversation management
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentConversationId, setCurrentConversationId] = useState<string>('');

  // Floating modal state (for AppLayout)
  const [isFloatingOpen, setIsFloatingOpen] = useState(false);
  const [isFloatingMinimized, setIsFloatingMinimized] = useState(false);
  const location = useLocation();
  const isAssistantActive = isFloatingOpen || location.pathname.startsWith('/app/assistant');
  const loadedDataForUserRef = useRef<string | null>(null);
  const loadedConvsForUserRef = useRef<string | null>(null);

  // Abort controller ref for stop generation
  const abortControllerRef = useRef<AbortController | null>(null);

  // ── Load Financial Data ───────────────────────────────────────────────────
  const loadData = useCallback(async () => {
    if (!effectiveUserId) return;
    try {
      const [txRes, accRes, catRes, invRes, expRes, billsRes, workersRes, agreementsRes] = await Promise.all([
        supabase
          .from('transactions')
          .select('*, category:categories(*), account:accounts(*)')
          .eq('user_id', effectiveUserId)
          .order('date', { ascending: false }),
        supabase.from('accounts').select('*').eq('user_id', effectiveUserId).eq('is_active', true),
        supabase.from('categories').select('*').or(`user_id.eq.${effectiveUserId},is_system.eq.true`),
        supabase.from('inventory_items').select('*').eq('user_id', effectiveUserId).order('name'),
        supabase
          .from('expenses')
          .select('*, category:categories(*)')
          .eq('user_id', effectiveUserId)
          .order('date', { ascending: false }),
        supabase
          .from('bills')
          .select('*, category:categories(*), bill_payments(*)')
          .eq('user_id', effectiveUserId)
          .order('due_date', { ascending: true }),
        supabase.from('external_workers').select('*').eq('user_id', effectiveUserId).order('name'),
        supabase
          .from('service_agreements')
          .select('*, worker:external_workers(*)')
          .eq('user_id', effectiveUserId)
          .order('created_at', { ascending: false }),
      ]);

      const rawAssistantTxs = (txRes.data || []).filter((tx: any) => !tx.deleted_at);
      setTransactions(
        isStaff
          ? rawAssistantTxs.filter((tx: any) => isTransactionCreatedByStaff(tx, user))
          : rawAssistantTxs
      );
      setAccounts(accRes.data || []);
      const rawCats = catRes.data || [];
      const cats = await ensureStandardAccountingCategories(supabase, effectiveUserId || '', rawCats);
      setCategories(cats);
      setInventoryItems(invRes.data || []);
      setExpenses(expRes.data || []);
      setBills(billsRes.data || []);
      setExternalWorkers(workersRes.data || []);
      setServiceAgreements(agreementsRes.data || []);
    } catch (err) {
      console.error('Failed to load business data for assistant:', err);
    }
  }, [effectiveUserId, isStaff, user]);

  const loadClarifications = useCallback(async () => {
    if (!effectiveUserId) return;
    try {
      const items = await fetchPendingClarifications(effectiveUserId);
      setClarifications(items);
    } catch {
      // silently ignore if table doesn't exist
    }
  }, [effectiveUserId]);

  useEffect(() => {
    // Lazy-load the 10 assistant context tables ONLY when the user opens the Assistant drawer or visits /app/assistant
    if (!effectiveUserId || !isAssistantActive) return;
    const scopeTag = `${effectiveUserId}:${user?.id || ''}:${isStaff ? 'staff' : 'admin'}`;
    if (loadedDataForUserRef.current === scopeTag) return;
    loadedDataForUserRef.current = scopeTag;
    loadData();
    loadClarifications();
  }, [effectiveUserId, user?.id, isStaff, isAssistantActive, loadData, loadClarifications]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([loadData(), loadClarifications()]);
    setRefreshing(false);
  }, [loadData, loadClarifications]);

  // ── Multi-Session Initialization (also lazy-loaded on Assistant activation) ─
  useEffect(() => {
    if (!effectiveUserId || !isAssistantActive) return;
    if (loadedConvsForUserRef.current === effectiveUserId) return;
    loadedConvsForUserRef.current = effectiveUserId;

    loadUserConversations(effectiveUserId).then((loadedConvs) => {
      setConversations(loadedConvs);
      const savedActiveId = getActiveConversationId(effectiveUserId);
      const activeMatch = loadedConvs.find((c) => c.id === savedActiveId);

      if (activeMatch) {
        setCurrentConversationId(activeMatch.id);
      } else if (loadedConvs.length > 0) {
        setCurrentConversationId(loadedConvs[0].id);
        setActiveConversationId(effectiveUserId, loadedConvs[0].id);
      }
    });
  }, [effectiveUserId, isAssistantActive]);

  // Current active conversation
  const activeConversation = conversations.find((c) => c.id === currentConversationId);
  const messages = activeConversation?.messages ?? [INITIAL_WELCOME_MESSAGE];

  const setMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>> = useCallback(
    (action) => {
      setConversations((prev) => {
        const activeIdx = prev.findIndex((c) => c.id === currentConversationId);
        if (activeIdx === -1) return prev;

        const currentMsgs = prev[activeIdx].messages;
        const newMsgs = typeof action === 'function' ? action(currentMsgs) : action;

        const updated = [...prev];
        updated[activeIdx] = {
          ...updated[activeIdx],
          messages: newMsgs,
          updatedAt: new Date(),
        };

        if (effectiveUserId) {
          saveConversationsToLocal(effectiveUserId, updated);
        }
        return updated;
      });
    },
    [currentConversationId, effectiveUserId]
  );

  // ── Conversation Session Handlers ─────────────────────────────────────────

  const createConversation = useCallback(
    (initialTitle: string = 'New Conversation'): string => {
      if (!effectiveUserId) return '';
      const newId = `conv_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const newConv: Conversation = {
        id: newId,
        userId: effectiveUserId,
        title: initialTitle,
        createdAt: new Date(),
        updatedAt: new Date(),
        messages: [
          {
            ...INITIAL_WELCOME_MESSAGE,
            id: `welcome-${Date.now()}`,
            timestamp: new Date(),
          },
        ],
      };

      setConversations((prev) => {
        const next = [newConv, ...prev];
        saveConversationsToLocal(effectiveUserId, next);
        return next;
      });

      setCurrentConversationId(newId);
      setActiveConversationId(effectiveUserId, newId);
      setInput('');
      setActiveInventoryFlow(null);
      setPendingToolCall(null);
      return newId;
    },
    [effectiveUserId]
  );

  const selectConversation = useCallback(
    (id: string) => {
      if (!id || id === currentConversationId) return;
      setCurrentConversationId(id);
      if (effectiveUserId) {
        setActiveConversationId(effectiveUserId, id);
      }
      setActiveInventoryFlow(null);
      setPendingToolCall(null);
    },
    [currentConversationId, effectiveUserId]
  );

  const deleteConversation = useCallback(
    async (id: string) => {
      if (!effectiveUserId) return;
      await deleteConversationById(effectiveUserId, id);

      setConversations((prev) => {
        const filtered = prev.filter((c) => c.id !== id);
        if (filtered.length === 0) {
          // If no conversations left, create fresh
          const fresh: Conversation = {
            id: `conv_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
            userId: effectiveUserId,
            title: 'New Conversation',
            createdAt: new Date(),
            updatedAt: new Date(),
            messages: [INITIAL_WELCOME_MESSAGE],
          };
          saveConversationsToLocal(effectiveUserId, [fresh]);
          setCurrentConversationId(fresh.id);
          setActiveConversationId(effectiveUserId, fresh.id);
          return [fresh];
        }

        if (id === currentConversationId) {
          setCurrentConversationId(filtered[0].id);
          setActiveConversationId(effectiveUserId, filtered[0].id);
        }
        return filtered;
      });
    },
    [effectiveUserId, currentConversationId]
  );

  const renameConversation = useCallback(
    async (id: string, newTitle: string) => {
      if (!effectiveUserId || !newTitle.trim()) return;
      setConversations((prev) => {
        const updated = prev.map((c) =>
          c.id === id ? { ...c, title: newTitle.trim(), updatedAt: new Date() } : c
        );
        saveConversationsToLocal(effectiveUserId, updated);
        const match = updated.find((c) => c.id === id);
        if (match) {
          persistConversation(effectiveUserId, match);
        }
        return updated;
      });
    },
    [effectiveUserId]
  );

  const clearChat = useCallback(() => {
    const welcome: ChatMessage = {
      ...INITIAL_WELCOME_MESSAGE,
      id: `welcome-${Date.now()}`,
      timestamp: new Date(),
    };
    setMessages([welcome]);
  }, [setMessages]);

  const openFloatingWithPrompt = useCallback((prompt?: string) => {
    setIsFloatingOpen(true);
    setIsFloatingMinimized(false);
    if (prompt) {
      setInput(prompt);
    }
  }, []);

  // ── Stop Generation Control ───────────────────────────────────────────────
  const stopGeneration = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setTyping(false);
    setMessages((prev) =>
      prev.map((m) => (m.status === 'sending' || m.status === 'streaming' ? { ...m, status: 'sent' } : m))
    );
  }, [setMessages]);

  // ── Clarifications Handlers ───────────────────────────────────────────────
  const handleResolve = useCallback(
    async (id: string, answer: string, notifId: string | null) => {
      await resolveClarification(id, notifId);
      setClarifications((prev) => prev.filter((c) => c.id !== id));

      const clarification = clarifications.find((c) => c.id === id);
      if (clarification) {
        if (clarification.transaction_id) {
          await supabase
            .from('transactions')
            .update({
              description: answer,
              notes: `Clarified via ROVA AI. Original: "${clarification.original_description}"`,
            })
            .eq('id', clarification.transaction_id);

          setTransactions((prev) =>
            prev.map((t) =>
              t.id === clarification.transaction_id
                ? {
                    ...t,
                    description: answer,
                    notes: `Clarified via ROVA AI. Original: "${clarification.original_description}"`,
                  }
                : t
            )
          );
        }

        const userMsg: ChatMessage = {
          id: `u-resolve-${Date.now()}`,
          role: 'user',
          content: answer,
          timestamp: new Date(),
        };

        const assistantMsg: ChatMessage = {
          id: `a-resolve-inv-confirm-${Date.now()}`,
          role: 'assistant',
          content: `Got it! I've updated the transaction description to: **${answer}**.\n\nWould you like to allocate this transaction to **Inventory** and track **${answer}** in your stock?`,
          timestamp: new Date(),
          actions: [
            {
              type: 'confirm_inventory_allocation',
              label: '📦 Yes, track as inventory',
              payload: { itemName: answer, clarification },
            },
            {
              type: 'skip_inventory_allocation',
              label: '❌ No, just record as regular expense',
              payload: { answer, clarification },
            },
          ],
        };

        setMessages((prev) => [...prev, userMsg, assistantMsg]);
      }
    },
    [clarifications, setMessages]
  );

  const handleDismiss = useCallback(async (id: string, notifId: string | null) => {
    await dismissClarification(id, notifId);
    setClarifications((prev) => prev.filter((c) => c.id !== id));
  }, []);

  // ── Database Action Helpers ───────────────────────────────────────────────
  async function addInventoryFromAI(payload: any) {
    const loadingId = `inventory-loading-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      {
        id: loadingId,
        role: 'assistant',
        content: `⏳ Saving inventory item **${payload.name}**…`,
        timestamp: new Date(),
      },
    ]);
    setTyping(true);

    try {
      const { data, error } = await supabase
        .from('inventory_items')
        .insert({
          user_id: effectiveUserId,
          name: payload.name,
          sku: payload.sku || await getNextSku(effectiveUserId),
          category: payload.category || 'General',
          unit: payload.unit || 'unit',
          cost_price: Number(payload.cost_price) || 0,
          selling_price: Number(payload.selling_price) || 0,
          current_stock: Number(payload.current_stock) || 0,
          reorder_level: Number(payload.reorder_level) || 0,
          status: 'active',
        })
        .select()
        .single();

      if (error) throw error;

      setMessages((prev) =>
        prev.filter((m) => m.id !== loadingId).concat({
          id: `inventory-ok-${Date.now()}`,
          role: 'assistant',
          content:
            `✅ Inventory item **${payload.name}** has been added successfully!\n\n` +
            `• SKU: \`${data.sku}\`\n` +
            `• Cost Price: ₦${data.cost_price.toLocaleString()}\n` +
            `• Selling Price: ₦${data.selling_price.toLocaleString()}\n` +
            `• Current Stock: ${data.current_stock} ${data.unit}`,
          timestamp: new Date(),
          actions: [{ type: 'view_report', label: '📦 View Inventory', payload: { page: 'inventory' } }],
        })
      );
      loadData();
    } catch (err: any) {
      console.error('Failed to add inventory item:', err);
      setMessages((prev) =>
        prev.filter((m) => m.id !== loadingId).concat({
          id: `inventory-err-${Date.now()}`,
          role: 'assistant',
          content: `❌ Failed to add inventory item: ${err.message || err}`,
          timestamp: new Date(),
        })
      );
    } finally {
      setTyping(false);
    }
  }

  async function addEmployeeFromAI(payload: any) {
    const loadingId = `employee-loading-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      {
        id: loadingId,
        role: 'assistant',
        content: `⏳ Saving employee **${payload.full_name}**…`,
        timestamp: new Date(),
      },
    ]);
    setTyping(true);

    try {
      const { data, error } = await supabase
        .from('employees')
        .insert({
          user_id: effectiveUserId,
          full_name: payload.full_name,
          role: payload.role || 'Staff',
          department: payload.department || 'General',
          employment_type: payload.employment_type || 'full_time',
          start_date: payload.start_date || new Date().toISOString().split('T')[0],
          gross_salary: Number(payload.gross_salary) || 0,
          paye_rate: Number(payload.paye_rate) || 7.5,
          pension_rate: Number(payload.pension_rate) || 8.0,
          bank_name: payload.bank_name || '',
          bank_account: payload.bank_account || '',
          status: 'active',
        })
        .select()
        .single();

      if (error) throw error;

      setMessages((prev) =>
        prev.filter((m) => m.id !== loadingId).concat({
          id: `employee-ok-${Date.now()}`,
          role: 'assistant',
          content:
            `✅ Employee **${payload.full_name}** has been added successfully!\n\n` +
            `• Role: ${data.role} (${data.department})\n` +
            `• Gross Salary: ₦${data.gross_salary.toLocaleString()}\n` +
            `• Start Date: ${data.start_date}\n` +
            `• Bank Account: ${data.bank_name} - ${data.bank_account || 'Not specified'}`,
          timestamp: new Date(),
          actions: [{ type: 'view_report', label: '👤 View Employees', payload: { page: 'payroll' } }],
        })
      );
      loadData();
    } catch (err: any) {
      console.error('Failed to add employee:', err);
      setMessages((prev) =>
        prev.filter((m) => m.id !== loadingId).concat({
          id: `employee-err-${Date.now()}`,
          role: 'assistant',
          content: `❌ Failed to add employee: ${err.message || err}`,
          timestamp: new Date(),
        })
      );
    } finally {
      setTyping(false);
    }
  }

  async function processPayrollFromAI(employeeName: string, grossAmount: number) {
    const loadingId = `payroll-loading-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      {
        id: loadingId,
        role: 'assistant',
        content: `⏳ Processing salary for **${employeeName}**…`,
        timestamp: new Date(),
      },
    ]);

    const now = new Date();
    const periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];
    const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
    const periodLabel = `${monthNames[now.getMonth()]} ${now.getFullYear()}`;

    try {
      const { data: tx, error: txErr } = await supabase
        .from('transactions')
        .insert({
          user_id: effectiveUserId,
          amount: grossAmount,
          type: 'expense',
          description: `Salary — ${employeeName} (${periodLabel})`,
          date: periodEnd,
          notes: `Processed via ROVA AI Assistant | Performed by: ${isStaff ? `Staff (${user?.email || user?.id || 'member'})` : 'Admin'}`,
        })
        .select()
        .maybeSingle();

      if (txErr) throw txErr;

      const result = await applyPayrollIntent({
        userId: effectiveUserId!,
        employeeName,
        amount: grossAmount,
        transactionId: tx?.id || '',
        date: periodEnd,
      });

      if (!result.success) throw new Error(result.error || 'Payroll processing failed');

      const payeRate = 7.5;
      const pensionRate = 8.0;
      const paye = grossAmount * (payeRate / 100);
      const pension = grossAmount * (pensionRate / 100);
      const net = grossAmount - paye - pension;

      setMessages((prev) =>
        prev.filter((m) => m.id !== loadingId).concat({
          id: `payroll-ok-${Date.now()}`,
          role: 'assistant',
          content:
            `✅ Payroll processed for **${employeeName}** (${periodLabel}):\n\n` +
            `• Gross: ₦${grossAmount.toLocaleString()}\n` +
            `• PAYE (${payeRate}%): ₦${paye.toLocaleString()}\n` +
            `• Pension (${pensionRate}%): ₦${pension.toLocaleString()}\n` +
            `• **Net Pay: ₦${net.toLocaleString()}**\n\n` +
            `Expense transaction and payslip have been recorded automatically.`,
          timestamp: new Date(),
          actions: [{ type: 'view_report', label: '📊 View Payroll', payload: {} }],
        })
      );
      loadData();
    } catch (err: any) {
      const msg = err.message?.includes('not found')
        ? `I couldn't find an employee named **"${employeeName}"** in your records. Please add them in the Payroll section first.`
        : `❌ Payroll error: ${err.message || err}`;
      setMessages((prev) =>
        prev.filter((m) => m.id !== loadingId).concat({
          id: `payroll-err-${Date.now()}`,
          role: 'assistant',
          content: msg,
          timestamp: new Date(),
        })
      );
    } finally {
      setTyping(false);
    }
  }

  // ── Actions Dispatcher ───────────────────────────────────────────────────
  const handleAction = useCallback(
    async (action: ChatAction) => {
      switch (action.type) {
        case 'create_invoice': {
          const payload = action.payload || {};
          if (payload.client_name) {
            setTyping(true);
            const loadingMsgId = `loading-${Date.now()}`;
            setMessages((prev) => [
              ...prev,
              {
                id: loadingMsgId,
                role: 'assistant',
                content: `⏳ Creating invoice for **${payload.client_name}**…`,
                timestamp: new Date(),
              },
            ]);
            createInvoice({
              userId: effectiveUserId!,
              client_name: payload.client_name,
              client_email: payload.client_email,
              client_address: payload.client_address,
              due_date:
                payload.due_date ||
                new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
              tax_rate: Number(payload.tax_rate) || 0,
              discount_rate: Number(payload.discount_rate) || 0,
              notes: payload.notes || 'Created via ROVA AI Assistant',
              payment_status: payload.payment_status || 'unpaid',
              amount_paid: Number(payload.amount_paid) || 0,
              items:
                payload.items && Array.isArray(payload.items)
                  ? payload.items.map((item: any) => ({
                      description: item.description || 'Service',
                      quantity: Number(item.quantity) || 1,
                      unit_price: Number(item.unit_price) || 0,
                      inventory_item_id: item.inventory_item_id || null,
                    }))
                  : [
                      {
                        description: payload.item_description || payload.description || 'Professional Services',
                        quantity: 1,
                        unit_price: Number(payload.amount) || 0,
                        inventory_item_id: null,
                      },
                    ],
            })
              .then((newInv) => {
                setMessages((prev) =>
                  prev.filter((m) => m.id !== loadingMsgId).concat({
                    id: `inv-ok-${Date.now()}`,
                    role: 'assistant',
                    content: `✅ Invoice **${newInv.invoice_number}** created for **${newInv.client_name}** — total **₦${newInv.total.toLocaleString()}**. You can review and send it from the Invoices page.`,
                    timestamp: new Date(),
                    actions: [{ type: 'view_invoice', label: '📄 View Invoice', payload: { invoice_id: newInv.id } }],
                  })
                );
                loadData();
              })
              .catch((err) => {
                setMessages((prev) =>
                  prev.filter((m) => m.id !== loadingMsgId).concat({
                    id: `inv-err-${Date.now()}`,
                    role: 'assistant',
                    content: `❌ Couldn't create the invoice: ${err.message || err}`,
                    timestamp: new Date(),
                  })
                );
              })
              .finally(() => setTyping(false));
          } else {
            navigate('/app/invoices', { state: { openCreateModal: true, payload } });
          }
          break;
        }

        case 'view_invoice':
          navigate('/app/invoices', { state: { viewInvoiceId: action.payload?.invoice_id || action.payload?.id } });
          break;

        case 'record_payroll': {
          const payload = action.payload || {};
          const employeeName: string = payload.employee_name || payload.employee || '';
          const grossAmount: number = Number(payload.gross_amount || payload.amount || 0);

          if (employeeName && grossAmount > 0) {
            setTyping(true);
            await processPayrollFromAI(employeeName, grossAmount);
          } else {
            navigate('/app/payroll', { state: { openCreateModal: true, payload } });
          }
          break;
        }

        case 'add_inventory': {
          const payload = action.payload || {};
          if (payload.name) {
            addInventoryFromAI(payload);
          } else {
            navigate('/app/inventory', { state: { openCreateModal: true, payload } });
          }
          break;
        }

        case 'add_employee': {
          const payload = action.payload || {};
          if (payload.full_name) {
            addEmployeeFromAI(payload);
          } else {
            navigate('/app/payroll', { state: { openCreateModal: true, payload } });
          }
          break;
        }

        case 'open_whatsapp_bot':
          window.open('https://wa.me/2349132957881?text=Hello%20ROVA!%20I%20want%20to%20start%20logging%20my%20transactions.', '_blank');
          break;

        case 'view_report':
          if (action.payload?.page === 'inventory') {
            navigate('/app/inventory');
          } else if (action.payload?.page === 'payroll') {
            navigate('/app/payroll');
          } else {
            navigate('/app/reports');
          }
          break;

        case 'confirm_inventory_allocation': {
          const { itemName, clarification } = action.payload || {};
          if (!itemName) break;

          const flow = {
            step: 'single_message',
            clarification,
            itemName: itemName.trim(),
          };
          setActiveInventoryFlow(flow);

          const totalAmt = clarification?.suggested_amount;
          const totalNote = totalAmt ? `\n*(Cost price per unit will be automatically calculated based on your ₦${totalAmt.toLocaleString()} transaction).*` : '';

          setMessages((prev) => [
            ...prev,
            {
              id: `a-inv-start-${Date.now()}`,
              role: 'assistant',
              content:
                `Great! Let's set up **${itemName.trim()}** in your inventory.${totalNote}\n\nPlease reply with item parameters using comma-separated values (or list them):` +
                `\n\n**Category, Unit, Quantity, Selling Price, Reorder Level**` +
                `\n\n*Example:* \`Food, kg, 10, 250, 5\``,
              timestamp: new Date(),
            },
          ]);
          break;
        }

        case 'skip_inventory_allocation': {
          const { answer, clarification } = action.payload || {};
          setMessages((prev) => [
            ...prev,
            {
              id: `a-inv-skip-${Date.now()}`,
              role: 'assistant',
              content: `Understood! The transaction has been recorded as a regular expense for **${answer || 'this purchase'}**. No inventory item was created.`,
              timestamp: new Date(),
            },
          ]);

          if (clarification?.transaction_id) {
            classifyTransaction(
              {
                id: clarification.transaction_id,
                description: answer || clarification.original_description,
                amount: clarification.suggested_amount || undefined,
                type: 'expense',
              },
              effectiveUserId!,
              'full'
            ).catch((err) => console.error('ROVA: Failed to re-classify skipped clarification:', err));
          }
          break;
        }

        case 'confirm_action': {
          if (!pendingToolCall) break;
          const ptc = pendingToolCall;
          setPendingToolCall(null);
          setTyping(true);
          try {
            const history = prepareMessagesWithinBudget(messages, 2500);
            const response = await confirmPendingAction(
              {
                messages: history,
                context: {
                  transactions: transactions.slice(0, 50),
                  accounts,
                  userId: effectiveUserId!,
                  isStaff,
                },
              },
              ptc
            );
            setMessages((prev) => [
              ...prev,
              {
                id: `a-confirmed-${Date.now()}`,
                role: 'assistant',
                content: response.reply,
                timestamp: new Date(),
                actions: response.actions ?? [],
                toolExecuted: true,
              },
            ]);
            loadData();
          } catch (err: any) {
            setMessages((prev) => [
              ...prev,
              {
                id: `a-confirm-err-${Date.now()}`,
                role: 'assistant',
                content: `❌ Action failed: ${err.message || err}`,
                timestamp: new Date(),
                status: 'error',
              },
            ]);
          } finally {
            setTyping(false);
          }
          break;
        }

        case 'record_transaction': {
          const payload = action.payload || {};
          const amount = Number(payload.amount || payload.price || 0);
          const description = (payload.description || payload.item || 'Transaction').trim();
          const type = (payload.type || 'expense') as 'income' | 'expense' | 'transfer';
          const date = payload.date || new Date().toISOString().split('T')[0];
          const categoryName = payload.category || (type === 'income' ? 'Sales Revenue' : 'Operating Expense');

          if (amount <= 0) {
            setMessages((prev) => [
              ...prev,
              {
                id: `tx-err-${Date.now()}`,
                role: 'assistant',
                content: `Please specify a valid price/amount for **${description}** before recording.`,
                timestamp: new Date(),
              },
            ]);
            break;
          }

          setTyping(true);
          const loadingMsgId = `tx-loading-${Date.now()}`;
          setMessages((prev) => [
            ...prev,
            {
              id: loadingMsgId,
              role: 'assistant',
              content: `⏳ Recording transaction of **₦${amount.toLocaleString()}** for **${description}**…`,
              timestamp: new Date(),
            },
          ]);

          try {
            let categoryId: string | null = null;
            const existingCat = categories.find(
              (c) => c.name.toLowerCase() === categoryName.toLowerCase() && (c.type === type || c.type === 'both')
            );
            if (existingCat) {
              categoryId = existingCat.id;
            }

            const { data: newTx, error: txError } = await supabase
              .from('transactions')
              .insert({
                user_id: effectiveUserId,
                amount,
                type,
                description,
                date,
                category_id: categoryId,
                ai_category: categoryName,
                is_verified: true,
                notes: `Recorded via ROVA AI Assistant | Performed by: ${isStaff ? `Staff (${user?.email || user?.id || 'member'})` : 'Admin'}`,
              })
              .select()
              .single();

            if (txError) throw txError;

            // Log to activity_logs
            if (effectiveUserId && newTx) {
              try {
                await supabase.from('activity_logs').insert({
                  owner_id: effectiveUserId,
                  user_id: user?.id || effectiveUserId,
                  action: 'created',
                  entity_type: 'transaction',
                  entity_id: newTx.id,
                  entity_label: `${description} — Price: ₦${amount.toLocaleString()}`,
                  metadata: {
                    amount,
                    type,
                    description,
                    source: 'ai_assistant',
                  },
                });
              } catch (actErr) {
                console.warn('Activity log error:', actErr);
              }
            }

            setMessages((prev) =>
              prev.filter((m) => m.id !== loadingMsgId).concat({
                id: `tx-ok-${Date.now()}`,
                role: 'assistant',
                content: `✅ Transaction recorded successfully!\n\n• **Item / Description:** ${description}\n• **Price / Amount:** ₦${amount.toLocaleString()}\n• **Type:** ${type === 'income' ? 'Money In (Revenue)' : 'Money Out (Expense)'}\n• **Category:** ${categoryName}\n• **Date:** ${date}`,
                timestamp: new Date(),
                actions: [
                  { type: 'view_report', label: '📊 View Transactions', payload: { page: 'transactions' } },
                ],
              })
            );
            loadData();
          } catch (err: any) {
            setMessages((prev) =>
              prev.filter((m) => m.id !== loadingMsgId).concat({
                id: `tx-err-${Date.now()}`,
                role: 'assistant',
                content: `❌ Failed to record transaction: ${err.message || err}`,
                timestamp: new Date(),
              })
            );
          } finally {
            setTyping(false);
          }
          break;
        }

        case 'confirm_large_transaction': {
          const payload = action.payload || {};
          const txs = payload.transactions || [];
          if (!txs || txs.length === 0) break;
          setTyping(true);
          try {
            const result = await confirmLargeTransaction({
              userId: effectiveUserId!,
              pendingTransactions: txs,
            });
            const recorded = result?.recordedTransactions || [];
            loadData();
            setMessages((prev) => [
              ...prev,
              {
                id: `large-confirmed-${Date.now()}`,
                role: 'assistant',
                content: '',
                timestamp: new Date(),
                recordedTransactions: recorded,
                toolExecuted: true,
                actions: [
                  { type: 'view_report', label: '📊 View Transactions', payload: { page: 'transactions' } },
                ],
              },
            ]);
          } catch (err: any) {
            setMessages((prev) => [
              ...prev,
              {
                id: `large-err-${Date.now()}`,
                role: 'assistant',
                content: `❌ Failed to record transaction: ${err.message || err}`,
                timestamp: new Date(),
              },
            ]);
          } finally {
            setTyping(false);
          }
          break;
        }

        case 'undo_transaction': {
          const txId = action.payload?.transactionId;
          if (!txId) break;
          setTyping(true);
          try {
            const { error: delErr } = await supabase
              .from('transactions')
              .delete()
              .eq('id', txId)
              .eq('user_id', effectiveUserId!);
            if (delErr) throw delErr;
            loadData();
            setMessages((prev) => [
              ...prev,
              {
                id: `undo-ok-${Date.now()}`,
                role: 'assistant',
                content: '↩️ Transaction was undone and removed from your records.',
                timestamp: new Date(),
              },
            ]);
          } catch (err: any) {
            setMessages((prev) => [
              ...prev,
              {
                id: `undo-err-${Date.now()}`,
                role: 'assistant',
                content: `❌ Could not undo transaction: ${err.message || err}`,
                timestamp: new Date(),
              },
            ]);
          } finally {
            setTyping(false);
          }
          break;
        }

        case 'cancel_action': {
          setPendingToolCall(null);
          setMessages((prev) => [
            ...prev,
            {
              id: `a-cancel-${Date.now()}`,
              role: 'assistant',
              content: `No problem — action cancelled. Let me know if there's anything else I can help with.`,
              timestamp: new Date(),
            },
          ]);
          break;
        }

        default:
          break;
      }
    },
    [effectiveUserId, navigate, pendingToolCall, messages, transactions, accounts, isStaff, loadData, setMessages]
  );

  // ── Send Message Core Pipeline ───────────────────────────────────────────
  const sendMessage = useCallback(
    async (
      text: string,
      _screenContext?: ScreenContext,
      attachment?: PendingMediaAttachment
    ) => {
      const cleanText = text.trim();
      if ((!cleanText && !attachment) || typing) return;

      const userMsgId = `u-${Date.now()}`;
      const userMsg: ChatMessage = {
        id: userMsgId,
        role: 'user',
        content: cleanText || (attachment ? `[Attached ${attachment.type}]: ${attachment.name}` : ''),
        timestamp: new Date(),
        status: 'sent',
        mediaType: attachment?.type || 'none',
        mediaUrl: attachment?.url,
        mediaMetadata: attachment
          ? {
              fileName: attachment.name,
              durationSeconds: attachment.durationSeconds,
              fileSizeBytes: attachment.sizeBytes,
              mimeType: attachment.mimeType,
              transcriptionConfidence: attachment.transcriptionConfidence,
              ocrExtractedFields: attachment.parsedData,
            }
          : undefined,
      };

      // Auto-update conversation title if it's the first user message in this session
      const existingUserMsgs = messages.filter((m) => m.role === 'user');
      if (existingUserMsgs.length === 0 && (cleanText || attachment?.name)) {
        const autoTitle = generateConversationTitle(cleanText || attachment!.name);
        renameConversation(currentConversationId, autoTitle);
      }

      // Placeholder assistant message for live streaming response
      const assistantMsgId = `a-${Date.now()}`;
      const placeholderAssistantMsg: ChatMessage = {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        timestamp: new Date(),
        status: 'streaming',
      };

      // Add user message & placeholder assistant message to conversation thread
      setMessages((prev) => [...prev, userMsg, placeholderAssistantMsg]);
      setInput('');
      setTyping(true);

      // Build message payload content
      let contentToSend = cleanText;
      if (attachment?.extractedText) {
        contentToSend = `${cleanText ? cleanText + '\n\n' : ''}[Attached Document: ${attachment.name}]\n${attachment.extractedText}`;
      }

      // Prepare conversation history (sensible context management: last 20 messages)
      const history = prepareMessagesWithinBudget(
        [...messages, { ...userMsg, content: contentToSend }],
        4000
      );

      // Set up abort controller for cancellation
      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const result = await streamChatWithAssistant(
          {
            messages: history,
            userId: effectiveUserId || '',
            isStaff,
          },
          (tokenStream) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? { ...m, content: tokenStream, status: 'streaming' }
                  : m
              )
            );
          },
          controller.signal
        );

        const recordedTxs = result.recordedTransactions || [];
        const hasRecorded = Array.isArray(recordedTxs) && recordedTxs.length > 0;
        if (hasRecorded) {
          loadData();
        }

        // Fallback detection: if user explicitly asked to create/generate/make an invoice or receipt
        // and the Edge Function didn't attach documentBuilder, open the inline form directly.
        let docBuilder = result.documentBuilder;
        if (!docBuilder && !hasRecorded && cleanText) {
          const wantsInvoice = /\b(create|make|generate|draft|issue|new|prepare|send)\b[\w\s]{0,24}\binvoice\b/i.test(cleanText);
          const wantsReceipt = /\b(create|make|generate|draft|issue|new|prepare|send)\b[\w\s]{0,24}\breceipt\b/i.test(cleanText);
          if (wantsInvoice || wantsReceipt) {
            docBuilder = {
              type: wantsReceipt && !wantsInvoice ? 'receipt' : 'invoice',
              prefill: {},
            };
          }
        }

        const attachedActions: ChatAction[] = [...(result.actions || [])];
        if (hasRecorded) {
          if (!attachedActions.some((a) => a.type === 'view_report' || a.label?.toLowerCase().includes('transaction'))) {
            attachedActions.push({
              type: 'view_report',
              label: '📊 View Transactions',
              payload: { page: 'transactions' },
            });
          }
          for (const tx of recordedTxs) {
            attachedActions.push({
              type: 'undo_transaction',
              label: `↩️ Undo ${tx.description} (₦${Number(tx.amount || 0).toLocaleString()})`,
              payload: { transactionId: tx.id },
            });
          }
        }

        const uniqueActions = attachedActions.filter((a, index, self) => {
          if (a.type === 'view_report' || a.label?.toLowerCase().includes('transaction')) {
            return index === self.findIndex((b) => b.type === 'view_report' || b.label?.toLowerCase().includes('transaction'));
          }
          const cleanLabel = (a.label || '').replace(/[^\w]/g, '').toLowerCase();
          return index === self.findIndex((b) => b.type === a.type && (b.label || '').replace(/[^\w]/g, '').toLowerCase() === cleanLabel);
        });

        const rawReply = result.reply ?? '';
        const isStaleRefusal =
          Boolean(docBuilder) &&
          /(can'?t|cannot|unable to|don'?t)\s+(create|make|generate|issue)\s+(an?\s+)?(invoice|receipt)/i.test(rawReply);
        const finalReply = isStaleRefusal
          ? `Enter the details below to create your ${docBuilder!.type} right here (you can switch between Invoice and Receipt using the toggle):`
          : rawReply ||
            (docBuilder
              ? `Enter the ${docBuilder.type} details below to generate it right away:`
              : '');

        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  content: finalReply || m.content,
                  status: 'sent',
                  recordedTransactions: recordedTxs,
                  requiresConfirmation: result.requiresConfirmation,
                  pendingTransactions: result.pendingTransactions,
                  documentBuilder: docBuilder,
                  toolExecuted: result.toolExecuted || hasRecorded,
                  actions: uniqueActions.length > 0 ? uniqueActions : m.actions,
                }
              : m
          )
        );
      } catch (err: any) {
        if (err.name === 'AbortError') {
          console.log('[ROVA AI] Generation stopped by user');
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId
                ? { ...m, status: 'sent', content: m.content || '(Generation stopped)' }
                : m
            )
          );
          return;
        }

        console.error('[ROVA AI] Error:', err);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  status: 'error',
                  content: `I ran into an issue connecting to ROVA AI: ${err.message ?? 'Please try again.'}`,
                  errorMessage: err.message,
                }
              : m
          )
        );
      } finally {
        setTyping(false);
        abortControllerRef.current = null;
      }
    },
    [
      typing,
      messages,
      currentConversationId,
      renameConversation,
      effectiveUserId,
      setMessages,
      setInput,
    ]
  );

  // ── Retry Failed Message ──────────────────────────────────────────────────
  const retryMessage = useCallback(
    async (messageId?: string) => {
      // Find the last user message or the specified message
      let targetUserMessage: ChatMessage | undefined;
      if (messageId) {
        targetUserMessage = messages.find((m) => m.id === messageId && m.role === 'user');
      } else {
        targetUserMessage = [...messages].reverse().find((m) => m.role === 'user');
      }

      if (!targetUserMessage) return;

      // Remove any error messages that occurred after it
      setMessages((prev) => prev.filter((m) => m.status !== 'error'));

      // Resend
      await sendMessage(targetUserMessage.content);
    },
    [messages, sendMessage, setMessages]
  );

  return (
    <AssistantContext.Provider
      value={{
        messages,
        setMessages,
        input,
        setInput,
        typing,
        clarifications,
        pendingToolCall,
        activeInventoryFlow,
        refreshing,
        conversations,
        currentConversationId,
        createConversation,
        selectConversation,
        deleteConversation,
        renameConversation,
        sendMessage,
        stopGeneration,
        retryMessage,
        handleAction,
        handleResolve,
        handleDismiss,
        clearChat,
        handleRefresh,
        loadData,
        loadClarifications,
        isFloatingOpen,
        setIsFloatingOpen,
        isFloatingMinimized,
        setIsFloatingMinimized,
        openFloatingWithPrompt,
        transactions,
        accounts,
        categories,
        inventoryItems,
        expenses,
        bills,
        externalWorkers,
        serviceAgreements,
      }}
    >
      {children}
    </AssistantContext.Provider>
  );
}

export function useAssistant() {
  const context = useContext(AssistantContext);
  if (!context) {
    throw new Error('useAssistant must be used within an AssistantProvider');
  }
  return context;
}
