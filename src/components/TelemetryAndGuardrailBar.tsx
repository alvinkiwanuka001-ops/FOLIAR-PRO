import { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';
import { FEB_GATE_MANUAL_CHECKS, VERIFY_FLAGS } from '../data/january2027Plan';
import { formatUGX } from '../utils/format';

type FinishOption = 'frame' | 'gallery' | 'rolled';
type OrderTypeOption = 'individual' | 'set' | 'b2b';

interface GuardrailInput {
  priceUgx: number;
  costUgx: number;
  finish: FinishOption;
  orderType: OrderTypeOption;
}

export function evaluateQuoteGuardrail({
  priceUgx,
  costUgx,
  finish,
  orderType,
}: GuardrailInput) {
  const mult = finish === 'gallery' ? 1.25 : finish === 'rolled' ? 0.7 : 1;
  const finalPrice = Math.round((Math.max(0, priceUgx) * mult) / 1000) * 1000;
  const cost = Math.max(0, costUgx);
  const marginPct = finalPrice > 0 ? ((finalPrice - cost) / finalPrice) * 100 : 0;

  let depositRule = 'Pay on delivery (voice call + location pin)';
  if (orderType === 'b2b' && finalPrice > 800000) {
    depositRule = '50–70% deposit + PO (no open credit)';
  } else if (
    (orderType === 'set' && finalPrice >= 400000) ||
    finalPrice >= 700000
  ) {
    depositRule = '40% commitment fee before printing';
  }

  const freeKampalaInstall =
    finalPrice >= 700000 || (finish === 'frame' && finalPrice >= 500000);

  return {
    finalPrice,
    marginPct,
    marginOk: marginPct >= 40,
    depositRule,
    freeKampalaInstall,
  };
}

const PACE_CURVE = [0.4, 1.5, 3.4, 5.5, 8.0] as const;

interface TelemetryAndGuardrailBarProps {
  actualRevenueM: number;
  actualOrders: number;
  actualDeals: number;
  weekIndex: number; // 1..5
  onWeekChange: (week: number) => void;
  verifiedFlags: Record<string, boolean>;
  onToggleVerify: (id: string) => void;
  febGateChecks: Record<string, boolean>;
  onToggleFebGate: (id: string) => void;
}

export function TelemetryAndGuardrailBar({
  actualRevenueM,
  actualOrders,
  actualDeals,
  weekIndex,
  onWeekChange,
  verifiedFlags,
  onToggleVerify,
  febGateChecks,
  onToggleFebGate,
}: TelemetryAndGuardrailBarProps) {
  const [guardrailOpen, setGuardrailOpen] = useState(false);
  const [febOpen, setFebOpen] = useState(false);
  const [priceInput, setPriceInput] = useState('220000');
  const [costInput, setCostInput] = useState('84000');
  const [finish, setFinish] = useState<FinishOption>('frame');
  const [orderType, setOrderType] = useState<OrderTypeOption>('individual');

  const safeWeek = Math.max(1, Math.min(5, weekIndex));
  const expectedRev = PACE_CURVE[safeWeek - 1];
  const pacePct = expectedRev > 0 ? (actualRevenueM / expectedRev) * 100 : 0;

  // Linear run-rate projection across 8.0M full-month curve
  const projectedMonthRev =
    expectedRev > 0 ? (actualRevenueM / expectedRev) * 8.0 : 0;

  const paceBadge =
    pacePct >= 100
      ? { label: 'ON PACE', bg: 'bg-[#DCFCE7]', text: 'text-[#15803D]' }
      : pacePct >= 70
      ? { label: 'WATCH', bg: 'bg-[#FEF3C7]', text: 'text-[#B45309]' }
      : { label: 'BEHIND', bg: 'bg-[#FEE2E2]', text: 'text-[#B91C1C]' };

  const verifiedCount = VERIFY_FLAGS.filter((f) => verifiedFlags[f.id]).length;

  const ordersGateOk = actualOrders >= 25;
  const dealsGateOk = actualDeals >= 2;
  const manualGatesDone = FEB_GATE_MANUAL_CHECKS.filter((g) => febGateChecks[g.id]).length;
  const totalGatesDone = (ordersGateOk ? 1 : 0) + (dealsGateOk ? 1 : 0) + manualGatesDone;
  const febReady = totalGatesDone === 6;

  const evalRes = useMemo(
    () =>
      evaluateQuoteGuardrail({
        priceUgx: Number(priceInput) || 0,
        costUgx: Number(costInput) || 0,
        finish,
        orderType,
      }),
    [priceInput, costInput, finish, orderType]
  );

  return (
    <div className="space-y-3">
      {/* Compact Telemetry KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Pace vs Plan */}
        <div className="rounded-[22px] border border-black/[0.08] bg-white p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[#6B707A]">Pace vs. plan</span>
            <select
              value={safeWeek}
              onChange={(e) => onWeekChange(Number(e.target.value))}
              aria-label="Current planning week"
              className="rounded-full bg-[#F4F5F7] px-2 py-0.5 text-[10px] font-mono font-bold text-[#0D0D10] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#0D0D10]"
            >
              {[1, 2, 3, 4, 5].map((w) => (
                <option key={w} value={w}>
                  W{w}
                </option>
              ))}
            </select>
          </div>
          <div className="font-display font-bold tabular-nums text-2xl text-[#0D0D10]">
            {actualRevenueM.toFixed(1)}M{' '}
            <span className="text-xs font-mono font-normal text-[#6B707A]">
              / {expectedRev.toFixed(1)}M
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`px-2 py-0.5 rounded-full font-mono tabular-nums text-[10px] font-bold ${paceBadge.bg} ${paceBadge.text}`}
            >
              {paceBadge.label} · {Math.round(pacePct)}%
            </span>
            <span className="text-[10px] text-[#6B707A] font-mono">Floor 5M</span>
          </div>
        </div>

        {/* Projected Month-End Revenue */}
        <div className="rounded-[22px] border border-black/[0.08] bg-white p-4 space-y-2">
          <div className="text-[11px] font-semibold text-[#6B707A]">Projected month-end</div>
          <div className="font-display font-bold tabular-nums text-2xl text-[#0D0D10]">
            UGX {projectedMonthRev.toFixed(1)}M
          </div>
          <div className="text-[11px] text-[#6B707A] font-mono tabular-nums">
            Run-rate vs 8M · Stretch 11M
          </div>
        </div>

        {/* Feb Gate Checklist */}
        <div className="rounded-[22px] border border-black/[0.08] bg-white p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[#6B707A]">Feb gate readiness</span>
            <button
              type="button"
              onClick={() => setFebOpen((v) => !v)}
              className="text-[11px] font-semibold text-[#0D0D10] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
            >
              <span>{febOpen ? 'Hide' : 'Checklist'}</span>
              {febOpen ? (
                <ChevronUp className="h-3 w-3" />
              ) : (
                <ChevronDown className="h-3 w-3" />
              )}
            </button>
          </div>
          <div className="font-display font-bold tabular-nums text-2xl text-[#0D0D10]">
            {totalGatesDone}/6{' '}
            <span
              className={`ml-1 px-2 py-0.5 rounded-full font-sans text-[10px] font-bold align-middle ${
                febReady
                  ? 'bg-[#DCFCE7] text-[#15803D]'
                  : 'bg-[#FEF3C7] text-[#B45309]'
              }`}
            >
              {febReady ? 'READY' : 'IN PROGRESS'}
            </span>
          </div>
          <div className="text-[11px] text-[#6B707A] font-mono tabular-nums">
            Orders {actualOrders}/25 · Deals {actualDeals}/2
          </div>
        </div>

        {/* VERIFY Flags Counter */}
        <div className="rounded-[22px] border border-black/[0.08] bg-white p-4 space-y-2">
          <div className="text-[11px] font-semibold text-[#6B707A]">VERIFY flags</div>
          <div className="font-display font-bold tabular-nums text-2xl text-[#0D0D10]">
            {verifiedCount}/{VERIFY_FLAGS.length}{' '}
            <span className="text-xs font-sans font-normal text-[#6B707A]">confirmed</span>
          </div>
          <div className="text-[11px] text-[#6B707A]">
            Toggle items below after checking
          </div>
        </div>
      </div>

      {/* Expandable Feb Gate Checklist */}
      {febOpen && (
        <div className="rounded-[20px] bg-[#F6F6F7] p-4 space-y-2.5">
          <div className="text-xs font-bold text-[#0D0D10]">
            Gates for February (PDF page 23)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            <div className="rounded-[14px] bg-white px-3 py-2.5 flex items-center gap-2 text-xs">
              <span
                className={`h-4 w-4 rounded flex items-center justify-center shrink-0 ${
                  ordersGateOk
                    ? 'bg-[#16A34A] text-white'
                    : 'border border-black/20 bg-white'
                }`}
              >
                {ordersGateOk && <Check className="h-3 w-3" strokeWidth={3} />}
              </span>
              <span className="text-[#0D0D10]">
                25+ orders <span className="font-mono text-[#6B707A]">({actualOrders}/25)</span>
              </span>
            </div>
            <div className="rounded-[14px] bg-white px-3 py-2.5 flex items-center gap-2 text-xs">
              <span
                className={`h-4 w-4 rounded flex items-center justify-center shrink-0 ${
                  dealsGateOk
                    ? 'bg-[#16A34A] text-white'
                    : 'border border-black/20 bg-white'
                }`}
              >
                {dealsGateOk && <Check className="h-3 w-3" strokeWidth={3} />}
              </span>
              <span className="text-[#0D0D10]">
                2+ business deals{' '}
                <span className="font-mono text-[#6B707A]">({actualDeals}/2)</span>
              </span>
            </div>
            {FEB_GATE_MANUAL_CHECKS.map((gate) => {
              const checked = Boolean(febGateChecks[gate.id]);
              return (
                <label
                  key={gate.id}
                  className="rounded-[14px] bg-white px-3 py-2.5 flex items-center gap-2 text-xs cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleFebGate(gate.id)}
                    className="sr-only"
                  />
                  <span
                    className={`h-4 w-4 rounded flex items-center justify-center shrink-0 ${
                      checked
                        ? 'bg-[#16A34A] text-white'
                        : 'border border-black/20 bg-white'
                    }`}
                  >
                    {checked && <Check className="h-3 w-3" strokeWidth={3} />}
                  </span>
                  <span className={checked ? 'text-[#0D0D10] line-through opacity-65' : 'text-[#0D0D10]'}>
                    {gate.label}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      )}

      {/* VERIFY Flag Chips with Quick Search */}
      <div className="rounded-[20px] bg-[#F6F6F7] px-4 py-3 flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-bold text-[#0D0D10] mr-1">Verify:</span>
        {VERIFY_FLAGS.map((flag) => {
          const confirmed = Boolean(verifiedFlags[flag.id]);
          return (
            <div
              key={flag.id}
              className={`inline-flex items-center rounded-full text-[11px] font-semibold transition-colors ${
                confirmed
                  ? 'bg-[#DCFCE7] text-[#15803D]'
                  : 'bg-white text-[#0D0D10] border border-black/[0.08]'
              }`}
            >
              <button
                type="button"
                onClick={() => onToggleVerify(flag.id)}
                className="pl-2.5 pr-1.5 py-1 inline-flex items-center gap-1 cursor-pointer"
                title={confirmed ? 'Mark unverified' : 'Mark confirmed'}
              >
                {confirmed && <Check className="h-3 w-3 shrink-0" strokeWidth={3} />}
                <span>{flag.label}</span>
              </button>
              <a
                href={`https://www.google.com/search?q=${encodeURIComponent(flag.query)}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Search Google for ${flag.label}`}
                title={`Search: ${flag.query}`}
                className="pr-2 pl-0.5 py-1 opacity-60 hover:opacity-100"
              >
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          );
        })}
      </div>

      {/* Collapsible Quote & Margin Guardrail Widget */}
      <div className="rounded-[22px] border border-black/[0.08] bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => setGuardrailOpen((v) => !v)}
          aria-expanded={guardrailOpen}
          className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F6F6F7]/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="h-4 w-4 text-[#0D0D10] shrink-0" />
            <span className="text-xs sm:text-sm font-bold text-[#0D0D10] truncate">
              Quote &amp; Margin Guardrail
            </span>
            <span className="hidden sm:inline text-xs text-[#6B707A]">
              · 40% min margin · Deposit &amp; delivery rules
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`px-2 py-0.5 rounded-full font-mono tabular-nums text-[10px] font-bold ${
                evalRes.marginOk
                  ? 'bg-[#DCFCE7] text-[#15803D]'
                  : 'bg-[#FEE2E2] text-[#B91C1C]'
              }`}
            >
              {evalRes.marginOk ? 'PASS' : 'WARN'} · {evalRes.marginPct.toFixed(0)}%
            </span>
            {guardrailOpen ? (
              <ChevronUp className="h-4 w-4 text-[#6B707A]" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[#6B707A]" />
            )}
          </div>
        </button>

        {guardrailOpen && (
          <div className="px-4 sm:px-5 pb-5 pt-2 border-t border-black/[0.06] space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <label className="text-xs font-medium text-[#6B707A] space-y-1 block">
                <span>Base size / set price (UGX)</span>
                <input
                  type="number"
                  min="0"
                  step="5000"
                  value={priceInput}
                  onChange={(e) => setPriceInput(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F4F5F7] font-mono tabular-nums text-sm font-semibold text-[#0D0D10] focus:outline-none focus:ring-2 focus:ring-[#0D0D10] focus:bg-white"
                />
              </label>

              <label className="text-xs font-medium text-[#6B707A] space-y-1 block">
                <span>Estimated cost (UGX)</span>
                <input
                  type="number"
                  min="0"
                  step="1000"
                  value={costInput}
                  onChange={(e) => setCostInput(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F4F5F7] font-mono tabular-nums text-sm font-semibold text-[#0D0D10] focus:outline-none focus:ring-2 focus:ring-[#0D0D10] focus:bg-white"
                />
              </label>

              <label className="text-xs font-medium text-[#6B707A] space-y-1 block">
                <span>Finish</span>
                <select
                  value={finish}
                  onChange={(e) => setFinish(e.target.value as FinishOption)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#F4F5F7] text-sm font-semibold text-[#0D0D10] focus:outline-none focus:ring-2 focus:ring-[#0D0D10] focus:bg-white"
                >
                  <option value="frame">Wood Frame (1.0×)</option>
                  <option value="gallery">Gallery Float (1.25×)</option>
                  <option value="rolled">Rolled Canvas (0.7×)</option>
                </select>
              </label>

              <label className="text-xs font-medium text-[#6B707A] space-y-1 block">
                <span>Order type</span>
                <select
                  value={orderType}
                  onChange={(e) => setOrderType(e.target.value as OrderTypeOption)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#F4F5F7] text-sm font-semibold text-[#0D0D10] focus:outline-none focus:ring-2 focus:ring-[#0D0D10] focus:bg-white"
                >
                  <option value="individual">Individual</option>
                  <option value="set">Set / Large (400k+)</option>
                  <option value="b2b">B2B Account</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
              <div className="rounded-[16px] bg-[#F6F6F7] p-3 space-y-0.5">
                <div className="text-[#6B707A]">Final quote</div>
                <div className="font-mono tabular-nums text-sm font-bold text-[#0D0D10]">
                  {formatUGX(evalRes.finalPrice)}
                </div>
              </div>
              <div className="rounded-[16px] bg-[#F6F6F7] p-3 space-y-0.5">
                <div className="text-[#6B707A]">Gross margin</div>
                <div
                  className={`font-mono tabular-nums text-sm font-bold ${
                    evalRes.marginOk ? 'text-[#15803D]' : 'text-[#B91C1C]'
                  }`}
                >
                  {evalRes.marginPct.toFixed(1)}% ({evalRes.marginOk ? 'PASS ≥40%' : 'WARN <40%'})
                </div>
              </div>
              <div className="rounded-[16px] bg-[#F6F6F7] p-3 space-y-0.5">
                <div className="text-[#6B707A]">Deposit rule</div>
                <div className="font-semibold text-[#0D0D10] leading-snug">
                  {evalRes.depositRule}
                </div>
              </div>
              <div className="rounded-[16px] bg-[#F6F6F7] p-3 space-y-0.5">
                <div className="text-[#6B707A]">Kampala delivery &amp; install</div>
                <div
                  className={`font-semibold ${
                    evalRes.freeKampalaInstall ? 'text-[#15803D]' : 'text-[#0D0D10]'
                  }`}
                >
                  {evalRes.freeKampalaInstall
                    ? 'Eligible Free'
                    : 'Zone fee applies (from UGX 10k)'}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
