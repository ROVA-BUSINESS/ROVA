import WhatsAppIcon from '../ui/WhatsAppIcon';
import RobotIcon from "../ui/RobotIcon";
import { useState, useRef, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  X, Minus, Send, Mic, Maximize2,
  ChevronRight, FileText, Package, Users, TrendingUp, HelpCircle,
  RotateCcw, Check, Plus
} from 'lucide-react';
import { useAssistant, type PendingMediaAttachment } from '../../contexts/AssistantContext';
import { useSubscription } from '../../contexts/SubscriptionContext';
import { useMobile } from '../../hooks/useMobile';
import type { ChatAction } from '../../lib/deepseekClient';
import VoiceMessagePlayer from './VoiceMessagePlayer';
import FormattedAiMessage from './FormattedAiMessage';
import AiDocumentBuilderCard from './AiDocumentBuilderCard';

const ACTION_ICONS: Record<string, React.ElementType> = {
  create_invoice: FileText,
  add_inventory: Package,
  record_payroll: Users,
  clarify_transaction: HelpCircle,
  view_report: TrendingUp,
  undo_transaction: RotateCcw,
};

const ACTION_COLORS: Record<string, string> = {
  create_invoice: '#818cf8',
  add_inventory: '#34d399',
  record_payroll: '#fbbf24',
  clarify_transaction: '#60a5fa',
  view_report: '#a78bfa',
  open_whatsapp_bot: '#25D366',
  confirm_large_transaction: '#10b981',
  undo_transaction: '#f87171',
};

// Map current pathname to human-readable page name and contextual suggestions
function getPageContext(pathname: string): { title: string; suggestions: string[] } {
  if (pathname.includes('/transactions')) {
    return {
      title: 'Transactions',
      suggestions: ['How can I optimize recurring business expenses?', 'What metrics should I track for healthy cash flow?', 'Ask any question...'],
    };
  }
  if (pathname.includes('/invoices')) {
    return {
      title: 'Invoices',
      suggestions: ['What payment terms work best for client invoices?', 'How can I minimize overdue receivables?', 'Ask any question...'],
    };
  }
  if (pathname.includes('/inventory')) {
    return {
      title: 'Inventory',
      suggestions: ['What is the best way to calculate reorder levels?', 'How do I calculate inventory turnover ratio?', 'Ask any question...'],
    };
  }
  if (pathname.includes('/receipts')) {
    return {
      title: 'Receipts',
      suggestions: ['Why is audit-ready receipt recordkeeping important?', 'How should I organize digital business receipts?', 'Ask any question...'],
    };
  }
  if (pathname.includes('/expenses') || pathname.includes('/bills')) {
    return {
      title: 'Bills & Expenses',
      suggestions: ['What is the difference between direct and indirect costs?', 'How do I prepare a monthly expense budget?', 'Ask any question...'],
    };
  }
  if (pathname.includes('/reports') || pathname.includes('/statements')) {
    return {
      title: 'Financial Reports',
      suggestions: ['What is the difference between EBITDA and Net Profit?', 'Explain the components of a balance sheet', 'Ask any question...'],
    };
  }
  if (pathname.includes('/payroll')) {
    return {
      title: 'Payroll',
      suggestions: ['What are key payroll statutory deductions in Nigeria?', 'How do I structure competitive employee benefits?', 'Ask any question...'],
    };
  }
  if (pathname.includes('/tax')) {
    return {
      title: 'Tax & Compliance',
      suggestions: ['Explain how Company Income Tax works for small businesses', 'What are allowable tax deductions?', 'Ask any question...'],
    };
  }
  return {
    title: 'Assistant',
    suggestions: ['Ask anything: technology, science, everyday life', 'Help me brainstorm business ideas', 'Explain a complex concept simply'],
  };
}

export default function FloatingAssistant() {
  const {
    messages,
    typing,
    sendMessage,
    handleAction,
    isFloatingOpen,
    setIsFloatingOpen,
    isFloatingMinimized,
    setIsFloatingMinimized,
    clearChat,
  } = useAssistant();

  const isMobile = useMobile(768);
  const location = useLocation();
  const navigate = useNavigate();

  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [speechSupported, setSpeechSupported] = useState(false);
  const [speechError, setSpeechError] = useState('');
  const [pendingAttachment, setPendingAttachment] = useState<PendingMediaAttachment | null>(null);
  const [showTooltip, setShowTooltip] = useState(false);

  const clampBubblePos = (pos: { x: number; y: number }, mobile: boolean) => {
    const size = mobile ? 48 : 52;
    const vw = typeof window !== 'undefined' ? Math.min(window.innerWidth, document.documentElement.clientWidth || window.innerWidth) : 1024;
    const vh = typeof window !== 'undefined' ? Math.min(window.innerHeight, document.documentElement.clientHeight || window.innerHeight) : 768;
    const maxX = Math.max(12, vw - size - 12);
    const maxY = Math.max(12, vh - size - 12);
    return {
      x: Math.max(12, Math.min(maxX, Number.isFinite(pos.x) ? pos.x : maxX)),
      y: Math.max(12, Math.min(maxY, Number.isFinite(pos.y) ? pos.y : maxY)),
    };
  };

  // Movable Bubble Position State (always clamped inside viewport frame)
  const [position, setPosition] = useState<{ x: number; y: number } | null>(() => {
    try {
      const saved = localStorage.getItem('rova_assistant_bubble_pos');
      if (!saved) return null;
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed.x === 'number' && typeof parsed.y === 'number') {
        return clampBubblePos(parsed, window.innerWidth < 768);
      }
      return null;
    } catch {
      return null;
    }
  });

  const [isDragging, setIsDragging] = useState(false);
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef<{ startX: number; startY: number; initX: number; initY: number }>({
    startX: 0,
    startY: 0,
    initX: 0,
    initY: 0,
  });
  const hasMovedRef = useRef(false);
  const bubbleContainerRef = useRef<HTMLDivElement>(null);

  // Keep bubble strictly inside frame on mount and resize
  useEffect(() => {
    const handleResize = () => {
      setPosition(prev => {
        if (!prev) return null;
        const clamped = clampBubblePos(prev, isMobile);
        try {
          localStorage.setItem('rova_assistant_bubble_pos', JSON.stringify(clamped));
        } catch {}
        return clamped;
      });
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [isMobile]);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const el = bubbleContainerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();

    dragStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      initX: rect.left,
      initY: rect.top,
    };
    isDraggingRef.current = true;
    hasMovedRef.current = false;
    // IMPORTANT: Do NOT call setPointerCapture on pointerdown here — capturing on the parent <div>
    // retargets desktop mouse click events away from the child <button> so clicking never opens the panel.
    // Capture is only acquired in handlePointerMove once the user actually drags (> 5px).
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDraggingRef.current) return;
    const dx = e.clientX - dragStartRef.current.startX;
    const dy = e.clientY - dragStartRef.current.startY;

    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
      if (!hasMovedRef.current) {
        hasMovedRef.current = true;
        setIsDragging(true);
        try {
          (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
        } catch {}
      }
    }

    if (hasMovedRef.current) {
      setPosition(clampBubblePos({ x: dragStartRef.current.initX + dx, y: dragStartRef.current.initY + dy }, isMobile));
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    setIsDragging(false);
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
    } catch {}

    if (hasMovedRef.current) {
      setPosition(cur => {
        if (cur) {
          const clamped = clampBubblePos(cur, isMobile);
          localStorage.setItem('rova_assistant_bubble_pos', JSON.stringify(clamped));
          return clamped;
        }
        return cur;
      });
    }
  };

  const panelStyle = useMemo((): React.CSSProperties => {
    if (isMobile) {
      return {
        position: 'fixed',
        left: 0,
        right: 0,
        bottom: 0,
        height: isFloatingMinimized ? 60 : '86vh',
        background: 'var(--bg-surface)',
        borderTop: '1px solid var(--accent-border)',
        borderRadius: '20px 20px 0 0',
        boxShadow: '0 -10px 40px rgba(0,0,0,0.6)',
        zIndex: 1000,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        transition: 'height 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
      };
    }

    const baseDesktop: React.CSSProperties = {
      position: 'fixed',
      width: 390,
      height: isFloatingMinimized ? 52 : 580,
      maxHeight: 'calc(100vh - 120px)',
      background: 'var(--bg-surface)',
      border: '1px solid var(--accent-border)',
      borderRadius: 'var(--radius-xl)',
      boxShadow: '0 20px 50px rgba(0,0,0,0.5), 0 0 30px var(--accent-dim)',
      zIndex: 1000,
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden',
      transition: isDragging ? 'none' : 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
      backdropFilter: 'blur(12px)',
    };

    if (!position) {
      return {
        ...baseDesktop,
        right: 24,
        bottom: 88,
      };
    }

    const panelWidth = 390;
    let left: number | undefined;
    let right: number | undefined;
    if (position.x + panelWidth + 20 <= window.innerWidth) {
      left = Math.max(16, position.x - (panelWidth - 60));
      if (left + panelWidth > window.innerWidth - 16) {
        left = window.innerWidth - panelWidth - 16;
      }
      if (left < 16) left = 16;
    } else {
      right = Math.max(16, window.innerWidth - position.x - 52);
    }

    let top: number | undefined;
    let bottom: number | undefined;
    if (position.y > window.innerHeight / 2) {
      bottom = Math.max(16, window.innerHeight - position.y + 12);
    } else {
      top = Math.max(16, position.y + 60);
    }

    return {
      ...baseDesktop,
      left,
      right,
      top,
      bottom,
    };
  }, [isMobile, isFloatingMinimized, position, isDragging]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);
  const isListeningRef = useRef(false);
  const voiceAccumulatedRef = useRef('');
  const voiceSessionFinalRef = useRef('');

  // Initialize browser SpeechRecognition
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (SpeechRecognition) {
      setSpeechSupported(true);
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;

      try {
        recognition.lang = navigator.language || 'en-US';
      } catch {
        recognition.lang = 'en-US';
      }

      recognition.onresult = (event: any) => {
        let sessionFinal = '';
        let sessionInterim = '';
        for (let i = 0; i < event.results.length; ++i) {
          const piece = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) sessionFinal += piece;
          else sessionInterim += piece;
        }
        voiceSessionFinalRef.current = sessionFinal.trim();
        const combined = [voiceAccumulatedRef.current, sessionFinal.trim(), sessionInterim.trim()]
          .filter(Boolean)
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();
        setVoiceTranscript(combined);
      };

      recognition.onerror = (event: any) => {
        console.warn('Speech recognition error:', event.error);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          isListeningRef.current = false;
          setIsListening(false);
          setSpeechError('Microphone access denied. Please allow microphone permissions in your browser.');
        }
      };

      recognition.onend = () => {
        if (voiceSessionFinalRef.current) {
          voiceAccumulatedRef.current = [voiceAccumulatedRef.current, voiceSessionFinalRef.current]
            .filter(Boolean)
            .join(' ')
            .trim();
          voiceSessionFinalRef.current = '';
        }
        if (isListeningRef.current) {
          try {
            recognition.start();
          } catch {
            isListeningRef.current = false;
            setIsListening(false);
          }
        } else {
          setIsListening(false);
        }
      };

      recognitionRef.current = recognition;
    }
  }, []);

  const confirmVoiceRecording = () => {
    isListeningRef.current = false;
    try {
      recognitionRef.current?.stop();
    } catch {}
    setIsListening(false);
    const finalText = (voiceTranscript || [voiceAccumulatedRef.current, voiceSessionFinalRef.current].filter(Boolean).join(' ')).trim();
    if (finalText) {
      setInput(prev => (prev.trim() ? `${prev.trim()} ${finalText}` : finalText));
    }
    voiceAccumulatedRef.current = '';
    voiceSessionFinalRef.current = '';
    setVoiceTranscript('');
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const cancelVoiceRecording = () => {
    isListeningRef.current = false;
    try {
      recognitionRef.current?.stop();
    } catch {}
    setIsListening(false);
    voiceAccumulatedRef.current = '';
    voiceSessionFinalRef.current = '';
    setVoiceTranscript('');
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const toggleSpeechRecognition = () => {
    if (!speechSupported) {
      alert(
        'Voice dictation is not natively supported in this browser. Please use Chrome, Edge, Safari, or send voice notes directly via WhatsApp!'
      );
      return;
    }
    setSpeechError('');
    if (isListening) {
      confirmVoiceRecording();
    } else {
      voiceAccumulatedRef.current = '';
      voiceSessionFinalRef.current = '';
      setVoiceTranscript('');
      isListeningRef.current = true;
      try {
        recognitionRef.current?.start();
        setIsListening(true);
      } catch (err) {
        console.error('Failed to start speech recognition:', err);
      }
    }
  };

  // Clean up speech recognition on unmount
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
    };
  }, []);

  const pageContext = useMemo(() => getPageContext(location.pathname), [location.pathname]);

  // Auto-scroll chat to bottom
  useEffect(() => {
    if (isFloatingOpen && !isFloatingMinimized) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isFloatingOpen, isFloatingMinimized]);

  // Auto-focus input when opened
  useEffect(() => {
    if (isFloatingOpen && !isFloatingMinimized && !isMobile) {
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [isFloatingOpen, isFloatingMinimized, isMobile]);

  // Don't show floating bubble on the full AI assistant page to avoid UI duplication
  const isOnAssistantPage = location.pathname === '/app/assistant';
  if (isOnAssistantPage) {
    return null;
  }

  const handleSend = async (textToSend?: string) => {
    const text = (textToSend ?? input).trim();
    if ((!text && !pendingAttachment) || typing) return;

    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {}
      setIsListening(false);
    }

    const attachment = pendingAttachment;
    setInput('');
    setPendingAttachment(null);

    await sendMessage(
      text,
      {
        pathname: location.pathname,
        pageTitle: pageContext.title,
      },
      attachment || undefined
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSend();
  };

  const handleOpenFullWorkspace = () => {
    setIsFloatingOpen(false);
    navigate('/app/assistant');
  };

  return (
    <>
      {/* ── Floating Chat Panel ────────────────────────────────────────── */}
      {isFloatingOpen && (
        <div
          role="dialog" aria-label="ROVA AI Assistant" style={panelStyle}>
          {/* Header */}
          <div
            style={{
              padding: '12px 16px',
              borderBottom: isFloatingMinimized ? 'none' : '1px solid var(--bg-border)',
              background: 'linear-gradient(135deg, rgba(102, 45, 145, 0.15), var(--bg-elevated))',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              cursor: isFloatingMinimized ? 'pointer' : 'default',
              userSelect: 'none',
              flexShrink: 0,
            }}
            onClick={() => {
              if (isFloatingMinimized) setIsFloatingMinimized(false);
            }}
          >
            {/* Title & Brand */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, var(--accent-primary), var(--accent-light))',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 0 12px var(--accent-border)',
                  flexShrink: 0,
                }}
              >
                <RobotIcon size={17} color="#ffffff" />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.2px' }}>
                    ROVA Assistant
                  </span>
                  <span
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: '50%',
                      background: 'var(--success)',
                      boxShadow: '0 0 6px var(--success)',
                    }}
                  />
                </div>
                {/* Page Context Badge */}
                <div style={{ fontSize: 11, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <span>Context:</span>
                  <span
                    style={{
                      color: 'var(--accent-light)',
                      fontWeight: 600,
                      background: 'var(--accent-dim)',
                      padding: '1px 6px',
                      borderRadius: 'var(--radius-sm)',
                    }}
                  >
                    {pageContext.title}
                  </span>
                </div>
              </div>
            </div>

            {/* Header Controls */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              {/* Expand to full workspace */}
              {!isFloatingMinimized && (
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    handleOpenFullWorkspace();
                  }}
                  title="Open full AI workspace"
                  style={{
                    padding: 6,
                    borderRadius: 'var(--radius-md)',
                    color: 'var(--text-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                  onMouseEnter={e => {
                    (e.currentTarget as HTMLElement).style.background = 'var(--bg-hover)';
                    (e.currentTarget as HTMLElement).style.color = 'var(--text-primary)';
                  }}
                  onMouseLeave={e => {
                    (e.currentTarget as HTMLElement).style.background = 'transparent';
                    (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)';
                  }}
                >
                  <Maximize2 size={14} />
                </button>
              )}

              {/* Reset / New Chat */}
              {!isFloatingMinimized && messages.length > 1 && (
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    if (confirm('Start a fresh conversation?')) {
                      clearChat();
                    }
                  }}
                  title="Clear conversation"
                  style={{
                    padding: 6,
                    borderRadius: 'var(--radius-md)',
                    color: 'var(--text-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                  onMouseEnter={e => {
                    (e.currentTarget as HTMLElement).style.background = 'var(--bg-hover)';
                    (e.currentTarget as HTMLElement).style.color = 'var(--text-primary)';
                  }}
                  onMouseLeave={e => {
                    (e.currentTarget as HTMLElement).style.background = 'transparent';
                    (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)';
                  }}
                >
                  <RotateCcw size={13} />
                </button>
              )}

              {/* Minimize */}
              <button
                type="button"
                onClick={e => {
                  e.stopPropagation();
                  setIsFloatingMinimized(!isFloatingMinimized);
                }}
                title={isFloatingMinimized ? 'Expand' : 'Minimize'}
                style={{
                  padding: 6,
                  borderRadius: 'var(--radius-md)',
                  color: 'var(--text-muted)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
                onMouseEnter={e => {
                  (e.currentTarget as HTMLElement).style.background = 'var(--bg-hover)';
                  (e.currentTarget as HTMLElement).style.color = 'var(--text-primary)';
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLElement).style.background = 'transparent';
                  (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)';
                }}
              >
                <Minus size={15} />
              </button>

              {/* Close */}
              <button
                type="button"
                onClick={e => {
                  e.stopPropagation();
                  setIsFloatingOpen(false);
                }}
                title="Close"
                style={{
                  padding: 6,
                  borderRadius: 'var(--radius-md)',
                  color: 'var(--text-muted)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
                onMouseEnter={e => {
                  (e.currentTarget as HTMLElement).style.background = 'var(--bg-hover)';
                  (e.currentTarget as HTMLElement).style.color = 'var(--text-primary)';
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLElement).style.background = 'transparent';
                  (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)';
                }}
              >
                <X size={15} />
              </button>
            </div>
          </div>

          {/* Main Chat Body (hidden if minimized) */}
          {!isFloatingMinimized && (
            <>
              {/* Message List */}
              <div
                style={{
                  flex: 1,
                  overflowY: 'auto',
                  padding: '14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                  background: 'var(--bg-base)',
                }}
              >
                {messages.map(msg => (
                  <div
                    key={msg.id}
                    style={{
                      display: 'flex',
                      justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start',
                    }}
                  >
                    {msg.role === 'assistant' && (
                      <div
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: '50%',
                          background: 'linear-gradient(135deg, var(--accent-primary), var(--accent-light))',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          marginRight: 8,
                          marginTop: 2,
                        }}
                      >
                        <RobotIcon size={13} color="white" />
                      </div>
                    )}
                    <div style={{ maxWidth: '86%' }}>
                      {/* Voice Note Audio Player */}
                      {msg.mediaType === 'voice' && msg.mediaUrl && (
                        <VoiceMessagePlayer audioUrl={msg.mediaUrl} duration={msg.mediaMetadata?.durationSeconds} />
                      )}

                      {msg.content?.trim() ? (
                        <div
                          style={{
                            padding: '9px 13px',
                            borderRadius:
                              msg.role === 'user' ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                            background:
                              msg.role === 'user' ? 'var(--accent-primary)' : 'var(--bg-elevated)',
                            color: 'var(--text-primary)',
                            fontSize: 12.5,
                            lineHeight: 1.5,
                            whiteSpace: 'pre-line',
                            border: msg.role === 'assistant' ? '1px solid var(--bg-border)' : 'none',
                            wordBreak: 'break-word',
                          }}
                        >
                          {msg.role === 'assistant' ? <FormattedAiMessage content={msg.content} /> : msg.content}
                        </div>
                      ) : null}

                      {/* Recorded Transactions Card */}
                      {msg.recordedTransactions && msg.recordedTransactions.length > 0 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: msg.content ? 6 : 0 }}>
                          {msg.recordedTransactions.map((tx: any, idx: number) => {
                            const isIncome = tx.type === 'income';
                            const amt = Number(tx.amount || 0);
                            return (
                              <div
                                key={tx.id || idx}
                                style={{
                                  padding: '9px 12px',
                                  borderRadius: 'var(--radius-md)',
                                  background: isIncome ? 'rgba(16, 185, 129, 0.08)' : 'rgba(239, 68, 68, 0.08)',
                                  border: isIncome ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid rgba(239, 68, 68, 0.3)',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: 4,
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                                  <span style={{ fontSize: 13, fontWeight: 700, color: isIncome ? '#10b981' : '#f87171' }}>
                                    {isIncome ? '+₦' : '-₦'}{amt.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                  </span>
                                  <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                                    📅 {tx.date}
                                  </span>
                                </div>
                                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>
                                  {tx.description}
                                </div>
                                <div style={{ fontSize: 10.5, color: 'var(--text-secondary)' }}>
                                  🏷️ {tx.ai_category || 'General'}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Interactive Inline Invoice / Receipt Builder */}
                      {msg.documentBuilder && (
                        <AiDocumentBuilderCard spec={msg.documentBuilder} compact />
                      )}

                      {/* Action buttons */}
                      {msg.actions && msg.actions.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6, paddingLeft: 2 }}>
                          {msg.actions
                            .filter((action, idx, arr) => {
                              if (action.type === 'view_report' || action.label?.toLowerCase().includes('transaction')) {
                                return arr.findIndex(a => a.type === 'view_report' || a.label?.toLowerCase().includes('transaction')) === idx;
                              }
                              const clean = (action.label || '').replace(/[^\w]/g, '').toLowerCase();
                              return arr.findIndex(a => a.type === action.type && (a.label || '').replace(/[^\w]/g, '').toLowerCase() === clean) === idx;
                            })
                            .map((action, i) => (
                              <FloatingActionButton key={i} action={action} onAction={handleAction} />
                            ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {/* Typing indicator */}
                {typing && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingLeft: 30 }}>
                    <div
                      style={{
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--bg-border)',
                        borderRadius: '14px 14px 14px 4px',
                        padding: '8px 12px',
                        display: 'flex',
                        gap: 4,
                        alignItems: 'center',
                      }}
                    >
                      {[0, 1, 2].map(i => (
                        <div
                          key={i}
                          style={{
                            width: 5,
                            height: 5,
                            borderRadius: '50%',
                            background: 'var(--accent-light)',
                            animation: `spin 1s ease-in-out ${i * 0.15}s infinite alternate`,
                          }}
                        />
                      ))}
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Contextual Suggestions Chips */}
              <div
                style={{
                  padding: '6px 12px 2px 12px',
                  background: 'var(--bg-surface)',
                  display: 'flex',
                  gap: 6,
                  overflowX: 'auto',
                  whiteSpace: 'nowrap',
                  scrollbarWidth: 'none',
                  borderTop: '1px solid var(--bg-border)',
                }}
              >
                {pageContext.suggestions.map((prompt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSend(prompt)}
                    disabled={typing}
                    style={{
                      fontSize: 11,
                      padding: '4px 10px',
                      borderRadius: 'var(--radius-full)',
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--bg-border)',
                      color: 'var(--text-secondary)',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                      flexShrink: 0,
                    }}
                    onMouseEnter={e => {
                      (e.currentTarget as HTMLElement).style.borderColor = 'var(--accent-border)';
                      (e.currentTarget as HTMLElement).style.color = 'var(--text-primary)';
                      (e.currentTarget as HTMLElement).style.background = 'var(--accent-dim)';
                    }}
                    onMouseLeave={e => {
                      (e.currentTarget as HTMLElement).style.borderColor = 'var(--bg-border)';
                      (e.currentTarget as HTMLElement).style.color = 'var(--text-secondary)';
                      (e.currentTarget as HTMLElement).style.background = 'var(--bg-elevated)';
                    }}
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              {/* Speech / Translation Error Banner */}
              {speechError && (
                <div
                  style={{
                    padding: '6px 12px',
                    fontSize: 11,
                    background: 'var(--error-dim)',
                    color: 'var(--error)',
                    textAlign: 'center',
                    borderTop: '1px solid rgba(239, 68, 68, 0.2)',
                  }}
                >
                  {speechError}
                </div>
              )}

              {/* Pending Media Attachment Chip */}
              {pendingAttachment && (
                <div
                  style={{
                    padding: '8px 12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    background: 'var(--bg-elevated)',
                    borderTop: '1px solid var(--bg-border)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Mic size={15} color="var(--accent-light)" />
                    <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>{pendingAttachment.name}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingAttachment(null)}
                    title="Remove attachment"
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--text-muted)',
                      cursor: 'pointer',
                      padding: 2,
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    <X size={14} />
                  </button>
                </div>
              )}

              {/* Bottom Input Area */}
              <div
                style={{
                  padding: '10px 12px',
                  background: 'var(--bg-surface)',
                  borderTop: '1px solid var(--bg-border)',
                  flexShrink: 0,
                }}
              >
                <form
                  data-tour="floating-assistant-input"
                  onSubmit={handleSubmit}
                  style={{
                    display: 'flex',
                    gap: 6,
                    alignItems: 'center',
                    padding: isListening ? '5px 8px' : '6px 10px',
                    borderRadius: isListening ? '24px' : 'var(--radius-lg)',
                    background: isListening ? 'rgba(32, 34, 38, 0.95)' : 'var(--bg-elevated)',
                    border: isListening ? '1px solid rgba(255, 255, 255, 0.16)' : '1px solid var(--bg-border)',
                    transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                    minHeight: 42,
                  }}
                  onFocus={e => {
                    if (!isListening) e.currentTarget.style.borderColor = 'var(--accent-primary)';
                  }}
                  onBlur={e => {
                    if (!isListening) e.currentTarget.style.borderColor = 'var(--bg-border)';
                  }}
                >
                  {isListening ? (
                    /* Sleek Voice Transcription Interface */
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        width: '100%',
                        gap: 8,
                        padding: '1px 2px',
                      }}
                    >
                      {/* Left: Plus Icon + Italicized Listening / Text */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1, minWidth: 0 }}>
                        <span
                          style={{
                            color: 'rgba(255, 255, 255, 0.5)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          <Plus size={16} />
                        </span>

                        <span
                          style={{
                            fontStyle: 'italic',
                            fontSize: 12.5,
                            color: voiceTranscript ? 'var(--text-primary)' : 'rgba(255, 255, 255, 0.7)',
                            whiteSpace: 'nowrap',
                            textOverflow: 'ellipsis',
                            overflow: 'hidden',
                            userSelect: 'none',
                          }}
                        >
                          {voiceTranscript || 'Listening...'}
                        </span>
                      </div>

                      {/* Center-Right: Animated Dotted Waveform */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: 2.5, flexShrink: 0 }}>
                        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
                          <span
                            key={i}
                            style={{
                              width: 2,
                              height: 2,
                              borderRadius: '50%',
                              backgroundColor: 'rgba(255, 255, 255, 0.65)',
                              animation: 'pulseDot 1.4s infinite ease-in-out',
                              animationDelay: `${i * 0.08}s`,
                            }}
                          />
                        ))}
                      </div>

                      {/* Right: [X] Cancel and [✓] Confirm buttons */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                        <button
                          type="button"
                          onClick={cancelVoiceRecording}
                          title="Cancel dictation"
                          style={{
                            width: 28,
                            height: 28,
                            borderRadius: 6,
                            background: 'rgba(255, 255, 255, 0.08)',
                            border: '1px solid rgba(255, 255, 255, 0.1)',
                            color: 'rgba(255, 255, 255, 0.8)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease',
                          }}
                        >
                          <X size={13} />
                        </button>

                        <button
                          type="button"
                          onClick={confirmVoiceRecording}
                          title="Done - insert transcribed text"
                          style={{
                            width: 28,
                            height: 28,
                            borderRadius: 6,
                            background: 'rgba(255, 255, 255, 0.14)',
                            border: '1px solid rgba(255, 255, 255, 0.16)',
                            color: '#ffffff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease',
                          }}
                        >
                          <Check size={14} />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* Voice Dictation Button */}
                      <button
                        type="button"
                        data-tour="floating-assistant-mic"
                        onClick={toggleSpeechRecognition}
                        disabled={typing}
                        title="Dictate with voice (Speak to ROVA)"
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: 'var(--radius-md)',
                          background: 'transparent',
                          border: 'none',
                          color: 'var(--text-muted)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          flexShrink: 0,
                          transition: 'all 0.15s ease',
                        }}
                        onMouseEnter={e => {
                          (e.currentTarget as HTMLElement).style.color = 'var(--accent-light)';
                        }}
                        onMouseLeave={e => {
                          (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)';
                        }}
                      >
                        <Mic size={16} />
                      </button>

                      {/* Text input */}
                      <input
                        ref={inputRef}
                        value={input}
                        onChange={e => setInput(e.target.value)}
                        placeholder={speechError ? speechError : `Ask about ${pageContext.title.toLowerCase()} or dictate…`}
                        disabled={typing}
                        style={{
                          flex: 1,
                          background: 'transparent',
                          border: 'none',
                          outline: 'none',
                          color: 'var(--text-primary)',
                          fontSize: 13,
                          minWidth: 0,
                        }}
                      />

                      {/* Send Button */}
                      <button
                        type="submit"
                        disabled={(!input.trim() && !pendingAttachment) || typing}
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: 'var(--radius-md)',
                          background: (input.trim() || pendingAttachment) && !typing ? 'var(--accent-primary)' : 'transparent',
                          color: (input.trim() || pendingAttachment) && !typing ? 'white' : 'var(--text-muted)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          border: 'none',
                          cursor: (input.trim() || pendingAttachment) && !typing ? 'pointer' : 'default',
                          flexShrink: 0,
                          transition: 'all 0.15s ease',
                        }}
                      >
                        <Send size={15} />
                      </button>
                    </>
                  )}
                </form>
              </div>
            </>
          )}
        </div>
      )}

            {/* ── Floating Bubble Button (Movable) ───────────────── */}
      <div
        ref={bubbleContainerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{
          position: 'fixed',
          ...(position
            ? { left: position.x, top: position.y }
            : {
                right: isMobile ? 18 : 24,
                bottom: isMobile ? 'calc(78px + env(safe-area-inset-bottom, 0px))' : 36,
              }),
          zIndex: 9999,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          touchAction: 'none',
          userSelect: 'none',
        }}
      >
        {/* Hover Tooltip: "Ask ROVA" */}
        <div
          style={{
            background: 'var(--bg-card)',
            color: 'var(--text-primary)',
            padding: '5px 11px',
            borderRadius: 'var(--radius-full)',
            fontSize: 12,
            fontWeight: 600,
            letterSpacing: '0.2px',
            border: '1px solid var(--accent-border)',
            boxShadow: 'var(--shadow-md)',
            pointerEvents: 'none',
            opacity: showTooltip && !isFloatingOpen && !isDragging ? 1 : 0,
            transform: showTooltip && !isFloatingOpen && !isDragging ? 'translateX(0)' : 'translateX(6px)',
            transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
            whiteSpace: 'nowrap',
            order: position && position.x < 120 ? 2 : 0,
          }}
        >
          {isDragging ? 'Moving…' : 'Ask ROVA'}
        </div>

        {/* Circular Bubble */}
        <button
          type="button"
          data-tour="floating-assistant-btn"
          onClick={e => {
            if (hasMovedRef.current) {
              e.stopPropagation();
              return;
            }
            if (!isMobile) {
              setIsFloatingOpen(false);
              setIsFloatingMinimized(false);
              navigate('/app/assistant');
              return;
            }
            if (isFloatingOpen && isFloatingMinimized) {
              setIsFloatingMinimized(false);
            } else {
              setIsFloatingOpen(!isFloatingOpen);
              setIsFloatingMinimized(false);
            }
          }}
          onMouseEnter={() => setShowTooltip(true)}
          onMouseLeave={() => setShowTooltip(false)}
          onFocus={() => setShowTooltip(true)}
          onBlur={() => setShowTooltip(false)}
          aria-label="Ask ROVA AI Assistant"
          title={isMobile ? 'Drag to move · Tap to open' : 'Click to open ROVA AI · Drag to move'}
          style={{
            width: isMobile ? 48 : 52,
            height: isMobile ? 48 : 52,
            borderRadius: '50%',
            background: 'linear-gradient(135deg, var(--accent-primary) 0%, #431a6b 100%)',
            border: '1px solid rgba(157, 91, 211, 0.45)',
            boxShadow: isFloatingOpen
              ? '0 0 0 4px var(--accent-border), 0 8px 30px rgba(102, 45, 145, 0.5)'
              : '0 8px 24px rgba(102, 45, 145, 0.38), 0 2px 8px rgba(0, 0, 0, 0.4)',
            cursor: isDragging ? 'grabbing' : 'grab',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
            transition: isDragging ? 'none' : 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
            transform: showTooltip && !isDragging ? 'scale(1.08)' : 'scale(1)',
          }}
        >
          {/* Subtle glowing ring effect */}
          <div
            style={{
              position: 'absolute',
              top: -2,
              left: -2,
              right: -2,
              bottom: -2,
              borderRadius: '50%',
              background: 'radial-gradient(circle, var(--accent-light) 0%, transparent 70%)',
              opacity: showTooltip ? 0.3 : 0.1,
              pointerEvents: 'none',
              transition: 'opacity 0.2s ease',
            }}
          />

          {isFloatingOpen && !isFloatingMinimized ? (
            <X size={20} color="#ffffff" />
          ) : (
            <>
              <RobotIcon size={isMobile ? 24 : 26} color="#ffffff" style={{ filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.4))" }} />
              {/* Online Pulse Dot */}
              <span
                style={{
                  position: 'absolute',
                  top: 2,
                  right: 2,
                  width: 9,
                  height: 9,
                  borderRadius: '50%',
                  background: 'var(--success)',
                  border: '2px solid var(--bg-surface)',
                  boxShadow: '0 0 6px var(--success)',
                }}
              />
            </>
          )}
        </button>
      </div>
    </>
  );
}

// ── Action button for chat messages ───────────────────────────────────────────
function FloatingActionButton({
  action,
  onAction,
}: {
  action: ChatAction;
  onAction: (action: ChatAction) => void;
}) {
  const Icon = ACTION_ICONS[action.type] ?? ChevronRight;
  const isWhatsApp = action.type === 'open_whatsapp_bot';
  const color = isWhatsApp ? '#25D366' : (ACTION_COLORS[action.type] ?? '#a78bfa');

  const { isBusiness } = useSubscription();
  const [waClicked, setWaClicked] = useState(false);
  if (isWhatsApp) {
    return (
      <button
        type="button"
        onClick={() => {
          if (isBusiness) {
            onAction(action);
          } else {
            setWaClicked(true);
          }
        }}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          padding: '6px 12px',
          borderRadius: 'var(--radius-full)',
          background: !isBusiness && waClicked ? 'rgba(37, 211, 102, 0.18)' : 'linear-gradient(135deg, #1da851, #128C3E)',
          border: !isBusiness && waClicked ? '1px solid #25D366' : '1px solid rgba(18, 140, 62, 0.8)',
          color: !isBusiness && waClicked ? '#25D366' : '#ffffff',
          fontSize: 11.5,
          fontWeight: 700,
          cursor: 'pointer',
          marginTop: 4,
          boxShadow: !isBusiness && waClicked ? 'none' : '0 2px 8px rgba(18, 140, 62, 0.3)',
          transition: 'all 0.15s ease',
        }}
      >
        <WhatsAppIcon size={20} color={!isBusiness && waClicked ? '#25D366' : '#ffffff'} />
        <span>{!isBusiness && waClicked ? 'Coming Soon' : action.label.replace(/^💬\s*/, '')}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onAction(action)}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        padding: '5px 11px',
        borderRadius: 'var(--radius-full)',
        background: `${color}20`,
        border: `1px solid ${color}40`,
        color: '#ffffff',
        fontSize: 11.5,
        fontWeight: 600,
        cursor: 'pointer',
        transition: 'all 0.15s ease',
        marginTop: 3,
      }}
      onMouseEnter={e => {
        (e.currentTarget as HTMLElement).style.background = `${color}35`;
      }}
      onMouseLeave={e => {
        (e.currentTarget as HTMLElement).style.background = `${color}20`;
      }}
    >
      <Icon size={12} color={color} />
      {action.label}
    </button>
  );
}
