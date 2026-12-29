import { normalizePieceCosts, PieceCosts, sumPieceCosts } from '../utils/foliarLedgerSync';
import { formatUGX } from '../utils/format';

interface OrderCostEditorProps {
  saleUgx: number;
  value?: Partial<PieceCosts>;
  onChange: (next: PieceCosts) => void;
}

const COST_FIELDS: { key: keyof PieceCosts; label: string }[] = [
  { key: 'canvas', label: 'Canvas' },
  { key: 'frame', label: 'Frame / Carpenter' },
  { key: 'nails', label: 'Nails / Hanging' },
  { key: 'delivery', label: 'Delivery' },
  { key: 'other', label: 'Other' },
];

export function OrderCostEditor({ saleUgx, value, onChange }: OrderCostEditorProps) {
  const costs = normalizePieceCosts(value);
  const totalCost = sumPieceCosts(costs);
  const sale = Math.max(0, Number(saleUgx || 0));
  const profit = sale - totalCost;
  const margin = sale > 0 ? (profit / sale) * 100 : 0;
  const hasMarginAlert = sale > 0 && totalCost > 0 && margin < 40;
  const isHealthy = sale > 0 && margin >= 40;

  return (
    <div className="rounded-2xl border border-black/[0.10] bg-[#FAFAFA] p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#0A0A0A]">
          Piece Build Expenses (UGX)
        </span>
        {hasMarginAlert && (
          <span className="text-[11px] font-semibold text-[#DC2626]">
            Below 40% floor
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {COST_FIELDS.map((field) => (
          <label key={field.key} className="block text-[11px] font-medium text-[#5A5A5A]">
            <span>{field.label}</span>
            <input
              type="number"
              min={0}
              step={500}
              inputMode="numeric"
              value={costs[field.key] || ''}
              onChange={(e) =>
                onChange({
                  ...costs,
                  [field.key]: Math.max(0, Math.round(Number(e.target.value) || 0)),
                })
              }
              placeholder="0"
              className="mt-1 w-full min-h-[40px] px-3 rounded-xl border border-black/[0.12] bg-white text-xs sm:text-sm font-mono tabular-nums text-[#0A0A0A] placeholder:text-[#989CA8] focus:outline-none focus:border-[#0A0A0A]"
            />
          </label>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 pt-2 border-t border-black/[0.08] text-xs">
        <span className="text-[#5A5A5A]">
          Total Cost:{' '}
          <strong className="font-mono tabular-nums text-[#0A0A0A]">
            {formatUGX(totalCost)}
          </strong>
        </span>
        <span className="text-[#5A5A5A]">
          Est. Profit:{' '}
          <strong
            className={`font-mono tabular-nums ${
              profit >= 0 ? 'text-[#0A0A0A]' : 'text-[#DC2626]'
            }`}
          >
            {formatUGX(profit)}
          </strong>
        </span>
        <span
          className={`font-mono tabular-nums font-bold ${
            sale <= 0
              ? 'text-[#5A5A5A]'
              : isHealthy
              ? 'text-[#16A34A]'
              : 'text-[#DC2626]'
          }`}
        >
          Margin: {margin.toFixed(1)}%
        </span>
      </div>
    </div>
  );
}

export default OrderCostEditor;
