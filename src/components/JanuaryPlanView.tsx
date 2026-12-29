import {
  type MouseEvent as ReactMouseEvent,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Check, Copy, Download, Printer, RotateCcw } from 'lucide-react';
import {
  EIGHT_SETS,
  LARGE_PRICES,
  STANDARD_RECT_PRICES,
  STANDARD_SQUARE_PRICES,
  WHATSAPP_SCRIPTS,
} from '../data/january2027Plan';
import { formatUGX } from '../utils/format';
import { Expense, Order } from '../types/foliar';
import { useFoliarLedger } from '../hooks/useFoliarLedger';
import { LedgerSyncBar } from './LedgerSyncBar';
import { DeliveredOrdersFeed } from './DeliveredOrdersFeed';
import { PlanOffsetKey } from '../utils/foliarLedgerSync';
import { computeUnifiedPlanPercent } from '../utils/qaConsistencyPatch';
import { FoliarOpsHub } from './FoliarOpsHub';
import {
  B2BLead,
  deriveTopSize,
  FridaySnapshot,
  ProductionStage,
  toExtendedOrder,
} from '../utils/foliarOpsSuite';
import { PlannerStatePayload } from '../lib/firebase';

export type ViewMode = 'board' | 'timeline' | 'scripts' | 'prices';
type PriceFilter = 'key' | 'sets' | 'standard' | 'large';
type ClusterId = 'orders' | 'b2b' | 'moments' | 'proof';

export interface GoalMetric {
  key: 'revenue' | 'orders' | 'sets' | 'deals' | 'grad' | 'val' | 'reviews' | 'videos';
  label: string;
  target: number;
  step?: number;
  unit?: string;
  cluster: ClusterId;
  note?: string;
}

export interface TimelineWeek {
  id: string;
  week: string;
  dates: string;
  focus: string;
  milestone: string;
}

interface SwissState {
  doneWeeks: Record<string, boolean>;
  weekNotes: Record<string, string>;
}

interface JanuaryPlanViewProps {
  orders?: Order[];
  expenses?: Expense[];
  onAddExpense?: (expense: Expense) => void;
  onUpdateOrderStage?: (orderId: string, stage: ProductionStage) => void;
  onConvertLeadToOrder?: (lead: B2BLead) => string | void;
  b2bLeads?: B2BLead[];
  fridaySnapshots?: FridaySnapshot[];
  remotePlannerState?: PlannerStatePayload | null;
  onUpsertLead?: (lead: B2BLead) => void;
  onDeleteLead?: (leadId: string) => void;
  onSaveSnapshot?: (snapshot: FridaySnapshot) => void;
  onDeleteSnapshot?: (snapshotId: string) => void;
  onSavePlannerState?: (partial: Partial<PlannerStatePayload>, debounceMs?: number) => void;
  onNotify: (message: string) => void;
}

const STORAGE_KEY = 'foliar_swiss_jan2027_v1';

const VIEW_TABS: { id: ViewMode; label: string }[] = [
  { id: 'board', label: 'Board' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'scripts', label: 'Scripts' },
  { id: 'prices', label: 'Prices' },
];

const GOALS: GoalMetric[] = [
  {
    key: 'revenue',
    label: 'Revenue Target',
    target: 8,
    step: 0.1,
    unit: 'M UGX',
    cluster: 'orders',
    note: 'Floor 5M · Stretch 11M',
  },
  {
    key: 'orders',
    label: 'Total Orders',
    target: 30,
    cluster: 'orders',
    note: 'Avg ~UGX 140k',
  },
  {
    key: 'sets',
    label: 'Sets Sold',
    target: 5,
    cluster: 'orders',
    note: 'Multi-piece bundles',
  },
  {
    key: 'deals',
    label: 'B2B Deals',
    target: 3,
    cluster: 'b2b',
    note: 'Plus 3 Foliar Corners',
  },
  {
    key: 'grad',
    label: 'Graduation Orders',
    target: 10,
    cluster: 'moments',
    note: 'Peak 11–15 Jan · cut-off 12 Jan',
  },
  {
    key: 'val',
    label: 'Valentine Pre-Orders',
    target: 8,
    cluster: 'moments',
    note: 'By 31 Jan · 15 by 7 Feb',
  },
  {
    key: 'reviews',
    label: 'Photo Reviews',
    target: 15,
    cluster: 'proof',
    note: 'Wall photo + 1 line',
  },
  {
    key: 'videos',
    label: 'Videos Posted',
    target: 30,
    cluster: 'proof',
    note: 'TikTok, IG & Shorts',
  },
];

const TIMELINE: TimelineWeek[] = [
  {
    id: 'w1',
    week: 'Week 1',
    dates: '1–3 Jan',
    focus: 'Launch & Prices',
    milestone: '2027 prices live, Colour Club open, TEF started',
  },
  {
    id: 'w2',
    week: 'Week 2',
    dates: '4–10 Jan',
    focus: 'Wall Rescue + B2B',
    milestone: '25 B2B messages, Drop 1 (7 Jan), TEF submitted',
  },
  {
    id: 'w3',
    week: 'Week 3',
    dates: '11–17 Jan',
    focus: 'Graduation Peak',
    milestone: '12 Jan cut-off, 15 Jan deliveries, Drop 2 (14 Jan)',
  },
  {
    id: 'w4',
    week: 'Week 4',
    dates: '18–24 Jan',
    focus: 'Business Push',
    milestone: 'Close proposals, Corner 1 install, Drop 3 (21 Jan)',
  },
  {
    id: 'w5',
    week: 'Week 5',
    dates: '25–31 Jan',
    focus: "Valentine's & Close",
    milestone: 'Pre-orders open, Drop 4 (28 Jan), Month review',
  },
];

const CORE_SCRIPTS = [
  {
    id: 'core-wall',
    tag: 'Mockup reply',
    title: 'WALL Mockup Reply',
    text: "Hi [name], send a photo of your wall and we'll reply with a free mockup in 24 hours. You pay only after you see it.",
  },
  {
    id: 'core-budget',
    tag: 'January cushion',
    title: 'Budget Option',
    text: 'January is tight—our 30×40 is UGX 40k, 40×60 is 65k, and the Gift Duo is 100k, all wood-framed and pay-on-delivery.',
  },
  {
    id: 'core-b2b',
    tag: 'B2B outreach',
    title: 'B2B Café Pitch',
    text: 'Hi [name], we frame custom canvas art for Kampala spaces. Our Café & Lounge Trio is UGX 420k—may I send a free mockup of your wall?',
  },
  {
    id: 'core-deposit',
    tag: 'Sets & large',
    title: '40% Deposit Note',
    text: 'To start your set or large piece (400k+), we take a 40% MoMo commitment; balance is paid on delivery after inspection.',
  },
];

const KEY_PRICES = [
  { name: '30×40 cm', price: 'UGX 40,000', meta: 'Standard' },
  { name: '40×60 cm', price: 'UGX 65,000', meta: 'Standard' },
  { name: '60×80 cm', price: 'UGX 100,000', meta: 'Standard' },
  { name: '80×120 cm', price: 'UGX 220,000', meta: 'Standard' },
  { name: 'Gift Duo (30×40 + 40×60)', price: 'UGX 100,000', meta: 'Set' },
  { name: "Couple's Pair (2× 80×80)", price: 'UGX 340,000', meta: 'Set' },
  { name: 'Café & Lounge Trio', price: 'UGX 420,000', meta: 'B2B Set' },
  { name: 'Show-House 6-Pack', price: 'UGX 540,000', meta: 'B2B Set' },
  { name: 'Room Makeover 5 (Free Install)', price: 'UGX 700,000', meta: 'B2B Set' },
];

function loadSwissState(): SwissState {
  if (typeof window === 'undefined') {
    return { doneWeeks: {}, weekNotes: {} };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { doneWeeks: {}, weekNotes: {} };
    const parsed = JSON.parse(raw) as Partial<SwissState>;
    return {
      doneWeeks: parsed?.doneWeeks && typeof parsed.doneWeeks === 'object' ? parsed.doneWeeks : {},
      weekNotes: parsed?.weekNotes && typeof parsed.weekNotes === 'object' ? parsed.weekNotes : {},
    };
  } catch {
    return { doneWeeks: {}, weekNotes: {} };
  }
}

function useAnimatedNumber(target: number, decimals = 0): string {
  const [display, setDisplay] = useState(target);
  const previousRef = useRef(target);

  useEffect(() => {
    const startVal = previousRef.current;
    const diff = target - startVal;
    if (diff === 0) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      previousRef.current = target;
      setDisplay(target);
      return;
    }

    const duration = 320;
    const startTime = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // Cubic ease-out matching --sw-ease
      const eased = 1 - Math.pow(1 - t, 3);
      const current = startVal + diff * eased;
      setDisplay(current);
      if (t < 1) {
        frameId = window.requestAnimationFrame(tick);
      } else {
        previousRef.current = target;
        setDisplay(target);
      }
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [target]);

  if (decimals > 0) {
    return display.toFixed(decimals);
  }
  return Math.round(display).toString();
}

function AnimatedCount({ value, decimals = 0 }: { value: number; decimals?: number }) {
  const formatted = useAnimatedNumber(value, decimals);
  return <>{formatted}</>;
}

export function JanuaryPlanView({
  orders = [],
  expenses = [],
  onAddExpense,
  onUpdateOrderStage,
  onConvertLeadToOrder,
  b2bLeads,
  fridaySnapshots,
  remotePlannerState,
  onUpsertLead,
  onDeleteLead,
  onSaveSnapshot,
  onDeleteSnapshot,
  onSavePlannerState,
  onNotify,
}: JanuaryPlanViewProps) {
  const [view, setView] = useState<ViewMode>('board');
  const [priceFilter, setPriceFilter] = useState<PriceFilter>('key');
  const [showMoreScripts, setShowMoreScripts] = useState(false);
  const [showDeliveredLog, setShowDeliveredLog] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [copiedId, setCopiedId] = useState<string>('');
  const [state, setState] = useState<SwissState>(() => loadSwissState());

  const {
    ledgerOrders,
    ledgerExpenses,
    orderMeta,
    rollup,
    moneySummary,
    manualOffsets,
    extraManualValues,
    updateOrderMeta,
    adjustOffset,
    adjustExtraValue,
    addExpense,
    resetManualAdjustments,
  } = useFoliarLedger({
    orders,
    expenses,
    onAddAppExpense: onAddExpense,
    remoteMeta: remotePlannerState
      ? {
          orderMeta: remotePlannerState.orderMeta as Record<string, import('../utils/foliarLedgerSync').OrderLedgerMeta>,
          manualOffsets: remotePlannerState.manualOffsets as Partial<Record<PlanOffsetKey, number>>,
          extraManualValues: remotePlannerState.extraManualValues,
        }
      : null,
    onPersistMeta: (next) => {
      onSavePlannerState?.(
        {
          orderMeta: next.orderMeta,
          manualOffsets: next.manualOffsets as Record<string, number>,
          extraManualValues: next.extraManualValues,
        },
        600
      );
    },
  });

  const extendedOrders = useMemo(
    () => orders.map((o) => toExtendedOrder(o, orderMeta[o.id])),
    [orders, orderMeta]
  );

  const topSize = useMemo(() => deriveTopSize(orders), [orders]);

  // Sliding pill measurement
  const pillRefs = useRef<Record<ViewMode, HTMLButtonElement | null>>({
    board: null,
    timeline: null,
    scripts: null,
    prices: null,
  });
  const [indicator, setIndicator] = useState<{ left: number; width: number }>({
    left: 4,
    width: 78,
  });

  useLayoutEffect(() => {
    const updateIndicator = () => {
      const btn = pillRefs.current[view];
      if (!btn) return;
      setIndicator({
        left: btn.offsetLeft,
        width: btn.offsetWidth,
      });
    };
    updateIndicator();
    window.addEventListener('resize', updateIndicator);
    return () => window.removeEventListener('resize', updateIndicator);
  }, [view]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  // Apply remote Firestore planner state updates (doneWeeks, weekNotes)
  useEffect(() => {
    if (!remotePlannerState) return;
    setState((prev) => {
      const nextDone = remotePlannerState.doneWeeks ?? prev.doneWeeks;
      const nextNotes = remotePlannerState.weekNotes ?? prev.weekNotes;
      if (
        JSON.stringify(prev.doneWeeks) === JSON.stringify(nextDone) &&
        JSON.stringify(prev.weekNotes) === JSON.stringify(nextNotes)
      ) {
        return prev;
      }
      return { doneWeeks: nextDone, weekNotes: nextNotes };
    });
  }, [remotePlannerState]);

  const getGoalValue = (key: GoalMetric['key']): number => {
    switch (key) {
      case 'revenue':
        return rollup.revenueMillions;
      case 'orders':
        return rollup.ordersCount;
      case 'sets':
        return rollup.setsCount;
      case 'deals':
        return rollup.b2bDealsCount;
      case 'grad':
        return rollup.graduationCount;
      case 'val':
        return rollup.valentineCount;
      case 'reviews':
        return rollup.reviewsCount;
      case 'videos':
      default:
        return Number(extraManualValues.videos ?? 0);
    }
  };

  const stepGoal = (key: GoalMetric['key'], delta: number, step = 1) => {
    if (delta < 0 && getGoalValue(key) <= 0) return;

    const offsetMap: Partial<Record<GoalMetric['key'], { field: PlanOffsetKey; mult: number }>> = {
      revenue: { field: 'revenueUgx', mult: 1_000_000 },
      orders: { field: 'ordersCount', mult: 1 },
      sets: { field: 'setsCount', mult: 1 },
      deals: { field: 'b2bDealsCount', mult: 1 },
      grad: { field: 'graduationCount', mult: 1 },
      val: { field: 'valentineCount', mult: 1 },
      reviews: { field: 'reviewsCount', mult: 1 },
    };

    const mapped = offsetMap[key];
    if (mapped) {
      adjustOffset(mapped.field, delta * step * mapped.mult);
    } else {
      adjustExtraValue(key, delta, step);
    }
  };

  const overallPct = useMemo(() => {
    const actuals: Record<string, number> = {
      revenue: rollup.revenueMillions,
      orders: rollup.ordersCount,
      sets: rollup.setsCount,
      deals: rollup.b2bDealsCount,
      grad: rollup.graduationCount,
      val: rollup.valentineCount,
      reviews: rollup.reviewsCount,
      videos: Number(extraManualValues.videos ?? 0),
    };
    return computeUnifiedPlanPercent(actuals, GOALS);
  }, [rollup, extraManualValues]);

  const doneWeekCount = useMemo(
    () => TIMELINE.filter((w) => Boolean(state.doneWeeks[w.id])).length,
    [state.doneWeeks]
  );

  const visibleGoals = GOALS;

  const handleCardMove = (e: ReactMouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
  };

  const copyToClipboard = async (text: string, id: string, toastMsg: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } finally {
        document.body.removeChild(ta);
      }
    }
    setCopiedId(id);
    onNotify(toastMsg);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === id ? '' : prev));
    }, 1500);
  };

  const copyRecap = () => {
    const lines = GOALS.map((g) => {
      const val = getGoalValue(g.key);
      const suffix = g.unit ? ` ${g.unit}` : '';
      return `${g.label}: ${val}/${g.target}${suffix}`;
    });
    const text = [
      `FOLIAR JAN 2027 — ${overallPct}%`,
      'Wall Makeover Month ("New year, new walls.")',
      '',
      ...lines,
      '',
      `Realized Revenue (Delivered): ${formatUGX(rollup.revenueUgx)}`,
      `Realized Outflows (COGS + Overhead): ${formatUGX(moneySummary.realizedTotalOutflowsUgx)}`,
      `Net Money Available: ${formatUGX(moneySummary.netMoneyAvailableUgx)} (${rollup.marginPct}% · ${rollup.marginStatus})`,
      `Committed Order Costs (Pending ${rollup.pendingOrdersCount}): ${formatUGX(moneySummary.committedOrderCogsUgx)}`,
      `Pipeline (Pending): ${formatUGX(rollup.pipelineUgx)} (Est. Net w/ Pending: ${formatUGX(moneySummary.projectedNetAfterPendingUgx)})`,
      `Timeline weeks done: ${doneWeekCount}/${TIMELINE.length}`,
    ].join('\n');
    void copyToClipboard(text, 'recap', 'WhatsApp recap copied');
  };

  const exportJson = () => {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            exportedAt: new Date().toISOString(),
            rollup,
            ledgerOrders,
            ledgerExpenses,
            manualOffsets,
            extraManualValues,
            doneWeeks: state.doneWeeks,
            weekNotes: state.weekNotes,
          },
          null,
          2
        ),
      ],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'foliar-swiss-jan2027.json';
    a.click();
    URL.revokeObjectURL(url);
    onNotify('JSON backup exported');
  };

  const handleReset = () => {
    resetManualAdjustments();
    setState({ doneWeeks: {}, weekNotes: {} });
    setConfirmReset(false);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    onNotify('Plan adjustments reset (orders & expenses kept)');
  };

  const displayedScripts = showMoreScripts
    ? [
        ...CORE_SCRIPTS,
        ...WHATSAPP_SCRIPTS.map((s) => ({
          id: s.id,
          tag: s.tag,
          title: s.title,
          text: s.body,
        })),
      ]
    : CORE_SCRIPTS;

  return (
    <section
      id="january-plan"
      className="w-full max-w-[1180px] mx-auto bg-white text-[#0A0A0A] pb-12"
      style={{ fontFeatureSettings: '"tnum" 1, "cv02" 1' }}
    >
      {/* Sticky Compact Swiss Header */}
      <header className="sticky top-0 md:top-[58px] z-20 -mx-4 md:mx-0 px-4 md:px-0 py-4 bg-white/95 backdrop-blur-md border-b border-black/[0.12] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#5A5A5A]">
            Foliar · Kampala · January 2027
          </p>
          <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-[-0.03em] text-[#0A0A0A] mt-0.5 text-balance">
            Wall Makeover Month —{' '}
            <span className="font-mono tabular-nums">
              <AnimatedCount value={overallPct} />%
            </span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={copyRecap}
            className="min-h-[44px] px-4 rounded-full bg-[#0A0A0A] text-white text-xs sm:text-sm font-medium inline-flex items-center gap-2 hover:bg-[#232329] active:scale-[0.96] transition-all cursor-pointer whitespace-nowrap"
          >
            {copiedId === 'recap' ? (
              <Check className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <Copy className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>{copiedId === 'recap' ? 'Copied' : 'Copy Recap'}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[44px] px-4 rounded-full border border-black/[0.18] bg-white text-[#0A0A0A] text-xs sm:text-sm font-medium inline-flex items-center gap-2 hover:bg-[#F5F5F4] active:scale-[0.96] transition-all cursor-pointer whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5 shrink-0" />
            <span>Print</span>
          </button>

          <button
            type="button"
            onClick={exportJson}
            className="min-h-[44px] px-4 rounded-full border border-black/[0.18] bg-white text-[#0A0A0A] text-xs sm:text-sm font-medium inline-flex items-center gap-2 hover:bg-[#F5F5F4] active:scale-[0.96] transition-all cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 shrink-0" />
            <span>Export JSON</span>
          </button>

          {confirmReset ? (
            <div className="inline-flex items-center gap-1 rounded-full border border-black/[0.18] bg-[#F5F5F4] p-1">
              <button
                type="button"
                onClick={handleReset}
                className="min-h-[36px] px-3.5 rounded-full bg-[#0A0A0A] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[36px] px-3 rounded-full text-xs font-medium text-[#5A5A5A] hover:text-[#0A0A0A] cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="min-h-[44px] px-4 rounded-full border border-black/[0.18] bg-white text-[#0A0A0A] text-xs sm:text-sm font-medium inline-flex items-center gap-2 hover:bg-[#F5F5F4] active:scale-[0.96] transition-all cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </header>

      {/* Live Orders & Expenses Sync Bar */}
      <div className="mt-6 space-y-4">
        <LedgerSyncBar
          rollup={rollup}
          moneySummary={moneySummary}
          orders={ledgerOrders}
          showDeliveredLog={showDeliveredLog}
          onToggleDeliveredLog={() => setShowDeliveredLog((v) => !v)}
          onAddExpense={addExpense}
          onUpdateOrderMeta={updateOrderMeta}
          onNotify={onNotify}
        />

        {showDeliveredLog && (
          <div className="sw-enter space-y-2">
            <div className="flex items-center justify-between px-1">
              <h2 className="font-display text-sm font-bold text-[#0A0A0A]">
                Delivered Orders Log ({rollup.deliveredFeed.length})
              </h2>
              <span className="text-[11px] font-mono tabular-nums text-[#5A5A5A]">
                Only delivered orders compute into realized totals
              </span>
            </div>
            <DeliveredOrdersFeed items={rollup.deliveredFeed} />
          </div>
        )}
      </div>

      {/* Sliding Pill View Switcher */}
      <div className="mt-7 mb-6 flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Planner views"
          className="relative inline-flex items-center p-1 rounded-full border border-black/[0.12] bg-[#F5F5F4]"
        >
          <span
            aria-hidden="true"
            className="absolute top-1 bottom-1 rounded-full bg-[#0A0A0A] transition-[transform,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
            style={{
              width: `${indicator.width}px`,
              transform: `translateX(${indicator.left - 4}px)`,
            }}
          />
          {VIEW_TABS.map((tab) => {
            const isActive = view === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  pillRefs.current[tab.id] = el;
                }}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setView(tab.id)}
                className={`relative z-10 min-h-[42px] px-4 sm:px-5 rounded-full text-xs sm:text-sm font-medium whitespace-nowrap cursor-pointer transition-colors duration-200 ${
                  isActive ? 'text-white font-semibold' : 'text-[#0A0A0A] hover:text-[#5A5A5A]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {view === 'timeline' && (
          <span className="text-xs font-mono tabular-nums text-[#5A5A5A]">
            {doneWeekCount} / {TIMELINE.length} weeks completed
          </span>
        )}

        {view === 'scripts' && (
          <button
            type="button"
            onClick={() => setShowMoreScripts((v) => !v)}
            className="min-h-[40px] px-4 rounded-full border border-black/[0.14] bg-white text-xs font-medium text-[#0A0A0A] hover:bg-[#F5F5F4] cursor-pointer whitespace-nowrap"
          >
            {showMoreScripts ? 'Show 4 Core' : `Show All (${CORE_SCRIPTS.length + WHATSAPP_SCRIPTS.length})`}
          </button>
        )}

        {view === 'prices' && (
          <div className="inline-flex p-1 rounded-full bg-[#F5F5F4] border border-black/[0.10] overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'key', label: 'Key List' },
                { id: 'sets', label: '8 Sets' },
                { id: 'standard', label: 'Standard' },
                { id: 'large', label: 'Large' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPriceFilter(opt.id)}
                className={`min-h-[36px] px-3.5 rounded-full text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
                  priceFilter === opt.id
                    ? 'bg-[#0A0A0A] text-white font-semibold'
                    : 'text-[#5A5A5A] hover:text-[#0A0A0A]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* VIEW: Board (12-Column / Fluid Hairline Swiss Grid) */}
      {view === 'board' && (
        <div
          key="board-all"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-px bg-black/[0.12] border border-black/[0.12] rounded-[20px] overflow-hidden"
        >
          {visibleGoals.map((goal, idx) => {
            const val = getGoalValue(goal.key);
            const pct = Math.min(100, Math.round((val / goal.target) * 100));
            const decimals = goal.key === 'revenue' ? 2 : 0;
            const spanClass = 'lg:col-span-3';

            return (
              <div
                key={goal.key}
                onMouseMove={handleCardMove}
                style={{ animationDelay: `${idx * 35}ms` }}
                className={`sw-card sw-enter bg-white p-5 sm:p-6 flex flex-col justify-between gap-4 ${spanClass}`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#5A5A5A]">
                    <span>{goal.label}</span>
                    <span className="font-mono tabular-nums">{pct}%</span>
                  </div>
                  <div className="font-display text-3xl font-bold tracking-tight text-[#0A0A0A] tabular-nums">
                    <AnimatedCount value={val} decimals={decimals} />
                    <span className="text-sm font-normal text-[#5A5A5A] ml-1.5">
                      / {goal.target} {goal.unit ?? ''}
                    </span>
                  </div>
                  {goal.note && (
                    <p className="text-[11px] text-[#5A5A5A]">{goal.note}</p>
                  )}
                </div>

                <div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => stepGoal(goal.key, -1, goal.step)}
                      aria-label={`Decrease ${goal.label}`}
                      className="flex-1 min-h-[44px] rounded-full border border-black/[0.16] bg-white text-[#0A0A0A] flex items-center justify-center hover:bg-[#F5F5F4] active:scale-[0.96] transition-all cursor-pointer font-mono text-sm font-medium"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      onClick={() => stepGoal(goal.key, 1, goal.step)}
                      aria-label={`Increase ${goal.label}`}
                      className="flex-1 min-h-[44px] rounded-full bg-[#0A0A0A] text-white flex items-center justify-center hover:bg-[#232329] active:scale-[0.96] transition-all cursor-pointer font-mono text-sm font-medium"
                    >
                      +
                    </button>
                  </div>

                  <div className="mt-3.5 h-1 w-full rounded-full bg-[#F5F5F4] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#0A0A0A] transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW: Timeline (5-Week Hairline Grid with Done Toggle + Saveable Note) */}
      {view === 'timeline' && (
        <div
          key="timeline"
          className="grid grid-cols-1 gap-px bg-black/[0.12] border border-black/[0.12] rounded-[20px] overflow-hidden"
        >
          {TIMELINE.map((w, idx) => {
            const done = Boolean(state.doneWeeks[w.id]);
            const noteVal = state.weekNotes[w.id] ?? '';

            return (
              <div
                key={w.id}
                onMouseMove={handleCardMove}
                style={{ animationDelay: `${idx * 45}ms` }}
                className={`sw-card sw-enter bg-white p-5 sm:p-6 transition-opacity duration-200 ${
                  done ? 'opacity-60' : ''
                }`}
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                  <label className="lg:col-span-7 flex items-start gap-4 cursor-pointer min-h-[44px]">
                    <span className="pt-0.5 shrink-0">
                      <input
                        type="checkbox"
                        checked={done}
                        onChange={() => {
                          const nextDone = { ...state.doneWeeks, [w.id]: !done };
                          setState((prev) => ({
                            ...prev,
                            doneWeeks: nextDone,
                          }));
                          onSavePlannerState?.({ doneWeeks: nextDone }, 400);
                          onNotify(done ? `${w.week} reopened` : `${w.week} marked done`);
                        }}
                        className="sr-only"
                      />
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-md border transition-colors ${
                          done
                            ? 'bg-[#0A0A0A] border-[#0A0A0A] text-white'
                            : 'bg-white border-black/30'
                        }`}
                      >
                        {done && <Check className="h-3.5 w-3.5" strokeWidth={2.8} />}
                      </span>
                    </span>

                    <div className="space-y-1 min-w-0">
                      <div className="text-xs font-mono tabular-nums text-[#5A5A5A]">
                        {w.week} · {w.dates}
                      </div>
                      <h3
                        className={`font-display text-lg font-bold tracking-tight text-[#0A0A0A] ${
                          done ? 'line-through' : ''
                        }`}
                      >
                        {w.focus}
                      </h3>
                      <p className="text-sm text-[#5A5A5A] leading-relaxed">{w.milestone}</p>
                    </div>
                  </label>

                  <div className="lg:col-span-5 flex items-center gap-2 pl-10 lg:pl-0">
                    <input
                      type="text"
                      value={noteVal}
                      onChange={(e) => {
                        const nextNotes = { ...state.weekNotes, [w.id]: e.target.value };
                        setState((prev) => ({
                          ...prev,
                          weekNotes: nextNotes,
                        }));
                        onSavePlannerState?.({ weekNotes: nextNotes }, 1200);
                      }}
                      placeholder={`Note for ${w.week}...`}
                      aria-label={`Note for ${w.week}`}
                      className="flex-1 min-w-0 min-h-[44px] px-4 rounded-full bg-[#F5F5F4] border border-transparent text-xs sm:text-sm text-[#0A0A0A] placeholder:text-[#5A5A5A]/70 focus:outline-none focus:bg-white focus:border-black/25"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        onSavePlannerState?.({ weekNotes: state.weekNotes }, 0);
                        onNotify(`${w.week} note saved`);
                      }}
                      className="min-h-[44px] px-4 rounded-full border border-black/[0.16] bg-white text-xs font-medium text-[#0A0A0A] hover:bg-[#F5F5F4] active:scale-[0.96] transition-all cursor-pointer whitespace-nowrap"
                    >
                      Save
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW: Scripts */}
      {view === 'scripts' && (
        <div
          key={`scripts-${showMoreScripts ? 'all' : 'core'}`}
          className="grid grid-cols-1 md:grid-cols-2 gap-px bg-black/[0.12] border border-black/[0.12] rounded-[20px] overflow-hidden"
        >
          {displayedScripts.map((s, idx) => {
            const isCopied = copiedId === s.id;
            return (
              <article
                key={s.id}
                onMouseMove={handleCardMove}
                style={{ animationDelay: `${idx * 35}ms` }}
                className="sw-card sw-enter bg-white p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-2">
                  <div className="text-xs text-[#5A5A5A]">{s.tag}</div>
                  <h3 className="font-display text-lg font-bold tracking-tight text-[#0A0A0A]">
                    {s.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[#5A5A5A]">{s.text}</p>
                </div>

                <button
                  type="button"
                  onClick={() => void copyToClipboard(s.text, s.id, 'Script copied')}
                  className={`self-start min-h-[44px] px-4 rounded-full inline-flex items-center gap-2 text-xs font-medium active:scale-[0.96] transition-all cursor-pointer ${
                    isCopied
                      ? 'bg-[#0A0A0A] text-white'
                      : 'border border-black/[0.18] bg-white text-[#0A0A0A] hover:bg-[#F5F5F4]'
                  }`}
                >
                  {isCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{isCopied ? 'Copied' : 'Copy Script'}</span>
                </button>
              </article>
            );
          })}
        </div>
      )}

      {/* VIEW: Prices */}
      {view === 'prices' && (
        <div key={`prices-${priceFilter}`} className="sw-enter">
          {priceFilter === 'key' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-black/[0.12] border border-black/[0.12] rounded-[20px] overflow-hidden">
              {KEY_PRICES.map((p, idx) => (
                <div
                  key={p.name}
                  onMouseMove={handleCardMove}
                  style={{ animationDelay: `${idx * 30}ms` }}
                  className="sw-card sw-enter bg-white p-5 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] text-[#5A5A5A]">{p.meta}</div>
                    <div className="font-semibold text-sm text-[#0A0A0A] mt-0.5">{p.name}</div>
                  </div>
                  <span className="font-mono tabular-nums font-bold text-sm text-[#0A0A0A] whitespace-nowrap shrink-0">
                    {p.price}
                  </span>
                </div>
              ))}
            </div>
          )}

          {priceFilter === 'sets' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-black/[0.12] border border-black/[0.12] rounded-[20px] overflow-hidden">
              {EIGHT_SETS.map((set, idx) => (
                <div
                  key={set.name}
                  onMouseMove={handleCardMove}
                  style={{ animationDelay: `${idx * 30}ms` }}
                  className="sw-card sw-enter bg-white p-5 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-[#0A0A0A]">{set.name}</div>
                    <div className="text-xs font-mono text-[#5A5A5A] mt-0.5">{set.pieces}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono tabular-nums font-bold text-sm text-[#0A0A0A]">
                      {formatUGX(set.price)}
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-[#5A5A5A]">
                      Save {(set.separately - set.price).toLocaleString('en-UG')}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {priceFilter === 'standard' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-black/[0.12] border border-black/[0.12] rounded-[20px] overflow-hidden">
              {[...STANDARD_RECT_PRICES, ...STANDARD_SQUARE_PRICES].map((row, idx) => (
                <div
                  key={row.size}
                  onMouseMove={handleCardMove}
                  style={{ animationDelay: `${idx * 20}ms` }}
                  className="sw-card sw-enter bg-white px-5 py-4 flex items-center justify-between gap-3"
                >
                  <span className="font-mono text-sm text-[#0A0A0A]">{row.size} cm</span>
                  <span className="font-mono tabular-nums font-bold text-sm text-[#0A0A0A]">
                    {formatUGX(row.price)}
                  </span>
                </div>
              ))}
            </div>
          )}

          {priceFilter === 'large' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-black/[0.12] border border-black/[0.12] rounded-[20px] overflow-hidden">
              {LARGE_PRICES.map((row, idx) => (
                <div
                  key={row.size}
                  onMouseMove={handleCardMove}
                  style={{ animationDelay: `${idx * 20}ms` }}
                  className="sw-card sw-enter bg-white px-5 py-4 flex items-center justify-between gap-3"
                >
                  <span className="font-mono text-sm text-[#0A0A0A]">{row.size} cm</span>
                  <span className="font-mono tabular-nums font-bold text-sm text-[#0A0A0A]">
                    {formatUGX(row.price)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* v1.0 Operations Engine: Stages, CRM, B2B Pipeline, Friday Snapshots */}
      <FoliarOpsHub
        orders={extendedOrders}
        netMoneyUgx={moneySummary.netMoneyAvailableUgx}
        revenueUgx={rollup.revenueUgx}
        outflowsUgx={moneySummary.realizedTotalOutflowsUgx}
        marginPct={rollup.marginPct}
        setsCount={rollup.setsCount}
        topSize={topSize}
        videosPostedDefault={Number(extraManualValues.videos ?? 0)}
        onUpdateOrderStage={(orderId, stage) => {
          if (onUpdateOrderStage) {
            onUpdateOrderStage(orderId, stage);
          } else {
            onNotify(`Stage set to ${stage.replace(/_/g, ' ')}`);
          }
        }}
        onConvertLeadToOrder={(lead) => {
          if (onConvertLeadToOrder) {
            const newOrderId = onConvertLeadToOrder(lead);
            if (typeof newOrderId === 'string' && newOrderId) {
              updateOrderMeta(newOrderId, { channel: 'b2b' });
            }
          } else {
            onNotify(`Lead ready to convert: ${lead.name}`);
          }
        }}
        externalLeads={b2bLeads}
        externalSnapshots={fridaySnapshots}
        onUpsertLead={onUpsertLead}
        onDeleteLead={onDeleteLead}
        onSaveSnapshot={onSaveSnapshot}
        onDeleteSnapshot={onDeleteSnapshot}
        onNotify={onNotify}
      />
    </section>
  );
}

export default JanuaryPlanView;
