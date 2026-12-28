import { type ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Briefcase,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Download,
  FileText,
  MessageSquare,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  StickyNote,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import {
  B2B_CATEGORIES,
  B2B_PACKAGES,
  B2B_TOUCHES,
  BACKGROUND_PROJECTS,
  CAMPAIGN_FILTERS,
  CASH_PICTURE,
  CampaignId,
  DAILY_PLAN,
  DAILY_TIMETABLE,
  EIGHT_SETS,
  FIVE_CAMPAIGNS,
  FIVE_GOALS,
  JAN2027_THEME,
  KPI_TARGETS,
  LANE_STYLES,
  LARGE_PRICES,
  MARGIN_CHECK,
  NEVER_LIST,
  NORTH_STAR_TARGETS,
  PIPELINE_STAGES,
  PREP_ITEMS,
  PipelineStage,
  PlaybookTask,
  QUOTING_EXAMPLES,
  REVENUE_MIX,
  SEVEN_RULES,
  STANDARD_RECT_PRICES,
  STANDARD_SQUARE_PRICES,
  TEAM_LANES,
  TeamLane,
  WEEK_MILESTONES,
  WHATSAPP_SCRIPTS,
} from '../data/january2027Plan';
import { TaskPlaybookDrawer } from './TaskPlaybookDrawer';
import { TelemetryAndGuardrailBar } from './TelemetryAndGuardrailBar';
import { createId, formatUGX, formatUGXCompact, todayDateInputValue } from '../utils/format';

const STORAGE_KEY = 'foliar_jan2027_planner_v1';

type PlanTab = 'overview' | 'scoreboard' | 'calendar' | 'prep' | 'pipeline' | 'scripts';
type WeekIndex = 0 | 1 | 2 | 3 | 4;
type TaskPriority = 'High' | 'Normal' | 'Blocked';

interface CustomTask {
  id: string;
  title: string;
  lane: TeamLane;
  date: string; // YYYY-MM-DD
  priority: TaskPriority;
  done: boolean;
  createdAt: string;
}

interface B2BProspect {
  id: string;
  name: string;
  category: string;
  contact: string;
  packageLabel: string;
  valueUgx: number;
  stage: PipelineStage;
  touches: Record<number, boolean>;
  note: string;
  createdAt: string;
}

interface PlannerState {
  checkedPrep: Record<string, boolean>;
  checkedDays: Record<string, boolean>;
  weeklyActuals: Record<string, [string, string, string, string, string]>;
  customTasks: CustomTask[];
  rowNotes: Record<string, string>;
  b2bPipeline: B2BProspect[];
  verifiedFlags: Record<string, boolean>;
  febGateChecks: Record<string, boolean>;
}

interface JanuaryPlanViewProps {
  onNotify: (message: string) => void;
}

const EMPTY_WEEKLY = (): [string, string, string, string, string] => ['', '', '', '', ''];

function createDefaultState(): PlannerState {
  return {
    checkedPrep: {},
    checkedDays: {},
    weeklyActuals: {},
    customTasks: [],
    rowNotes: {},
    b2bPipeline: [],
    verifiedFlags: {},
    febGateChecks: {},
  };
}

function isValidLane(value: unknown): value is TeamLane {
  return TEAM_LANES.includes(value as TeamLane);
}

function isValidPriority(value: unknown): value is TaskPriority {
  return value === 'High' || value === 'Normal' || value === 'Blocked';
}

function isValidStage(value: unknown): value is PipelineStage {
  return PIPELINE_STAGES.includes(value as PipelineStage);
}

function sanitizeState(parsed: Record<string, unknown>): PlannerState {
  const weeklyActuals: Record<string, [string, string, string, string, string]> = {};

  if (parsed.weeklyActuals && typeof parsed.weeklyActuals === 'object') {
    for (const [key, arr] of Object.entries(parsed.weeklyActuals as Record<string, unknown>)) {
      if (Array.isArray(arr) && arr.length === 5) {
        weeklyActuals[key] = [
          String(arr[0] ?? ''),
          String(arr[1] ?? ''),
          String(arr[2] ?? ''),
          String(arr[3] ?? ''),
          String(arr[4] ?? ''),
        ];
      }
    }
  } else if (parsed.actuals && typeof parsed.actuals === 'object') {
    for (const [key, val] of Object.entries(parsed.actuals as Record<string, unknown>)) {
      if (val !== '' && val !== null && val !== undefined) {
        const tuple = EMPTY_WEEKLY();
        tuple[0] = String(val);
        weeklyActuals[key] = tuple;
      }
    }
  }

  // Also accept nested rawState from exported JSON summaries
  if (
    Object.keys(weeklyActuals).length === 0 &&
    parsed.scoreboardSummary &&
    typeof parsed.scoreboardSummary === 'object'
  ) {
    const sb = parsed.scoreboardSummary as { kpis?: unknown };
    if (Array.isArray(sb.kpis)) {
      for (const entry of sb.kpis) {
        if (!entry || typeof entry !== 'object') continue;
        const row = entry as { key?: unknown; weeklyActuals?: Record<string, unknown> };
        if (typeof row.key !== 'string' || !row.weeklyActuals) continue;
        const wa = row.weeklyActuals;
        weeklyActuals[row.key] = [
          wa.W1 ? String(wa.W1) : '',
          wa.W2 ? String(wa.W2) : '',
          wa.W3 ? String(wa.W3) : '',
          wa.W4 ? String(wa.W4) : '',
          wa.W5 ? String(wa.W5) : '',
        ];
      }
    }
  }

  const checkedPrep: Record<string, boolean> = {};
  if (parsed.checkedPrep && typeof parsed.checkedPrep === 'object') {
    for (const [k, v] of Object.entries(parsed.checkedPrep as Record<string, unknown>)) {
      if (v) checkedPrep[k] = true;
    }
  } else if (Array.isArray(parsed.checkedPrepIds)) {
    for (const id of parsed.checkedPrepIds) {
      if (typeof id === 'string') checkedPrep[id] = true;
    }
  }

  const checkedDays: Record<string, boolean> = {};
  if (parsed.checkedDays && typeof parsed.checkedDays === 'object') {
    for (const [k, v] of Object.entries(parsed.checkedDays as Record<string, unknown>)) {
      if (v) checkedDays[k] = true;
    }
  } else if (Array.isArray(parsed.checkedDates)) {
    for (const d of parsed.checkedDates) {
      if (typeof d === 'string') checkedDays[d] = true;
    }
  }

  const customTasks: CustomTask[] = Array.isArray(parsed.customTasks)
    ? parsed.customTasks
        .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === 'object'))
        .map((t) => ({
          id: typeof t.id === 'string' && t.id ? t.id : createId('tsk'),
          title: typeof t.title === 'string' && t.title.trim() ? t.title.trim() : 'Untitled task',
          lane: isValidLane(t.lane) ? t.lane : 'Founder',
          date:
            typeof t.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.date)
              ? t.date
              : todayDateInputValue(),
          priority: isValidPriority(t.priority) ? t.priority : 'Normal',
          done: Boolean(t.done),
          createdAt:
            typeof t.createdAt === 'string' && t.createdAt
              ? t.createdAt
              : new Date().toISOString(),
        }))
    : [];

  const rowNotes: Record<string, string> = {};
  if (parsed.rowNotes && typeof parsed.rowNotes === 'object') {
    for (const [k, v] of Object.entries(parsed.rowNotes as Record<string, unknown>)) {
      if (typeof v === 'string' && v.trim()) {
        rowNotes[k] = v;
      }
    }
  }

  const b2bPipeline: B2BProspect[] = Array.isArray(parsed.b2bPipeline)
    ? parsed.b2bPipeline
        .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
        .map((p) => {
          const touches: Record<number, boolean> = {};
          if (p.touches && typeof p.touches === 'object') {
            for (const step of B2B_TOUCHES) {
              const rawVal = (p.touches as Record<string, unknown>)[String(step.day)];
              if (rawVal) touches[step.day] = true;
            }
          }
          return {
            id: typeof p.id === 'string' && p.id ? p.id : createId('b2b'),
            name: typeof p.name === 'string' && p.name.trim() ? p.name.trim() : 'Prospect',
            category: typeof p.category === 'string' && p.category ? p.category : 'Café / Lounge',
            contact: typeof p.contact === 'string' ? p.contact : '',
            packageLabel:
              typeof p.packageLabel === 'string' && p.packageLabel
                ? p.packageLabel
                : B2B_PACKAGES[0].label,
            valueUgx: Math.max(0, Math.round(Number(p.valueUgx) || 0)),
            stage: isValidStage(p.stage) ? p.stage : 'Lead',
            touches,
            note: typeof p.note === 'string' ? p.note : '',
            createdAt:
              typeof p.createdAt === 'string' && p.createdAt
                ? p.createdAt
                : new Date().toISOString(),
          };
        })
    : [];

  const verifiedFlags: Record<string, boolean> = {};
  if (parsed.verifiedFlags && typeof parsed.verifiedFlags === 'object') {
    for (const [k, v] of Object.entries(parsed.verifiedFlags as Record<string, unknown>)) {
      if (v) verifiedFlags[k] = true;
    }
  }

  const febGateChecks: Record<string, boolean> = {};
  if (parsed.febGateChecks && typeof parsed.febGateChecks === 'object') {
    for (const [k, v] of Object.entries(parsed.febGateChecks as Record<string, unknown>)) {
      if (v) febGateChecks[k] = true;
    }
  }

  return {
    checkedPrep,
    checkedDays,
    weeklyActuals,
    customTasks,
    rowNotes,
    b2bPipeline,
    verifiedFlags,
    febGateChecks,
  };
}

function loadInitialState(): PlannerState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return createDefaultState();
    return sanitizeState(parsed as Record<string, unknown>);
  } catch {
    return createDefaultState();
  }
}

function parseDueToIso(due?: string): string | null {
  if (!due) return null;
  if (due.includes('Dec')) {
    const day = Number(due.replace(/\D/g, ''));
    if (!day) return null;
    return `2026-12-${String(day).padStart(2, '0')}`;
  }
  if (due.includes('Jan')) {
    const day = Number(due.replace(/\D/g, ''));
    if (!day) return null;
    return `2027-01-${String(day).padStart(2, '0')}`;
  }
  return null;
}

function formatShortIsoDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

interface StatusInfo {
  label: 'GREEN' | 'AMBER' | 'RED';
  pct: number;
  textClass: string;
  bgClass: string;
  barColor: string;
}

function getStatusInfo(actual: number, target: number): StatusInfo {
  const pct = target > 0 ? (actual / target) * 100 : 0;
  if (pct >= 100) {
    return {
      label: 'GREEN',
      pct,
      textClass: 'text-[#15803D]',
      bgClass: 'bg-[#DCFCE7]',
      barColor: '#16A34A',
    };
  }
  if (pct >= 70) {
    return {
      label: 'AMBER',
      pct,
      textClass: 'text-[#B45309]',
      bgClass: 'bg-[#FEF3C7]',
      barColor: '#D97706',
    };
  }
  return {
    label: 'RED',
    pct,
    textClass: 'text-[#B91C1C]',
    bgClass: 'bg-[#FEE2E2]',
    barColor: '#DC2626',
  };
}

function sumWeekly(tuple?: [string, string, string, string, string]): number {
  if (!tuple) return 0;
  return tuple.reduce((acc, v) => {
    const n = Number(v);
    return acc + (Number.isFinite(n) && n > 0 ? n : 0);
  }, 0);
}

function formatMetricNumber(value: number, step?: string): string {
  if (step === '0.1') {
    return Number.isInteger(value) ? value.toFixed(1) : value.toFixed(2).replace(/0$/, '');
  }
  return Math.round(value).toLocaleString('en-UG');
}

const PRIORITY_STYLES: Record<TaskPriority, { bg: string; text: string }> = {
  High: { bg: 'bg-[#FEF3C7]', text: 'text-[#B45309]' },
  Normal: { bg: 'bg-[#F4F5F7]', text: 'text-[#6B707A]' },
  Blocked: { bg: 'bg-[#FEE2E2]', text: 'text-[#B91C1C]' },
};

const STAGE_STYLES: Record<PipelineStage, { bg: string; text: string }> = {
  Lead: { bg: 'bg-[#F4F5F7]', text: 'text-[#374151]' },
  Contacted: { bg: 'bg-[#EFF6FF]', text: 'text-[#1D4ED8]' },
  Mockup: { bg: 'bg-[#F5F3FF]', text: 'text-[#5B21B6]' },
  Proposal: { bg: 'bg-[#FEF3C7]', text: 'text-[#B45309]' },
  Won: { bg: 'bg-[#DCFCE7]', text: 'text-[#15803D]' },
};

const WEEK_LABELS = ['W1', 'W2', 'W3', 'W4', 'W5'] as const;
const WEEK_DATES = ['1–3 Jan', '4–10 Jan', '11–17 Jan', '18–24 Jan', '25–31 Jan'] as const;

const SUB_TABS: { id: PlanTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'scoreboard', label: 'Scoreboard' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'prep', label: 'Prep' },
  { id: 'pipeline', label: 'Pipeline' },
  { id: 'scripts', label: 'Scripts & prices' },
];

function LaneBadge({ lane }: { lane: TeamLane }) {
  const style = LANE_STYLES[lane];
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0"
      style={{ backgroundColor: style.bg, color: style.text }}
    >
      <span
        className="h-1.5 w-1.5 rounded-full shrink-0"
        style={{ backgroundColor: style.dot }}
        aria-hidden="true"
      />
      <span>{lane}</span>
    </span>
  );
}

function LaneFilterBar({
  value,
  onChange,
}: {
  value: TeamLane | 'all';
  onChange: (lane: TeamLane | 'all') => void;
}) {
  return (
    <div
      className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
      aria-label="Filter by team lane"
    >
      <button
        type="button"
        onClick={() => onChange('all')}
        className={`min-h-[34px] px-3 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
          value === 'all'
            ? 'bg-[#0D0D10] text-white'
            : 'bg-[#F4F5F7] text-[#6B707A] hover:text-[#0D0D10]'
        }`}
      >
        All lanes
      </button>
      {TEAM_LANES.map((lane) => {
        const isActive = value === lane;
        const style = LANE_STYLES[lane];
        return (
          <button
            key={lane}
            type="button"
            onClick={() => onChange(lane)}
            className={`min-h-[34px] px-3 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              isActive ? 'text-white' : 'bg-[#F4F5F7] text-[#0D0D10] hover:bg-[#ECEEF0]'
            }`}
            style={isActive ? { backgroundColor: style.dot } : undefined}
          >
            <span
              className="h-1.5 w-1.5 rounded-full shrink-0"
              style={{ backgroundColor: isActive ? '#FFFFFF' : style.dot }}
              aria-hidden="true"
            />
            <span>{lane}</span>
          </button>
        );
      })}
    </div>
  );
}

export function JanuaryPlanView({ onNotify }: JanuaryPlanViewProps) {
  const [state, setState] = useState<PlannerState>(() => loadInitialState());
  const [activeTab, setActiveTab] = useState<PlanTab>('overview');
  const [phaseFilter, setPhaseFilter] = useState<CampaignId | 'all'>('all');
  const [laneFilter, setLaneFilter] = useState<TeamLane | 'all'>('all');
  const [calendarSearch, setCalendarSearch] = useState('');
  const [hideCompletedDays, setHideCompletedDays] = useState(false);
  const [selectedWeek, setSelectedWeek] = useState<'all' | WeekIndex>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [priceTab, setPriceTab] = useState<'standard' | 'large' | 'sets' | 'margins'>('sets');
  const [timetableOpen, setTimetableOpen] = useState(false);
  const [showAllOverdue, setShowAllOverdue] = useState(false);

  // Expanded inline note editor tracking (by unique row key)
  const [openNoteKey, setOpenNoteKey] = useState<string | null>(null);

  // Custom task form state
  const todayIso = useMemo(() => todayDateInputValue(), []);
  const [playbookTask, setPlaybookTask] = useState<PlaybookTask | null>(null);
  const [paceWeek, setPaceWeek] = useState<number>(() => {
    const iso = todayDateInputValue();
    if (iso >= '2027-01-25') return 5;
    if (iso >= '2027-01-18') return 4;
    if (iso >= '2027-01-11') return 3;
    if (iso >= '2027-01-04') return 2;
    return 1;
  });
  const [lastToggle, setLastToggle] = useState<{
    kind: 'prep' | 'day' | 'custom';
    key: string;
    prev: boolean;
    label: string;
  } | null>(null);
  const [taskFormOpen, setTaskFormOpen] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskLane, setNewTaskLane] = useState<TeamLane>('Founder');
  const [newTaskDate, setNewTaskDate] = useState(todayIso);
  const [newTaskPriority, setNewTaskPriority] = useState<TaskPriority>('Normal');
  const [pendingDeleteTaskId, setPendingDeleteTaskId] = useState<string | null>(null);

  // Mini B2B Pipeline state
  const [pipelineFormOpen, setPipelineFormOpen] = useState(false);
  const [pipelineStageFilter, setPipelineStageFilter] = useState<PipelineStage | 'all'>('all');
  const [pipelineSearch, setPipelineSearch] = useState('');
  const [showTouchGuide, setShowTouchGuide] = useState(false);
  const [newProspectName, setNewProspectName] = useState('');
  const [newProspectCategory, setNewProspectCategory] = useState<string>(B2B_CATEGORIES[0]);
  const [newProspectContact, setNewProspectContact] = useState('');
  const [newProspectPackage, setNewProspectPackage] = useState<string>(B2B_PACKAGES[0].label);
  const [newProspectValue, setNewProspectValue] = useState<string>(String(B2B_PACKAGES[0].value));
  const [newProspectStage, setNewProspectStage] = useState<PipelineStage>('Lead');
  const [pendingDeleteProspectId, setPendingDeleteProspectId] = useState<string | null>(null);
  const [openProspectNoteId, setOpenProspectNoteId] = useState<string | null>(null);

  // JSON Import state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingImport, setPendingImport] = useState<PlannerState | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  const togglePrep = (id: string) => {
    const prevVal = Boolean(state.checkedPrep[id]);
    const prepLabel = PREP_ITEMS.find((p) => p.id === id)?.text ?? 'prep item';
    setLastToggle({
      kind: 'prep',
      key: id,
      prev: prevVal,
      label: prepLabel.slice(0, 32),
    });
    setState((prev) => ({
      ...prev,
      checkedPrep: { ...prev.checkedPrep, [id]: !prev.checkedPrep[id] },
    }));
  };

  const toggleDay = (date: string) => {
    const prevVal = Boolean(state.checkedDays[date]);
    setLastToggle({
      kind: 'day',
      key: date,
      prev: prevVal,
      label: date,
    });
    setState((prev) => ({
      ...prev,
      checkedDays: { ...prev.checkedDays, [date]: !prev.checkedDays[date] },
    }));
  };

  const toggleVerifyFlag = (id: string) => {
    setState((prev) => ({
      ...prev,
      verifiedFlags: { ...prev.verifiedFlags, [id]: !prev.verifiedFlags[id] },
    }));
  };

  const toggleFebGate = (id: string) => {
    setState((prev) => ({
      ...prev,
      febGateChecks: { ...prev.febGateChecks, [id]: !prev.febGateChecks[id] },
    }));
  };

  const handleUndoLastToggle = () => {
    if (!lastToggle) return;
    const { kind, key, prev: prevVal, label } = lastToggle;
    setState((current) => {
      if (kind === 'prep') {
        return { ...current, checkedPrep: { ...current.checkedPrep, [key]: prevVal } };
      }
      if (kind === 'day') {
        return { ...current, checkedDays: { ...current.checkedDays, [key]: prevVal } };
      }
      return {
        ...current,
        customTasks: current.customTasks.map((t) =>
          t.id === key ? { ...t, done: prevVal } : t
        ),
      };
    });
    setLastToggle(null);
    onNotify(`Undid toggle for "${label}"`);
  };

  const setWeeklyActual = (key: string, weekIdx: WeekIndex, rawVal: string) => {
    if (rawVal !== '' && Number(rawVal) < 0) return;
    setState((prev) => {
      const current = prev.weeklyActuals[key] ? [...prev.weeklyActuals[key]] : EMPTY_WEEKLY();
      current[weekIdx] = rawVal;
      return {
        ...prev,
        weeklyActuals: {
          ...prev.weeklyActuals,
          [key]: current as [string, string, string, string, string],
        },
      };
    });
  };

  const updateRowNote = (rowKey: string, text: string) => {
    setState((prev) => {
      const nextNotes = { ...prev.rowNotes };
      if (text.trim()) {
        nextNotes[rowKey] = text;
      } else {
        delete nextNotes[rowKey];
      }
      return { ...prev, rowNotes: nextNotes };
    });
  };

  const handleAddCustomTask = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTaskTitle.trim();
    if (!title) return;
    const task: CustomTask = {
      id: createId('tsk'),
      title,
      lane: newTaskLane,
      date: newTaskDate || todayIso,
      priority: newTaskPriority,
      done: false,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, customTasks: [task, ...prev.customTasks] }));
    setNewTaskTitle('');
    setNewTaskPriority('Normal');
    setTaskFormOpen(false);
    onNotify(`Added task for ${newTaskLane}`);
  };

  const toggleCustomTask = (id: string) => {
    const target = state.customTasks.find((t) => t.id === id);
    if (target) {
      setLastToggle({
        kind: 'custom',
        key: id,
        prev: target.done,
        label: target.title.slice(0, 32),
      });
    }
    setState((prev) => ({
      ...prev,
      customTasks: prev.customTasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
    }));
  };

  const updateCustomTaskPriority = (id: string, priority: TaskPriority) => {
    setState((prev) => ({
      ...prev,
      customTasks: prev.customTasks.map((t) => (t.id === id ? { ...t, priority } : t)),
    }));
  };

  const deleteCustomTask = (id: string) => {
    setState((prev) => {
      const nextNotes = { ...prev.rowNotes };
      delete nextNotes[`custom:${id}`];
      return {
        ...prev,
        customTasks: prev.customTasks.filter((t) => t.id !== id),
        rowNotes: nextNotes,
      };
    });
    setPendingDeleteTaskId(null);
    onNotify('Task removed');
  };

  const handleAddProspect = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newProspectName.trim();
    if (!name) return;
    const prospect: B2BProspect = {
      id: createId('b2b'),
      name,
      category: newProspectCategory,
      contact: newProspectContact.trim(),
      packageLabel: newProspectPackage,
      valueUgx: Math.max(0, Math.round(Number(newProspectValue) || 0)),
      stage: newProspectStage,
      touches: {},
      note: '',
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, b2bPipeline: [prospect, ...prev.b2bPipeline] }));
    setNewProspectName('');
    setNewProspectContact('');
    setNewProspectStage('Lead');
    setPipelineFormOpen(false);
    onNotify(`Added ${name} to B2B pipeline`);
  };

  const updateProspectStage = (id: string, stage: PipelineStage) => {
    setState((prev) => ({
      ...prev,
      b2bPipeline: prev.b2bPipeline.map((p) => (p.id === id ? { ...p, stage } : p)),
    }));
  };

  const toggleProspectTouch = (id: string, day: number) => {
    setState((prev) => ({
      ...prev,
      b2bPipeline: prev.b2bPipeline.map((p) =>
        p.id === id ? { ...p, touches: { ...p.touches, [day]: !p.touches[day] } } : p
      ),
    }));
  };

  const updateProspectNote = (id: string, note: string) => {
    setState((prev) => ({
      ...prev,
      b2bPipeline: prev.b2bPipeline.map((p) => (p.id === id ? { ...p, note } : p)),
    }));
  };

  const deleteProspect = (id: string) => {
    setState((prev) => ({
      ...prev,
      b2bPipeline: prev.b2bPipeline.filter((p) => p.id !== id),
    }));
    setPendingDeleteProspectId(null);
    onNotify('Prospect removed');
  };

  const handleResetProgress = () => {
    setState(createDefaultState());
    setLastToggle(null);
    setConfirmReset(false);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    onNotify('January 2027 planner progress reset');
  };

  const handleCopyScript = async (id: string, title: string, body: string) => {
    try {
      await navigator.clipboard.writeText(body);
      setCopiedId(id);
      onNotify(`Copied "${title}" script`);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      onNotify('Could not copy script on this browser');
    }
  };

  const decisionItems = useMemo(() => PREP_ITEMS.filter((p) => p.type === 'decision'), []);
  const setupItems = useMemo(() => PREP_ITEMS.filter((p) => p.type === 'setup'), []);

  const prepDone = PREP_ITEMS.filter((p) => state.checkedPrep[p.id]).length;
  const decisionsDone = decisionItems.filter((p) => state.checkedPrep[p.id]).length;
  const setupDone = setupItems.filter((p) => state.checkedPrep[p.id]).length;
  const daysDone = DAILY_PLAN.filter((d) => state.checkedDays[d.date]).length;
  const customDone = state.customTasks.filter((t) => t.done).length;

  const kpiSummary = useMemo(() => {
    let green = 0;
    let amber = 0;
    let red = 0;
    const rows = KPI_TARGETS.map((kpi) => {
      const tuple = state.weeklyActuals[kpi.key] ?? EMPTY_WEEKLY();
      const monthActual = sumWeekly(tuple);
      const status = getStatusInfo(monthActual, kpi.target);
      if (status.label === 'GREEN') green += 1;
      else if (status.label === 'AMBER') amber += 1;
      else red += 1;
      return { kpi, tuple, monthActual, status };
    });
    return { rows, green, amber, red };
  }, [state.weeklyActuals]);

  // Today's Focus & Overdue calculation
  const focusData = useMemo(() => {
    const todayDaily = DAILY_PLAN.find((d) => d.isoDate === todayIso) ?? null;
    const overdueDays = DAILY_PLAN.filter(
      (d) =>
        d.isoDate < todayIso &&
        !state.checkedDays[d.date] &&
        (laneFilter === 'all' || d.lane === laneFilter)
    );
    const overdueDecisions = decisionItems.filter((item) => {
      const dueIso = parseDueToIso(item.due);
      return (
        dueIso !== null &&
        dueIso < todayIso &&
        !state.checkedPrep[item.id] &&
        (laneFilter === 'all' || item.lane === laneFilter)
      );
    });
    const todayCustom = state.customTasks.filter(
      (t) => t.date === todayIso && (laneFilter === 'all' || t.lane === laneFilter)
    );
    const overdueCustom = state.customTasks.filter(
      (t) =>
        t.date < todayIso && !t.done && (laneFilter === 'all' || t.lane === laneFilter)
    );
    const blockedCount = state.customTasks.filter((t) => !t.done && t.priority === 'Blocked').length;

    return {
      todayDaily,
      overdueDays,
      overdueDecisions,
      todayCustom,
      overdueCustom,
      blockedCount,
      totalOverdue: overdueDays.length + overdueDecisions.length + overdueCustom.length,
    };
  }, [todayIso, state.checkedDays, state.checkedPrep, state.customTasks, decisionItems, laneFilter]);

  const filteredDecisions = useMemo(
    () => decisionItems.filter((i) => laneFilter === 'all' || i.lane === laneFilter),
    [decisionItems, laneFilter]
  );

  const filteredSetup = useMemo(
    () => setupItems.filter((i) => laneFilter === 'all' || i.lane === laneFilter),
    [setupItems, laneFilter]
  );

  const filteredDays = useMemo(() => {
    const q = calendarSearch.trim().toLowerCase();
    return DAILY_PLAN.filter((d) => {
      if (phaseFilter !== 'all' && d.phase !== phaseFilter) return false;
      if (laneFilter !== 'all' && d.lane !== laneFilter) return false;
      if (hideCompletedDays && state.checkedDays[d.date]) return false;
      if (!q) return true;
      const note = state.rowNotes[`day:${d.date}`] ?? '';
      return `${d.date} ${d.day} ${d.task} ${d.post} ${d.week} ${d.lane} ${note}`
        .toLowerCase()
        .includes(q);
    });
  }, [phaseFilter, laneFilter, calendarSearch, hideCompletedDays, state.checkedDays, state.rowNotes]);

  const filteredCustomTasks = useMemo(() => {
    const q = calendarSearch.trim().toLowerCase();
    return [...state.customTasks]
      .sort((a, b) => {
        const prioOrder: Record<TaskPriority, number> = { Blocked: 0, High: 1, Normal: 2 };
        if (a.done !== b.done) return a.done ? 1 : -1;
        if (prioOrder[a.priority] !== prioOrder[b.priority]) {
          return prioOrder[a.priority] - prioOrder[b.priority];
        }
        return a.date.localeCompare(b.date);
      })
      .filter((t) => {
        if (laneFilter !== 'all' && t.lane !== laneFilter) return false;
        if (hideCompletedDays && t.done) return false;
        if (!q) return true;
        const note = state.rowNotes[`custom:${t.id}`] ?? '';
        return `${t.title} ${t.lane} ${t.priority} ${t.date} ${note}`.toLowerCase().includes(q);
      });
  }, [state.customTasks, laneFilter, hideCompletedDays, calendarSearch, state.rowNotes]);

  const pipelineStats = useMemo(() => {
    const counts: Record<PipelineStage, number> = {
      Lead: 0,
      Contacted: 0,
      Mockup: 0,
      Proposal: 0,
      Won: 0,
    };
    let activeValue = 0;
    let wonValue = 0;
    for (const p of state.b2bPipeline) {
      counts[p.stage] += 1;
      if (p.stage === 'Won') wonValue += p.valueUgx;
      else activeValue += p.valueUgx;
    }
    return { counts, total: state.b2bPipeline.length, activeValue, wonValue };
  }, [state.b2bPipeline]);

  const filteredProspects = useMemo(() => {
    const q = pipelineSearch.trim().toLowerCase();
    return state.b2bPipeline.filter((p) => {
      if (pipelineStageFilter !== 'all' && p.stage !== pipelineStageFilter) return false;
      if (!q) return true;
      return `${p.name} ${p.category} ${p.contact} ${p.packageLabel} ${p.note}`
        .toLowerCase()
        .includes(q);
    });
  }, [state.b2bPipeline, pipelineStageFilter, pipelineSearch]);

  const handleCopyFridayRecap = async () => {
    const lines: string[] = [];
    lines.push('*FOLIAR FRAMES — FRIDAY RECAP*');
    lines.push(`January 2027 Action Plan · ${formatShortIsoDate(todayIso)}`);
    lines.push('----------------------------');
    lines.push(`Prep: ${prepDone}/${PREP_ITEMS.length} (Decisions ${decisionsDone}/8 · Setup ${setupDone}/12)`);
    lines.push(`Calendar days: ${daysDone}/${DAILY_PLAN.length}`);
    if (state.customTasks.length > 0) {
      lines.push(`Custom tasks: ${customDone}/${state.customTasks.length}`);
    }
    lines.push(
      `B2B Pipeline: ${pipelineStats.total} prospects · ${pipelineStats.counts.Contacted} contacted · ${pipelineStats.counts.Mockup} mockups · ${pipelineStats.counts.Proposal} proposals · ${pipelineStats.counts.Won} won (${formatUGXCompact(pipelineStats.wonValue)})`
    );
    lines.push('----------------------------');
    lines.push(`*KPI SCOREBOARD (G ${kpiSummary.green} · A ${kpiSummary.amber} · R ${kpiSummary.red})*`);

    const groups: { label: 'GREEN' | 'AMBER' | 'RED'; title: string }[] = [
      { label: 'GREEN', title: 'GREEN (≥100%)' },
      { label: 'AMBER', title: 'AMBER (70–99%)' },
      { label: 'RED', title: 'RED (<70%)' },
    ];
    for (const grp of groups) {
      const matching = kpiSummary.rows.filter((r) => r.status.label === grp.label);
      if (matching.length === 0) continue;
      lines.push(`*${grp.title}*`);
      for (const { kpi, monthActual, status } of matching) {
        lines.push(
          `• ${kpi.shortLabel}: ${formatMetricNumber(monthActual, kpi.step)}/${formatMetricNumber(kpi.target, kpi.step)}${kpi.unit ?? ''} (${Math.round(status.pct)}%)`
        );
      }
    }

    const blockedTasks = state.customTasks.filter((t) => !t.done && t.priority === 'Blocked');
    const notedBlockers = Object.entries(state.rowNotes)
      .filter(([, text]) => text.trim().length > 0)
      .slice(0, 6);

    if (blockedTasks.length > 0 || notedBlockers.length > 0) {
      lines.push('----------------------------');
      lines.push('*BLOCKERS & NOTES*');
      for (const t of blockedTasks) {
        const note = state.rowNotes[`custom:${t.id}`];
        lines.push(`• [BLOCKED] ${t.title} (${t.lane})${note ? ` — ${note}` : ''}`);
      }
      for (const [key, note] of notedBlockers) {
        if (key.startsWith('custom:') && blockedTasks.some((t) => `custom:${t.id}` === key)) {
          continue;
        }
        const label = key.replace('day:', '').replace('prep:', '').replace('custom:', 'Task ');
        lines.push(`• ${label}: ${note.trim()}`);
      }
    }

    const recapText = lines.join('\n');
    try {
      await navigator.clipboard.writeText(recapText);
      setCopiedId('friday-recap');
      onNotify('Copied Friday Recap for WhatsApp');
      window.setTimeout(() => setCopiedId((prev) => (prev === 'friday-recap' ? null : prev)), 1800);
    } catch {
      onNotify('Could not copy recap on this browser');
    }
  };

  const handleExportJson = () => {
    const payload = {
      plan: JAN2027_THEME.title,
      theme: `${JAN2027_THEME.subtitle} — ${JAN2027_THEME.tagline}`,
      exportedAt: new Date().toISOString(),
      progress: {
        decisionsCompleted: `${decisionsDone}/${decisionItems.length}`,
        setupChecklistCompleted: `${setupDone}/${setupItems.length}`,
        prepTotalCompleted: `${prepDone}/${PREP_ITEMS.length}`,
        calendarDaysCompleted: `${daysDone}/${DAILY_PLAN.length}`,
        customTasksCompleted: `${customDone}/${state.customTasks.length}`,
        b2bWon: pipelineStats.counts.Won,
      },
      checkedPrep: state.checkedPrep,
      checkedDays: state.checkedDays,
      weeklyActuals: state.weeklyActuals,
      customTasks: state.customTasks,
      rowNotes: state.rowNotes,
      b2bPipeline: state.b2bPipeline,
      verifiedFlags: state.verifiedFlags,
      febGateChecks: state.febGateChecks,
      scoreboardSummary: {
        green: kpiSummary.green,
        amber: kpiSummary.amber,
        red: kpiSummary.red,
        kpis: kpiSummary.rows.map(({ kpi, tuple, monthActual, status }) => ({
          key: kpi.key,
          label: kpi.label,
          owner: kpi.owner,
          target: kpi.target,
          weeklyActuals: {
            W1: Number(tuple[0]) || 0,
            W2: Number(tuple[1]) || 0,
            W3: Number(tuple[2]) || 0,
            W4: Number(tuple[3]) || 0,
            W5: Number(tuple[4]) || 0,
          },
          monthActual,
          percentOfTarget: Math.round(status.pct),
          status: status.label,
        })),
      },
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `foliar-jan2027-backup-${todayDateInputValue()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify('Exported January 2027 JSON backup');
  };

  const handleImportFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object') {
        onNotify('Invalid JSON backup file');
        return;
      }
      const next = sanitizeState(parsed as Record<string, unknown>);
      setPendingImport(next);
    } catch {
      onNotify('Could not read JSON backup file');
    }
  };

  const applyImport = (mode: 'merge' | 'replace') => {
    if (!pendingImport) return;
    if (mode === 'replace') {
      setState(pendingImport);
      onNotify('Replaced January 2027 progress from JSON');
    } else {
      setState((prev) => {
        const taskMap = new Map<string, CustomTask>();
        for (const t of prev.customTasks) taskMap.set(t.id, t);
        for (const t of pendingImport.customTasks) taskMap.set(t.id, t);

        const prospectMap = new Map<string, B2BProspect>();
        for (const p of prev.b2bPipeline) prospectMap.set(p.id, p);
        for (const p of pendingImport.b2bPipeline) prospectMap.set(p.id, p);

        return {
          checkedPrep: { ...prev.checkedPrep, ...pendingImport.checkedPrep },
          checkedDays: { ...prev.checkedDays, ...pendingImport.checkedDays },
          weeklyActuals: { ...prev.weeklyActuals, ...pendingImport.weeklyActuals },
          rowNotes: { ...prev.rowNotes, ...pendingImport.rowNotes },
          customTasks: Array.from(taskMap.values()),
          b2bPipeline: Array.from(prospectMap.values()),
          verifiedFlags: { ...prev.verifiedFlags, ...pendingImport.verifiedFlags },
          febGateChecks: { ...prev.febGateChecks, ...pendingImport.febGateChecks },
        };
      });
      onNotify('Merged JSON backup into January 2027 progress');
    }
    setPendingImport(null);
  };

  const overallCompletionPct = Math.round(
    ((prepDone + daysDone) / Math.max(1, PREP_ITEMS.length + DAILY_PLAN.length)) * 100
  );

  const renderNoteToggleAndEditor = (rowKey: string, placeholder: string) => {
    const note = state.rowNotes[rowKey] ?? '';
    const isOpen = openNoteKey === rowKey;
    return (
      <div className="space-y-1.5">
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setOpenNoteKey(isOpen ? null : rowKey);
          }}
          className={`inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer transition-colors ${
            note ? 'text-[#B45309] hover:text-[#92400E]' : 'text-[#6B707A] hover:text-[#0D0D10]'
          }`}
        >
          <StickyNote className="h-3 w-3 shrink-0" />
          <span>{isOpen ? 'Hide note' : note ? 'Note / blocker' : 'Add note'}</span>
        </button>

        {!isOpen && note && (
          <p className="text-xs text-[#78350F] bg-[#FEF3C7]/70 rounded-xl px-3 py-1.5 leading-relaxed">
            {note}
          </p>
        )}

        {isOpen && (
          <div
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            className="pt-1"
          >
            <textarea
              rows={2}
              value={note}
              onChange={(e) => updateRowNote(rowKey, e.target.value)}
              placeholder={placeholder}
              className="w-full rounded-xl bg-[#F4F5F7] px-3 py-2 text-xs text-[#0D0D10] placeholder:text-[#8E939E] focus:outline-none focus:ring-2 focus:ring-[#0D0D10] focus:bg-white resize-none"
            />
          </div>
        )}
      </div>
    );
  };

  return (
    <div id="january-plan" className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#6B707A]">{JAN2027_THEME.edition}</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0D0D10] text-balance">
            {JAN2027_THEME.title}
          </h1>
          <p className="text-xs sm:text-sm text-[#6B707A]">
            {JAN2027_THEME.subtitle} — &ldquo;{JAN2027_THEME.tagline}&rdquo;
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyFridayRecap}
            className={`inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
              copiedId === 'friday-recap' ? 'bg-[#16A34A] text-white' : 'mono-btn-primary'
            }`}
          >
            {copiedId === 'friday-recap' ? (
              <>
                <Check className="h-3.5 w-3.5 shrink-0" />
                <span>Recap copied</span>
              </>
            ) : (
              <>
                <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                <span>Copy Friday Recap</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            className="mono-btn-secondary inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 shrink-0" />
            <span>Export JSON</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="mono-btn-secondary inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5 shrink-0" />
            <span>Import JSON</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFileSelected}
            className="hidden"
          />

          <a
            href={JAN2027_THEME.pdfPath}
            target="_blank"
            rel="noopener noreferrer"
            className="mono-btn-secondary inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-full text-xs font-semibold whitespace-nowrap"
          >
            <FileText className="h-3.5 w-3.5 shrink-0" />
            <span>PDF</span>
          </a>

          {lastToggle && (
            <button
              type="button"
              onClick={handleUndoLastToggle}
              className="mono-btn-secondary inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-full text-xs font-semibold text-[#0D0D10] cursor-pointer whitespace-nowrap"
              title={`Undo toggle for ${lastToggle.label}`}
            >
              <Undo2 className="h-3.5 w-3.5 shrink-0" />
              <span>Undo</span>
            </button>
          )}

          {confirmReset ? (
            <div className="inline-flex items-center gap-1.5 p-1 rounded-full bg-[#F4F5F7]">
              <button
                type="button"
                onClick={handleResetProgress}
                className="min-h-[32px] px-3 rounded-full bg-[#DC2626] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Confirm reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[32px] px-3 rounded-full text-xs font-semibold text-[#0D0D10] hover:bg-white cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="mono-btn-secondary inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-full text-xs font-semibold text-[#6B707A] hover:text-[#DC2626] cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline JSON Import Confirmation Banner */}
      {pendingImport && (
        <section className="rounded-[24px] bg-[#0D0D10] text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold">JSON backup ready to import</h2>
            <p className="text-xs text-white/70 mt-0.5 tabular-nums">
              {Object.keys(pendingImport.checkedPrep).length} prep checks ·{' '}
              {Object.keys(pendingImport.checkedDays).length} days ·{' '}
              {pendingImport.customTasks.length} custom tasks ·{' '}
              {pendingImport.b2bPipeline.length} B2B prospects.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => applyImport('merge')}
              className="min-h-[38px] px-4 rounded-full bg-white text-[#0D0D10] text-xs font-semibold cursor-pointer"
            >
              Merge
            </button>
            <button
              type="button"
              onClick={() => applyImport('replace')}
              className="min-h-[38px] px-4 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-semibold cursor-pointer"
            >
              Replace all
            </button>
            <button
              type="button"
              onClick={() => setPendingImport(null)}
              className="min-h-[38px] px-3 rounded-full text-white/70 hover:text-white text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </section>
      )}

      {/* Today's Focus Pin + Collapsible EAT Daily Timetable Strip */}
      <section className="rounded-[24px] border border-black/[0.08] bg-[#F6F6F7] overflow-hidden">
        <div className="p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#0D0D10] text-white text-[11px] font-semibold whitespace-nowrap">
                Today&apos;s focus · {formatShortIsoDate(todayIso)}
              </span>
              {focusData.totalOverdue > 0 && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#FEE2E2] text-[#B91C1C] text-[11px] font-bold font-mono tabular-nums whitespace-nowrap">
                  {focusData.totalOverdue} overdue
                </span>
              )}
              {focusData.blockedCount > 0 && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#FEF3C7] text-[#B45309] text-[11px] font-bold font-mono tabular-nums whitespace-nowrap">
                  {focusData.blockedCount} blocked
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('calendar');
                  setTaskFormOpen(true);
                }}
                className="mono-btn-secondary inline-flex items-center gap-1 min-h-[34px] px-3 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap bg-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add task</span>
              </button>
              <button
                type="button"
                onClick={() => setTimetableOpen((o) => !o)}
                aria-expanded={timetableOpen}
                className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-full text-xs font-semibold text-[#0D0D10] hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <Clock className="h-3.5 w-3.5 text-[#6B707A]" />
                <span>EAT timetable</span>
                {timetableOpen ? (
                  <ChevronUp className="h-3.5 w-3.5 text-[#6B707A]" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-[#6B707A]" />
                )}
              </button>
            </div>
          </div>

          {/* Today's Plan Row */}
          {focusData.todayDaily ? (
            <label className="rounded-[18px] bg-white border border-black/[0.08] p-3.5 sm:p-4 flex items-start gap-3 cursor-pointer">
              <span className="pt-0.5 shrink-0">
                <input
                  type="checkbox"
                  checked={Boolean(state.checkedDays[focusData.todayDaily.date])}
                  onChange={() => toggleDay(focusData.todayDaily!.date)}
                  className="sr-only"
                />
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-md border transition-colors ${
                    state.checkedDays[focusData.todayDaily.date]
                      ? 'bg-[#0D0D10] border-[#0D0D10] text-white'
                      : 'bg-white border-black/25'
                  }`}
                >
                  {state.checkedDays[focusData.todayDaily.date] && (
                    <Check className="h-3.5 w-3.5" strokeWidth={2.8} />
                  )}
                </span>
              </span>
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#0D0D10]">
                    {focusData.todayDaily.date} ({focusData.todayDaily.day})
                  </span>
                  <LaneBadge lane={focusData.todayDaily.lane} />
                  <span className="text-[11px] text-[#6B707A]">{focusData.todayDaily.week}</span>
                </div>
                <div
                  className={`text-sm font-semibold text-[#0D0D10] ${
                    state.checkedDays[focusData.todayDaily.date] ? 'line-through opacity-60' : ''
                  }`}
                >
                  Do: {focusData.todayDaily.task}
                </div>
                <div className="text-xs text-[#6B707A]">
                  Post: {focusData.todayDaily.post}
                </div>
              </div>
            </label>
          ) : (
            <p className="text-xs text-[#6B707A] px-1">
              Today ({formatShortIsoDate(todayIso)}) is outside the 27 Dec – 31 Jan action window. Use custom tasks below to track follow-ups.
            </p>
          )}

          {/* Today's Custom Tasks + Overdue Queue */}
          {(focusData.todayCustom.length > 0 || focusData.totalOverdue > 0) && (
            <div className="space-y-1.5">
              {focusData.todayCustom.map((task) => {
                const pStyle = PRIORITY_STYLES[task.priority];
                return (
                  <label
                    key={`focus-t-${task.id}`}
                    className="rounded-[16px] bg-white border border-black/[0.06] px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={task.done}
                        onChange={() => toggleCustomTask(task.id)}
                        className="sr-only"
                      />
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded border shrink-0 ${
                          task.done
                            ? 'bg-[#0D0D10] border-[#0D0D10] text-white'
                            : 'bg-white border-black/25'
                        }`}
                      >
                        {task.done && <Check className="h-3 w-3" strokeWidth={2.8} />}
                      </span>
                      <span
                        className={`text-xs sm:text-sm font-medium text-[#0D0D10] truncate ${
                          task.done ? 'line-through opacity-55' : ''
                        }`}
                      >
                        {task.title}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <LaneBadge lane={task.lane} />
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${pStyle.bg} ${pStyle.text}`}
                      >
                        {task.priority}
                      </span>
                    </div>
                  </label>
                );
              })}

              {focusData.totalOverdue > 0 && (
                <div className="pt-1 space-y-1.5">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[11px] font-semibold text-[#B91C1C]">
                      Overdue unchecked items ({focusData.totalOverdue})
                    </span>
                    {focusData.totalOverdue > 3 && (
                      <button
                        type="button"
                        onClick={() => setShowAllOverdue((v) => !v)}
                        className="text-[11px] font-semibold text-[#6B707A] hover:text-[#0D0D10] cursor-pointer"
                      >
                        {showAllOverdue ? 'Show less' : `Show all ${focusData.totalOverdue}`}
                      </button>
                    )}
                  </div>
                  {[
                    ...focusData.overdueDecisions.map((d) => ({
                      key: `ov-d-${d.id}`,
                      label: d.text,
                      meta: `Decision · Due ${d.due}`,
                      lane: d.lane,
                      onToggle: () => togglePrep(d.id),
                    })),
                    ...focusData.overdueDays.map((d) => ({
                      key: `ov-day-${d.date}`,
                      label: d.task,
                      meta: `${d.date} · ${d.week}`,
                      lane: d.lane,
                      onToggle: () => toggleDay(d.date),
                    })),
                    ...focusData.overdueCustom.map((t) => ({
                      key: `ov-t-${t.id}`,
                      label: t.title,
                      meta: `Custom · ${formatShortIsoDate(t.date)}`,
                      lane: t.lane,
                      onToggle: () => toggleCustomTask(t.id),
                    })),
                  ]
                    .slice(0, showAllOverdue ? undefined : 3)
                    .map((ov) => (
                      <label
                        key={ov.key}
                        className="rounded-[14px] bg-white/85 border border-[#FCA5A5]/60 px-3 py-2 flex items-center justify-between gap-3 cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={false}
                            onChange={ov.onToggle}
                            className="sr-only"
                          />
                          <span className="flex h-4 w-4 items-center justify-center rounded border border-[#DC2626]/60 bg-white shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-[#0D0D10] truncate">
                              {ov.label}
                            </div>
                            <div className="text-[10px] font-mono text-[#B91C1C]">{ov.meta}</div>
                          </div>
                        </div>
                        <LaneBadge lane={ov.lane} />
                      </label>
                    ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Collapsible EAT Daily Timetable Strip */}
        {timetableOpen && (
          <div className="border-t border-black/[0.06] bg-white px-4 sm:px-5 py-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-[#0D0D10]">
                An ordinary day (East Africa Time)
              </h3>
              <span className="text-[11px] text-[#6B707A]">
                1 &amp; 26 Jan: public holidays (verify)
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {DAILY_TIMETABLE.map((slot) => (
                <div
                  key={slot.time}
                  className="rounded-[14px] bg-[#F6F6F7] px-3 py-2.5 space-y-0.5"
                >
                  <div className="font-mono tabular-nums text-[11px] font-bold text-[#0D0D10]">
                    {slot.time}
                  </div>
                  <p className="text-[11px] leading-snug text-[#6B707A]">{slot.label}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Live Progress Strip + Segmented Section Navigation */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="January 2027 planner sections"
          className="inline-flex items-center gap-1 p-1 rounded-full bg-[#F4F5F7] border border-black/[0.06] overflow-x-auto no-scrollbar max-w-full"
        >
          {SUB_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[38px] px-4 rounded-full text-xs sm:text-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D0D10] ${
                  isActive
                    ? 'bg-[#0D0D10] text-white font-semibold'
                    : 'text-[#6B707A] hover:text-[#0D0D10] font-medium'
                }`}
              >
                {tab.label}
                {tab.id === 'pipeline' && pipelineStats.total > 0 && (
                  <span
                    className={`ml-1.5 font-mono tabular-nums text-[11px] ${
                      isActive ? 'text-white/75' : 'text-[#0D0D10]'
                    }`}
                  >
                    · {pipelineStats.total}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-[#6B707A] px-1">
          <span>
            Prep {prepDone}/{PREP_ITEMS.length}
          </span>
          <span aria-hidden="true" className="text-[#C0C4CC]">
            ·
          </span>
          <span>
            Days {daysDone}/{DAILY_PLAN.length}
          </span>
          <span aria-hidden="true" className="text-[#C0C4CC]">
            ·
          </span>
          <span className="font-semibold text-[#0D0D10]">{overallCompletionPct}% done</span>
        </div>
      </div>

      {/* Data-Driven Telemetry, VERIFY Flags, Feb Gate & Margin Guardrail */}
      <TelemetryAndGuardrailBar
        actualRevenueM={kpiSummary.rows.find((r) => r.kpi.key === 'revenue')?.monthActual ?? 0}
        actualOrders={kpiSummary.rows.find((r) => r.kpi.key === 'orders')?.monthActual ?? 0}
        actualDeals={kpiSummary.rows.find((r) => r.kpi.key === 'deals')?.monthActual ?? 0}
        weekIndex={paceWeek}
        onWeekChange={setPaceWeek}
        verifiedFlags={state.verifiedFlags}
        onToggleVerify={toggleVerifyFlag}
        febGateChecks={state.febGateChecks}
        onToggleFebGate={toggleFebGate}
      />

      {/* TAB: Overview */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <section className="rounded-[28px] bg-[#0D0D10] text-white p-6 sm:p-8 space-y-6 shadow-[0_18px_42px_rgba(13,13,16,0.12)]">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-medium text-white/65">Wall Makeover Month</p>
              <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-balance">
                &ldquo;{JAN2027_THEME.tagline}&rdquo;
              </h2>
              <p className="text-xs sm:text-sm leading-relaxed text-white/70">
                {JAN2027_THEME.description}
              </p>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 pt-2 border-t border-white/[0.10]">
              {NORTH_STAR_TARGETS.map((item) => (
                <div key={item.label} className="pt-3 space-y-1">
                  <div className="text-xs text-white/60">{item.label}</div>
                  <div className="font-display font-bold tabular-nums text-2xl sm:text-3xl text-white">
                    {item.value}
                  </div>
                  <div className="text-[11px] text-white/55 font-mono tabular-nums">
                    {item.detail}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section className="lg:col-span-7 rounded-[28px] border border-black/[0.08] bg-white p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold tracking-tight text-[#0D0D10]">
                  Five goals for January
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('scoreboard')}
                  className="text-xs font-semibold text-[#6B707A] hover:text-[#0D0D10] cursor-pointer whitespace-nowrap"
                >
                  Open scoreboard
                </button>
              </div>
              <div className="divide-y divide-black/[0.06]">
                {FIVE_GOALS.map((goal) => (
                  <div key={goal.number} className="py-3.5 flex items-start gap-3.5">
                    <span className="font-mono tabular-nums text-xs font-bold text-[#0D0D10] bg-[#F4F5F7] rounded-full h-7 w-7 flex items-center justify-center shrink-0 mt-0.5">
                      {goal.number}
                    </span>
                    <div className="space-y-0.5 min-w-0">
                      <h3 className="text-sm font-semibold text-[#0D0D10]">{goal.title}</h3>
                      <p className="text-xs leading-relaxed text-[#6B707A]">{goal.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="lg:col-span-5 rounded-[28px] bg-[#F6F6F7] p-6 space-y-5">
              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold tracking-tight text-[#0D0D10]">
                  Revenue &amp; cash picture
                </h2>
                <p className="text-xs text-[#6B707A]">
                  Illustrative breakdown reaching the UGX 8m target.
                </p>
              </div>

              <div className="space-y-2.5">
                {REVENUE_MIX.map((row) => (
                  <div
                    key={row.source}
                    className="flex items-center justify-between gap-3 py-2 border-b border-black/[0.06]"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#0D0D10]">{row.source}</div>
                      <div className="text-xs text-[#6B707A] font-mono tabular-nums">
                        {row.maths}
                      </div>
                    </div>
                    <span className="font-mono tabular-nums text-sm font-bold text-[#0D0D10] shrink-0">
                      UGX {row.ugx}
                    </span>
                  </div>
                ))}
                <div className="flex items-center justify-between pt-1 text-sm font-bold text-[#0D0D10]">
                  <span>Total (target 8m)</span>
                  <span className="font-mono tabular-nums">UGX 7.8m</span>
                </div>
              </div>

              <div className="pt-2 overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-black/[0.08] text-[#6B707A]">
                      <th className="py-2 pr-2 font-semibold">Cash picture</th>
                      <th className="py-2 px-2 text-right font-semibold whitespace-nowrap">
                        58% margin
                      </th>
                      <th className="py-2 pl-2 text-right font-semibold whitespace-nowrap">
                        45% margin
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.06]">
                    {CASH_PICTURE.map((row, idx) => (
                      <tr
                        key={row.metric}
                        className={
                          idx === CASH_PICTURE.length - 1
                            ? 'font-bold text-[#0D0D10]'
                            : 'text-[#0D0D10]'
                        }
                      >
                        <td className="py-2 pr-2">{row.metric}</td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                          {row.margin58}
                        </td>
                        <td className="py-2 pl-2 text-right font-mono tabular-nums whitespace-nowrap text-[#6B707A]">
                          {row.margin45}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <section className="space-y-4">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold tracking-tight text-[#0D0D10]">
                  The five campaigns
                </h2>
                <p className="text-xs text-[#6B707A] mt-0.5">
                  Four customer campaigns plus five background projects running all month.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('calendar')}
                className="text-xs font-semibold text-[#6B707A] hover:text-[#0D0D10] cursor-pointer whitespace-nowrap"
              >
                View calendar
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {FIVE_CAMPAIGNS.map((camp) => (
                <article
                  key={camp.id}
                  className="rounded-[24px] border border-black/[0.08] bg-white p-5 sm:p-6 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs text-[#6B707A]">
                          <span
                            className="inline-block h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: camp.color }}
                            aria-hidden="true"
                          />
                          <span className="font-semibold text-[#0D0D10]">
                            Campaign {camp.letter}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{camp.dates}</span>
                        </div>
                        <h3 className="font-display text-lg font-bold text-[#0D0D10]">
                          {camp.title}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setPhaseFilter(camp.id);
                          setActiveTab('calendar');
                        }}
                        className="mono-btn-secondary min-h-[34px] px-3 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Filter days
                      </button>
                    </div>

                    <dl className="space-y-2 text-xs leading-relaxed">
                      <div>
                        <dt className="font-semibold text-[#0D0D10] inline">Goal: </dt>
                        <dd className="text-[#6B707A] inline">{camp.goal}</dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-[#0D0D10] inline">Offer: </dt>
                        <dd className="text-[#6B707A] inline">{camp.offer}</dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-[#0D0D10] inline">How it runs: </dt>
                        <dd className="text-[#6B707A] inline">{camp.execution}</dd>
                      </div>
                      {camp.note && (
                        <div>
                          <dt className="font-semibold text-[#0D0D10] inline">Note: </dt>
                          <dd className="text-[#6B707A] inline">{camp.note}</dd>
                        </div>
                      )}
                    </dl>
                  </div>

                  <p className="text-[11px] text-[#6B707A] pt-3 border-t border-black/[0.06]">
                    Owner: {camp.owner}
                  </p>
                </article>
              ))}
            </div>

            <div className="rounded-[24px] border border-black/[0.08] bg-white overflow-hidden">
              <div className="px-5 sm:px-6 py-4 border-b border-black/[0.06] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full bg-[#0F766E] shrink-0"
                    aria-hidden="true"
                  />
                  <h3 className="font-display text-base font-bold text-[#0D0D10]">
                    Campaign E · Background projects (all month)
                  </h3>
                </div>
                <span className="text-xs text-[#6B707A]">Deadlines &amp; owners</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-black/[0.06] text-xs font-semibold text-[#6B707A]">
                      <th className="py-3 px-5">Project</th>
                      <th className="py-3 px-4">What to do</th>
                      <th className="py-3 px-4 whitespace-nowrap">When</th>
                      <th className="py-3 px-5 whitespace-nowrap">Owner</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.06]">
                    {BACKGROUND_PROJECTS.map((bp) => (
                      <tr key={bp.id} className="hover:bg-[#F6F6F7] transition-colors">
                        <td className="py-3.5 px-5 font-semibold text-[#0D0D10] whitespace-nowrap">
                          {bp.project}
                        </td>
                        <td className="py-3.5 px-4 text-[#6B707A] text-xs leading-relaxed">
                          {bp.action}
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums text-xs font-semibold text-[#0D0D10] whitespace-nowrap">
                          {bp.when}
                        </td>
                        <td className="py-3.5 px-5 text-xs text-[#6B707A] whitespace-nowrap">
                          {bp.owner}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <section className="lg:col-span-7 rounded-[28px] bg-[#F6F6F7] p-6 space-y-4">
              <div className="space-y-0.5">
                <h2 className="font-display text-lg font-bold tracking-tight text-[#0D0D10]">
                  The seven rules you must not break
                </h2>
                <p className="text-xs text-[#6B707A]">
                  If a situation is not covered, ask the founder before acting.
                </p>
              </div>
              <ol className="divide-y divide-black/[0.06]">
                {SEVEN_RULES.map((rule) => (
                  <li key={rule.number} className="py-3 flex items-start gap-3 text-sm">
                    <span className="font-mono tabular-nums text-xs font-bold text-[#0D0D10] pt-0.5 w-5 shrink-0">
                      0{rule.number}
                    </span>
                    <div className="min-w-0">
                      <span className="text-[#0D0D10] font-medium">{rule.text}</span>
                      <span className="text-xs text-[#6B707A] ml-2">· {rule.category}</span>
                    </div>
                  </li>
                ))}
              </ol>
            </section>

            <section className="lg:col-span-5 rounded-[28px] border border-black/[0.08] bg-white p-6 space-y-4">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-[#B91C1C] shrink-0" />
                <h2 className="font-display text-lg font-bold tracking-tight text-[#0D0D10]">
                  The never list
                </h2>
              </div>
              <ul className="space-y-2.5 text-xs sm:text-sm text-[#0D0D10]">
                {NEVER_LIST.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 leading-relaxed">
                    <span
                      className="mt-2 h-1.5 w-1.5 rounded-full bg-[#B91C1C] shrink-0"
                      aria-hidden="true"
                    />
                    <span className="text-[#6B707A]">{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      )}

      {/* TAB: Weekly Scoreboard (W1–W5) */}
      {activeTab === 'scoreboard' && (
        <div className="space-y-6">
          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            <div className="rounded-[20px] bg-[#DCFCE7] p-4">
              <div className="text-xs font-semibold text-[#15803D]">GREEN (≥100%)</div>
              <div className="font-display font-bold tabular-nums text-2xl sm:text-3xl text-[#14532D] mt-1">
                {kpiSummary.green}
              </div>
              <div className="text-[11px] text-[#15803D]/80 mt-0.5">
                of {KPI_TARGETS.length} metrics
              </div>
            </div>
            <div className="rounded-[20px] bg-[#FEF3C7] p-4">
              <div className="text-xs font-semibold text-[#B45309]">AMBER (70–99%)</div>
              <div className="font-display font-bold tabular-nums text-2xl sm:text-3xl text-[#78350F] mt-1">
                {kpiSummary.amber}
              </div>
              <div className="text-[11px] text-[#B45309]/80 mt-0.5">close to target</div>
            </div>
            <div className="rounded-[20px] bg-[#FEE2E2] p-4">
              <div className="text-xs font-semibold text-[#B91C1C]">RED (&lt;70%)</div>
              <div className="font-display font-bold tabular-nums text-2xl sm:text-3xl text-[#7F1D1D] mt-1">
                {kpiSummary.red}
              </div>
              <div className="text-[11px] text-[#B91C1C]/80 mt-0.5">needs focus</div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold tracking-tight text-[#0D0D10]">
                Weekly scoreboard (W1–W5)
              </h2>
              <p className="text-xs text-[#6B707A] mt-0.5">
                Type your real weekly actuals below — totals, % of target, and status badges update automatically.
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-full bg-[#F4F5F7] overflow-x-auto no-scrollbar self-start">
              <button
                type="button"
                onClick={() => setSelectedWeek('all')}
                className={`min-h-[34px] px-3 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  selectedWeek === 'all'
                    ? 'bg-[#0D0D10] text-white'
                    : 'text-[#6B707A] hover:text-[#0D0D10]'
                }`}
              >
                All weeks
              </button>
              {WEEK_LABELS.map((w, idx) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setSelectedWeek(idx as WeekIndex)}
                  className={`min-h-[34px] px-3 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    selectedWeek === idx
                      ? 'bg-[#0D0D10] text-white'
                      : 'text-[#6B707A] hover:text-[#0D0D10]'
                  }`}
                >
                  {w}
                </button>
              ))}
            </div>
          </div>

          <div className="hidden lg:block rounded-[24px] border border-black/[0.08] bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-black/[0.06] text-xs font-semibold text-[#6B707A]">
                    <th className="py-3.5 px-5 min-w-[200px]">Number / Owner</th>
                    {WEEK_LABELS.map((w, idx) => {
                      if (selectedWeek !== 'all' && selectedWeek !== idx) return null;
                      return (
                        <th key={w} className="py-3.5 px-2 text-center whitespace-nowrap">
                          <div className="text-[#0D0D10]">{w}</div>
                          <div className="text-[10px] font-normal text-[#6B707A]">
                            {WEEK_DATES[idx]}
                          </div>
                        </th>
                      );
                    })}
                    <th className="py-3.5 px-3 text-right whitespace-nowrap">Actual</th>
                    <th className="py-3.5 px-3 text-right whitespace-nowrap">Target</th>
                    <th className="py-3.5 px-5 text-right whitespace-nowrap">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.06]">
                  {kpiSummary.rows.map(({ kpi, tuple, monthActual, status }) => {
                    const activeTarget =
                      selectedWeek === 'all' ? kpi.target : kpi.weekly[selectedWeek];
                    const activeActual =
                      selectedWeek === 'all' ? monthActual : Number(tuple[selectedWeek]) || 0;
                    const displayStatus =
                      selectedWeek === 'all'
                        ? status
                        : activeTarget === 0
                        ? getStatusInfo(activeActual > 0 ? 1 : 0, activeActual > 0 ? 1 : 1)
                        : getStatusInfo(activeActual, activeTarget);

                    return (
                      <tr key={kpi.key} className="hover:bg-[#F6F6F7]/60 transition-colors">
                        <td className="py-3 px-5">
                          <div className="font-semibold text-[#0D0D10] text-sm">{kpi.label}</div>
                          <div className="text-[11px] text-[#6B707A]">{kpi.owner}</div>
                        </td>
                        {WEEK_LABELS.map((w, idx) => {
                          if (selectedWeek !== 'all' && selectedWeek !== idx) return null;
                          const weekTarget = kpi.weekly[idx];
                          return (
                            <td key={w} className="py-2.5 px-2 text-center align-middle">
                              <div className="flex flex-col items-center gap-1">
                                <input
                                  type="number"
                                  min="0"
                                  step={kpi.step || '1'}
                                  value={tuple[idx]}
                                  placeholder="0"
                                  aria-label={`${kpi.label} ${w} actual`}
                                  onChange={(e) =>
                                    setWeeklyActual(kpi.key, idx as WeekIndex, e.target.value)
                                  }
                                  className="w-[74px] min-h-[36px] px-2 rounded-xl bg-[#F4F5F7] text-center font-mono tabular-nums text-xs font-semibold text-[#0D0D10] placeholder:text-[#A0A4AE] focus:outline-none focus:ring-2 focus:ring-[#0D0D10] focus:bg-white"
                                />
                                <span className="text-[10px] font-mono tabular-nums text-[#6B707A]">
                                  /{weekTarget}
                                  {kpi.unit || ''}
                                </span>
                              </div>
                            </td>
                          );
                        })}
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-[#0D0D10] whitespace-nowrap">
                          {formatMetricNumber(activeActual, kpi.step)}
                          {kpi.unit || ''}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-[#6B707A] whitespace-nowrap">
                          {formatMetricNumber(activeTarget, kpi.step)}
                          {kpi.unit || ''}
                        </td>
                        <td className="py-3 px-5 text-right whitespace-nowrap">
                          {selectedWeek !== 'all' && activeTarget === 0 ? (
                            <span className="text-xs font-mono text-[#6B707A]">No target</span>
                          ) : (
                            <span
                              className={`inline-flex items-center px-2.5 py-1 rounded-full font-mono tabular-nums text-[11px] font-bold ${displayStatus.bgClass} ${displayStatus.textClass}`}
                            >
                              {displayStatus.label} · {Math.round(displayStatus.pct)}%
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:hidden grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {kpiSummary.rows.map(({ kpi, tuple, monthActual, status }) => {
              const activeTarget =
                selectedWeek === 'all' ? kpi.target : kpi.weekly[selectedWeek];
              const activeActual =
                selectedWeek === 'all' ? monthActual : Number(tuple[selectedWeek]) || 0;
              const displayStatus =
                selectedWeek === 'all'
                  ? status
                  : activeTarget === 0
                  ? null
                  : getStatusInfo(activeActual, activeTarget);

              return (
                <div
                  key={kpi.key}
                  className="rounded-[22px] border border-black/[0.08] bg-white p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#0D0D10]">{kpi.label}</div>
                      <div className="text-[11px] text-[#6B707A]">{kpi.owner}</div>
                    </div>
                    {displayStatus ? (
                      <span
                        className={`shrink-0 px-2.5 py-1 rounded-full font-mono tabular-nums text-[10px] font-bold ${displayStatus.bgClass} ${displayStatus.textClass}`}
                      >
                        {displayStatus.label} · {Math.round(displayStatus.pct)}%
                      </span>
                    ) : (
                      <span className="text-[11px] font-mono text-[#6B707A]">No target</span>
                    )}
                  </div>

                  <div className="grid grid-cols-5 gap-1.5">
                    {WEEK_LABELS.map((w, idx) => {
                      if (selectedWeek !== 'all' && selectedWeek !== idx) return null;
                      return (
                        <label
                          key={w}
                          className={`flex flex-col gap-1 ${
                            selectedWeek !== 'all' ? 'col-span-5' : ''
                          }`}
                        >
                          <span className="text-[10px] font-semibold text-[#6B707A] text-center">
                            {w} ({kpi.weekly[idx]}
                            {kpi.unit || ''})
                          </span>
                          <input
                            type="number"
                            min="0"
                            step={kpi.step || '1'}
                            value={tuple[idx]}
                            placeholder="0"
                            onChange={(e) =>
                              setWeeklyActual(kpi.key, idx as WeekIndex, e.target.value)
                            }
                            className="w-full min-h-[40px] px-1.5 rounded-xl bg-[#F4F5F7] text-center font-mono tabular-nums text-xs font-semibold text-[#0D0D10] focus:outline-none focus:ring-2 focus:ring-[#0D0D10] focus:bg-white"
                          />
                        </label>
                      );
                    })}
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                      <span className="font-bold text-[#0D0D10]">
                        {formatMetricNumber(activeActual, kpi.step)}
                        {kpi.unit || ''}
                      </span>
                      <span className="text-[#6B707A]">
                        Target {formatMetricNumber(activeTarget, kpi.step)}
                        {kpi.unit || ''}
                      </span>
                    </div>
                    {displayStatus && (
                      <div className="h-1.5 rounded-full bg-[#F4F5F7] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-200"
                          style={{
                            width: `${Math.min(100, displayStatus.pct)}%`,
                            backgroundColor: displayStatus.barColor,
                          }}
                        />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <p className="text-xs text-[#6B707A] rounded-[20px] bg-[#F6F6F7] px-4 py-3">
            Always-on targets: delivery success 90% or more · gross margin 45% or more · on-time delivery 90% or more.
          </p>

          <section className="rounded-[24px] border border-black/[0.08] bg-white overflow-hidden">
            <div className="px-5 sm:px-6 py-4 border-b border-black/[0.06]">
              <h3 className="font-display text-base font-bold text-[#0D0D10]">
                Week-by-week cumulative milestones
              </h3>
            </div>
            <div className="divide-y divide-black/[0.06]">
              {WEEK_MILESTONES.map((wm) => (
                <div
                  key={wm.week}
                  className="px-5 sm:px-6 py-4 grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-4 text-xs sm:text-sm"
                >
                  <div className="md:col-span-2">
                    <span className="font-mono tabular-nums font-bold text-[#0D0D10]">
                      {wm.week}
                    </span>
                    <span className="text-[#6B707A] text-xs ml-2 md:ml-0 md:block">
                      {wm.dates}
                    </span>
                  </div>
                  <div className="md:col-span-2 font-semibold text-[#0D0D10]">{wm.focus}</div>
                  <div className="md:col-span-5 text-xs text-[#6B707A] leading-relaxed">
                    {wm.actions}
                  </div>
                  <div className="md:col-span-3 md:text-right font-mono tabular-nums text-xs font-semibold text-[#0D0D10]">
                    {wm.target}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB: Day-by-Day Calendar + Custom Tasks */}
      {activeTab === 'calendar' && (
        <div className="space-y-4">
          {/* Campaign filter + Search + Add Task */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 lg:pb-0">
              {CAMPAIGN_FILTERS.map((camp) => {
                const isActive = phaseFilter === camp.id;
                return (
                  <button
                    key={camp.id}
                    type="button"
                    onClick={() => setPhaseFilter(camp.id)}
                    className={`min-h-[38px] px-3.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-2 transition-colors cursor-pointer ${
                      isActive
                        ? 'text-white'
                        : 'bg-[#F4F5F7] text-[#0D0D10] hover:bg-[#ECEEF0]'
                    }`}
                    style={isActive ? { backgroundColor: camp.color } : undefined}
                  >
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: isActive ? '#FFFFFF' : camp.color }}
                      aria-hidden="true"
                    />
                    <span>{camp.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:w-56">
                <Search className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6B707A]" />
                <input
                  type="text"
                  value={calendarSearch}
                  onChange={(e) => setCalendarSearch(e.target.value)}
                  placeholder="Search task, note, lane..."
                  className="w-full min-h-[40px] pl-10 pr-4 rounded-full bg-[#F4F5F7] text-xs sm:text-sm text-[#0D0D10] placeholder:text-[#8E939E] focus:outline-none focus:ring-2 focus:ring-[#0D0D10]"
                />
              </div>
              <button
                type="button"
                onClick={() => setHideCompletedDays((v) => !v)}
                className={`min-h-[40px] px-3.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  hideCompletedDays
                    ? 'bg-[#0D0D10] text-white'
                    : 'bg-[#F4F5F7] text-[#6B707A] hover:text-[#0D0D10]'
                }`}
              >
                {hideCompletedDays ? 'Showing unchecked' : 'Only Unchecked'}
              </button>
              <button
                type="button"
                onClick={() => setTaskFormOpen((v) => !v)}
                className="mono-btn-primary min-h-[40px] px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Task</span>
              </button>
            </div>
          </div>

          {/* Owner Lane Filter Bar */}
          <LaneFilterBar value={laneFilter} onChange={setLaneFilter} />

          {/* Inline Custom Task Creator Form */}
          {taskFormOpen && (
            <form
              onSubmit={handleAddCustomTask}
              className="rounded-[24px] bg-[#0D0D10] text-white p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold">New custom task</h3>
                <button
                  type="button"
                  onClick={() => setTaskFormOpen(false)}
                  className="text-xs font-semibold text-white/65 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                <input
                  type="text"
                  required
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="Task title (e.g. Call carpenter to confirm black finish price)"
                  className="md:col-span-5 min-h-[44px] px-4 rounded-2xl bg-white/10 text-white placeholder:text-white/45 text-sm focus:outline-none focus:ring-2 focus:ring-white/80"
                />
                <select
                  value={newTaskLane}
                  onChange={(e) => setNewTaskLane(e.target.value as TeamLane)}
                  aria-label="Task owner lane"
                  className="md:col-span-3 min-h-[44px] px-3.5 rounded-2xl bg-white/10 text-white text-sm focus:outline-none focus:ring-2 focus:ring-white/80"
                >
                  {TEAM_LANES.map((lane) => (
                    <option key={lane} value={lane} className="text-[#0D0D10]">
                      {lane}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  value={newTaskDate}
                  onChange={(e) => setNewTaskDate(e.target.value)}
                  aria-label="Task due date"
                  className="md:col-span-2 min-h-[44px] px-3 rounded-2xl bg-white/10 text-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-white/80"
                />
                <select
                  value={newTaskPriority}
                  onChange={(e) => setNewTaskPriority(e.target.value as TaskPriority)}
                  aria-label="Task priority"
                  className="md:col-span-2 min-h-[44px] px-3.5 rounded-2xl bg-white/10 text-white text-sm focus:outline-none focus:ring-2 focus:ring-white/80"
                >
                  <option value="High" className="text-[#0D0D10]">
                    High
                  </option>
                  <option value="Normal" className="text-[#0D0D10]">
                    Normal
                  </option>
                  <option value="Blocked" className="text-[#0D0D10]">
                    Blocked
                  </option>
                </select>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="min-h-[42px] px-5 rounded-full bg-white text-[#0D0D10] hover:bg-[#F1F2F4] text-xs font-semibold cursor-pointer"
                >
                  Save task
                </button>
              </div>
            </form>
          )}

          {/* Custom Tasks Section */}
          {filteredCustomTasks.length > 0 && (
            <section className="rounded-[24px] border border-black/[0.08] bg-white overflow-hidden">
              <div className="px-5 sm:px-6 py-3.5 border-b border-black/[0.06] flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold text-[#0D0D10]">
                  Custom tasks ({customDone}/{state.customTasks.length})
                </h3>
                <span className="text-xs text-[#6B707A]">Team follow-ups &amp; blockers</span>
              </div>
              <div className="divide-y divide-black/[0.06]">
                {filteredCustomTasks.map((task) => {
                  const pStyle = PRIORITY_STYLES[task.priority];
                  const isOverdue = !task.done && task.date < todayIso;
                  return (
                    <div
                      key={task.id}
                      className={`px-4 sm:px-6 py-3.5 space-y-2 ${
                        task.done ? 'bg-[#F6F6F7]/50 opacity-70' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <label className="flex items-start gap-3 flex-1 min-w-0 cursor-pointer">
                          <span className="pt-0.5 shrink-0">
                            <input
                              type="checkbox"
                              checked={task.done}
                              onChange={() => toggleCustomTask(task.id)}
                              className="sr-only"
                            />
                            <span
                              className={`flex h-5 w-5 items-center justify-center rounded-md border transition-colors ${
                                task.done
                                  ? 'bg-[#0D0D10] border-[#0D0D10] text-white'
                                  : 'bg-white border-black/20'
                              }`}
                            >
                              {task.done && <Check className="h-3.5 w-3.5" strokeWidth={2.8} />}
                            </span>
                          </span>
                          <div className="min-w-0 space-y-1">
                            <div
                              className={`text-sm font-semibold text-[#0D0D10] ${
                                task.done ? 'line-through' : ''
                              }`}
                            >
                              {task.title}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <LaneBadge lane={task.lane} />
                              <span
                                className={`font-mono text-[11px] tabular-nums ${
                                  isOverdue ? 'font-bold text-[#B91C1C]' : 'text-[#6B707A]'
                                }`}
                              >
                                {formatShortIsoDate(task.date)}
                                {isOverdue ? ' (Overdue)' : ''}
                              </span>
                            </div>
                          </div>
                        </label>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <select
                            value={task.priority}
                            onChange={(e) =>
                              updateCustomTaskPriority(task.id, e.target.value as TaskPriority)
                            }
                            aria-label={`Priority for ${task.title}`}
                            className={`min-h-[30px] px-2.5 rounded-full text-[11px] font-bold cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#0D0D10] ${pStyle.bg} ${pStyle.text}`}
                          >
                            <option value="High" className="bg-white text-[#0D0D10]">
                              High
                            </option>
                            <option value="Normal" className="bg-white text-[#0D0D10]">
                              Normal
                            </option>
                            <option value="Blocked" className="bg-white text-[#0D0D10]">
                              Blocked
                            </option>
                          </select>

                          {pendingDeleteTaskId === task.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => deleteCustomTask(task.id)}
                                className="min-h-[30px] px-2.5 rounded-full bg-[#DC2626] text-white text-[11px] font-semibold cursor-pointer"
                              >
                                Del
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingDeleteTaskId(null)}
                                className="min-h-[30px] px-2 rounded-full bg-[#F4F5F7] text-[#0D0D10] text-[11px] font-semibold cursor-pointer"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setPendingDeleteTaskId(task.id)}
                              aria-label={`Delete task ${task.title}`}
                              className="h-8 w-8 rounded-full flex items-center justify-center text-[#8E939E] hover:bg-[#ECEEF0] hover:text-[#0D0D10] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="pl-8">
                        {renderNoteToggleAndEditor(
                          `custom:${task.id}`,
                          'Log blocker, contact, or next step...'
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Calendar Progress Bar */}
          <div className="rounded-[20px] bg-[#F6F6F7] px-4 py-3 flex items-center justify-between gap-4">
            <span className="text-xs font-semibold text-[#0D0D10] whitespace-nowrap">
              {daysDone} of {DAILY_PLAN.length} days complete
            </span>
            <div className="flex-1 max-w-md h-2 rounded-full bg-white overflow-hidden">
              <div
                className="h-full rounded-full bg-[#0D0D10] transition-all duration-200"
                style={{ width: `${Math.round((daysDone / DAILY_PLAN.length) * 100)}%` }}
              />
            </div>
            <span className="font-mono tabular-nums text-xs font-bold text-[#0D0D10]">
              {Math.round((daysDone / DAILY_PLAN.length) * 100)}%
            </span>
          </div>

          {filteredDays.length === 0 ? (
            <div className="rounded-[24px] border border-black/[0.08] py-12 px-6 text-center">
              <p className="text-sm font-semibold text-[#0D0D10]">No matching days</p>
              <p className="text-xs text-[#6B707A] mt-1">
                Clear the search or reset the campaign and lane filters.
              </p>
            </div>
          ) : (
            <div className="rounded-[24px] border border-black/[0.08] bg-white overflow-hidden divide-y divide-black/[0.06]">
              {filteredDays.map((item) => {
                const meta = CAMPAIGN_FILTERS.find((c) => c.id === item.phase);
                const done = Boolean(state.checkedDays[item.date]);
                const isToday = item.isoDate === todayIso;
                const isOverdue = !done && item.isoDate < todayIso;
                return (
                  <div
                    key={item.date}
                    className={`px-4 sm:px-6 py-4 transition-colors space-y-2 ${
                      isToday
                        ? 'bg-[#0D0D10]/[0.03]'
                        : done
                        ? 'bg-[#F6F6F7]/50 opacity-70'
                        : 'hover:bg-[#F6F6F7]/70'
                    }`}
                  >
                    <label className="flex items-start gap-3.5 sm:gap-4 cursor-pointer">
                      <span className="pt-0.5 shrink-0">
                        <input
                          type="checkbox"
                          checked={done}
                          onChange={() => toggleDay(item.date)}
                          className="sr-only"
                        />
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-md border transition-colors ${
                            done
                              ? 'bg-[#0D0D10] border-[#0D0D10] text-white'
                              : 'bg-white border-black/20'
                          }`}
                        >
                          {done && <Check className="h-3.5 w-3.5" strokeWidth={2.8} />}
                        </span>
                      </span>

                      <div className="w-[74px] sm:w-[92px] shrink-0">
                        <div className="font-mono tabular-nums text-sm font-bold text-[#0D0D10]">
                          {item.date}
                        </div>
                        <div className="text-[11px] text-[#6B707A]">
                          {item.day} · {item.week}
                        </div>
                      </div>

                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#6B707A]">
                          <span
                            className="inline-flex items-center gap-1.5"
                          >
                            <span
                              className="h-2 w-2 rounded-full shrink-0"
                              style={{ backgroundColor: meta?.color ?? '#6B7280' }}
                              aria-hidden="true"
                            />
                            <span className="font-medium text-[#0D0D10]">{meta?.shortLabel}</span>
                          </span>
                          <LaneBadge lane={item.lane} />
                          {isToday && (
                            <span className="px-2 py-0.5 rounded-full bg-[#0D0D10] text-white text-[10px] font-bold">
                              Today
                            </span>
                          )}
                          {isOverdue && (
                            <span className="px-2 py-0.5 rounded-full bg-[#FEE2E2] text-[#B91C1C] text-[10px] font-bold">
                              Overdue
                            </span>
                          )}
                        </div>
                        <div
                          className={`text-sm font-medium text-[#0D0D10] ${
                            done ? 'line-through' : ''
                          }`}
                        >
                          <span className="text-[#6B707A] font-normal">Do: </span>
                          {item.task}
                        </div>
                        <div className="text-xs text-[#6B707A]">
                          <span className="font-semibold text-[#0D0D10]">Post: </span>
                          {item.post}
                        </div>
                      </div>
                    </label>
                    <div className="pl-[122px] sm:pl-[144px] space-y-1.5">
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setPlaybookTask({
                              kind: 'day',
                              id: item.date,
                              noteKey: `day:${item.date}`,
                              dateLabel: `${item.date} (${item.day})`,
                              title: item.task,
                              post: item.post,
                              lane: item.lane,
                              phase: item.phase,
                              week: item.week,
                            });
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0D0D10] hover:text-[#6B707A] cursor-pointer transition-colors"
                        >
                          <BookOpen className="h-3 w-3 shrink-0" />
                          <span>Playbook</span>
                        </button>
                      </div>
                      {renderNoteToggleAndEditor(
                        `day:${item.date}`,
                        'Log blockers, supplier updates, or content notes...'
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB: Prep & Decisions */}
      {activeTab === 'prep' && (
        <div className="space-y-4">
          <LaneFilterBar value={laneFilter} onChange={setLaneFilter} />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <section className="lg:col-span-6 rounded-[28px] border border-black/[0.08] bg-white overflow-hidden">
              <div className="px-5 sm:px-6 py-4 border-b border-black/[0.06] flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0D0D10]">
                    8 decisions to settle
                  </h2>
                  <p className="text-xs text-[#6B707A]">27–31 Dec (plus Jumia by 6 Jan)</p>
                </div>
                <span className="font-mono tabular-nums text-xs font-bold text-[#0D0D10]">
                  {decisionsDone}/{decisionItems.length}
                </span>
              </div>
              {filteredDecisions.length === 0 ? (
                <p className="px-6 py-8 text-xs text-[#6B707A] text-center">
                  No decisions assigned to {laneFilter}.
                </p>
              ) : (
                <div className="divide-y divide-black/[0.06]">
                  {filteredDecisions.map((item) => {
                    const done = Boolean(state.checkedPrep[item.id]);
                    const dueIso = parseDueToIso(item.due);
                    const isOverdue = !done && dueIso !== null && dueIso < todayIso;
                    return (
                      <div
                        key={item.id}
                        className={`px-5 sm:px-6 py-4 space-y-2 hover:bg-[#F6F6F7]/70 transition-colors ${
                          done ? 'opacity-60' : ''
                        }`}
                      >
                        <label className="flex items-start gap-3.5 cursor-pointer">
                          <span className="pt-0.5 shrink-0">
                            <input
                              type="checkbox"
                              checked={done}
                              onChange={() => togglePrep(item.id)}
                              className="sr-only"
                            />
                            <span
                              className={`flex h-5 w-5 items-center justify-center rounded-md border transition-colors ${
                                done
                                  ? 'bg-[#0D0D10] border-[#0D0D10] text-white'
                                  : 'bg-white border-black/20'
                              }`}
                            >
                              {done && <Check className="h-3.5 w-3.5" strokeWidth={2.8} />}
                            </span>
                          </span>
                          <div className="min-w-0 space-y-1">
                            <div
                              className={`text-sm font-semibold text-[#0D0D10] ${
                                done ? 'line-through' : ''
                              }`}
                            >
                              {item.number}. {item.text}
                            </div>
                            {item.why && (
                              <p className="text-xs leading-relaxed text-[#6B707A]">{item.why}</p>
                            )}
                            <div className="flex flex-wrap items-center gap-2 pt-0.5">
                              <LaneBadge lane={item.lane} />
                              <span
                                className={`text-[11px] font-mono tabular-nums ${
                                  isOverdue ? 'font-bold text-[#B91C1C]' : 'text-[#6B707A]'
                                }`}
                              >
                                Due {item.due}
                                {isOverdue ? ' (Overdue)' : ''}
                              </span>
                            </div>
                          </div>
                        </label>
                        <div className="pl-8 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-3">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setPlaybookTask({
                                  kind: 'prep',
                                  id: item.id,
                                  noteKey: `prep:${item.id}`,
                                  dateLabel: item.due ? `Due ${item.due}` : 'Pre-Jan',
                                  title: item.text,
                                  why: item.why,
                                  lane: item.lane,
                                  phase: 'prep',
                                });
                              }}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0D0D10] hover:text-[#6B707A] cursor-pointer transition-colors"
                            >
                              <BookOpen className="h-3 w-3 shrink-0" />
                              <span>Playbook</span>
                            </button>
                          </div>
                          {renderNoteToggleAndEditor(
                            `prep:${item.id}`,
                            'Record decision outcome or blocker...'
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="lg:col-span-6 rounded-[28px] border border-black/[0.08] bg-white overflow-hidden">
              <div className="px-5 sm:px-6 py-4 border-b border-black/[0.06] flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0D0D10]">
                    12-item set-up checklist
                  </h2>
                  <p className="text-xs text-[#6B707A]">Finish before Friday 1 January</p>
                </div>
                <span className="font-mono tabular-nums text-xs font-bold text-[#0D0D10]">
                  {setupDone}/{setupItems.length}
                </span>
              </div>
              {filteredSetup.length === 0 ? (
                <p className="px-6 py-8 text-xs text-[#6B707A] text-center">
                  No set-up items assigned to {laneFilter}.
                </p>
              ) : (
                <div className="divide-y divide-black/[0.06]">
                  {filteredSetup.map((item) => {
                    const done = Boolean(state.checkedPrep[item.id]);
                    return (
                      <div
                        key={item.id}
                        className={`px-5 sm:px-6 py-3.5 space-y-2 hover:bg-[#F6F6F7]/70 transition-colors ${
                          done ? 'opacity-60' : ''
                        }`}
                      >
                        <label className="flex items-start gap-3.5 cursor-pointer">
                          <span className="pt-0.5 shrink-0">
                            <input
                              type="checkbox"
                              checked={done}
                              onChange={() => togglePrep(item.id)}
                              className="sr-only"
                            />
                            <span
                              className={`flex h-5 w-5 items-center justify-center rounded-md border transition-colors ${
                                done
                                  ? 'bg-[#0D0D10] border-[#0D0D10] text-white'
                                  : 'bg-white border-black/20'
                              }`}
                            >
                              {done && <Check className="h-3.5 w-3.5" strokeWidth={2.8} />}
                            </span>
                          </span>
                          <div className="min-w-0 space-y-1.5">
                            <span
                              className={`text-xs sm:text-sm leading-relaxed text-[#0D0D10] block ${
                                done ? 'line-through' : ''
                              }`}
                            >
                              {item.text}
                            </span>
                            <LaneBadge lane={item.lane} />
                          </div>
                        </label>
                        <div className="pl-8 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-3">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setPlaybookTask({
                                  kind: 'prep',
                                  id: item.id,
                                  noteKey: `prep:${item.id}`,
                                  dateLabel: 'Before 1 Jan',
                                  title: item.text,
                                  lane: item.lane,
                                  phase: 'prep',
                                });
                              }}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0D0D10] hover:text-[#6B707A] cursor-pointer transition-colors"
                            >
                              <BookOpen className="h-3 w-3 shrink-0" />
                              <span>Playbook</span>
                            </button>
                          </div>
                          {renderNoteToggleAndEditor(
                            `prep:${item.id}`,
                            'Add link, status, or blocker...'
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* TAB: Mini B2B Pipeline CRM */}
      {activeTab === 'pipeline' && (
        <div className="space-y-5">
          {/* Funnel Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
            <div className="rounded-[20px] bg-[#0D0D10] text-white p-4">
              <div className="text-[11px] text-white/65">Won revenue</div>
              <div className="font-mono tabular-nums font-bold text-lg sm:text-xl mt-1">
                {formatUGXCompact(pipelineStats.wonValue)}
              </div>
              <div className="text-[10px] text-white/55 mt-0.5 font-mono">
                {pipelineStats.counts.Won}/3 goal
              </div>
            </div>
            {PIPELINE_STAGES.map((stage) => {
              const st = STAGE_STYLES[stage];
              return (
                <button
                  key={stage}
                  type="button"
                  onClick={() =>
                    setPipelineStageFilter(pipelineStageFilter === stage ? 'all' : stage)
                  }
                  className={`rounded-[20px] p-4 text-left transition-all cursor-pointer border ${
                    pipelineStageFilter === stage
                      ? 'border-[#0D0D10] bg-white'
                      : 'border-transparent bg-[#F6F6F7] hover:bg-[#ECEEF0]'
                  }`}
                >
                  <span
                    className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${st.bg} ${st.text}`}
                  >
                    {stage}
                  </span>
                  <div className="font-display font-bold tabular-nums text-2xl text-[#0D0D10] mt-1.5">
                    {pipelineStats.counts[stage]}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Pipeline Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:w-64">
                <Search className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6B707A]" />
                <input
                  type="text"
                  value={pipelineSearch}
                  onChange={(e) => setPipelineSearch(e.target.value)}
                  placeholder="Search café, salon, office..."
                  className="w-full min-h-[40px] pl-10 pr-4 rounded-full bg-[#F4F5F7] text-xs sm:text-sm text-[#0D0D10] placeholder:text-[#8E939E] focus:outline-none focus:ring-2 focus:ring-[#0D0D10]"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowTouchGuide((v) => !v)}
                className="mono-btn-secondary min-h-[40px] px-3.5 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                {showTouchGuide ? 'Hide 7-touch guide' : '7-touch guide'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setPipelineFormOpen((v) => !v)}
              className="mono-btn-primary min-h-[40px] px-4 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add prospect</span>
            </button>
          </div>

          {/* Collapsible 7-touch Guide (exact PDF Page 18) */}
          {showTouchGuide && (
            <div className="rounded-[22px] bg-[#F6F6F7] p-4 sm:p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-[#0D0D10]">
                  The seven touches (PDF Section 9)
                </h3>
                <span className="text-[11px] text-[#6B707A] font-mono">
                  Target: 100 outreach → 12 mockups → 6 proposals → 3 deals
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {B2B_TOUCHES.map((touch) => (
                  <div key={touch.day} className="rounded-[14px] bg-white px-3 py-2.5 space-y-0.5">
                    <div className="font-mono text-[11px] font-bold text-[#0D0D10]">
                      {touch.label}
                    </div>
                    <p className="text-[11px] leading-snug text-[#6B707A]">{touch.action}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Add Prospect Form */}
          {pipelineFormOpen && (
            <form
              onSubmit={handleAddProspect}
              className="rounded-[24px] bg-[#0D0D10] text-white p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold">Add B2B prospect</h3>
                <button
                  type="button"
                  onClick={() => setPipelineFormOpen(false)}
                  className="text-xs font-semibold text-white/65 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                <input
                  type="text"
                  required
                  value={newProspectName}
                  onChange={(e) => setNewProspectName(e.target.value)}
                  placeholder="Business name (e.g. Acacia Roastery)"
                  className="md:col-span-4 min-h-[44px] px-4 rounded-2xl bg-white/10 text-white placeholder:text-white/45 text-sm focus:outline-none focus:ring-2 focus:ring-white/80"
                />
                <select
                  value={newProspectCategory}
                  onChange={(e) => setNewProspectCategory(e.target.value)}
                  aria-label="Business category"
                  className="md:col-span-3 min-h-[44px] px-3.5 rounded-2xl bg-white/10 text-white text-sm focus:outline-none focus:ring-2 focus:ring-white/80"
                >
                  {B2B_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat} className="text-[#0D0D10]">
                      {cat}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={newProspectContact}
                  onChange={(e) => setNewProspectContact(e.target.value)}
                  placeholder="WhatsApp / @handle"
                  className="md:col-span-3 min-h-[44px] px-4 rounded-2xl bg-white/10 text-white placeholder:text-white/45 text-sm focus:outline-none focus:ring-2 focus:ring-white/80"
                />
                <select
                  value={newProspectStage}
                  onChange={(e) => setNewProspectStage(e.target.value as PipelineStage)}
                  aria-label="Initial stage"
                  className="md:col-span-2 min-h-[44px] px-3.5 rounded-2xl bg-white/10 text-white text-sm focus:outline-none focus:ring-2 focus:ring-white/80"
                >
                  {PIPELINE_STAGES.map((st) => (
                    <option key={st} value={st} className="text-[#0D0D10]">
                      {st}
                    </option>
                  ))}
                </select>

                <select
                  value={newProspectPackage}
                  onChange={(e) => {
                    const label = e.target.value;
                    setNewProspectPackage(label);
                    const pkg = B2B_PACKAGES.find((p) => p.label === label);
                    if (pkg) setNewProspectValue(String(pkg.value));
                  }}
                  aria-label="Target package"
                  className="md:col-span-7 min-h-[44px] px-3.5 rounded-2xl bg-white/10 text-white text-sm focus:outline-none focus:ring-2 focus:ring-white/80"
                >
                  {B2B_PACKAGES.map((pkg) => (
                    <option key={pkg.label} value={pkg.label} className="text-[#0D0D10]">
                      {pkg.label}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="0"
                  step="10000"
                  value={newProspectValue}
                  onChange={(e) => setNewProspectValue(e.target.value)}
                  placeholder="Est. value (UGX)"
                  aria-label="Estimated deal value in UGX"
                  className="md:col-span-3 min-h-[44px] px-4 rounded-2xl bg-white/10 text-white placeholder:text-white/45 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-white/80"
                />
                <button
                  type="submit"
                  className="md:col-span-2 min-h-[44px] rounded-full bg-white text-[#0D0D10] hover:bg-[#F1F2F4] text-xs font-semibold cursor-pointer"
                >
                  Save row
                </button>
              </div>
            </form>
          )}

          {/* Pipeline Rows */}
          {filteredProspects.length === 0 ? (
            <div className="rounded-[24px] border border-black/[0.08] py-14 px-6 text-center bg-white">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F4F5F7]">
                <Briefcase className="h-5 w-5 text-[#0D0D10]" />
              </div>
              <h3 className="font-semibold text-base text-[#0D0D10]">
                {state.b2bPipeline.length === 0
                  ? 'No B2B prospects added yet'
                  : 'No matching prospects'}
              </h3>
              <p className="text-xs sm:text-sm text-[#6B707A] mt-1 max-w-md mx-auto">
                {state.b2bPipeline.length === 0
                  ? 'Track cafés, salons, offices, and Airbnb hosts through all 7 outreach touches (Day 0 to Day 30).'
                  : 'Try clearing the search or stage filter.'}
              </p>
              {state.b2bPipeline.length === 0 && (
                <button
                  type="button"
                  onClick={() => setPipelineFormOpen(true)}
                  className="mono-btn-primary mt-5 inline-flex items-center gap-1.5 min-h-[44px] px-5 rounded-full text-xs font-semibold cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add first prospect</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredProspects.map((prospect) => {
                const stStyle = STAGE_STYLES[prospect.stage];
                const completedTouches = B2B_TOUCHES.filter((t) => prospect.touches[t.day]).length;
                const noteOpen = openProspectNoteId === prospect.id;

                return (
                  <article
                    key={prospect.id}
                    className="rounded-[24px] border border-black/[0.08] bg-white p-4 sm:p-5 space-y-3.5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-base font-bold text-[#0D0D10]">
                            {prospect.name}
                          </h3>
                          <span className="text-xs text-[#6B707A]">· {prospect.category}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B707A] font-mono tabular-nums">
                          <span>{prospect.packageLabel}</span>
                          {prospect.valueUgx > 0 && (
                            <>
                              <span className="text-[#C0C4CC]">·</span>
                              <span className="font-semibold text-[#0D0D10]">
                                {formatUGX(prospect.valueUgx)}
                              </span>
                            </>
                          )}
                          {prospect.contact && (
                            <>
                              <span className="text-[#C0C4CC]">·</span>
                              <span className="font-sans">{prospect.contact}</span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          value={prospect.stage}
                          onChange={(e) =>
                            updateProspectStage(prospect.id, e.target.value as PipelineStage)
                          }
                          aria-label={`Stage for ${prospect.name}`}
                          className={`min-h-[36px] px-3 rounded-full text-xs font-bold cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#0D0D10] ${stStyle.bg} ${stStyle.text}`}
                        >
                          {PIPELINE_STAGES.map((st) => (
                            <option key={st} value={st} className="bg-white text-[#0D0D10]">
                              {st}
                            </option>
                          ))}
                        </select>

                        {pendingDeleteProspectId === prospect.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => deleteProspect(prospect.id)}
                              className="min-h-[32px] px-2.5 rounded-full bg-[#DC2626] text-white text-[11px] font-semibold cursor-pointer"
                            >
                              Del
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDeleteProspectId(null)}
                              className="min-h-[32px] px-2 rounded-full bg-[#F4F5F7] text-[#0D0D10] text-[11px] font-semibold cursor-pointer"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPendingDeleteProspectId(prospect.id)}
                            aria-label={`Remove ${prospect.name}`}
                            className="h-9 w-9 rounded-full flex items-center justify-center text-[#8E939E] hover:bg-[#ECEEF0] hover:text-[#0D0D10] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 7-Touch Checkboxes */}
                    <div className="space-y-2 pt-2 border-t border-black/[0.06]">
                      <div className="flex items-center justify-between text-[11px] text-[#6B707A]">
                        <span className="font-semibold text-[#0D0D10]">
                          7-touch cadence ({completedTouches}/7)
                        </span>
                        <button
                          type="button"
                          onClick={() => setOpenProspectNoteId(noteOpen ? null : prospect.id)}
                          className="inline-flex items-center gap-1 font-semibold hover:text-[#0D0D10] cursor-pointer"
                        >
                          <StickyNote className="h-3 w-3" />
                          <span>{noteOpen ? 'Hide note' : prospect.note ? 'View note' : 'Add note'}</span>
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {B2B_TOUCHES.map((touch) => {
                          const checked = Boolean(prospect.touches[touch.day]);
                          return (
                            <label
                              key={touch.day}
                              title={touch.action}
                              className={`min-h-[34px] px-2.5 rounded-full inline-flex items-center gap-1.5 text-[11px] font-mono tabular-nums font-semibold cursor-pointer transition-colors border ${
                                checked
                                  ? 'bg-[#0D0D10] border-[#0D0D10] text-white'
                                  : 'bg-[#F4F5F7] border-transparent text-[#0D0D10] hover:bg-[#ECEEF0]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleProspectTouch(prospect.id, touch.day)}
                                className="sr-only"
                              />
                              {checked && <Check className="h-3 w-3" strokeWidth={3} />}
                              <span>{touch.label}</span>
                            </label>
                          );
                        })}
                      </div>

                      {!noteOpen && prospect.note && (
                        <p className="text-xs text-[#6B707A] bg-[#F6F6F7] rounded-xl px-3 py-1.5">
                          {prospect.note}
                        </p>
                      )}
                      {noteOpen && (
                        <textarea
                          rows={2}
                          value={prospect.note}
                          onChange={(e) => updateProspectNote(prospect.id, e.target.value)}
                          placeholder="Decision maker name, wall size, follow-up notes..."
                          className="w-full rounded-xl bg-[#F4F5F7] px-3 py-2 text-xs text-[#0D0D10] placeholder:text-[#8E939E] focus:outline-none focus:ring-2 focus:ring-[#0D0D10] focus:bg-white resize-none"
                        />
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB: Scripts & Quick Price Reference */}
      {activeTab === 'scripts' && (
        <div className="space-y-8">
          <section className="space-y-4">
            <div>
              <h2 className="font-display text-xl font-bold tracking-tight text-[#0D0D10]">
                WhatsApp scripts to copy and paste
              </h2>
              <p className="text-xs text-[#6B707A] mt-0.5">
                Replace anything in [brackets] before sending. Reply within 15 minutes between 8am and 9pm.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {WHATSAPP_SCRIPTS.map((script) => {
                const isCopied = copiedId === script.id;
                return (
                  <article
                    key={script.id}
                    className="rounded-[24px] border border-black/[0.08] bg-white p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="text-[11px] font-medium text-[#6B707A]">{script.tag}</div>
                      <h3 className="font-display text-base font-bold text-[#0D0D10]">
                        {script.title}
                      </h3>
                      <p className="text-xs sm:text-sm leading-relaxed text-[#6B707A]">
                        {script.body}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyScript(script.id, script.title, script.body)}
                      className={`self-start min-h-[38px] px-4 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                        isCopied ? 'bg-[#16A34A] text-white' : 'mono-btn-primary'
                      }`}
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy script</span>
                        </>
                      )}
                    </button>
                  </article>
                );
              })}
            </div>
          </section>

          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold tracking-tight text-[#0D0D10]">
                  Quick price reference &amp; 8 sets
                </h2>
                <p className="text-xs text-[#6B707A] mt-0.5">
                  Exact 2027 published prices from Appendix A (UGX).
                </p>
              </div>
              <div className="inline-flex p-1 rounded-full bg-[#F4F5F7] self-start overflow-x-auto no-scrollbar max-w-full">
                {(
                  [
                    { id: 'sets', label: '8 Sets' },
                    { id: 'standard', label: 'Standard' },
                    { id: 'large', label: 'Large' },
                    { id: 'margins', label: 'Margin check' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPriceTab(opt.id)}
                    className={`min-h-[34px] px-3.5 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      priceTab === opt.id
                        ? 'bg-[#0D0D10] text-white'
                        : 'text-[#6B707A] hover:text-[#0D0D10]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {priceTab === 'sets' && (
              <div className="space-y-4">
                <div className="rounded-[24px] border border-black/[0.08] bg-white overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-black/[0.06] text-xs font-semibold text-[#6B707A]">
                          <th className="py-3.5 px-5">Set</th>
                          <th className="py-3.5 px-4">Pieces</th>
                          <th className="py-3.5 px-4 text-right whitespace-nowrap">Price (UGX)</th>
                          <th className="py-3.5 px-4 text-right whitespace-nowrap">Separately</th>
                          <th className="py-3.5 px-5 text-right whitespace-nowrap">Save</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/[0.06]">
                        {EIGHT_SETS.map((set) => (
                          <tr key={set.name} className="hover:bg-[#F6F6F7] transition-colors">
                            <td className="py-3.5 px-5 font-semibold text-[#0D0D10] whitespace-nowrap">
                              {set.name}
                            </td>
                            <td className="py-3.5 px-4 text-xs font-mono text-[#6B707A]">
                              {set.pieces}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-[#0D0D10] whitespace-nowrap">
                              {set.price.toLocaleString('en-UG')}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#6B707A] whitespace-nowrap">
                              {set.separately.toLocaleString('en-UG')}
                            </td>
                            <td className="py-3.5 px-5 text-right font-mono tabular-nums text-xs font-semibold text-[#15803D] whitespace-nowrap">
                              {(set.separately - set.price).toLocaleString('en-UG')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="rounded-[24px] bg-[#F6F6F7] p-5 space-y-3">
                  <h3 className="font-display text-base font-bold text-[#0D0D10]">
                    Quoting examples
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {QUOTING_EXAMPLES.map((ex) => (
                      <div
                        key={ex.request}
                        className="rounded-[18px] bg-white p-4 space-y-1 border border-black/[0.06]"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <span className="text-xs font-semibold text-[#0D0D10]">{ex.request}</span>
                          <span className="font-mono tabular-nums text-xs font-bold text-[#0D0D10] shrink-0">
                            UGX {ex.quote}
                          </span>
                        </div>
                        <p className="text-xs text-[#6B707A] leading-relaxed">{ex.how}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {priceTab === 'standard' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-[24px] border border-black/[0.08] bg-white overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-black/[0.06]">
                    <h3 className="font-display text-base font-bold text-[#0D0D10]">
                      Portrait or landscape
                    </h3>
                  </div>
                  <div className="divide-y divide-black/[0.06]">
                    {STANDARD_RECT_PRICES.map((row) => (
                      <div
                        key={row.size}
                        className="px-5 py-3 flex items-center justify-between text-sm"
                      >
                        <span className="font-mono text-[#0D0D10]">{row.size} cm</span>
                        <span className="font-mono tabular-nums font-bold text-[#0D0D10]">
                          {formatUGX(row.price)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-[24px] border border-black/[0.08] bg-white overflow-hidden self-start">
                  <div className="px-5 py-3.5 border-b border-black/[0.06]">
                    <h3 className="font-display text-base font-bold text-[#0D0D10]">Square sizes</h3>
                  </div>
                  <div className="divide-y divide-black/[0.06]">
                    {STANDARD_SQUARE_PRICES.map((row) => (
                      <div
                        key={row.size}
                        className="px-5 py-3 flex items-center justify-between text-sm"
                      >
                        <span className="font-mono text-[#0D0D10]">{row.size} cm</span>
                        <span className="font-mono tabular-nums font-bold text-[#0D0D10]">
                          {formatUGX(row.price)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {priceTab === 'large' && (
              <div className="rounded-[24px] border border-black/[0.08] bg-white overflow-hidden">
                <div className="px-5 sm:px-6 py-3.5 border-b border-black/[0.06]">
                  <h3 className="font-display text-base font-bold text-[#0D0D10]">
                    Large sizes (free delivery &amp; installation in Kampala; max height 180 cm)
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:gap-x-6 px-5 sm:px-6 py-2">
                  {LARGE_PRICES.map((row) => (
                    <div
                      key={row.size}
                      className="py-2.5 flex items-center justify-between text-sm border-b border-black/[0.06]"
                    >
                      <span className="font-mono text-[#0D0D10]">{row.size} cm</span>
                      <span className="font-mono tabular-nums font-bold text-[#0D0D10]">
                        {formatUGX(row.price)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {priceTab === 'margins' && (
              <div className="rounded-[24px] border border-black/[0.08] bg-white overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-black/[0.06] text-xs font-semibold text-[#6B707A]">
                        <th className="py-3.5 px-5">Size</th>
                        <th className="py-3.5 px-4 text-right whitespace-nowrap">Price</th>
                        <th className="py-3.5 px-4 text-right whitespace-nowrap">
                          Est. cost (nails 20k)
                        </th>
                        <th className="py-3.5 px-4 text-right whitespace-nowrap">Margin (20k)</th>
                        <th className="py-3.5 px-5 text-right whitespace-nowrap">
                          Margin (nails 5k)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.06]">
                      {MARGIN_CHECK.map((row) => (
                        <tr key={row.size} className="hover:bg-[#F6F6F7] transition-colors">
                          <td className="py-3 px-5 font-semibold text-[#0D0D10] whitespace-nowrap">
                            {row.size}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0D0D10]">
                            {row.price.toLocaleString('en-UG')}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-[#6B707A]">
                            {row.estCost20k.toLocaleString('en-UG')}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#0D0D10]">
                            {row.margin20k}
                          </td>
                          <td className="py-3 px-5 text-right font-mono tabular-nums font-bold text-[#15803D]">
                            {row.margin5k}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="px-5 py-3.5 bg-[#F6F6F7] text-xs text-[#6B707A] leading-relaxed">
                  Canvas = width (m) × height (m) × 50,000. Estimates assume carpenter ranges of 5,000–20,000 (standard) and 100,000–150,000 (large). Confirm whether nails cost UGX 20,000 per piece or per order.
                </p>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Task Playbook Slide-over Drawer (PDF Grounding + Search Guide) */}
      <TaskPlaybookDrawer
        task={playbookTask}
        noteValue={playbookTask ? state.rowNotes[playbookTask.noteKey] ?? '' : ''}
        onSaveNote={updateRowNote}
        onClose={() => setPlaybookTask(null)}
        onNotify={onNotify}
      />
    </div>
  );
}
