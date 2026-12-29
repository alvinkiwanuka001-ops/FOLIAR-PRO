import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { Expense, Order, OrderItem, PaymentEntry } from '../types/foliar';

const app = initializeApp(firebaseConfig);

// Enable offline persistent cache so the app stays usable on mobile with spotty connections
export const db = (() => {
  try {
    return initializeFirestore(
      app,
      {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
})();

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionChecked = false;
export async function testConnection(): Promise<void> {
  if (connectionChecked) return;
  connectionChecked = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

// Defensive ID and payload sanitization matching firebase-blueprint.json verbatim
const ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;

export function sanitizeId(raw: string, fallbackPrefix: string): string {
  const cleaned = (raw || '').replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 128);
  if (cleaned && ID_PATTERN.test(cleaned)) return cleaned;
  return `${fallbackPrefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function clampString(value: unknown, max: number): string {
  return String(value ?? '').slice(0, max);
}

function clampNumber(value: unknown, max = 1_000_000_000): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(max, Math.round(n));
}

export function sanitizeItems(items: OrderItem[]): OrderItem[] {
  return items.slice(0, 30).map((item) => {
    const base: OrderItem = {
      id: sanitizeId(item.id, 'itm'),
      label: clampString(item.label, 100) || 'Custom frame',
      widthCm: clampNumber(item.widthCm, 10000),
      heightCm: clampNumber(item.heightCm, 10000),
      orientation:
        item.orientation === 'Landscape' || item.orientation === 'Square'
          ? item.orientation
          : 'Portrait',
      category: item.category || 'Custom',
      unitPrice: clampNumber(item.unitPrice, 1_000_000_000),
      quantity: Math.max(1, clampNumber(item.quantity, 10_000)),
      isCustom: Boolean(item.isCustom),
    };
    if (item.catalogId) {
      base.catalogId = clampString(item.catalogId, 80);
    }
    if (item.artworkNote && item.artworkNote.trim()) {
      base.artworkNote = clampString(item.artworkNote.trim(), 240);
    }
    return base;
  });
}

export function sanitizePayments(payments: PaymentEntry[]): PaymentEntry[] {
  const validMethods = ['MTN MoMo', 'Airtel Money', 'Cash', 'Bank Transfer'] as const;
  return payments.slice(0, 30).map((p) => {
    const entry: PaymentEntry = {
      id: sanitizeId(p.id, 'pay'),
      amount: clampNumber(p.amount, 1_000_000_000),
      method: validMethods.includes(p.method) ? p.method : 'MTN MoMo',
      date: clampString(p.date, 40) || new Date().toISOString().slice(0, 10),
    };
    if (p.note && p.note.trim()) {
      entry.note = clampString(p.note.trim(), 200);
    }
    return entry;
  });
}

export function sanitizePieceCosts(costs?: Partial<{ canvas: number; frame: number; nails: number; delivery: number; other: number }>) {
  return {
    canvas: clampNumber(costs?.canvas ?? 0, 100_000_000),
    frame: clampNumber(costs?.frame ?? 0, 100_000_000),
    nails: clampNumber(costs?.nails ?? 0, 100_000_000),
    delivery: clampNumber(costs?.delivery ?? 0, 100_000_000),
    other: clampNumber(costs?.other ?? 0, 100_000_000),
  };
}

export function toFirestoreOrderFields(order: Order, ownerId: string) {
  const deliveryModes = ['kampala', 'pickup', 'upcountry'] as const;
  const statuses = ['Pending', 'In Production', 'Ready', 'Delivered'] as const;
  const stages = ['mockup', 'printing', 'framing', 'out_for_delivery', 'delivered'] as const;
  const finishes = ['frame', 'gallery', 'rolled'] as const;
  const payments = sanitizePayments(order.payments);
  const paymentsSum = payments.reduce((sum, p) => sum + p.amount, 0);
  const explicitDeposit =
    typeof order.depositPaidUgx === 'number' && Number.isFinite(order.depositPaidUgx)
      ? clampNumber(order.depositPaidUgx, 1_000_000_000)
      : paymentsSum;

  return {
    id: sanitizeId(order.id, 'ord'),
    ownerId,
    orderNumber: clampString(order.orderNumber, 40) || 'FLR-000',
    createdAt: clampString(order.createdAt, 40) || new Date().toISOString(),
    customerName: clampString(order.customerName.trim(), 140) || 'Client',
    customerPhone: clampString(order.customerPhone.trim(), 40),
    customerLocation: clampString(order.customerLocation.trim(), 180),
    items: sanitizeItems(order.items),
    subtotal: clampNumber(order.subtotal, 1_000_000_000),
    discount: clampNumber(order.discount, 1_000_000_000),
    deliveryMode: deliveryModes.includes(order.deliveryMode) ? order.deliveryMode : 'kampala',
    deliveryFee: clampNumber(order.deliveryFee, 100_000_000),
    freeDeliveryApplied: Boolean(order.freeDeliveryApplied),
    total: clampNumber(order.total, 1_000_000_000),
    payments,
    fulfillmentStatus: statuses.includes(order.fulfillmentStatus)
      ? order.fulfillmentStatus
      : 'Pending',
    notes: clampString(order.notes?.trim() ?? '', 1000),
    dueDate: clampString(order.dueDate?.trim() ?? '', 20),
    pieceCosts: sanitizePieceCosts(order.pieceCosts),
    deliveredAt: clampString(order.deliveredAt?.trim() ?? '', 40),
    depositPaidUgx: Math.max(explicitDeposit, paymentsSum),
    hasPhotoReview: Boolean(order.hasPhotoReview),
    stage: order.stage && stages.includes(order.stage)
      ? order.stage
      : order.fulfillmentStatus === 'Delivered'
      ? 'delivered'
      : order.fulfillmentStatus === 'Ready'
      ? 'out_for_delivery'
      : order.fulfillmentStatus === 'In Production'
      ? 'framing'
      : 'mockup',
    finish: order.finish && finishes.includes(order.finish) ? order.finish : 'frame',
  };
}

export function toFirestoreExpenseFields(expense: Expense, ownerId: string) {
  const categories = [
    'Wood & Frames',
    'Canvas & Ink',
    'Delivery / Boda',
    'Packaging & Hardware',
    'Marketing',
    'Rent & Utilities',
    'Other',
  ] as const;
  const methods = ['MTN MoMo', 'Airtel Money', 'Cash', 'Bank Transfer'] as const;
  return {
    id: sanitizeId(expense.id, 'exp'),
    ownerId,
    date: clampString(expense.date, 40) || new Date().toISOString().slice(0, 10),
    category: categories.includes(expense.category) ? expense.category : 'Other',
    description: clampString(expense.description.trim(), 240) || 'Expense',
    amount: clampNumber(expense.amount, 1_000_000_000),
    method: methods.includes(expense.method) ? expense.method : 'MTN MoMo',
    vendor: clampString(expense.vendor?.trim() ?? '', 140),
  };
}

function clampSignedNumber(value: unknown, min: number, max: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(min, Math.min(max, Math.round(n * 10) / 10));
}

export interface B2BLeadPayload {
  id: string;
  name: string;
  venueType: 'cafe' | 'salon' | 'airbnb' | 'office';
  contact: string;
  dealValueUgx: number;
  stage: 'pitched' | 'mockup' | 'proposal' | 'closed';
  note?: string;
  convertedOrderId?: string;
}

export function toFirestoreB2BLeadFields(lead: B2BLeadPayload, ownerId: string) {
  const venues = ['cafe', 'salon', 'airbnb', 'office'] as const;
  const stages = ['pitched', 'mockup', 'proposal', 'closed'] as const;
  const base: {
    id: string;
    ownerId: string;
    name: string;
    venueType: 'cafe' | 'salon' | 'airbnb' | 'office';
    contact: string;
    dealValueUgx: number;
    stage: 'pitched' | 'mockup' | 'proposal' | 'closed';
    note: string;
    convertedOrderId?: string;
  } = {
    id: sanitizeId(lead.id, 'lead'),
    ownerId,
    name: clampString(lead.name.trim(), 140) || 'Lead',
    venueType: venues.includes(lead.venueType) ? lead.venueType : 'cafe',
    contact: clampString(lead.contact?.trim() ?? '', 140),
    dealValueUgx: clampNumber(lead.dealValueUgx, 1_000_000_000),
    stage: stages.includes(lead.stage) ? lead.stage : 'pitched',
    note: clampString(lead.note?.trim() ?? '', 500),
  };
  if (lead.convertedOrderId && lead.convertedOrderId.trim()) {
    base.convertedOrderId = clampString(lead.convertedOrderId.trim(), 128);
  }
  return base;
}

export interface FridaySnapshotPayload {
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

export function toFirestoreFridaySnapshotFields(snap: FridaySnapshotPayload, ownerId: string) {
  return {
    id: sanitizeId(snap.id, 'snap'),
    ownerId,
    date: clampString(snap.date, 40) || new Date().toISOString().slice(0, 10),
    revenueUgx: clampNumber(snap.revenueUgx, 10_000_000_000),
    outflowsUgx: clampNumber(snap.outflowsUgx, 10_000_000_000),
    netMoneyUgx: clampSignedNumber(snap.netMoneyUgx, -10_000_000_000, 10_000_000_000),
    marginPct: clampSignedNumber(snap.marginPct, -1000, 1000),
    deliveredOrders: clampNumber(snap.deliveredOrders, 100_000),
    setsCount: clampNumber(snap.setsCount ?? 0, 100_000),
    b2bDeals: clampNumber(snap.b2bDeals, 100_000),
    topSize: clampString(snap.topSize ?? '—', 120),
    videosPosted: clampNumber(snap.videosPosted, 100_000),
    note: clampString(snap.note?.trim() ?? '', 600),
  };
}

export interface PlannerStatePayload {
  manualOffsets: Record<string, number>;
  extraManualValues: Record<string, number>;
  orderMeta: Record<string, unknown>;
  doneWeeks: Record<string, boolean>;
  weekNotes: Record<string, string>;
  shiftHandoverNote: string;
  shiftHandoverUpdatedAt: string;
}

function clampObjectKeys<T>(obj: Record<string, T> | undefined, maxKeys: number): Record<string, T> {
  if (!obj || typeof obj !== 'object') return {};
  const entries = Object.entries(obj).slice(0, maxKeys);
  return Object.fromEntries(entries) as Record<string, T>;
}

export function toFirestorePlannerStateFields(state: Partial<PlannerStatePayload>, ownerId: string) {
  return {
    ownerId,
    manualOffsets: clampObjectKeys(state.manualOffsets, 30),
    extraManualValues: clampObjectKeys(state.extraManualValues, 30),
    orderMeta: clampObjectKeys(state.orderMeta, 500),
    doneWeeks: clampObjectKeys(state.doneWeeks, 40),
    weekNotes: clampObjectKeys(state.weekNotes, 40),
    shiftHandoverNote: clampString(state.shiftHandoverNote ?? '', 1000),
    shiftHandoverUpdatedAt: clampString(state.shiftHandoverUpdatedAt ?? '', 40),
  };
}

