import {
  Expense,
  ExpenseCategory as AppExpenseCategory,
  Order,
  PieceCosts,
} from '../types/foliar';

export type { PieceCosts };

export type OrderStatus = 'pending' | 'delivered' | 'cancelled';
export type OrderChannel = 'individual' | 'set' | 'b2b';
export type OrderMoment = 'none' | 'graduation' | 'valentine';

export interface FoliarOrder {
  id: string;
  orderNumber?: string;
  customerName?: string;
  sizeLabel?: string;
  amountUgx: number;
  status: OrderStatus;
  channel?: OrderChannel;
  moment?: OrderMoment;
  hasPhotoReview?: boolean;
  pieceCosts?: Partial<PieceCosts>;
  createdAt?: string;
  deliveredAt?: string;
  depositPaidUgx?: number;
  phone?: string;
  location?: string;
  finish?: 'frame' | 'gallery' | 'rolled';
  stage?: 'mockup' | 'printing' | 'framing' | 'out_for_delivery' | 'delivered';
}

export type OverheadCategory = 'ads' | 'fixed' | 'supplies' | 'other';

export interface FoliarExpense {
  id: string;
  amountUgx: number;
  category: OverheadCategory;
  note?: string;
  date?: string;
}

export interface OrderLedgerMeta {
  channel?: OrderChannel;
  moment?: OrderMoment;
  hasPhotoReview?: boolean;
  cancelled?: boolean;
  pieceCosts?: Partial<PieceCosts>;
  deliveredAt?: string;
}

export interface DeliveredOrderSummary {
  id: string;
  orderNumber?: string;
  customerName: string;
  sizeLabel: string;
  channel: OrderChannel;
  moment: OrderMoment;
  hasPhotoReview: boolean;
  deliveredAt: string;
  saleUgx: number;
  pieceCostUgx: number;
  profitUgx: number;
  marginPct: number;
  costs: PieceCosts;
}

export interface PlanRollup {
  revenueUgx: number;
  revenueMillions: number;
  pipelineUgx: number;
  pipelineEstProfitUgx: number;
  ordersCount: number;
  pendingOrdersCount: number;
  setsCount: number;
  b2bDealsCount: number;
  graduationCount: number;
  valentineCount: number;
  reviewsCount: number;
  deliveredPieceCostsUgx: number;
  overheadExpensesUgx: number;
  totalExpensesUgx: number;
  realizedProfitUgx: number;
  marginPct: number;
  marginStatus: 'GREEN' | 'AMBER' | 'RED';
  deliveredFeed: DeliveredOrderSummary[];
}

export type PlanOffsetKey =
  | 'revenueUgx'
  | 'ordersCount'
  | 'setsCount'
  | 'b2bDealsCount'
  | 'graduationCount'
  | 'valentineCount'
  | 'reviewsCount'
  | 'overheadExpensesUgx';

export const OVERHEAD_CATEGORY_LABELS: Record<OverheadCategory, string> = {
  ads: 'Ads / Content',
  fixed: 'Fixed Costs',
  supplies: 'Supplies',
  other: 'Other',
};

export function normalizePieceCosts(costs?: Partial<PieceCosts>): PieceCosts {
  return {
    canvas: Math.max(0, Number(costs?.canvas || 0)),
    frame: Math.max(0, Number(costs?.frame || 0)),
    nails: Math.max(0, Number(costs?.nails || 0)),
    delivery: Math.max(0, Number(costs?.delivery || 0)),
    other: Math.max(0, Number(costs?.other || 0)),
  };
}

export function sumPieceCosts(costs?: Partial<PieceCosts>): number {
  const c = normalizePieceCosts(costs);
  return c.canvas + c.frame + c.nails + c.delivery + c.other;
}

export function mapAppCategoryToOverhead(category: AppExpenseCategory): OverheadCategory {
  switch (category) {
    case 'Marketing':
      return 'ads';
    case 'Rent & Utilities':
      return 'fixed';
    case 'Canvas & Ink':
    case 'Wood & Frames':
    case 'Packaging & Hardware':
      return 'supplies';
    case 'Delivery / Boda':
    case 'Other':
    default:
      return 'other';
  }
}

export function mapOverheadCategoryToApp(category: OverheadCategory): AppExpenseCategory {
  switch (category) {
    case 'ads':
      return 'Marketing';
    case 'fixed':
      return 'Rent & Utilities';
    case 'supplies':
      return 'Canvas & Ink';
    case 'other':
    default:
      return 'Other';
  }
}

export function deriveOrderSizeLabel(order: Order): string {
  if (!order.items.length) return 'Custom Canvas';
  if (order.items.length === 1) {
    const item = order.items[0];
    return item.quantity > 1 ? `${item.label} × ${item.quantity}` : item.label;
  }
  const totalQty = order.items.reduce((sum, i) => sum + (Number(i.quantity) || 0), 0);
  const first = order.items[0].label;
  return `${totalQty} pcs (${first} + ${order.items.length - 1} more)`;
}

export function inferOrderChannel(order: Order): OrderChannel {
  const haystack = `${order.notes ?? ''} ${order.items.map((i) => i.label).join(' ')}`.toLowerCase();
  if (
    haystack.includes('b2b') ||
    haystack.includes('café') ||
    haystack.includes('cafe') ||
    haystack.includes('salon') ||
    haystack.includes('office') ||
    haystack.includes('hotel') ||
    haystack.includes('lounge') ||
    haystack.includes('show-house') ||
    order.total >= 1_000_000
  ) {
    return 'b2b';
  }
  const totalQty = order.items.reduce((sum, i) => sum + (Number(i.quantity) || 0), 0);
  if (
    totalQty >= 2 ||
    haystack.includes('duo') ||
    haystack.includes('pair') ||
    haystack.includes('trio') ||
    haystack.includes('set') ||
    haystack.includes('cluster') ||
    haystack.includes('diptych') ||
    haystack.includes('makeover') ||
    haystack.includes('6-pack')
  ) {
    return 'set';
  }
  return 'individual';
}

export function inferOrderMoment(order: Order): OrderMoment {
  const haystack = `${order.notes ?? ''} ${order.items.map((i) => i.label).join(' ')}`.toLowerCase();
  if (haystack.includes('grad')) return 'graduation';
  if (
    haystack.includes('valentin') ||
    haystack.includes("couple's pair") ||
    haystack.includes('couples pair')
  ) {
    return 'valentine';
  }
  return 'none';
}

export function mapAppOrderToLedgerOrder(order: Order, meta?: OrderLedgerMeta): FoliarOrder {
  const status: OrderStatus = meta?.cancelled
    ? 'cancelled'
    : order.fulfillmentStatus === 'Delivered'
    ? 'delivered'
    : 'pending';

  const hasOrderCosts = order.pieceCosts && Object.keys(order.pieceCosts).length > 0;
  const paymentsSum = order.payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const depositPaidUgx =
    typeof order.depositPaidUgx === 'number' && Number.isFinite(order.depositPaidUgx)
      ? Math.max(order.depositPaidUgx, paymentsSum)
      : paymentsSum;

  return {
    id: order.id,
    orderNumber: order.orderNumber,
    customerName: order.customerName || 'Walk-in / WA Client',
    sizeLabel: deriveOrderSizeLabel(order),
    amountUgx: Number(order.total || 0),
    status,
    channel: meta?.channel ?? inferOrderChannel(order),
    moment: meta?.moment ?? inferOrderMoment(order),
    hasPhotoReview:
      typeof order.hasPhotoReview === 'boolean'
        ? order.hasPhotoReview
        : Boolean(meta?.hasPhotoReview),
    pieceCosts: hasOrderCosts ? order.pieceCosts : meta?.pieceCosts,
    createdAt: order.createdAt ? order.createdAt.slice(0, 10) : undefined,
    deliveredAt: order.deliveredAt || meta?.deliveredAt,
    depositPaidUgx,
    phone: order.customerPhone || undefined,
    location: order.customerLocation || undefined,
    finish: order.finish || 'frame',
    stage: order.stage,
  };
}

export function mapAppExpenseToLedgerExpense(expense: Expense): FoliarExpense {
  return {
    id: expense.id,
    amountUgx: Number(expense.amount || 0),
    category: mapAppCategoryToOverhead(expense.category),
    note: expense.description,
    date: expense.date,
  };
}

export function computePlanRollup(
  orders: FoliarOrder[] = [],
  overheadExpenses: FoliarExpense[] = [],
  manualOffsets: Partial<Record<PlanOffsetKey, number>> = {}
): PlanRollup {
  const activeOrders = orders.filter((o) => o.status !== 'cancelled');
  const pendingOrders = activeOrders.filter((o) => o.status === 'pending');
  const deliveredOrders = activeOrders.filter((o) => o.status === 'delivered');

  const deliveredRevenueBase = deliveredOrders.reduce((s, o) => s + Number(o.amountUgx || 0), 0);
  const revenueUgx = Math.max(0, deliveredRevenueBase + Number(manualOffsets.revenueUgx || 0));

  const pipelineUgx = pendingOrders.reduce((s, o) => s + Number(o.amountUgx || 0), 0);
  const pipelineEstProfitUgx = pendingOrders.reduce(
    (s, o) => s + (Number(o.amountUgx || 0) - sumPieceCosts(o.pieceCosts)),
    0
  );

  const deliveredFeed: DeliveredOrderSummary[] = deliveredOrders
    .map((o) => {
      const costs = normalizePieceCosts(o.pieceCosts);
      const pieceCostUgx = sumPieceCosts(costs);
      const saleUgx = Number(o.amountUgx || 0);
      const profitUgx = saleUgx - pieceCostUgx;
      const marginPct = saleUgx > 0 ? Number(((profitUgx / saleUgx) * 100).toFixed(1)) : 0;

      return {
        id: o.id,
        orderNumber: o.orderNumber,
        customerName: o.customerName || 'Walk-in / WA Client',
        sizeLabel: o.sizeLabel || 'Custom Canvas',
        channel: o.channel || 'individual',
        moment: o.moment || 'none',
        hasPhotoReview: Boolean(o.hasPhotoReview),
        deliveredAt: o.deliveredAt || o.createdAt || new Date().toISOString().slice(0, 10),
        saleUgx,
        pieceCostUgx,
        profitUgx,
        marginPct,
        costs,
      };
    })
    .sort((a, b) => b.deliveredAt.localeCompare(a.deliveredAt));

  const deliveredPieceCostsUgx = deliveredFeed.reduce((s, item) => s + item.pieceCostUgx, 0);
  const overheadExpensesUgx = Math.max(
    0,
    overheadExpenses.reduce((s, e) => s + Number(e.amountUgx || 0), 0) +
      Number(manualOffsets.overheadExpensesUgx || 0)
  );
  const totalExpensesUgx = deliveredPieceCostsUgx + overheadExpensesUgx;
  const realizedProfitUgx = revenueUgx - totalExpensesUgx;

  const marginPct =
    revenueUgx > 0 ? Number(((realizedProfitUgx / revenueUgx) * 100).toFixed(1)) : 0;

  const marginStatus: 'GREEN' | 'AMBER' | 'RED' =
    marginPct >= 45 ? 'GREEN' : marginPct >= 40 ? 'AMBER' : 'RED';

  return {
    revenueUgx,
    revenueMillions: Number((revenueUgx / 1_000_000).toFixed(2)),
    pipelineUgx,
    pipelineEstProfitUgx,
    ordersCount: Math.max(0, deliveredOrders.length + Number(manualOffsets.ordersCount || 0)),
    pendingOrdersCount: pendingOrders.length,
    setsCount: Math.max(
      0,
      deliveredOrders.filter((o) => o.channel === 'set').length +
        Number(manualOffsets.setsCount || 0)
    ),
    b2bDealsCount: Math.max(
      0,
      deliveredOrders.filter((o) => o.channel === 'b2b').length +
        Number(manualOffsets.b2bDealsCount || 0)
    ),
    graduationCount: Math.max(
      0,
      deliveredOrders.filter((o) => o.moment === 'graduation').length +
        Number(manualOffsets.graduationCount || 0)
    ),
    valentineCount: Math.max(
      0,
      deliveredOrders.filter((o) => o.moment === 'valentine').length +
        Number(manualOffsets.valentineCount || 0)
    ),
    reviewsCount: Math.max(
      0,
      deliveredOrders.filter((o) => o.hasPhotoReview).length +
        Number(manualOffsets.reviewsCount || 0)
    ),
    deliveredPieceCostsUgx,
    overheadExpensesUgx,
    totalExpensesUgx,
    realizedProfitUgx,
    marginPct,
    marginStatus,
    deliveredFeed,
  };
}
