import { FulfillmentStatus, Order } from '../types/foliar';
import {
  deriveOrderSizeLabel,
  FoliarOrder,
  mapAppOrderToLedgerOrder,
  OrderLedgerMeta,
} from './foliarLedgerSync';
import { formatDisplayLocation } from './format';

// --- 1 & 2: Production Stages + WhatsApp Generators ---
export type ProductionStage =
  | 'mockup'
  | 'printing'
  | 'framing'
  | 'out_for_delivery'
  | 'delivered';

export type FrameFinish = 'frame' | 'gallery' | 'rolled';

export const PRODUCTION_STAGES: { key: ProductionStage; label: string }[] = [
  { key: 'mockup', label: 'Mockup' },
  { key: 'printing', label: 'Printing' },
  { key: 'framing', label: 'Framing' },
  { key: 'out_for_delivery', label: 'Out for Delivery' },
  { key: 'delivered', label: 'Delivered' },
];

export interface ExtendedOrder extends FoliarOrder {
  phone?: string;
  location?: string;
  finish?: FrameFinish;
  depositPaidUgx?: number;
  stage?: ProductionStage;
}

export function mapFulfillmentStatusToStage(
  status: FulfillmentStatus,
  explicitStage?: ProductionStage
): ProductionStage {
  if (status === 'Delivered') return 'delivered';
  if (explicitStage && explicitStage !== 'delivered') return explicitStage;
  switch (status) {
    case 'Ready':
      return 'out_for_delivery';
    case 'In Production':
      return 'framing';
    case 'Pending':
    default:
      return 'mockup';
  }
}

export function mapStageToFulfillmentStatus(stage: ProductionStage): FulfillmentStatus {
  switch (stage) {
    case 'delivered':
      return 'Delivered';
    case 'out_for_delivery':
      return 'Ready';
    case 'printing':
    case 'framing':
      return 'In Production';
    case 'mockup':
    default:
      return 'Pending';
  }
}

export function toExtendedOrder(order: Order, meta?: OrderLedgerMeta): ExtendedOrder {
  const base = mapAppOrderToLedgerOrder(order, meta);
  const stage = mapFulfillmentStatusToStage(order.fulfillmentStatus, order.stage);
  return {
    ...base,
    phone: order.customerPhone || '',
    location: order.customerLocation || '',
    finish: order.finish || 'frame',
    stage,
  };
}

export function buildWhatsAppApprovalMessage(order: ExtendedOrder): string {
  const total = Math.max(0, Number(order.amountUgx || 0));
  const deposit = Math.max(0, Number(order.depositPaidUgx || 0));
  const balance = Math.max(0, total - deposit);
  const ref = order.orderNumber || order.id;

  return [
    `*FOLIAR ORDER CONFIRMATION — ${ref}*`,
    `Hi ${order.customerName || 'there'},`,
    `• Size: ${order.sizeLabel || 'Custom Canvas'} (${order.finish || 'frame'})`,
    `• Total: UGX ${total.toLocaleString('en-UG')}`,
    `• Deposit paid: UGX ${deposit.toLocaleString('en-UG')}`,
    `• Balance on delivery: UGX ${balance.toLocaleString('en-UG')}`,
    `• Delivery area: ${formatDisplayLocation(order.location)}`,
    ``,
    `Reply *YES* to approve this mockup & start framing.`,
  ].join('\n');
}

export function buildRiderHandoverMessage(order: ExtendedOrder): string {
  const total = Math.max(0, Number(order.amountUgx || 0));
  const deposit = Math.max(0, Number(order.depositPaidUgx || 0));
  const balance = Math.max(0, total - deposit);
  const ref = order.orderNumber || order.id;

  return [
    `*RIDER HANDOVER — ${ref}*`,
    `Client: ${order.customerName || 'Client'} (${order.phone || 'No phone'})`,
    `Piece: ${order.sizeLabel || 'Custom Canvas'}`,
    `Location: ${formatDisplayLocation(order.location)}`,
    `Collect on delivery: UGX ${balance.toLocaleString('en-UG')}`,
    `Reminder: Request 1 wall photo if client is happy.`,
  ].join('\n');
}

// --- 3: Derived Customer CRM ---
export interface CustomerRecord {
  key: string;
  name: string;
  phone: string;
  ordersCount: number;
  deliveredCount: number;
  totalSpentUgx: number;
  lastOrderDate: string;
  hasReview: boolean;
}

export function deriveCustomerCrm(orders: ExtendedOrder[]): CustomerRecord[] {
  const map = new Map<string, CustomerRecord>();

  for (const o of orders) {
    if (o.status === 'cancelled') continue;
    const rawKey = (o.phone || o.customerName || o.id).trim().toLowerCase();
    const existing = map.get(rawKey) || {
      key: rawKey,
      name: o.customerName || 'Client',
      phone: o.phone || '',
      ordersCount: 0,
      deliveredCount: 0,
      totalSpentUgx: 0,
      lastOrderDate: o.deliveredAt || o.createdAt || '',
      hasReview: false,
    };

    existing.ordersCount += 1;
    if (o.status === 'delivered') {
      existing.deliveredCount += 1;
      existing.totalSpentUgx += Number(o.amountUgx || 0);
    }
    if (o.hasPhotoReview) existing.hasReview = true;

    const d = o.deliveredAt || o.createdAt || '';
    if (d && d > existing.lastOrderDate) existing.lastOrderDate = d;
    if (!existing.phone && o.phone) existing.phone = o.phone;

    map.set(rawKey, existing);
  }

  return Array.from(map.values()).sort((a, b) => b.totalSpentUgx - a.totalSpentUgx);
}

export function buildFollowUpMessage(
  customerName: string,
  occasion: 'general' | 'valentine' | 'graduation' = 'general'
): string {
  const first = customerName.trim() || 'there';
  if (occasion === 'valentine') {
    return `Hi ${first}, thank you for choosing Foliar! Valentine's pre-orders are now open—our Couple's Pair & Gift Duo come wood-framed with free mockups. Reply *VALENTINE* to preview your photos!`;
  }
  if (occasion === 'graduation') {
    return `Hi ${first}, thank you for choosing Foliar! Celebrating a graduate this month? Reply *GRAD* with their photo and we'll send a free framed canvas mockup within 24 hours.`;
  }
  return `Hi ${first}, thank you for choosing Foliar! If you're planning a gift or room refresh this month, reply for a free mockup.`;
}

// --- 4: B2B & Foliar Corners Mini-Pipeline ---
export type LeadStage = 'pitched' | 'mockup' | 'proposal' | 'closed';

export interface B2BLead {
  id: string;
  name: string;
  venueType: 'cafe' | 'salon' | 'airbnb' | 'office';
  contact: string;
  dealValueUgx: number;
  stage: LeadStage;
  note?: string;
  convertedOrderId?: string;
}

// --- 5: Friday Review Snapshot ---
export interface FridaySnapshot {
  id: string;
  date: string;
  revenueUgx: number;
  outflowsUgx: number;
  netMoneyUgx: number;
  marginPct: number;
  deliveredOrders: number;
  setsCount: number;
  b2bDeals: number;
  topSize: string;
  videosPosted: number;
  note: string;
}

export function deriveTopSize(orders: Order[]): string {
  const counts = new Map<string, number>();
  for (const o of orders) {
    if (o.fulfillmentStatus !== 'Delivered') continue;
    if (o.items.length > 0) {
      for (const item of o.items) {
        const key = item.label.trim();
        if (!key) continue;
        counts.set(key, (counts.get(key) ?? 0) + (Number(item.quantity) || 1));
      }
    } else {
      const fallback = deriveOrderSizeLabel(o);
      counts.set(fallback, (counts.get(fallback) ?? 0) + 1);
    }
  }
  let topLabel = '—';
  let topQty = 0;
  for (const [label, qty] of counts.entries()) {
    if (qty > topQty) {
      topQty = qty;
      topLabel = label;
    }
  }
  return topQty > 0 ? `${topLabel} (${topQty})` : '—';
}
