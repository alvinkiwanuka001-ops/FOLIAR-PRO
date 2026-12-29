import {
  FoliarExpense,
  FoliarOrder,
  normalizePieceCosts,
  PieceCosts,
} from './foliarLedgerSync';

export type ExpenseOrigin = 'order' | 'overhead';
export type UnifiedCategory = keyof PieceCosts | FoliarExpense['category'];

export interface UnifiedExpenseEntry {
  id: string;
  origin: ExpenseOrigin;
  source: ExpenseOrigin;
  orderId: string | null;
  orderNumber: string | null;
  orderLabel: string | null;
  customerName: string | null;
  sizeLabel: string | null;
  orderStatus: FoliarOrder['status'] | 'overhead';
  realized: boolean;
  category: UnifiedCategory;
  amountUgx: number;
  note: string;
  date: string;
}

export interface TransparentMoneySummary {
  bankedRevenueUgx: number;
  pendingPipelineUgx: number;
  realizedOrderCogsUgx: number;
  committedOrderCogsUgx: number;
  overheadExpensesUgx: number;
  realizedTotalOutflowsUgx: number;
  netMoneyAvailableUgx: number;
  projectedNetAfterPendingUgx: number;
  entries: UnifiedExpenseEntry[];
}

const PIECE_KEYS: (keyof PieceCosts)[] = [
  'canvas',
  'frame',
  'nails',
  'delivery',
  'other',
];

export function buildUnifiedExpenseLedger(
  orders: FoliarOrder[] = [],
  overheadExpenses: FoliarExpense[] = []
): TransparentMoneySummary {
  const entries: UnifiedExpenseEntry[] = [];

  for (const order of orders) {
    if (order.status === 'cancelled') continue;

    const costs = normalizePieceCosts(order.pieceCosts);
    const isDelivered = order.status === 'delivered';
    const customerName = order.customerName || 'Client';
    const sizeLabel = order.sizeLabel || order.id;
    const orderLabel = `${customerName} · ${sizeLabel}`;
    const entryDate =
      (isDelivered ? order.deliveredAt : order.createdAt) ||
      new Date().toISOString().slice(0, 10);

    for (const key of PIECE_KEYS) {
      const amt = costs[key];
      if (amt <= 0) continue;

      entries.push({
        id: `ord_${order.id}_${key}`,
        origin: 'order',
        source: 'order',
        orderId: order.id,
        orderNumber: order.orderNumber || null,
        orderLabel,
        customerName,
        sizeLabel,
        orderStatus: order.status,
        realized: isDelivered,
        category: key,
        amountUgx: amt,
        note: `${key.toUpperCase()} for ${orderLabel}`,
        date: entryDate,
      });
    }
  }

  for (const exp of overheadExpenses) {
    const amt = Math.max(0, Number(exp.amountUgx || 0));
    if (amt <= 0) continue;

    entries.push({
      id: exp.id,
      origin: 'overhead',
      source: 'overhead',
      orderId: null,
      orderNumber: null,
      orderLabel: null,
      customerName: null,
      sizeLabel: null,
      orderStatus: 'overhead',
      realized: true,
      category: exp.category,
      amountUgx: amt,
      note: exp.note || `${exp.category} overhead`,
      date: exp.date || new Date().toISOString().slice(0, 10),
    });
  }

  entries.sort((a, b) => b.date.localeCompare(a.date));

  const bankedRevenueUgx = orders
    .filter((o) => o.status === 'delivered')
    .reduce((s, o) => s + Number(o.amountUgx || 0), 0);

  const pendingPipelineUgx = orders
    .filter((o) => o.status === 'pending')
    .reduce((s, o) => s + Number(o.amountUgx || 0), 0);

  const realizedOrderCogsUgx = entries
    .filter((e) => e.origin === 'order' && e.realized)
    .reduce((s, e) => s + e.amountUgx, 0);

  const committedOrderCogsUgx = entries
    .filter((e) => e.origin === 'order' && !e.realized)
    .reduce((s, e) => s + e.amountUgx, 0);

  const overheadExpensesUgx = entries
    .filter((e) => e.origin === 'overhead')
    .reduce((s, e) => s + e.amountUgx, 0);

  const realizedTotalOutflowsUgx = realizedOrderCogsUgx + overheadExpensesUgx;
  const netMoneyAvailableUgx = bankedRevenueUgx - realizedTotalOutflowsUgx;
  const projectedNetAfterPendingUgx =
    netMoneyAvailableUgx + (pendingPipelineUgx - committedOrderCogsUgx);

  return {
    bankedRevenueUgx,
    pendingPipelineUgx,
    realizedOrderCogsUgx,
    committedOrderCogsUgx,
    overheadExpensesUgx,
    realizedTotalOutflowsUgx,
    netMoneyAvailableUgx,
    projectedNetAfterPendingUgx,
    entries,
  };
}
