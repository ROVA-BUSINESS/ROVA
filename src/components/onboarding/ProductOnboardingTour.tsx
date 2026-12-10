import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useSubscription } from '../../contexts/SubscriptionContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useAssistant } from '../../contexts/AssistantContext';
import { useMobile } from '../../hooks/useMobile';
import {
  FEATURE_TOURS,
  getFeatureKeyForPath,
  isRouteCoveredByPlan,
  loadOnboardingState,
  persistOnboardingKey,
  type FeatureTourKey,
  type OnboardingStateMap,
} from '../../lib/contextualOnboarding';

export const START_PRODUCT_TOUR_EVENT = 'rova-product-tour-start';

/**
 * Triggers a specific feature tour (or the Dashboard tour if omitted).
 * Can be called from Settings, Support, or Help anywhere in the app.
 */
export function startProductTour(featureKey?: FeatureTourKey) {
  window.dispatchEvent(new CustomEvent(START_PRODUCT_TOUR_EVENT, { detail: { featureKey } }));
}

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface Props {
  /** Block auto-launch while setup or business onboarding modal is open */
  blocked?: boolean;
}

function isUserActivelyBusy(): boolean {
  if (typeof document === 'undefined') return false;
  const activeEl = document.activeElement;
  if (activeEl && ['INPUT', 'TEXTAREA', 'SELECT'].includes(activeEl.tagName)) {
    return true;
  }
  // Check if any modal/dialog overlay is currently open
  if (document.querySelector('[role="dialog"]')) {
    return true;
  }
  return false;
}

export default function ProductOnboardingTour({ blocked = false }: Props) {
  const { user } = useAuth();
  const { isActive: hasActiveSubscription, isBusiness, loading: subLoading } = useSubscription();
  const { theme } = useTheme();
  const { isFloatingOpen, setIsFloatingOpen, isFloatingMinimized, setIsFloatingMinimized } = useAssistant();
  const isDark = theme === 'dark';
  const isMobile = useMobile(768);
  const navigate = useNavigate();
  const location = useLocation();
  const tourOpenedAssistantRef = useRef(false);

  const [stateMap, setStateMap] = useState<OnboardingStateMap | null>(null);
  const [activeFeature, setActiveFeature] = useState<FeatureTourKey | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [pendingManualFeature, setPendingManualFeature] = useState<FeatureTourKey | null>(null);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));

  // Load persisted onboarding completion state once per user
  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    loadOnboardingState(user.id).then((map) => {
      if (!cancelled) setStateMap(map);
    });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  // Track viewport resize
  useEffect(() => {
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Listen for manual replay triggers from Settings / Support
  useEffect(() => {
    const handleStart = (evt: Event) => {
      if (subLoading || !hasActiveSubscription) return;
      const detail = (evt as CustomEvent<{ featureKey?: FeatureTourKey }>).detail;
      const key: FeatureTourKey = detail?.featureKey || 'dashboard';
      const tourDef = FEATURE_TOURS[key];
      if (!tourDef) return;
      if (!isRouteCoveredByPlan(tourDef.route, isBusiness)) return;

      const currentFeature = getFeatureKeyForPath(location.pathname);
      const isOnTourRoute =
        currentFeature === key || location.pathname.startsWith(tourDef.route);
      if (!isOnTourRoute) {
        setPendingManualFeature(key);
        navigate(tourDef.route);
      } else {
        setActiveFeature(key);
        setStepIndex(0);
      }
    };
    window.addEventListener(START_PRODUCT_TOUR_EVENT, handleStart);
    return () => window.removeEventListener(START_PRODUCT_TOUR_EVENT, handleStart);
  }, [location.pathname, navigate, subLoading, hasActiveSubscription, isBusiness]);

  // Trigger pending manual tour once we land on its route
  useEffect(() => {
    if (!pendingManualFeature) return;
    const tourDef = FEATURE_TOURS[pendingManualFeature];
    const currentFeature = getFeatureKeyForPath(location.pathname);
    const isOnTourRoute =
      currentFeature === pendingManualFeature ||
      (tourDef?.route && location.pathname.startsWith(tourDef.route));
    if (!isOnTourRoute) return;
    const timer = window.setTimeout(() => {
      setActiveFeature(pendingManualFeature);
      setStepIndex(0);
      setPendingManualFeature(null);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [pendingManualFeature, location.pathname]);

  // Auto-trigger contextual feature tour on first visit to any feature route
  // IMPORTANT: Never marks complete on navigation/unmount; never interrupts active modals/inputs;
  // never shows for unpaid users or features not covered by the user's subscription plan.
  useEffect(() => {
    if (blocked || subLoading || !hasActiveSubscription || !user?.id || !stateMap || activeFeature || pendingManualFeature) return;

    if (!isRouteCoveredByPlan(location.pathname, isBusiness)) return;

    const routeFeature = getFeatureKeyForPath(location.pathname);
    if (!routeFeature) return;

    // Skip if already completed or skipped
    if (stateMap[routeFeature]?.status === 'completed' || stateMap[routeFeature]?.status === 'skipped') {
      return;
    }

    const timer = window.setTimeout(() => {
      if (isUserActivelyBusy()) return;
      const tourDef = FEATURE_TOURS[routeFeature];
      const eligibleSteps = (tourDef?.steps || []).filter((s) => !s.businessOnly || isBusiness);
      if (eligibleSteps.length === 0) return;
      const matchingStepIdx = eligibleSteps.findIndex((s) => s.route && location.pathname.startsWith(s.route));
      setActiveFeature(routeFeature);
      setStepIndex(matchingStepIdx >= 0 ? matchingStepIdx : 0);
    }, 650);

    return () => window.clearTimeout(timer);
  }, [blocked, subLoading, hasActiveSubscription, isBusiness, user?.id, stateMap, location.pathname, activeFeature, pendingManualFeature]);

  // If user navigates away mid-tour without clicking Finish or Skip, just close overlay WITHOUT marking complete
  useEffect(() => {
    if (!activeFeature) return;
    const routeFeature = getFeatureKeyForPath(location.pathname);
    const tourDef = FEATURE_TOURS[activeFeature];
    const matchesTourRoute =
      routeFeature === activeFeature ||
      (tourDef?.route && location.pathname.startsWith(tourDef.route)) ||
      tourDef?.steps.some((s) => s.route && location.pathname.startsWith(s.route));
    if (routeFeature && !matchesTourRoute) {
      setActiveFeature(null);
      setTargetRect(null);
    }
  }, [location.pathname, activeFeature]);

  const activeTour = activeFeature ? FEATURE_TOURS[activeFeature] : null;
  const visibleSteps = useMemo(
    () => (activeTour ? activeTour.steps.filter((s) => !s.businessOnly || isBusiness) : []),
    [activeTour, isBusiness]
  );
  const currentStep = visibleSteps.length > 0 ? visibleSteps[stepIndex] || visibleSteps[0] : null;
  const totalSteps = visibleSteps.length;

  // Helper to scroll an element cleanly into view on both desktop and mobile (including nested scroll containers)
  const scrollTargetIntoView = useCallback((el: HTMLElement, mobile: boolean) => {
    const headerOffset = mobile ? 76 : 84;
    const bottomOffset = mobile ? 210 : 120; // leave room for mobile popover + bottom nav
    const rect = el.getBoundingClientRect();
    const isOutOfView =
      rect.top < headerOffset ||
      rect.bottom > window.innerHeight - bottomOffset ||
      rect.top > window.innerHeight - 100;

    if (!isOutOfView) return;

    // Find nearest scrollable ancestor if <main> or wrapper handles scrolling
    let scrollParent: HTMLElement | null = el.parentElement;
    while (scrollParent && scrollParent !== document.body && scrollParent !== document.documentElement) {
      const style = window.getComputedStyle(scrollParent);
      const overflowY = style.overflowY;
      if ((overflowY === 'auto' || overflowY === 'scroll') && scrollParent.scrollHeight > scrollParent.clientHeight + 4) {
        break;
      }
      scrollParent = scrollParent.parentElement;
    }

    if (scrollParent && scrollParent !== document.body && scrollParent !== document.documentElement) {
      const parentRect = scrollParent.getBoundingClientRect();
      const targetOffsetInParent = rect.top - parentRect.top + scrollParent.scrollTop;
      const desiredTop = mobile ? Math.max(0, targetOffsetInParent - headerOffset) : Math.max(0, targetOffsetInParent - (scrollParent.clientHeight / 2 - rect.height / 2));
      scrollParent.scrollTo({ top: desiredTop, behavior: 'smooth' });
    } else {
      const absTop = rect.top + window.scrollY;
      const desiredTop = mobile
        ? Math.max(0, absTop - headerOffset)
        : Math.max(0, absTop - Math.max(headerOffset, (window.innerHeight - rect.height) / 2));
      window.scrollTo({ top: desiredTop, behavior: 'smooth' });
    }
  }, []);

  // Measure target element for spotlight & anchor popover right next to it
  const measureTarget = useCallback((allowScroll = false) => {
    if (!activeFeature || !currentStep) {
      setTargetRect(null);
      return;
    }

    const selectorsToTry = [
      ...(currentStep.selectors || []),
      // If a step has no explicit selector (and isn't the final celebration card),
      // anchor to the first visible data-tour section or page header so text sits by the section, not dead-center
      ...(!currentStep.isFinal && (!currentStep.selectors || currentStep.selectors.length === 0)
        ? ['main [data-tour]', 'main h1', 'main h2', 'main form', 'main table', 'main button']
        : []),
    ];

    let foundEl: HTMLElement | null = null;
    for (const sel of selectorsToTry) {
      const matches = Array.from(document.querySelectorAll(sel)) as HTMLElement[];
      for (const el of matches) {
        const r = el.getBoundingClientRect();
        const cs = window.getComputedStyle(el);
        const visibleInLayout =
          r.width > 0 &&
          r.height > 0 &&
          r.right > 0 &&
          r.left < window.innerWidth &&
          cs.display !== 'none' &&
          cs.visibility !== 'hidden' &&
          cs.opacity !== '0';
        if (visibleInLayout) {
          foundEl = el;
          break;
        }
      }
      if (foundEl) break;
    }

    if (!foundEl) {
      setTargetRect(null);
      return;
    }

    if (allowScroll) {
      scrollTargetIntoView(foundEl, isMobile);
    }

    const updatedRect = foundEl.getBoundingClientRect();
    const pad = isMobile ? 6 : 8;
    const maxBottom = window.innerHeight - 6;
    const rawTop = Math.max(6, Math.min(updatedRect.top - pad, maxBottom - 36));
    const rawBottom = Math.min(maxBottom, Math.max(rawTop + 32, updatedRect.bottom + pad));
    setTargetRect({
      top: rawTop,
      left: Math.max(6, updatedRect.left - pad),
      width: Math.min(window.innerWidth - 12, updatedRect.width + pad * 2),
      height: Math.max(32, rawBottom - rawTop),
    });
  }, [activeFeature, currentStep, isMobile, scrollTargetIntoView]);

  useEffect(() => {
    if (!activeFeature) return;
    measureTarget(true);

    // Track smooth scroll animation via rAF for ~800ms so mobile spotlight & card glide with the target
    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      measureTarget(false);
      if (now - start < 800) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);

    const t1 = window.setTimeout(() => measureTarget(false), 900);
    const onScrollOrResize = () => measureTarget(false);
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(t1);
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [activeFeature, stepIndex, location.pathname, measureTarget]);

  // Ensure current step's target route is active for multi-page tours (e.g. Invoices -> Receipts -> Customers -> Credit Notes)
  useEffect(() => {
    if (!activeFeature || !currentStep?.route) return;
    if (!location.pathname.startsWith(currentStep.route)) {
      navigate(currentStep.route);
    }
  }, [activeFeature, currentStep, location.pathname, navigate]);

  // Automatically open/close the Floating ROVA AI Assistant panel for Voice & Text onboarding steps
  useEffect(() => {
    if (activeFeature && currentStep?.openFloatingAssistant) {
      if (!isFloatingOpen) {
        tourOpenedAssistantRef.current = true;
        setIsFloatingOpen(true);
      }
      if (isFloatingMinimized) {
        setIsFloatingMinimized(false);
      }
      const t1 = window.setTimeout(() => measureTarget(false), 120);
      const t2 = window.setTimeout(() => measureTarget(false), 320);
      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }

    if (tourOpenedAssistantRef.current) {
      tourOpenedAssistantRef.current = false;
      setIsFloatingOpen(false);
    }
  }, [activeFeature, currentStep, isFloatingOpen, isFloatingMinimized, setIsFloatingOpen, setIsFloatingMinimized, measureTarget]);

  const finishOrSkip = useCallback(
    async (status: 'completed' | 'skipped') => {
      if (!activeFeature || !user?.id) {
        setActiveFeature(null);
        return;
      }
      const key = activeFeature;
      const nowIso = new Date().toISOString();
      const shouldChainVoiceText =
        status === 'completed' &&
        key === 'dashboard' &&
        !stateMap?.voice_text_entry;

      // Optimistically update stateMap FIRST so the auto-trigger effect can NEVER re-open this tour
      setStateMap((prev) => ({
        ...(prev || {}),
        [key]: { status, updated_at: nowIso },
      }));

      if (shouldChainVoiceText) {
        setActiveFeature('voice_text_entry');
        setStepIndex(0);
      } else {
        setActiveFeature(null);
        setTargetRect(null);
        if (tourOpenedAssistantRef.current) {
          tourOpenedAssistantRef.current = false;
          setIsFloatingOpen(false);
        }
      }

      const updated = await persistOnboardingKey(user.id, key, status);
      setStateMap(updated);
    },
    [activeFeature, user?.id, stateMap, setIsFloatingOpen]
  );

  const handleNext = useCallback(() => {
    if (!activeTour) return;
    if (stepIndex >= totalSteps - 1) {
      void finishOrSkip('completed');
    } else {
      setStepIndex((i) => i + 1);
    }
  }, [activeTour, stepIndex, totalSteps, finishOrSkip]);

  const handleBack = useCallback(() => {
    setStepIndex((i) => Math.max(0, i - 1));
  }, []);

  // Keyboard navigation
  useEffect(() => {
    if (!activeFeature) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        void finishOrSkip('skipped');
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft' && stepIndex > 0) {
        e.preventDefault();
        handleBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeFeature, stepIndex, handleNext, handleBack, finishOrSkip]);

  // Responsive popover positioning anchored directly to the highlighted section (with arrow direction)
  const { popoverStyle, arrowSide, arrowOffset } = useMemo<{
    popoverStyle: React.CSSProperties;
    arrowSide: 'top' | 'bottom' | 'left' | 'right' | null;
    arrowOffset: number;
  }>(() => {
    const cardW = isMobile ? Math.min(viewport.w - 32, 276) : 292;
    const estH = 186;
    const gap = 12;

    if (!targetRect) {
      return {
        popoverStyle: isMobile
          ? {
              position: 'fixed',
              bottom: 78,
              left: '50%',
              transform: 'translateX(-50%)',
              width: cardW,
              zIndex: 10002,
            }
          : {
              position: 'fixed',
              bottom: 24,
              right: 24,
              width: cardW,
              zIndex: 10002,
            },
        arrowSide: null,
        arrowOffset: 0,
      };
    }

    const targetCenterX = targetRect.left + targetRect.width / 2;
    const targetCenterY = targetRect.top + targetRect.height / 2;

    // On mobile, place directly below or above the highlighted section so it never covers it
    if (isMobile) {
      const spaceBelow = viewport.h - (targetRect.top + targetRect.height);
      const spaceAbove = targetRect.top;
      const left = Math.max(12, Math.min(targetCenterX - cardW / 2, viewport.w - cardW - 12));
      const arrowX = Math.max(24, Math.min(targetCenterX - left, cardW - 24));

      if (spaceBelow >= estH + gap || spaceBelow >= spaceAbove) {
        const top = Math.min(targetRect.top + targetRect.height + gap, viewport.h - estH - 12);
        return {
          popoverStyle: { position: 'fixed', top: Math.max(12, top), left, width: cardW, zIndex: 10002 },
          arrowSide: 'top',
          arrowOffset: arrowX,
        };
      }
      const top = Math.max(12, targetRect.top - gap - estH);
      return {
        popoverStyle: { position: 'fixed', top, left, width: cardW, zIndex: 10002 },
        arrowSide: 'bottom',
        arrowOffset: arrowX,
      };
    }

    const pref = currentStep?.preferredPlacement || 'bottom';
    const fitsRight = targetRect.left + targetRect.width + gap + cardW < viewport.w - 16;
    const fitsLeft = targetRect.left - gap - cardW > 16;
    const fitsBottom = targetRect.top + targetRect.height + gap + estH < viewport.h - 16;
    const fitsTop = targetRect.top - gap - estH > 16;

    let placement: 'top' | 'bottom' | 'left' | 'right' = pref;
    if (pref === 'right' && !fitsRight) placement = fitsBottom ? 'bottom' : fitsTop ? 'top' : fitsLeft ? 'left' : 'bottom';
    if (pref === 'left' && !fitsLeft) placement = fitsRight ? 'right' : fitsBottom ? 'bottom' : fitsTop ? 'top' : 'bottom';
    if (pref === 'bottom' && !fitsBottom) placement = fitsTop ? 'top' : fitsRight ? 'right' : fitsLeft ? 'left' : 'bottom';
    if (pref === 'top' && !fitsTop) placement = fitsBottom ? 'bottom' : fitsRight ? 'right' : fitsLeft ? 'left' : 'top';

    let top = targetRect.top + targetRect.height + gap;
    let left = targetCenterX - cardW / 2;
    let side: 'top' | 'bottom' | 'left' | 'right' = 'top';

    if (placement === 'right') {
      left = targetRect.left + targetRect.width + gap;
      top = targetCenterY - estH / 2;
      side = 'left';
    } else if (placement === 'left') {
      left = targetRect.left - gap - cardW;
      top = targetCenterY - estH / 2;
      side = 'right';
    } else if (placement === 'top') {
      top = targetRect.top - gap - estH;
      side = 'bottom';
    } else {
      top = targetRect.top + targetRect.height + gap;
      side = 'top';
    }

    left = Math.max(16, Math.min(left, viewport.w - cardW - 16));
    top = Math.max(16, Math.min(top, viewport.h - estH - 16));

    const offset =
      side === 'top' || side === 'bottom'
        ? Math.max(24, Math.min(targetCenterX - left, cardW - 24))
        : Math.max(24, Math.min(targetCenterY - top, estH - 24));

    return {
      popoverStyle: { position: 'fixed', top, left, width: cardW, zIndex: 10002 },
      arrowSide: side,
      arrowOffset: offset,
    };
  }, [targetRect, isMobile, viewport, currentStep]);

  if (subLoading || !hasActiveSubscription || !activeTour || !currentStep) return null;

  const progressPct = totalSteps > 0 ? ((stepIndex + 1) / totalSteps) * 100 : 100;

  return (
    <>
      {/* Clean Dimmed Backdrop around Spotlight Cutout (no blur) */}
      {targetRect ? (
        <>
          {/* Top dimmed region */}
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              height: Math.max(0, targetRect.top),
              background: isDark ? 'rgba(9, 9, 11, 0.42)' : 'rgba(9, 9, 11, 0.24)',
              zIndex: 10000,
              pointerEvents: 'auto',
            }}
          />
          {/* Left dimmed region */}
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: targetRect.top,
              left: 0,
              width: Math.max(0, targetRect.left),
              height: targetRect.height,
              background: isDark ? 'rgba(9, 9, 11, 0.42)' : 'rgba(9, 9, 11, 0.24)',
              zIndex: 10000,
              pointerEvents: 'auto',
            }}
          />
          {/* Right dimmed region */}
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: targetRect.top,
              left: targetRect.left + targetRect.width,
              right: 0,
              height: targetRect.height,
              background: isDark ? 'rgba(9, 9, 11, 0.42)' : 'rgba(9, 9, 11, 0.24)',
              zIndex: 10000,
              pointerEvents: 'auto',
            }}
          />
          {/* Bottom dimmed region */}
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: targetRect.top + targetRect.height,
              left: 0,
              right: 0,
              bottom: 0,
              background: isDark ? 'rgba(9, 9, 11, 0.42)' : 'rgba(9, 9, 11, 0.24)',
              zIndex: 10000,
              pointerEvents: 'auto',
            }}
          />
        </>
      ) : (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            inset: 0,
            background: isDark ? 'rgba(9, 9, 11, 0.42)' : 'rgba(9, 9, 11, 0.24)',
            zIndex: 10000,
            pointerEvents: 'auto',
          }}
        />
      )}

      {/* Spotlight Border */}
      {targetRect && (
        <div
          style={{
            position: 'fixed',
            top: targetRect.top,
            left: targetRect.left,
            width: targetRect.width,
            height: targetRect.height,
            borderRadius: 12,
            border: `2.5px solid ${isDark ? 'rgba(250, 250, 250, 0.9)' : '#18181b'}`,
            boxShadow: isDark
              ? '0 0 0 4px rgba(255, 255, 255, 0.16), 0 0 24px rgba(0, 0, 0, 0.5)'
              : '0 0 0 4px rgba(24, 24, 27, 0.16)',
            pointerEvents: 'none',
            zIndex: 10001,
            transition: 'all 0.22s ease',
          }}
        />
      )}

      {/* Tour Popover Card */}
      <div
        role="dialog"
        aria-label={currentStep.title}
        style={{
          ...popoverStyle,
          background: isDark ? '#111113' : '#ffffff',
          border: `1.5px solid ${isDark ? '#3f3f46' : '#d4d4d8'}`,
          borderRadius: 12,
          padding: 14,
          boxShadow: isDark
            ? '0 20px 50px rgba(0, 0, 0, 0.72)'
            : '0 16px 40px rgba(9, 9, 11, 0.18)',
          color: isDark ? '#fafafa' : '#09090b',
        }}
      >
        {/* Directional Pointer Arrow pointing to the highlighted section */}
        {arrowSide && (
          <div
            style={{
              position: 'absolute',
              width: 14,
              height: 14,
              background: isDark ? '#111113' : '#ffffff',
              borderTop: arrowSide === 'top' || arrowSide === 'left' ? `1.5px solid ${isDark ? '#3f3f46' : '#d4d4d8'}` : 'none',
              borderLeft: arrowSide === 'top' || arrowSide === 'left' ? `1.5px solid ${isDark ? '#3f3f46' : '#d4d4d8'}` : 'none',
              borderBottom: arrowSide === 'bottom' || arrowSide === 'right' ? `1.5px solid ${isDark ? '#3f3f46' : '#d4d4d8'}` : 'none',
              borderRight: arrowSide === 'bottom' || arrowSide === 'right' ? `1.5px solid ${isDark ? '#3f3f46' : '#d4d4d8'}` : 'none',
              transform: 'rotate(45deg)',
              ...(arrowSide === 'top' ? { top: -8, left: arrowOffset - 7 } : {}),
              ...(arrowSide === 'bottom' ? { bottom: -8, left: arrowOffset - 7 } : {}),
              ...(arrowSide === 'left' ? { left: -8, top: arrowOffset - 7 } : {}),
              ...(arrowSide === 'right' ? { right: -8, top: arrowOffset - 7 } : {}),
            }}
          />
        )}
        {/* Top Row: Feature Label + Step Counter + Skip X */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                padding: '3px 9px',
                borderRadius: 999,
                background: isDark ? '#27272a' : '#f4f4f5',
                color: isDark ? '#e4e4e7' : '#18181b',
              }}
            >
              {activeTour.label}
            </span>
            <span style={{ fontSize: 11, fontWeight: 600, color: isDark ? '#a1a1aa' : '#71717a' }}>
              Step {stepIndex + 1} of {totalSteps}
            </span>
          </div>
          <button
            type="button"
            aria-label="Skip tour"
            onClick={() => void finishOrSkip('skipped')}
            style={{
              background: 'none',
              border: 'none',
              color: isDark ? '#a1a1aa' : '#71717a',
              cursor: 'pointer',
              padding: 4,
              borderRadius: 6,
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Progress Bar */}
        <div
          style={{
            height: 4,
            width: '100%',
            background: isDark ? '#27272a' : '#e4e4e7',
            borderRadius: 999,
            overflow: 'hidden',
            marginBottom: 16,
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${progressPct}%`,
              background: isDark ? '#fafafa' : '#18181b',
              transition: 'width 0.25s ease',
            }}
          />
        </div>

        {/* Title & Body (Clean typography — no AI icon) */}
        <div style={{ marginBottom: 14 }}>
          <h3 style={{ fontSize: 14, fontWeight: 800, marginBottom: 4, lineHeight: 1.3 }}>
            {currentStep.title}
          </h3>
          <p style={{ fontSize: 12, lineHeight: 1.5, color: isDark ? '#a1a1aa' : '#52525b', margin: 0 }}>
            {currentStep.description}
          </p>
        </div>

        {/* Controls: Skip Tour | Back | Next / Finish */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <button
            type="button"
            onClick={() => void finishOrSkip('skipped')}
            style={{
              background: 'none',
              border: 'none',
              color: isDark ? '#a1a1aa' : '#71717a',
              fontSize: 12.5,
              fontWeight: 600,
              cursor: 'pointer',
              padding: '6px 4px',
            }}
          >
            Skip Tour
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {stepIndex > 0 && (
              <button
                type="button"
                onClick={handleBack}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '8px 12px',
                  borderRadius: 8,
                  fontSize: 12.5,
                  fontWeight: 600,
                  background: isDark ? '#18181b' : '#f4f4f5',
                  color: isDark ? '#e4e4e7' : '#27272a',
                  border: `1px solid ${isDark ? '#27272a' : '#e4e4e7'}`,
                  cursor: 'pointer',
                }}
              >
                <ChevronLeft size={14} /> Back
              </button>
            )}

            <button
              type="button"
              onClick={handleNext}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '8px 16px',
                borderRadius: 8,
                fontSize: 12.5,
                fontWeight: 700,
                background: isDark ? '#fafafa' : '#09090b',
                color: isDark ? '#09090b' : '#ffffff',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              {currentStep.isFinal ? 'Got It' : 'Next'}
              {!currentStep.isFinal && <ChevronRight size={14} />}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
