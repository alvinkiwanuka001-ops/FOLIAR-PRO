import { type ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Calendar,
  Check,
  Clock,
  Copy,
  Download,
  FileText,
  Layers,
  MessageSquare,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  StickyNote,
  Target,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  DAILY_TIMETABLE,
  EIGHT_SETS,
  LARGE_PRICES,
  NEVER_LIST,
  QUOTING_EXAMPLES,
  STANDARD_RECT_PRICES,
  STANDARD_SQUARE_PRICES,
  WHATSAPP_SCRIPTS,
} from '../data/january2027Plan';
import { createId, formatUGX } from '../utils/format';

const STORAGE_KEY = 'foliar_jan2027_dock_v1';

type DockPanelId =
  | 'targets'
  | 'campaigns'
  | 'tasks'
  | 'scripts'
  | 'sets'
  | 'guardrails'
  | 'lanes'
  | 'recap';

type PriceSubView = 'sets' | 'standard' | 'large' | 'examples';

interface GoalMetric {
  key: string;
  label: string;
  target: number;
  step?: number;
  unit?: string;
  helper?: string;
  maxIdealZero?: boolean;
}

interface BrandGoal {
  id: string;
  buttonLabel: string;
  headline: string;
  summary: string;
  metrics: GoalMetric[];
  steps: string[];
}

interface SimpleTask {
  id: string;
  window: string;
  lane: string;
  title: string;
  detail: string;
  guideSteps: string[];
  linkedScriptId?: string;
  isCustom?: boolean;
}

interface CampaignItem {
  id: string;
  label: string;
  shortLabel: string;
  dates: string;
  goal: string;
  offer: string;
  execution: string;
  owner: string;
}

interface TeamLaneInfo {
  lane: string;
  job: string;
  targets: string;
}

interface DockState {
  metrics: Record<string, number>;
  done: Record<string, boolean>;
  notes: Record<string, string>;
  customTasks: SimpleTask[];
}

interface JanuaryPlanViewProps {
  onNotify: (message: string) => void;
}

const ACTION_BUTTONS: { id: DockPanelId; label: string; icon: typeof Target }[] = [
  { id: 'targets', label: 'Targets', icon: Target },
  { id: 'campaigns', label: 'Campaigns', icon: Calendar },
  { id: 'tasks', label: 'Simple Tasks', icon: Check },
  { id: 'scripts', label: 'Scripts', icon: MessageSquare },
  { id: 'sets', label: 'Sets & Sizes', icon: Layers },
  { id: 'guardrails', label: 'Guardrails', icon: ShieldCheck },
  { id: 'lanes', label: 'Team Lanes', icon: Users },
  { id: 'recap', label: 'Friday Recap', icon: FileText },
];

const BRAND_GOALS: BrandGoal[] = [
  {
    id: 'proof',
    buttonLabel: 'Proof & Reach',
    headline: 'Make strangers trust Foliar fast',
    summary: '15 reviews · 2 case studies · 400 WA contacts · 30 videos',
    metrics: [
      { key: 'reviews', label: 'Photo reviews', target: 15 },
      { key: 'caseStudies', label: 'Case studies', target: 2, helper: 'Cinema + 1 business' },
      { key: 'contacts', label: 'New WA contacts', target: 400, step: 10 },
      { key: 'videos', label: 'Videos posted', target: 30 },
    ],
    steps: [
      'Ask every delivered buyer for 1 wall photo and a one-line review.',
      'Move TikTok and Instagram viewers straight to WhatsApp and Colour Club.',
      'Publish 2 case studies: Doomsday cinema and 1 business wall install.',
      'Keep captions clear with size in cm and one call to action: WhatsApp WALL.',
    ],
  },
  {
    id: 'mix',
    buttonLabel: 'High-Value Mix',
    headline: 'Hit UGX 8M without living on tiny orders',
    summary: 'UGX 8M rev · 30 orders · 5 sets · 3 B2B deals',
    metrics: [
      { key: 'revenue', label: 'Revenue (UGX M)', target: 8, step: 0.1, unit: 'M', helper: 'Floor 5M · Stretch 11M' },
      { key: 'orders', label: 'Total orders', target: 30 },
      { key: 'sets', label: 'Sets sold', target: 5 },
      { key: 'deals', label: 'B2B deals', target: 3, helper: 'Plus 3 Foliar Corners' },
    ],
    steps: [
      'Guide cash-tight buyers to 40k–100k pieces or the Gift Duo (UGX 100,000).',
      'Balance volume with 5 multi-piece sets and 3 café, salon, or office deals (~1.2M each).',
      'Never discount on chat—offer a smaller size or a free hanging kit on first orders.',
    ],
  },
  {
    id: 'moments',
    buttonLabel: 'Moment Windows',
    headline: 'Ride calendar spikes cleanly',
    summary: '10 graduation orders · 8 Valentine pre-orders by 31 Jan',
    metrics: [
      { key: 'gradOrders', label: 'Graduation orders', target: 10, helper: 'Peak 11–15 Jan' },
      { key: 'valOrders', label: 'Valentine pre-orders (Jan)', target: 8, helper: '15 by 7 Feb cut-off' },
    ],
    steps: [
      'Graduation (peak 11–15 Jan): lock orders by 12 Jan for delivery by 15 Jan.',
      "Valentine's (opens 25 Jan): lead with 30×40 (40k), Gift Duo (100k), and Couple's Pair (340k).",
      'Keep pre-cut frames ready in 40×60, 50×70, 60×80, and 80×120 so orders ship in 2–3 days.',
    ],
  },
  {
    id: 'discipline',
    buttonLabel: 'Brand Discipline',
    headline: 'Speed + zero-remake operations',
    summary: '205 chats · 80 mockups · 100 B2B outreach · 0 unapproved prints',
    metrics: [
      { key: 'chats', label: 'WA chats', target: 205, step: 5 },
      { key: 'mockups', label: 'Mockups sent', target: 80, step: 2 },
      { key: 'outreach', label: 'B2B outreach', target: 100, step: 5 },
      { key: 'unapprovedPrints', label: 'Unapproved prints', target: 0, maxIdealZero: true, helper: 'Keep at 0 all month' },
    ],
    steps: [
      'Reply to every WhatsApp message within 15 minutes (8am–9pm EAT) using the saved scripts.',
      'Save an approved mockup screenshot and confirmed address before printing any custom piece.',
      'Reconcile cash, orders, and mobile money every evening at 6:00pm.',
    ],
  },
];

const DEFAULT_TASKS: SimpleTask[] = [
  {
    id: 't1',
    window: 'Prep',
    lane: 'Founder',
    title: 'Lock prices, deposits & 6 lanes',
    detail: 'Confirm the 2027 published list, 40% commitment deposit on 400k+ sets and large pieces, and 50–70% B2B deposit above 800k.',
    guideSteps: [
      'Confirm whether UGX 20,000 nails cost is per piece or per order.',
      'Confirm carpenter black wooden finish quote and wide printer roll capacity (150–180 cm heights).',
      'Assign each of the 6 lanes in writing and send the 2027 prices broadcast.',
    ],
    linkedScriptId: 'broadcast',
  },
  {
    id: 't2',
    window: '1–10 Jan',
    lane: 'Care & Design',
    title: 'Send wall mockups in 24h',
    detail: 'Turn every "WALL" photo into a clean room preview within 24 hours. Offer a free hanging kit on the first 10 orders.',
    guideSteps: [
      'Reply within 15 minutes asking which room the piece is for.',
      'Drop the customer photo into the blank-wall template with 2–3 size options.',
      'Quote Good / Better / Best from the published price list with frame included.',
    ],
    linkedScriptId: 'first-reply',
  },
  {
    id: 't3',
    window: 'Weekly',
    lane: 'Content',
    title: 'Post 1 Wall Rescue clip',
    detail: 'Film real bare walls turning into framed Foliar pieces (before, tape measure, mockup, hanging, reveal).',
    guideSteps: [
      'Get customer permission before filming people or recognizable home spaces.',
      'Add subtitles, include the size in cm in the caption, and keep the price visible.',
      'End with one call to action: "WhatsApp WALL for a free mockup."',
    ],
  },
  {
    id: 't4',
    window: '4–31 Jan',
    lane: 'Sales',
    title: 'Follow up 5 cafés & salons',
    detail: 'Keep a steady cadence of 25 B2B outreach messages per week to cafés, salons, offices, and Airbnb hosts.',
    guideSteps: [
      'Lead with the Café & Lounge Trio (420k), Show-House 6-Pack (540k), or a Foliar Corner (loan, 15% venue share).',
      'Walk in on Tuesdays and Thursdays with the 3-piece sample kit and price sheet.',
      'Send a mockup of their wall within 24h and a 3-option proposal within 48h.',
    ],
    linkedScriptId: 'business-intro',
  },
  {
    id: 't5',
    window: '4–17 Jan',
    lane: 'Content & Sales',
    title: 'Run "Frame the moment" grad push',
    detail: 'Promote Graduate Frame 40×60 (65k), 50×70 (82k), and Gift Duo (100k) ahead of the 12 Jan cut-off.',
    guideSteps: [
      'Open graduation pre-orders on 8 Jan and close custom orders 12 Jan for 15 Jan delivery.',
      'Keep ready-made pre-cut frames stocked in 40×60, 50×70, and 60×80.',
      'Partner with 3 student creators and post daily reactions during peak week (11–15 Jan).',
    ],
    linkedScriptId: 'graduation',
  },
  {
    id: 't6',
    window: 'Thursdays',
    lane: 'Content',
    title: 'Ship the 4 Thursday Drops',
    detail: 'Share drops in the Colour Club WhatsApp channel first, then TikTok and Instagram.',
    guideSteps: [
      '7 Jan — Foliar Flow (fluid abstracts, Gallery Trio idea).',
      '14 Jan — Graduation (40×60, 50×70, Gift Duo).',
      '21 Jan — Business (Café & Lounge Trio, Statement Diptych, Show-House 6-Pack).',
      "28 Jan — Valentine's (Couple's Pair, Gift Duo, 30×40 gifts).",
    ],
  },
  {
    id: 't7',
    window: '25–31 Jan',
    lane: 'Care & Design',
    title: "Open Valentine's pre-orders",
    detail: 'Capture 8 January pre-orders before the 7 Feb cut-off for 10–13 Feb delivery.',
    guideSteps: [
      "Promote Gift Duo (100k), 30×40 gift (40k), and Couple's Pair (340k).",
      "Take pure pay on delivery for Gift Duo and 30×40; 40% commitment for custom portraits and Couple's Pair.",
      'Post a steady countdown in WhatsApp Status through the end of January.',
    ],
    linkedScriptId: 'valentine',
  },
  {
    id: 't8',
    window: 'Saturdays',
    lane: 'Production',
    title: 'Film deliveries & collect reviews',
    detail: 'Inspect every frame with a photo before dispatch, film delivery reactions with permission, and ask for a review.',
    guideSteps: [
      'Call the customer 30 minutes before arriving and wait up to 10 minutes.',
      'Record unboxing, hanging, reaction, and payment (with permission only).',
      'Send the review link immediately; share the UGX 10,000 referral credit offer.',
    ],
    linkedScriptId: 'review',
  },
  {
    id: 't9',
    window: 'Daily 6pm',
    lane: 'Care & Finance',
    title: 'Reconcile cash & mobile money',
    detail: 'Match every order against cash held, mobile money received, and cash in transit every evening.',
    guideSteps: [
      'Separate business funds from personal money.',
      'Log every canvas, carpenter frame, nails, and delivery expense the same day.',
      'Flag any order missing a mockup screenshot or deposit before tomorrow morning.',
    ],
  },
];

const CAMPAIGNS_DATA: CampaignItem[] = [
  {
    id: 'ny',
    label: 'New Year, New Walls (1–10 Jan)',
    shortLabel: 'New Year',
    dates: '1–10 Jan',
    goal: '90 chats · 30 mockups · 10 orders by 10 Jan',
    offer: 'Free wall-photo mockup for everyone + free hanging kit on the first 10 orders.',
    execution: 'Price reveal 31 Dec & 1 Jan, Wall Rescue clips, Thursday Drop 1 on 7 Jan, mockup reply within 24h.',
    owner: 'Content, Care & Design',
  },
  {
    id: 'grad',
    label: 'Graduation Week (4–17 Jan)',
    shortLabel: 'Graduation',
    dates: '4–17 Jan (peak 11–15)',
    goal: '10 orders · 3 student creators · 15 reviews',
    offer: 'Graduate Frame 40×60 (65k) or 50×70 (82k) · Graduation Gift Duo (100k).',
    execution: 'Teaser 4 Jan, pre-orders open 8 Jan, cut-off 12 Jan for delivery by 15 Jan. Message: "Frame the moment."',
    owner: 'Content, Sales & Production',
  },
  {
    id: 'biz',
    label: 'Business Month (4–31 Jan)',
    shortLabel: 'Business',
    dates: '4–31 Jan',
    goal: '100 outreach · 12 meetings · 6 proposals · 3 deals · 3 Foliar Corners',
    offer: 'Trio 420k · Diptych 490k · 6-Pack 540k · Room Makeover 5 at 700k · Foliar Corner (loan, 15% comm.).',
    execution: '25 messages/week, walk-ins Tue & Thu, mockup in 24h, 3-option proposal in 48h. Volume: 5+ 5%, 10+ 8%, 20+ 10%.',
    owner: 'Sales & Design',
  },
  {
    id: 'val',
    label: "Valentine's (25 Jan–7 Feb)",
    shortLabel: "Valentine's",
    dates: '25 Jan–7 Feb',
    goal: '8 pre-orders by 31 Jan · 15 by 7 Feb cut-off',
    offer: '30×40 gift (40k) · Gift Duo (100k) · Couple’s Pair (340k) · Custom portrait (50×70 at 82k + design fee).',
    execution: 'Teaser 25 Jan, creator videos 27 Jan, Drop 4 on 28 Jan, WhatsApp Status countdown. Deliveries 10–13 Feb.',
    owner: 'Content, Design & Care',
  },
];

const BACKGROUND_PROJECTS_CLEAN = [
  { name: 'TEF Grant', timing: 'Submit by 7 Jan', owner: 'Founder', detail: 'One-page summary and six weeks of real numbers for the 2027 programme.' },
  { name: 'Doomsday Case Study', timing: 'By 10 Jan', owner: 'Sales & Content', detail: 'One-page cinema campaign proof sheet sent to 20 businesses.' },
  { name: 'Colour Club Channel', timing: 'Live 1 Jan', owner: 'Care', detail: 'WhatsApp channel for Thursday drops and early access. Invite every buyer.' },
  { name: 'Cost Sheet', timing: 'By 7 Jan', owner: 'Production', detail: 'Real cost per size from the printer and both carpenters.' },
  { name: 'Jumia Small Test', timing: 'Decide 6 Jan', owner: 'Sales', detail: 'Test 5 ready-made sizes only if commissions protect margin; keep custom on WhatsApp.' },
];

const CORE_RULES = [
  'Published price list only — no random discounts on chat.',
  'Approved mockup screenshot and confirmed address required before printing.',
  '40% commitment deposit on large pieces, custom portraits, and sets from UGX 400k.',
  'Businesses: purchase order and 50–70% deposit above UGX 800k. No open credit.',
  'Reply to every WhatsApp message within 15 minutes (8am–9pm EAT).',
  'Original art only — no film-studio, club, celebrity, or tournament marks.',
  'Call 30 minutes before arriving; wait 10 minutes; inspect with a photo before dispatch.',
  'Reconcile cash, orders, and mobile money every evening.',
];

const GUARDRAIL_CARDS = [
  { label: 'Gross margin floor', value: '45%', detail: 'Target 58% mix via sets & B2B' },
  { label: 'Deposit rule (400k+)', value: '40%', detail: '50–70% on B2B above 800k' },
  { label: 'Reply speed SLA', value: '≤15 min', detail: '8:00am – 9:00pm EAT' },
  { label: 'Delivery success', value: '≥90%', detail: 'On-time target ≥90%' },
];

const TEAM_LANES_INFO: TeamLaneInfo[] = [
  { lane: 'Founder', job: 'Prices, decisions, key partners, TEF submission, weekly & month-end reviews.', targets: 'TEF submitted · 2 partner meetings · reviews held' },
  { lane: 'Design', job: 'Mockups within 24h, 8 set room mockups, 10 single mockups, 4 Thursday drops.', targets: '80 mockups · 20 pieces' },
  { lane: 'Content', job: 'Videos, stories, Wall of the Week, Colour Club drops, student creators.', targets: '30 videos · 400 new contacts · 6 creators' },
  { lane: 'Sales', job: '100-account B2B list, weekly outreach, walk-ins, proposals, case studies.', targets: '100 outreach · 12 meetings · 6 proposals · 3 deals' },
  { lane: 'Production', job: 'Printing, framing, quality photos, dispatch, supplier slots, cost sheet.', targets: '~60 pieces · 90% on time · remakes tracked' },
  { lane: 'Care & Finance', job: 'WhatsApp inbox, order logging, payments, daily reconciliation, reviews.', targets: '15-min replies · daily reconciliation · 15 reviews' },
];

const QUICK_SCRIPTS_FIRST = [
  {
    id: 'quick-wall',
    tag: 'Quick reply',
    title: 'WALL mockup reply',
    body: "Hi [name], send a photo of your wall and we'll show you how Foliar looks on it free within 24h. You pay only after you see it.",
  },
  {
    id: 'quick-cushion',
    tag: 'Quick reply',
    title: 'January budget cushion',
    body: 'January is tight—our 30×40 is UGX 40k, 40×60 is UGX 65k, and the Gift Duo is UGX 100k, framed and pay on delivery.',
  },
  {
    id: 'quick-deposit',
    tag: 'Quick reply',
    title: '40% deposit note',
    body: 'For sets or large pieces from UGX 400k, a 40% mobile money commitment starts framing; the balance is paid on delivery.',
  },
];

function createEmptyState(): DockState {
  return {
    metrics: {},
    done: {},
    notes: {},
    customTasks: [],
  };
}

function loadState(): DockState {
  if (typeof window === 'undefined') return createEmptyState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyState();
    const parsed = JSON.parse(raw) as Partial<DockState>;
    return {
      metrics: parsed && typeof parsed.metrics === 'object' && parsed.metrics ? parsed.metrics : {},
      done: parsed && typeof parsed.done === 'object' && parsed.done ? parsed.done : {},
      notes: parsed && typeof parsed.notes === 'object' && parsed.notes ? parsed.notes : {},
      customTasks: Array.isArray(parsed?.customTasks) ? parsed.customTasks : [],
    };
  } catch {
    return createEmptyState();
  }
}

function formatMetricValue(val: number, step = 1): string {
  if (step < 1) return Number(val.toFixed(1)).toString();
  return Math.round(val).toString();
}

export function JanuaryPlanView({ onNotify }: JanuaryPlanViewProps) {
  const [state, setState] = useState<DockState>(() => loadState());
  const [panel, setPanel] = useState<DockPanelId>('targets');
  const [activeGoalId, setActiveGoalId] = useState<string>('mix');
  const [activeCampaignId, setActiveCampaignId] = useState<string>('ny');
  const [activeTaskId, setActiveTaskId] = useState<string>('t1');
  const [priceSubView, setPriceSubView] = useState<PriceSubView>('sets');
  const [showAllScripts, setShowAllScripts] = useState(false);
  const [mobileGuideOpen, setMobileGuideOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string>('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [addTaskOpen, setAddTaskOpen] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskWindow, setNewTaskWindow] = useState('This week');
  const [newTaskLane, setNewTaskLane] = useState('Founder');

  const noteRef = useRef<HTMLTextAreaElement | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const allTasks = useMemo(
    () => [...DEFAULT_TASKS, ...state.customTasks],
    [state.customTasks]
  );

  const activeGoal = useMemo(
    () => BRAND_GOALS.find((g) => g.id === activeGoalId) ?? BRAND_GOALS[0],
    [activeGoalId]
  );

  const activeCampaign = useMemo(
    () => CAMPAIGNS_DATA.find((c) => c.id === activeCampaignId) ?? CAMPAIGNS_DATA[0],
    [activeCampaignId]
  );

  const activeTask = useMemo(
    () => allTasks.find((t) => t.id === activeTaskId) ?? allTasks[0],
    [allTasks, activeTaskId]
  );

  const tasksDoneCount = useMemo(
    () => allTasks.filter((t) => Boolean(state.done[t.id])).length,
    [allTasks, state.done]
  );

  const bumpMetric = (key: string, delta: number, step = 1) => {
    setState((prev) => {
      const cur = Number(prev.metrics[key] ?? 0);
      const next = Math.max(0, Number((cur + delta * step).toFixed(1)));
      return {
        ...prev,
        metrics: { ...prev.metrics, [key]: next },
      };
    });
  };

  const setMetricDirect = (key: string, raw: string) => {
    const parsed = raw === '' ? 0 : Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0) return;
    setState((prev) => ({
      ...prev,
      metrics: { ...prev.metrics, [key]: parsed },
    }));
  };

  const toggleDone = (id: string) => {
    setState((prev) => ({
      ...prev,
      done: { ...prev.done, [id]: !prev.done[id] },
    }));
  };

  const setNote = (id: string, value: string) => {
    setState((prev) => ({
      ...prev,
      notes: { ...prev.notes, [id]: value },
    }));
  };

  const handleAddCustomTask = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTaskTitle.trim();
    if (!title) return;
    const task: SimpleTask = {
      id: createId('task'),
      title,
      window: newTaskWindow.trim() || 'January',
      lane: newTaskLane,
      detail: 'Custom team action added to the January Command Dock.',
      guideSteps: ['Execute the action, check it off when done, and log any blockers below.'],
      isCustom: true,
    };
    setState((prev) => ({
      ...prev,
      customTasks: [task, ...prev.customTasks],
    }));
    setActiveTaskId(task.id);
    setNewTaskTitle('');
    setAddTaskOpen(false);
    onNotify('Added action to Simple Tasks');
  };

  const handleDeleteCustomTask = (id: string) => {
    setState((prev) => {
      const nextCustom = prev.customTasks.filter((t) => t.id !== id);
      const nextDone = { ...prev.done };
      const nextNotes = { ...prev.notes };
      delete nextDone[id];
      delete nextNotes[id];
      return {
        ...prev,
        customTasks: nextCustom,
        done: nextDone,
        notes: nextNotes,
      };
    });
    if (activeTaskId === id) {
      setActiveTaskId(DEFAULT_TASKS[0].id);
    }
    onNotify('Removed custom action');
  };

  const copyText = async (text: string, key: string, message: string) => {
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
    setCopiedKey(key);
    onNotify(message);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? '' : prev));
    }, 1600);
  };

  const recapText = useMemo(() => {
    const rev = Number(state.metrics.revenue ?? 0);
    const ord = Number(state.metrics.orders ?? 0);
    const sets = Number(state.metrics.sets ?? 0);
    const deals = Number(state.metrics.deals ?? 0);
    const grad = Number(state.metrics.gradOrders ?? 0);
    const val = Number(state.metrics.valOrders ?? 0);
    const chats = Number(state.metrics.chats ?? 0);
    const mockups = Number(state.metrics.mockups ?? 0);
    const outreach = Number(state.metrics.outreach ?? 0);
    const reviews = Number(state.metrics.reviews ?? 0);
    const videos = Number(state.metrics.videos ?? 0);
    const contacts = Number(state.metrics.contacts ?? 0);
    const unapproved = Number(state.metrics.unapprovedPrints ?? 0);

    return [
      'FOLIAR JANUARY 2027 — FRIDAY RECAP',
      'Wall Makeover Month ("New year, new walls.")',
      '',
      `High-Value Mix: Rev ${rev}M/8M (floor 5M / stretch 11M) · Orders ${ord}/30 · Sets ${sets}/5 · B2B ${deals}/3`,
      `Moment Windows: Graduation ${grad}/10 · Valentine pre-orders ${val}/8`,
      `Proof & Reach: Reviews ${reviews}/15 · Contacts ${contacts}/400 · Videos ${videos}/30`,
      `Brand Discipline: Chats ${chats}/205 · Mockups ${mockups}/80 · B2B Outreach ${outreach}/100 · Unapproved prints ${unapproved}`,
      `Simple Tasks done: ${tasksDoneCount}/${allTasks.length}`,
    ].join('\n');
  }, [state.metrics, tasksDoneCount, allTasks.length]);

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      storageKey: STORAGE_KEY,
      state,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'foliar-jan-2027-dock.json';
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Exported JSON progress backup');
  };

  const handleImportJson = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const incoming = parsed?.state ?? parsed;
        if (!incoming || typeof incoming !== 'object') {
          throw new Error('Invalid format');
        }
        setState({
          metrics:
            incoming.metrics && typeof incoming.metrics === 'object' ? incoming.metrics : {},
          done: incoming.done && typeof incoming.done === 'object' ? incoming.done : {},
          notes: incoming.notes && typeof incoming.notes === 'object' ? incoming.notes : {},
          customTasks: Array.isArray(incoming.customTasks) ? incoming.customTasks : [],
        });
        onNotify('Imported progress backup');
      } catch {
        onNotify('Could not read that JSON file');
      }
    };
    reader.readAsText(file);
  };

  const handleReset = () => {
    setState(createEmptyState());
    setConfirmReset(false);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    onNotify('January dock progress reset');
  };

  const getGoalCompletion = (goal: BrandGoal): { completed: number; total: number; pct: number } => {
    const total = goal.metrics.length;
    let sumPct = 0;
    let completed = 0;
    for (const m of goal.metrics) {
      const val = Number(state.metrics[m.key] ?? 0);
      if (m.maxIdealZero) {
        if (val === 0) {
          sumPct += 100;
          completed += 1;
        }
      } else {
        const ratio = Math.min(1, val / m.target);
        sumPct += ratio * 100;
        if (val >= m.target) completed += 1;
      }
    }
    return { completed, total, pct: Math.round(sumPct / total) };
  };

  const openTaskGuide = (taskId: string, focusNote = false) => {
    setActiveTaskId(taskId);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileGuideOpen(true);
    }
    if (focusNote) {
      window.setTimeout(() => {
        noteRef.current?.focus();
      }, 60);
    }
  };

  const linkedScript = activeTask?.linkedScriptId
    ? WHATSAPP_SCRIPTS.find((s) => s.id === activeTask.linkedScriptId) ?? null
    : null;

  const displayedScripts = showAllScripts
    ? [...QUICK_SCRIPTS_FIRST, ...WHATSAPP_SCRIPTS]
    : QUICK_SCRIPTS_FIRST;

  return (
    <section
      id="january-plan"
      className="w-full space-y-6 pb-8 text-[#0A0A0A]"
    >
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-black/10">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#6B707A]">
            Wall Makeover Month · January 2027 · Kampala
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0A0A0A] text-balance">
            January Command Dock
          </h1>
          <p className="text-sm text-[#6B707A]">
            “New year, new walls.” — tap any button to track targets, run campaigns, and ship weekly actions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void copyText(recapText, 'header-recap', 'Friday recap copied for WhatsApp')}
            className="mono-btn-primary inline-flex items-center gap-2 min-h-[42px] px-4 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] focus-visible:ring-offset-2"
          >
            {copiedKey === 'header-recap' ? (
              <Check className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <Copy className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>{copiedKey === 'header-recap' ? 'Recap Copied' : 'Copy Recap'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            className="mono-btn-secondary inline-flex items-center gap-2 min-h-[42px] px-4 rounded-full text-xs font-semibold border border-black/10 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] focus-visible:ring-offset-2"
          >
            <Download className="h-3.5 w-3.5 shrink-0" />
            <span>Export JSON</span>
          </button>

          {confirmReset ? (
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F6F6F7] border border-black/15 p-1">
              <button
                type="button"
                onClick={handleReset}
                className="min-h-[34px] px-3 rounded-full bg-[#0A0A0A] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[34px] px-3 rounded-full text-xs font-medium text-[#6B707A] hover:text-[#0A0A0A] cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="mono-btn-secondary inline-flex items-center gap-2 min-h-[42px] px-4 rounded-full text-xs font-semibold border border-black/10 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] focus-visible:ring-offset-2"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* 1. Action Button Strip (8 Tactile Pill Buttons) */}
      <nav
        aria-label="January command sections"
        className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
      >
        {ACTION_BUTTONS.map(({ id, label, icon: Icon }) => {
          const isActive = panel === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setPanel(id)}
              aria-pressed={isActive}
              className={`inline-flex items-center gap-2 min-h-[44px] px-4 rounded-full text-sm font-medium whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] focus-visible:ring-offset-2 ${
                isActive
                  ? 'bg-[#0A0A0A] text-white border-[#0A0A0A] font-semibold'
                  : 'bg-white text-[#0A0A0A] border-black/14 hover:bg-[#F6F6F7]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* PANEL: Targets (4 Brand-Strength Goal Cards + Live Stepper Bento Panel) */}
      {panel === 'targets' && (
        <div className="space-y-4">
          {/* 4 Interactive Brand-Strength Goal Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {BRAND_GOALS.map((goal) => {
              const isActive = activeGoalId === goal.id;
              const stats = getGoalCompletion(goal);
              return (
                <button
                  key={goal.id}
                  type="button"
                  onClick={() => setActiveGoalId(goal.id)}
                  aria-pressed={isActive}
                  className={`group text-left rounded-[22px] p-5 transition-all duration-150 cursor-pointer flex flex-col justify-between gap-4 border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] focus-visible:ring-offset-2 ${
                    isActive
                      ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
                      : 'bg-white text-[#0A0A0A] border-black/12 hover:bg-[#F6F6F7]'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-lg font-bold tracking-tight">
                        {goal.buttonLabel}
                      </span>
                      <span
                        className={`font-mono tabular-nums text-xs font-semibold ${
                          isActive ? 'text-white/80' : 'text-[#6B707A]'
                        }`}
                      >
                        {stats.pct}%
                      </span>
                    </div>
                    <p
                      className={`text-xs leading-relaxed ${
                        isActive ? 'text-white/75' : 'text-[#6B707A]'
                      }`}
                    >
                      {goal.summary}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div
                      className={`h-1.5 w-full rounded-full overflow-hidden ${
                        isActive ? 'bg-white/20' : 'bg-black/[0.08]'
                      }`}
                    >
                      <div
                        className={`h-full rounded-full transition-all duration-200 ${
                          isActive ? 'bg-white' : 'bg-[#0A0A0A]'
                        }`}
                        style={{ width: `${stats.pct}%` }}
                      />
                    </div>
                    <div
                      className={`text-[11px] font-mono tabular-nums ${
                        isActive ? 'text-white/70' : 'text-[#6B707A]'
                      }`}
                    >
                      {stats.completed}/{stats.total} targets met
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Goal Bento Detail Card */}
          <div className="rounded-[26px] border border-black/12 bg-white p-5 sm:p-7 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-4 border-b border-black/[0.08]">
              <div>
                <p className="text-xs font-medium text-[#6B707A]">
                  {activeGoal.buttonLabel} · Update actuals with + / −
                </p>
                <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#0A0A0A] mt-0.5">
                  {activeGoal.headline}
                </h2>
              </div>
              <div className="font-mono tabular-nums text-xs text-[#6B707A]">
                Saved automatically on this device
              </div>
            </div>

            {/* Live Metric Steppers */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {activeGoal.metrics.map((metric) => {
                const val = Number(state.metrics[metric.key] ?? 0);
                const step = metric.step ?? 1;
                const pct = metric.maxIdealZero
                  ? val === 0
                    ? 100
                    : 0
                  : Math.min(100, Math.round((val / metric.target) * 100));
                const isMet = metric.maxIdealZero ? val === 0 : val >= metric.target;

                return (
                  <div
                    key={metric.key}
                    className="rounded-[18px] bg-[#F6F6F7] p-4 flex flex-col justify-between gap-3.5"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs text-[#6B707A]">
                        <span className="font-medium text-[#0A0A0A]">{metric.label}</span>
                        <span className="font-mono tabular-nums">
                          {isMet ? 'On track' : `${pct}%`}
                        </span>
                      </div>
                      <div className="flex items-baseline gap-1.5">
                        <input
                          type="number"
                          min="0"
                          step={step}
                          value={val === 0 ? '' : formatMetricValue(val, step)}
                          placeholder="0"
                          aria-label={`${metric.label} actual value`}
                          onChange={(e) => setMetricDirect(metric.key, e.target.value)}
                          className="w-20 bg-transparent font-mono tabular-nums text-2xl font-bold text-[#0A0A0A] placeholder:text-[#0A0A0A]/35 focus:outline-none focus-visible:underline"
                        />
                        <span className="font-mono tabular-nums text-xs text-[#6B707A]">
                          / {metric.target}
                          {metric.unit ?? ''}
                        </span>
                      </div>
                      {metric.helper && (
                        <p className="text-[11px] text-[#6B707A]">{metric.helper}</p>
                      )}
                    </div>

                    <div className="space-y-2.5">
                      <div className="h-1 w-full rounded-full bg-black/[0.08] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#0A0A0A] transition-all duration-150"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => bumpMetric(metric.key, -1, step)}
                          aria-label={`Decrease ${metric.label}`}
                          className="flex-1 inline-flex items-center justify-center min-h-[40px] rounded-full border border-black/15 bg-white text-[#0A0A0A] hover:bg-black/[0.04] active:scale-[0.98] transition-all cursor-pointer font-mono text-xs font-semibold"
                        >
                          <Minus className="h-3.5 w-3.5 mr-1" />
                          <span>{step}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => bumpMetric(metric.key, 1, step)}
                          aria-label={`Increase ${metric.label}`}
                          className="flex-1 inline-flex items-center justify-center min-h-[40px] rounded-full bg-[#0A0A0A] text-white hover:bg-[#232329] active:scale-[0.98] transition-all cursor-pointer font-mono text-xs font-semibold"
                        >
                          <Plus className="h-3.5 w-3.5 mr-1" />
                          <span>{step}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Plain-English "How to win this" */}
            <div className="pt-2 space-y-2.5">
              <h3 className="text-sm font-semibold text-[#0A0A0A]">How to win this</h3>
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2 text-sm text-[#0A0A0A]/85 leading-relaxed">
                {activeGoal.steps.map((step, i) => (
                  <li key={step} className="flex items-start gap-2.5">
                    <span className="font-mono tabular-nums text-xs font-semibold text-[#6B707A] pt-1 shrink-0">
                      0{i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Quick Action Shortcut Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => setPanel('tasks')}
              className="flex items-center justify-between gap-3 rounded-[20px] border border-black/12 bg-white hover:bg-[#F6F6F7] px-5 py-4 text-left transition-colors cursor-pointer"
            >
              <div>
                <div className="text-sm font-semibold text-[#0A0A0A]">Simple Tasks</div>
                <div className="text-xs font-mono tabular-nums text-[#6B707A] mt-0.5">
                  {tasksDoneCount}/{allTasks.length} completed
                </div>
              </div>
              <ArrowUpRight className="h-4 w-4 text-[#6B707A] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => setPanel('scripts')}
              className="flex items-center justify-between gap-3 rounded-[20px] border border-black/12 bg-white hover:bg-[#F6F6F7] px-5 py-4 text-left transition-colors cursor-pointer"
            >
              <div>
                <div className="text-sm font-semibold text-[#0A0A0A]">WhatsApp Scripts</div>
                <div className="text-xs text-[#6B707A] mt-0.5">One-tap copy replies</div>
              </div>
              <ArrowUpRight className="h-4 w-4 text-[#6B707A] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => setPanel('sets')}
              className="flex items-center justify-between gap-3 rounded-[20px] border border-black/12 bg-white hover:bg-[#F6F6F7] px-5 py-4 text-left transition-colors cursor-pointer"
            >
              <div>
                <div className="text-sm font-semibold text-[#0A0A0A]">Sets &amp; Sizes</div>
                <div className="text-xs text-[#6B707A] mt-0.5">Published 2027 UGX list</div>
              </div>
              <ArrowUpRight className="h-4 w-4 text-[#6B707A] shrink-0" />
            </button>
          </div>
        </div>
      )}

      {/* PANEL: Simple Tasks (Action-first buttons with Check Done, Open Guide, Quick Note) */}
      {panel === 'tasks' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#0A0A0A]">
                Simple task buttons
              </h2>
              <p className="text-xs text-[#6B707A] mt-0.5 font-mono tabular-nums">
                {tasksDoneCount} of {allTasks.length} complete · Check off, open the guide, or drop a quick note
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAddTaskOpen((v) => !v)}
              className="mono-btn-primary inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{addTaskOpen ? 'Close' : 'Add Action'}</span>
            </button>
          </div>

          {addTaskOpen && (
            <form
              onSubmit={handleAddCustomTask}
              className="rounded-[22px] bg-[#F6F6F7] border border-black/10 p-4 grid grid-cols-1 md:grid-cols-12 gap-2.5"
            >
              <input
                type="text"
                required
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Plain action (e.g. Call carpenter on 80×120 frames)"
                className="md:col-span-6 min-h-[42px] px-4 rounded-full bg-white border border-black/12 text-sm text-[#0A0A0A] placeholder:text-[#6B707A] focus:outline-none focus:ring-2 focus:ring-[#0A0A0A]"
              />
              <input
                type="text"
                value={newTaskWindow}
                onChange={(e) => setNewTaskWindow(e.target.value)}
                placeholder="When (e.g. Tuesday)"
                className="md:col-span-2 min-h-[42px] px-4 rounded-full bg-white border border-black/12 text-xs text-[#0A0A0A] placeholder:text-[#6B707A] focus:outline-none focus:ring-2 focus:ring-[#0A0A0A]"
              />
              <select
                value={newTaskLane}
                onChange={(e) => setNewTaskLane(e.target.value)}
                aria-label="Owner lane"
                className="md:col-span-2 min-h-[42px] px-3 rounded-full bg-white border border-black/12 text-xs font-medium text-[#0A0A0A] focus:outline-none focus:ring-2 focus:ring-[#0A0A0A]"
              >
                {TEAM_LANES_INFO.map((l) => (
                  <option key={l.lane} value={l.lane}>
                    {l.lane}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="md:col-span-2 mono-btn-primary min-h-[42px] rounded-full text-xs font-semibold cursor-pointer"
              >
                Save Action
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Task List Column */}
            <div className="lg:col-span-7 space-y-2.5">
              {allTasks.map((task) => {
                const isDone = Boolean(state.done[task.id]);
                const isSelected = activeTaskId === task.id;
                const hasNote = Boolean((state.notes[task.id] ?? '').trim());

                return (
                  <div
                    key={task.id}
                    className={`rounded-[20px] p-4 border transition-all duration-150 space-y-3 ${
                      isSelected
                        ? 'border-[#0A0A0A] bg-[#F6F6F7]'
                        : 'border-black/12 bg-white hover:bg-[#F6F6F7]/60'
                    } ${isDone ? 'opacity-65' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => openTaskGuide(task.id, false)}
                        className="text-left flex-1 min-w-0 cursor-pointer space-y-0.5 focus-visible:outline-none"
                      >
                        <div className="text-xs text-[#6B707A]">
                          {task.window} · {task.lane}
                          {hasNote ? ' · Note saved' : ''}
                        </div>
                        <div
                          className={`font-display text-base font-bold tracking-tight text-[#0A0A0A] ${
                            isDone ? 'line-through' : ''
                          }`}
                        >
                          {task.title}
                        </div>
                      </button>

                      {task.isCustom && (
                        <button
                          type="button"
                          onClick={() => handleDeleteCustomTask(task.id)}
                          aria-label={`Remove ${task.title}`}
                          className="h-9 w-9 rounded-full flex items-center justify-center text-[#6B707A] hover:bg-black/10 hover:text-[#0A0A0A] cursor-pointer shrink-0"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    {/* 3 Tactile Controls per Task */}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleDone(task.id)}
                        className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-full text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap border ${
                          isDone
                            ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
                            : 'bg-white text-[#0A0A0A] border-black/15 hover:bg-black/[0.04]'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>{isDone ? 'Done' : 'Check Done'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openTaskGuide(task.id, false)}
                        className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-full text-xs font-semibold bg-white text-[#0A0A0A] border border-black/15 hover:bg-black/[0.04] cursor-pointer whitespace-nowrap"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        <span>Open Guide</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openTaskGuide(task.id, true)}
                        className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-full text-xs font-semibold bg-white text-[#0A0A0A] border border-black/15 hover:bg-black/[0.04] cursor-pointer whitespace-nowrap"
                      >
                        <StickyNote className="h-3.5 w-3.5" />
                        <span>Quick Note</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Guide & Quick Note Panel */}
            <aside className="hidden lg:block lg:col-span-5 sticky top-20 rounded-[24px] border border-black/12 bg-white p-6 space-y-5">
              <div className="space-y-1 pb-4 border-b border-black/[0.08]">
                <div className="text-xs font-medium text-[#6B707A]">
                  {activeTask.window} · {activeTask.lane}
                </div>
                <h3 className="font-display text-xl font-bold tracking-tight text-[#0A0A0A]">
                  {activeTask.title}
                </h3>
                <p className="text-sm text-[#6B707A] leading-relaxed pt-1">{activeTask.detail}</p>
              </div>

              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-[#0A0A0A]">Guide steps</div>
                <ol className="space-y-2 text-sm text-[#0A0A0A]/90 leading-relaxed">
                  {activeTask.guideSteps.map((step, i) => (
                    <li key={step} className="flex items-start gap-2.5">
                      <span className="font-mono tabular-nums text-xs font-semibold text-[#6B707A] pt-0.5 shrink-0">
                        {i + 1}.
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {linkedScript && (
                <div className="rounded-[18px] bg-[#F6F6F7] p-4 space-y-2.5">
                  <div className="text-xs font-semibold text-[#0A0A0A]">
                    Linked script · {linkedScript.title}
                  </div>
                  <p className="text-xs text-[#6B707A] leading-relaxed">{linkedScript.body}</p>
                  <button
                    type="button"
                    onClick={() =>
                      void copyText(linkedScript.body, linkedScript.id, `Copied: ${linkedScript.title}`)
                    }
                    className="mono-btn-primary inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-full text-xs font-semibold cursor-pointer"
                  >
                    {copiedKey === linkedScript.id ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedKey === linkedScript.id ? 'Copied' : 'Copy Reply'}</span>
                  </button>
                </div>
              )}

              <div className="space-y-2">
                <label htmlFor="desktop-task-note" className="block text-xs font-semibold text-[#0A0A0A]">
                  Quick note / blocker
                </label>
                <textarea
                  ref={noteRef}
                  id="desktop-task-note"
                  rows={4}
                  value={state.notes[activeTask.id] ?? ''}
                  onChange={(e) => setNote(activeTask.id, e.target.value)}
                  placeholder="Write status, contact, or blocker for this action..."
                  className="w-full rounded-[16px] bg-[#F6F6F7] border border-black/12 p-3.5 text-sm text-[#0A0A0A] placeholder:text-[#6B707A] focus:outline-none focus:ring-2 focus:ring-[#0A0A0A] focus:bg-white resize-none"
                />
              </div>
            </aside>
          </div>

          {/* Mobile Slide-Over Guide Drawer */}
          {mobileGuideOpen && (
            <div
              className="lg:hidden fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-[2px]"
              role="dialog"
              aria-modal="true"
              aria-label={activeTask.title}
              onClick={() => setMobileGuideOpen(false)}
            >
              <div
                className="w-full max-h-[85vh] overflow-y-auto rounded-t-[28px] bg-white p-6 space-y-5"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-black/[0.08]">
                  <div>
                    <div className="text-xs text-[#6B707A]">
                      {activeTask.window} · {activeTask.lane}
                    </div>
                    <h3 className="font-display text-xl font-bold text-[#0A0A0A] mt-0.5">
                      {activeTask.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileGuideOpen(false)}
                    aria-label="Close guide"
                    className="h-9 w-9 rounded-full bg-[#F6F6F7] flex items-center justify-center text-[#0A0A0A] cursor-pointer shrink-0"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <p className="text-sm text-[#6B707A] leading-relaxed">{activeTask.detail}</p>

                <ol className="space-y-2 text-sm text-[#0A0A0A] leading-relaxed">
                  {activeTask.guideSteps.map((step, i) => (
                    <li key={step} className="flex items-start gap-2.5">
                      <span className="font-mono tabular-nums text-xs font-semibold text-[#6B707A] pt-0.5 shrink-0">
                        {i + 1}.
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>

                {linkedScript && (
                  <div className="rounded-[18px] bg-[#F6F6F7] p-4 space-y-2">
                    <div className="text-xs font-semibold text-[#0A0A0A]">{linkedScript.title}</div>
                    <p className="text-xs text-[#6B707A] leading-relaxed">{linkedScript.body}</p>
                    <button
                      type="button"
                      onClick={() =>
                        void copyText(linkedScript.body, linkedScript.id, `Copied: ${linkedScript.title}`)
                      }
                      className="mono-btn-primary inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-full text-xs font-semibold cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>{copiedKey === linkedScript.id ? 'Copied' : 'Copy Reply'}</span>
                    </button>
                  </div>
                )}

                <div className="space-y-2">
                  <label htmlFor="mobile-task-note" className="block text-xs font-semibold text-[#0A0A0A]">
                    Quick note / blocker
                  </label>
                  <textarea
                    id="mobile-task-note"
                    rows={3}
                    value={state.notes[activeTask.id] ?? ''}
                    onChange={(e) => setNote(activeTask.id, e.target.value)}
                    placeholder="Write status, contact, or blocker..."
                    className="w-full rounded-[16px] bg-[#F6F6F7] border border-black/12 p-3 text-sm text-[#0A0A0A] placeholder:text-[#6B707A] focus:outline-none focus:ring-2 focus:ring-[#0A0A0A] resize-none"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* PANEL: Campaigns */}
      {panel === 'campaigns' && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {CAMPAIGNS_DATA.map((camp) => {
              const isActive = activeCampaignId === camp.id;
              return (
                <button
                  key={camp.id}
                  type="button"
                  onClick={() => setActiveCampaignId(camp.id)}
                  aria-pressed={isActive}
                  className={`min-h-[42px] px-4 rounded-full text-xs sm:text-sm font-medium transition-all cursor-pointer border whitespace-nowrap ${
                    isActive
                      ? 'bg-[#0A0A0A] text-white border-[#0A0A0A] font-semibold'
                      : 'bg-white text-[#0A0A0A] border-black/14 hover:bg-[#F6F6F7]'
                  }`}
                >
                  {camp.label}
                </button>
              );
            })}
          </div>

          <div className="rounded-[26px] border border-black/12 bg-white p-6 sm:p-7 space-y-5">
            <div className="pb-4 border-b border-black/[0.08]">
              <p className="text-xs text-[#6B707A]">
                {activeCampaign.dates} · Owner: {activeCampaign.owner}
              </p>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#0A0A0A] mt-0.5">
                {activeCampaign.label}
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-[18px] bg-[#F6F6F7] p-4 space-y-1.5">
                <div className="text-xs font-medium text-[#6B707A]">Target</div>
                <p className="text-sm font-semibold text-[#0A0A0A] leading-snug">
                  {activeCampaign.goal}
                </p>
              </div>
              <div className="rounded-[18px] bg-[#F6F6F7] p-4 space-y-1.5">
                <div className="text-xs font-medium text-[#6B707A]">Lead offer</div>
                <p className="text-sm font-semibold text-[#0A0A0A] leading-snug">
                  {activeCampaign.offer}
                </p>
              </div>
              <div className="rounded-[18px] bg-[#F6F6F7] p-4 space-y-1.5">
                <div className="text-xs font-medium text-[#6B707A]">How it runs</div>
                <p className="text-sm text-[#0A0A0A]/85 leading-snug">
                  {activeCampaign.execution}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-[24px] border border-black/12 bg-white overflow-hidden">
            <div className="px-6 py-4 border-b border-black/[0.08]">
              <h3 className="font-display text-base font-bold text-[#0A0A0A]">
                Background projects (all month)
              </h3>
            </div>
            <div className="divide-y divide-black/[0.08]">
              {BACKGROUND_PROJECTS_CLEAN.map((proj) => (
                <div
                  key={proj.name}
                  className="px-6 py-4 grid grid-cols-1 md:grid-cols-12 gap-1.5 md:gap-4 text-sm"
                >
                  <div className="md:col-span-3 font-semibold text-[#0A0A0A]">{proj.name}</div>
                  <div className="md:col-span-5 text-[#6B707A]">{proj.detail}</div>
                  <div className="md:col-span-2 text-xs font-mono tabular-nums text-[#0A0A0A]">
                    {proj.timing}
                  </div>
                  <div className="md:col-span-2 md:text-right text-xs text-[#6B707A]">
                    {proj.owner}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* PANEL: Scripts */}
      {panel === 'scripts' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#0A0A0A]">
                WhatsApp scripts
              </h2>
              <p className="text-xs text-[#6B707A] mt-0.5">
                Replace [brackets] before sending · target reply under 15 minutes
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowAllScripts((v) => !v)}
              className="mono-btn-secondary min-h-[40px] px-4 rounded-full text-xs font-semibold border border-black/12 cursor-pointer whitespace-nowrap"
            >
              {showAllScripts ? 'Show 3 Quick Replies' : `Show All (${QUICK_SCRIPTS_FIRST.length + WHATSAPP_SCRIPTS.length})`}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {displayedScripts.map((script) => {
              const isCopied = copiedKey === script.id;
              return (
                <article
                  key={script.id}
                  className="rounded-[22px] border border-black/12 bg-white p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="text-xs text-[#6B707A]">{script.tag}</div>
                    <h3 className="font-display text-base font-bold text-[#0A0A0A]">
                      {script.title}
                    </h3>
                    <p className="text-sm text-[#0A0A0A]/80 leading-relaxed">{script.body}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyText(script.body, script.id, `Copied: ${script.title}`)}
                    className={`self-start inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                      isCopied
                        ? 'bg-[#0A0A0A] text-white'
                        : 'bg-[#F6F6F7] text-[#0A0A0A] hover:bg-black/10'
                    }`}
                  >
                    {isCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{isCopied ? 'Copied' : 'Copy Reply'}</span>
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* PANEL: Sets & Sizes */}
      {panel === 'sets' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#0A0A0A]">
                Published 2027 sets &amp; sizes
              </h2>
              <p className="text-xs text-[#6B707A] mt-0.5">
                All prices in UGX · frames included
              </p>
            </div>

            <div className="inline-flex p-1 rounded-full bg-[#F6F6F7] border border-black/[0.08] overflow-x-auto no-scrollbar self-start">
              {(
                [
                  { id: 'sets', label: '8 Sets' },
                  { id: 'standard', label: 'Standard' },
                  { id: 'large', label: 'Large' },
                  { id: 'examples', label: 'Quoting' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPriceSubView(opt.id)}
                  className={`min-h-[36px] px-4 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                    priceSubView === opt.id
                      ? 'bg-[#0A0A0A] text-white'
                      : 'text-[#6B707A] hover:text-[#0A0A0A]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {priceSubView === 'sets' && (
            <div className="rounded-[24px] border border-black/12 bg-white overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-black/[0.08] text-xs font-semibold text-[#6B707A]">
                      <th className="py-3.5 px-6">Set</th>
                      <th className="py-3.5 px-4">Pieces</th>
                      <th className="py-3.5 px-4 text-right whitespace-nowrap">Set Price</th>
                      <th className="py-3.5 px-4 text-right whitespace-nowrap">Separately</th>
                      <th className="py-3.5 px-6 text-right whitespace-nowrap">Save</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.06]">
                    {EIGHT_SETS.map((set) => (
                      <tr key={set.name} className="hover:bg-[#F6F6F7]/70 transition-colors">
                        <td className="py-3.5 px-6 font-semibold text-[#0A0A0A] whitespace-nowrap">
                          {set.name}
                        </td>
                        <td className="py-3.5 px-4 text-xs font-mono text-[#6B707A]">
                          {set.pieces}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-[#0A0A0A] whitespace-nowrap">
                          {formatUGX(set.price)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#6B707A] whitespace-nowrap">
                          {set.separately.toLocaleString('en-UG')}
                        </td>
                        <td className="py-3.5 px-6 text-right font-mono tabular-nums text-xs font-semibold text-[#0A0A0A] whitespace-nowrap">
                          {(set.separately - set.price).toLocaleString('en-UG')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {priceSubView === 'standard' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-[24px] border border-black/12 bg-white overflow-hidden">
                <div className="px-6 py-4 border-b border-black/[0.08]">
                  <h3 className="font-display text-base font-bold text-[#0A0A0A]">
                    Portrait or landscape
                  </h3>
                </div>
                <div className="divide-y divide-black/[0.06]">
                  {STANDARD_RECT_PRICES.map((row) => (
                    <div key={row.size} className="px-6 py-3 flex items-center justify-between text-sm">
                      <span className="font-mono text-[#0A0A0A]">{row.size} cm</span>
                      <span className="font-mono tabular-nums font-bold text-[#0A0A0A]">
                        {formatUGX(row.price)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-[24px] border border-black/12 bg-white overflow-hidden self-start">
                <div className="px-6 py-4 border-b border-black/[0.08]">
                  <h3 className="font-display text-base font-bold text-[#0A0A0A]">Square sizes</h3>
                </div>
                <div className="divide-y divide-black/[0.06]">
                  {STANDARD_SQUARE_PRICES.map((row) => (
                    <div key={row.size} className="px-6 py-3 flex items-center justify-between text-sm">
                      <span className="font-mono text-[#0A0A0A]">{row.size} cm</span>
                      <span className="font-mono tabular-nums font-bold text-[#0A0A0A]">
                        {formatUGX(row.price)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {priceSubView === 'large' && (
            <div className="rounded-[24px] border border-black/12 bg-white overflow-hidden">
              <div className="px-6 py-4 border-b border-black/[0.08]">
                <h3 className="font-display text-base font-bold text-[#0A0A0A]">
                  Large sizes (free delivery &amp; install in Kampala · max height 180 cm)
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 sm:gap-x-8 px-6 py-2">
                {LARGE_PRICES.map((row) => (
                  <div
                    key={row.size}
                    className="py-3 flex items-center justify-between text-sm border-b border-black/[0.06]"
                  >
                    <span className="font-mono text-[#0A0A0A]">{row.size} cm</span>
                    <span className="font-mono tabular-nums font-bold text-[#0A0A0A]">
                      {formatUGX(row.price)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {priceSubView === 'examples' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {QUOTING_EXAMPLES.map((ex) => (
                <div
                  key={ex.request}
                  className="rounded-[20px] border border-black/12 bg-white p-5 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-sm font-semibold text-[#0A0A0A]">{ex.request}</span>
                    <span className="font-mono tabular-nums text-sm font-bold text-[#0A0A0A] shrink-0">
                      UGX {ex.quote}
                    </span>
                  </div>
                  <p className="text-xs text-[#6B707A] leading-relaxed">{ex.how}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* PANEL: Guardrails */}
      {panel === 'guardrails' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {GUARDRAIL_CARDS.map((card) => (
              <div
                key={card.label}
                className="rounded-[22px] bg-[#F6F6F7] p-5 space-y-1"
              >
                <div className="text-xs text-[#6B707A]">{card.label}</div>
                <div className="font-display font-bold tabular-nums text-2xl sm:text-3xl text-[#0A0A0A]">
                  {card.value}
                </div>
                <div className="text-xs text-[#6B707A]">{card.detail}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-[24px] border border-black/12 bg-white p-6 space-y-4">
              <h3 className="font-display text-lg font-bold text-[#0A0A0A]">Core rules</h3>
              <ul className="space-y-2.5 text-sm text-[#0A0A0A]/90 leading-relaxed">
                {CORE_RULES.map((rule, i) => (
                  <li key={rule} className="flex items-start gap-2.5">
                    <span className="font-mono tabular-nums text-xs font-semibold text-[#6B707A] pt-0.5 shrink-0">
                      0{i + 1}
                    </span>
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-[24px] border border-black/12 bg-[#0A0A0A] text-white p-6 space-y-4">
              <h3 className="font-display text-lg font-bold">The never list</h3>
              <ul className="space-y-2.5 text-sm text-white/85 leading-relaxed">
                {NEVER_LIST.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <span className="font-mono text-xs text-white/50 pt-0.5 shrink-0">—</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* PANEL: Team Lanes */}
      {panel === 'lanes' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {TEAM_LANES_INFO.map((item) => (
              <div
                key={item.lane}
                className="rounded-[22px] border border-black/12 bg-white p-5 space-y-2.5 flex flex-col justify-between"
              >
                <div className="space-y-1">
                  <h3 className="font-display text-lg font-bold text-[#0A0A0A]">{item.lane}</h3>
                  <p className="text-sm text-[#6B707A] leading-relaxed">{item.job}</p>
                </div>
                <p className="text-xs font-mono text-[#0A0A0A] pt-2 border-t border-black/[0.08]">
                  {item.targets}
                </p>
              </div>
            ))}
          </div>

          <div className="rounded-[24px] border border-black/12 bg-white overflow-hidden">
            <div className="px-6 py-4 border-b border-black/[0.08] flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#6B707A]" />
              <h3 className="font-display text-base font-bold text-[#0A0A0A]">
                Daily rhythm (East Africa Time)
              </h3>
            </div>
            <div className="divide-y divide-black/[0.06]">
              {DAILY_TIMETABLE.map((slot) => (
                <div
                  key={slot.time}
                  className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-6 text-sm"
                >
                  <span className="font-mono tabular-nums font-semibold text-[#0A0A0A] sm:w-28 shrink-0">
                    {slot.time}
                  </span>
                  <span className="text-[#6B707A]">{slot.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* PANEL: Friday Recap */}
      {panel === 'recap' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 rounded-[26px] border border-black/12 bg-white p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#0A0A0A]">
                WhatsApp Friday recap
              </h2>
              <p className="text-xs text-[#6B707A]">
                Built live from your target counts and checked tasks. Ready to paste in your team chat.
              </p>
            </div>

            <pre className="rounded-[18px] bg-[#F6F6F7] p-4 sm:p-5 text-xs sm:text-sm font-mono whitespace-pre-wrap break-words leading-relaxed text-[#0A0A0A]">
              {recapText}
            </pre>

            <button
              type="button"
              onClick={() => void copyText(recapText, 'panel-recap', 'Friday recap copied')}
              className="mono-btn-primary inline-flex items-center gap-2 min-h-[44px] px-5 rounded-full text-sm font-semibold cursor-pointer"
            >
              {copiedKey === 'panel-recap' ? (
                <Check className="h-4 w-4" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              <span>{copiedKey === 'panel-recap' ? 'Recap Copied' : 'Copy Friday Recap'}</span>
            </button>
          </div>

          <div className="lg:col-span-4 rounded-[26px] border border-black/12 bg-white p-6 space-y-3">
            <h3 className="font-display text-base font-bold text-[#0A0A0A]">
              Share &amp; backup
            </h3>
            <p className="text-xs text-[#6B707A] leading-relaxed">
              Export your counts, checks, and notes as JSON to move between phones or laptops.
            </p>

            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={handleExportJson}
                className="mono-btn-secondary w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-full text-xs font-semibold border border-black/12 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export JSON</span>
              </button>

              <input
                ref={importInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={handleImportJson}
              />
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="mono-btn-secondary w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-full text-xs font-semibold border border-black/12 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Import JSON</span>
              </button>

              {confirmReset ? (
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleReset}
                    className="flex-1 min-h-[42px] rounded-full bg-[#0A0A0A] text-white text-xs font-semibold cursor-pointer"
                  >
                    Confirm Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="flex-1 min-h-[42px] rounded-full bg-[#F6F6F7] text-[#0A0A0A] text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-full text-xs font-semibold text-[#6B707A] hover:text-[#0A0A0A] hover:bg-[#F6F6F7] cursor-pointer transition-colors"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset Progress</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default JanuaryPlanView;
