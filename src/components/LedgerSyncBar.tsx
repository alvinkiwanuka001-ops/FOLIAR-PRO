import { FormEvent, useState } from 'react';
import { ChevronDown, ChevronUp, Plus } from 'lucide-react';
import {
  FoliarOrder,
  OrderChannel,
  OrderLedgerMeta,
  OrderMoment,
  OVERHEAD_CATEGORY_LABELS,
  OverheadCategory,
  PlanRollup,
  sumPieceCosts,
} from '../utils/foliarLedgerSync';
import { TransparentMoneySummary } from '../utils/unifiedExpenses';
import { formatUGX } from '../utils/format';

interface LedgerSyncBarProps {
  rollup: PlanRollup;
  moneySummary: TransparentMoneySummary;
  orders: FoliarOrder[];
  showDeliveredLog: boolean;
  onToggleDeliveredLog: () => void;
  onAddExpense: (input: {
    amountUgx: number;
    category: OverheadCategory;
    note?: string;
    date?: string;
  }) => void;
  onUpdateOrderMeta: (orderId: string, patch: Partial<OrderLedgerMeta>) => void;
  onNotify: (message: string) => void;
}

const OVERHEAD_CATEGORIES: OverheadCategory[] = ['ads', 'fixed', 'supplies', 'other'];

export function LedgerSyncBar({
  rollup,
  moneySummary,
  orders,
  showDeliveredLog,
  onToggleDeliveredLog,
  onAddExpense,
  onUpdateOrderMeta,
  onNotify,
}: LedgerSyncBarProps) {
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<OverheadCategory>('ads');
  const [note, setNote] = useState('');
  const [showOrderTags, setShowOrderTags] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!Number.isFinite(numeric) || numeric <= 0) return;

    onAddExpense({
      amountUgx: numeric,
      category,
      note: note.trim() || OVERHEAD_CATEGORY_LABELS[category],
      date: new Date().toISOString().slice(0, 10),
    });
    setAmount('');
    setNote('');
    onNotify(`Logged ${formatUGX(numeric)} overhead`);
  };

  const marginColor =
    rollup.marginStatus === 'GREEN'
      ? 'text-[#16A34A]'
      : rollup.marginStatus === 'AMBER'
      ? 'text-[#D97706]'
      : 'text-[#DC2626]';

  const statusLabel =
    rollup.marginStatus === 'GREEN'
      ? 'Healthy margin'
      : rollup.marginStatus === 'AMBER'
      ? 'Watch margin'
      : 'Below 40% floor';

  return (
    <div className="sw-card rounded-[20px] border border-black/[0.12] bg-white p-5 sm:p-6 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-medium text-[#5A5A5A]">
            Delivery-Triggered Rollup · Delivered Orders Only
          </div>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#0A0A0A] tabular-nums">
              Realized: {formatUGX(rollup.revenueUgx)}
            </span>
            <span className="text-[#5A5A5A]" aria-hidden="true">
              ·
            </span>
            <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#0A0A0A] tabular-nums">
              Total Costs: {formatUGX(rollup.totalExpensesUgx)}
            </span>
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[#5A5A5A]">
            Build {formatUGX(rollup.deliveredPieceCostsUgx)} + Overhead{' '}
            {formatUGX(rollup.overheadExpensesUgx)}
          </div>
        </div>

        <div className="flex flex-wrap items-center lg:justify-end gap-x-5 gap-y-2 lg:text-right">
          <div>
            <div className="text-[11px] text-[#5A5A5A]">
              Pipeline ({rollup.pendingOrdersCount} pending)
            </div>
            <div className="font-mono tabular-nums text-sm font-semibold text-[#0A0A0A]">
              {formatUGX(rollup.pipelineUgx)}
            </div>
            <div className="text-[11px] font-mono tabular-nums text-[#5A5A5A]">
              Est. profit {formatUGX(rollup.pipelineEstProfitUgx)}
            </div>
          </div>

          <div className="h-10 w-px bg-black/[0.10] hidden sm:block" aria-hidden="true" />

          <div>
            <div className="text-[11px] text-[#5A5A5A]">{statusLabel}</div>
            <div className={`font-mono tabular-nums text-sm sm:text-base font-bold ${marginColor}`}>
              Profit: {formatUGX(rollup.realizedProfitUgx)} ({rollup.marginPct}%)
            </div>
            <div className="text-[11px] text-[#5A5A5A]">
              {rollup.ordersCount} delivered counted
            </div>
          </div>
        </div>
      </div>

      {/* Transparent Net Money Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3 border-t border-black/[0.08]">
        <div className="rounded-2xl bg-[#FAFAFA] border border-black/[0.06] px-4 py-3">
          <div className="text-[11px] font-medium text-[#5A5A5A]">Net Money Available</div>
          <div
            className={`font-mono tabular-nums text-sm sm:text-base font-bold mt-0.5 ${
              moneySummary.netMoneyAvailableUgx >= 0 ? 'text-[#16A34A]' : 'text-[#DC2626]'
            }`}
          >
            {formatUGX(moneySummary.netMoneyAvailableUgx)}
          </div>
          <div className="text-[10px] font-mono tabular-nums text-[#5A5A5A] mt-0.5">
            After delivered COGS + overhead
          </div>
        </div>

        <div className="rounded-2xl bg-[#FAFAFA] border border-black/[0.06] px-4 py-3">
          <div className="text-[11px] font-medium text-[#5A5A5A]">Realized Outflows</div>
          <div className="font-mono tabular-nums text-sm sm:text-base font-bold text-[#0A0A0A] mt-0.5">
            {formatUGX(moneySummary.realizedTotalOutflowsUgx)}
          </div>
          <div className="text-[10px] font-mono tabular-nums text-[#5A5A5A] mt-0.5">
            Order COGS {moneySummary.realizedOrderCogsUgx.toLocaleString('en-UG')} + Overhead{' '}
            {moneySummary.overheadExpensesUgx.toLocaleString('en-UG')}
          </div>
        </div>

        <div className="rounded-2xl bg-[#FAFAFA] border border-black/[0.06] px-4 py-3">
          <div className="text-[11px] font-medium text-[#5A5A5A]">Committed Order Costs</div>
          <div className="font-mono tabular-nums text-sm sm:text-base font-bold text-[#0A0A0A] mt-0.5">
            {formatUGX(moneySummary.committedOrderCogsUgx)}
          </div>
          <div className="text-[10px] font-mono tabular-nums text-[#5A5A5A] mt-0.5">
            Est. Net w/ Pending: {formatUGX(moneySummary.projectedNetAfterPendingUgx)}
          </div>
        </div>
      </div>

      {/* Quick-add Overhead Expense Form */}
      <form
        onSubmit={handleSubmit}
        className="flex flex-col sm:flex-row sm:items-center gap-2 pt-3 border-t border-black/[0.08] overflow-visible"
      >
        <input
          type="number"
          min="500"
          step="500"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="Overhead (UGX)"
          aria-label="Overhead expense amount in UGX"
          className="min-w-[140px] sm:flex-[0_0_160px] min-h-[44px] px-4 rounded-full border border-black/[0.16] bg-[#F5F5F4] text-sm font-mono tabular-nums text-[#0A0A0A] placeholder:text-[#5A5A5A] focus:outline-none focus:bg-white focus:border-[#0A0A0A]"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as OverheadCategory)}
          aria-label="Overhead category"
          className="sm:w-40 min-h-[44px] px-4 rounded-full border border-black/[0.16] bg-[#F5F5F4] text-xs sm:text-sm font-medium text-[#0A0A0A] focus:outline-none focus:bg-white focus:border-[#0A0A0A] cursor-pointer"
        >
          {OVERHEAD_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {OVERHEAD_CATEGORY_LABELS[cat]}
            </option>
          ))}
        </select>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Overhead note (e.g., IG ads, studio rent, supplies)"
          aria-label="Overhead expense note"
          className="flex-1 min-w-0 min-h-[44px] px-4 rounded-full border border-black/[0.16] bg-[#F5F5F4] text-xs sm:text-sm text-[#0A0A0A] placeholder:text-[#5A5A5A] focus:outline-none focus:bg-white focus:border-[#0A0A0A]"
        />
        <button
          type="submit"
          className="min-h-[44px] px-5 rounded-full bg-[#0A0A0A] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#232329] active:scale-[0.96] transition-all cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Log Overhead</span>
        </button>
      </form>

      {/* Toggles: Delivered Orders Log + Order Classification Drawer */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={onToggleDeliveredLog}
          aria-expanded={showDeliveredLog}
          className={`min-h-[40px] px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 border transition-all cursor-pointer whitespace-nowrap ${
            showDeliveredLog
              ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
              : 'bg-white text-[#0A0A0A] border-black/[0.16] hover:bg-[#F5F5F4]'
          }`}
        >
          {showDeliveredLog ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
          <span>Delivered Orders Log ({rollup.deliveredFeed.length})</span>
        </button>

        {orders.length > 0 && (
          <button
            type="button"
            onClick={() => setShowOrderTags((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5A5A5A] hover:text-[#0A0A0A] cursor-pointer min-h-[36px]"
          >
            {showOrderTags ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
            <span>
              Tag orders ({orders.length}) for channel, moment &amp; reviews
            </span>
          </button>
        )}
      </div>

      {showOrderTags && orders.length > 0 && (
        <div className="divide-y divide-black/[0.06] border-t border-black/[0.08] max-h-[260px] overflow-y-auto">
          {orders.map((order) => {
            const costUgx = sumPieceCosts(order.pieceCosts);
            return (
              <div
                key={order.id}
                className="py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-[#0A0A0A]">
                    {order.orderNumber || order.id}
                  </span>
                  <span className="text-[#5A5A5A] mx-1.5">·</span>
                  <span className="text-[#0A0A0A]">{order.customerName || 'Client'}</span>
                  <span className="text-[#5A5A5A] mx-1.5">·</span>
                  <span className="font-mono tabular-nums text-[#5A5A5A]">
                    {formatUGX(order.amountUgx)}
                  </span>
                  <span className="text-[#5A5A5A] mx-1.5">·</span>
                  <span className="font-mono tabular-nums text-[#5A5A5A]">
                    cost {formatUGX(costUgx)}
                  </span>
                  <span className="text-[#5A5A5A] mx-1.5">·</span>
                  <span
                    className={`capitalize font-medium ${
                      order.status === 'delivered'
                        ? 'text-[#16A34A]'
                        : order.status === 'cancelled'
                        ? 'text-[#DC2626]'
                        : 'text-[#5A5A5A]'
                    }`}
                  >
                    {order.status}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <select
                    value={order.channel ?? 'individual'}
                    onChange={(e) => {
                      onUpdateOrderMeta(order.id, {
                        channel: e.target.value as OrderChannel,
                      });
                      onNotify('Order channel updated');
                    }}
                    aria-label={`Channel for ${order.orderNumber || order.id}`}
                    className="min-h-[34px] px-2.5 rounded-full border border-black/[0.14] bg-[#F5F5F4] text-[11px] font-medium text-[#0A0A0A] cursor-pointer"
                  >
                    <option value="individual">Individual</option>
                    <option value="set">Set</option>
                    <option value="b2b">B2B</option>
                  </select>

                  <select
                    value={order.moment ?? 'none'}
                    onChange={(e) => {
                      onUpdateOrderMeta(order.id, {
                        moment: e.target.value as OrderMoment,
                      });
                      onNotify('Order moment updated');
                    }}
                    aria-label={`Moment for ${order.orderNumber || order.id}`}
                    className="min-h-[34px] px-2.5 rounded-full border border-black/[0.14] bg-[#F5F5F4] text-[11px] font-medium text-[#0A0A0A] cursor-pointer"
                  >
                    <option value="none">General</option>
                    <option value="graduation">Graduation</option>
                    <option value="valentine">Valentine</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => {
                      const next = !order.hasPhotoReview;
                      onUpdateOrderMeta(order.id, { hasPhotoReview: next });
                      onNotify(next ? 'Photo review counted' : 'Photo review removed');
                    }}
                    className={`min-h-[34px] px-2.5 rounded-full text-[11px] font-medium cursor-pointer border transition-colors ${
                      order.hasPhotoReview
                        ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
                        : 'bg-white text-[#5A5A5A] border-black/[0.14] hover:text-[#0A0A0A]'
                    }`}
                  >
                    {order.hasPhotoReview ? 'Review ✓' : 'Photo review'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const isCancelled = order.status === 'cancelled';
                      onUpdateOrderMeta(order.id, { cancelled: !isCancelled });
                      onNotify(isCancelled ? 'Order restored to plan' : 'Order excluded from plan');
                    }}
                    className={`min-h-[34px] px-2.5 rounded-full text-[11px] font-medium cursor-pointer border transition-colors ${
                      order.status === 'cancelled'
                        ? 'bg-[#DC2626] text-white border-[#DC2626]'
                        : 'bg-white text-[#5A5A5A] border-black/[0.14] hover:text-[#DC2626]'
                    }`}
                  >
                    {order.status === 'cancelled' ? 'Cancelled' : 'Cancel'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
