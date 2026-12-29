import { DeliveredOrderSummary } from '../utils/foliarLedgerSync';
import { formatUGX } from '../utils/format';

interface DeliveredOrdersFeedProps {
  items: DeliveredOrderSummary[];
}

export function DeliveredOrdersFeed({ items }: DeliveredOrdersFeedProps) {
  if (!items.length) {
    return (
      <div className="rounded-[20px] border border-black/[0.12] bg-white p-6 text-sm text-[#5A5A5A]">
        No delivered orders computed into January Plan yet. Mark an order as{' '}
        <strong className="text-[#0A0A0A]">Delivered</strong> to include its revenue, build
        costs, and profit.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-px bg-black/[0.12] border border-black/[0.12] rounded-[20px] overflow-hidden">
      {items.map((o) => {
        const profitColor =
          o.marginPct >= 45
            ? 'text-[#16A34A]'
            : o.marginPct >= 40
            ? 'text-[#D97706]'
            : 'text-[#DC2626]';

        return (
          <div key={o.id} className="sw-card bg-white p-5 space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1.5">
              <div className="min-w-0">
                <span className="font-display font-bold text-sm sm:text-base text-[#0A0A0A]">
                  {o.customerName}
                </span>
                <span className="text-[#5A5A5A] mx-1.5">—</span>
                <span className="text-xs sm:text-sm text-[#0A0A0A]">{o.sizeLabel}</span>
                {o.orderNumber && (
                  <span className="ml-2 font-mono text-[11px] text-[#5A5A5A]">
                    {o.orderNumber}
                  </span>
                )}
              </div>
              <div className="text-xs text-[#5A5A5A] shrink-0">
                Delivered {o.deliveredAt} · {o.channel.toUpperCase()}
                {o.moment !== 'none' ? ` · ${o.moment}` : ''}
                {o.hasPhotoReview ? ' · Photo Review ✓' : ''}
              </div>
            </div>

            <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1 text-xs sm:text-sm">
              <span className="text-[#5A5A5A]">
                Sale:{' '}
                <strong className="font-mono tabular-nums text-[#0A0A0A]">
                  {formatUGX(o.saleUgx)}
                </strong>
              </span>
              <span className="text-[#5A5A5A]">
                Build Cost:{' '}
                <strong className="font-mono tabular-nums text-[#0A0A0A]">
                  {formatUGX(o.pieceCostUgx)}
                </strong>
              </span>
              <span className={`font-mono tabular-nums font-bold ${profitColor}`}>
                Profit: {formatUGX(o.profitUgx)} ({o.marginPct}%)
              </span>
            </div>

            <div className="text-[11px] font-mono tabular-nums text-[#5A5A5A]">
              Canvas {o.costs.canvas.toLocaleString('en-UG')} · Frame{' '}
              {o.costs.frame.toLocaleString('en-UG')} · Nails{' '}
              {o.costs.nails.toLocaleString('en-UG')} · Delivery{' '}
              {o.costs.delivery.toLocaleString('en-UG')} · Other{' '}
              {o.costs.other.toLocaleString('en-UG')}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default DeliveredOrdersFeed;
