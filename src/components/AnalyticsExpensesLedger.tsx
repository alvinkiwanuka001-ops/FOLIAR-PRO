import { useMemo, useState } from 'react';
import { FoliarExpense, FoliarOrder } from '../utils/foliarLedgerSync';
import { useFoliarSummary } from '../hooks/useFoliarSummary';
import { formatUGX } from '../utils/format';

interface AnalyticsExpensesLedgerProps {
  orders: FoliarOrder[];
  overheadExpenses: FoliarExpense[];
  onSelectOrder?: (orderId: string) => void;
}

type FilterMode = 'all' | 'order' | 'overhead' | 'realized' | 'pending';

const FILTER_OPTIONS: [FilterMode, string][] = [
  ['all', 'All'],
  ['order', 'Order-Attached'],
  ['overhead', 'Overhead Only'],
  ['realized', 'Delivered Only'],
  ['pending', 'Pending Only'],
];

export function AnalyticsExpensesLedger({
  orders,
  overheadExpenses,
  onSelectOrder,
}: AnalyticsExpensesLedgerProps) {
  const [filter, setFilter] = useState<FilterMode>('all');

  const { ledger: summary } = useFoliarSummary(orders, overheadExpenses);

  const visibleEntries = useMemo(() => {
    switch (filter) {
      case 'order':
        return summary.entries.filter((e) => e.origin === 'order');
      case 'overhead':
        return summary.entries.filter((e) => e.origin === 'overhead');
      case 'realized':
        return summary.entries.filter((e) => e.realized);
      case 'pending':
        return summary.entries.filter((e) => !e.realized);
      default:
        return summary.entries;
    }
  }, [summary.entries, filter]);

  return (
    <section className="rounded-[28px] border border-black/[0.08] bg-white p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-[#0D0D10]">
            Unified Expenses &amp; Net Money
          </h2>
          <p className="text-xs text-[#6B707A] mt-0.5">
            Every order-attached piece cost plus standalone overhead in one audit trail.
          </p>
        </div>
        <span className="text-xs font-mono tabular-nums text-[#6B707A]">
          {summary.entries.length} {summary.entries.length === 1 ? 'line' : 'lines'}
        </span>
      </div>

      {/* Transparent Money Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div className="rounded-[20px] bg-[#F6F6F7] p-5 space-y-1">
          <div className="text-xs font-medium text-[#6B707A]">Net Money Available</div>
          <div
            className={`font-display text-2xl font-bold tracking-tight tabular-nums ${
              summary.netMoneyAvailableUgx >= 0 ? 'text-[#16A34A]' : 'text-[#DC2626]'
            }`}
          >
            {formatUGX(summary.netMoneyAvailableUgx)}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[#6B707A]">
            Banked {summary.bankedRevenueUgx.toLocaleString('en-UG')} − Outflows{' '}
            {summary.realizedTotalOutflowsUgx.toLocaleString('en-UG')}
          </div>
        </div>

        <div className="rounded-[20px] bg-[#F6F6F7] p-5 space-y-1">
          <div className="text-xs font-medium text-[#6B707A]">Realized Outflows</div>
          <div className="font-display text-2xl font-bold tracking-tight tabular-nums text-[#0D0D10]">
            {formatUGX(summary.realizedTotalOutflowsUgx)}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[#6B707A]">
            Order COGS {summary.realizedOrderCogsUgx.toLocaleString('en-UG')} + Overhead{' '}
            {summary.overheadExpensesUgx.toLocaleString('en-UG')}
          </div>
        </div>

        <div className="rounded-[20px] bg-[#F6F6F7] p-5 space-y-1">
          <div className="text-xs font-medium text-[#6B707A]">Committed COGS</div>
          <div className="font-display text-2xl font-bold tracking-tight tabular-nums text-[#0D0D10]">
            {formatUGX(summary.committedOrderCogsUgx)}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[#6B707A]">
            Est. Net w/ Pending: {formatUGX(summary.projectedNetAfterPendingUgx)}
          </div>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {FILTER_OPTIONS.map(([key, label]) => {
          const active = filter === key;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={active}
              onClick={() => setFilter(key)}
              className={`min-h-[36px] px-3.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap border ${
                active
                  ? 'bg-[#0D0D10] text-white border-[#0D0D10]'
                  : 'bg-white text-[#6B707A] border-black/[0.12] hover:text-[#0D0D10]'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Audit History */}
      <div className="divide-y divide-black/[0.06] border-t border-black/[0.06] max-h-[380px] overflow-y-auto">
        {visibleEntries.length === 0 ? (
          <p className="text-sm text-[#6B707A] py-8 text-center">
            No expense entries match this filter.
          </p>
        ) : (
          visibleEntries.map((entry) => (
            <div
              key={entry.id}
              className={`py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-opacity ${
                entry.realized ? 'opacity-100' : 'opacity-75'
              }`}
            >
              <div className="min-w-0">
                <div className="font-semibold text-sm text-[#0D0D10] truncate">
                  {entry.note}
                </div>
                <div className="text-xs text-[#6B707A] mt-0.5 font-mono tabular-nums">
                  {entry.date} · {entry.category.toUpperCase()} ·{' '}
                  <span className="font-sans">
                    {entry.origin === 'overhead'
                      ? 'Overhead'
                      : entry.realized
                      ? 'Realized (Delivered)'
                      : 'Pending Order'}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                <span className="font-mono tabular-nums text-sm font-bold text-[#0D0D10]">
                  {formatUGX(entry.amountUgx)}
                </span>
                {entry.orderId && onSelectOrder && (
                  <button
                    type="button"
                    onClick={() => onSelectOrder(entry.orderId!)}
                    className="min-h-[34px] px-3 rounded-full border border-black/[0.14] bg-white hover:bg-[#F4F5F7] text-[11px] font-semibold text-[#0D0D10] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {entry.orderNumber || `Order #${entry.orderId.slice(-5)}`}
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}

export default AnalyticsExpensesLedger;
