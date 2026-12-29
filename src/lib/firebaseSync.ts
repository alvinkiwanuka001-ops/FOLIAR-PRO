import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  OperationType,
  PlannerStatePayload,
  sanitizeId,
  sanitizePayments,
  sanitizePieceCosts,
  toFirestoreB2BLeadFields,
  toFirestoreExpenseFields,
  toFirestoreFridaySnapshotFields,
  toFirestoreOrderFields,
  toFirestorePlannerStateFields,
} from './firebase';
import { Expense, FulfillmentStatus, Order, PaymentEntry, PieceCosts } from '../types/foliar';
import { B2BLead, FridaySnapshot, ProductionStage } from '../utils/foliarOpsSuite';

// LocalStorage fallback keys (exact existing app keys)
export const LS_KEYS = {
  orders: 'foliar_orders_v1',
  expenses: 'foliar_expenses_v1',
  leads: 'foliar_b2b_leads_v1',
  snapshots: 'foliar_friday_snapshots_v1',
  ledger: 'foliar_ledger_v1',
  swissPlan: 'foliar_swiss_jan2027_v1',
  shiftHandover: 'foliar_shift_handover_v1',
} as const;

export const PLANNER_STATE_DOC_ID = 'current';

function mirrorToLocalStorage(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function readLocalJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export interface FoliarCloudListeners {
  onOrders: (orders: Order[]) => void;
  onOverheadExpenses: (expenses: Expense[]) => void;
  onB2BLeads: (leads: B2BLead[]) => void;
  onFridaySnapshots: (snapshots: FridaySnapshot[]) => void;
  onPlannerState: (state: PlannerStatePayload | null) => void;
  onReady?: () => void;
}

/**
 * Attaches bounded real-time Firestore listeners for all 5 collections:
 *   - users/{uid}/orders
 *   - users/{uid}/overheadExpenses (merged with legacy users/{uid}/expenses if present)
 *   - users/{uid}/b2bLeads
 *   - users/{uid}/fridaySnapshots
 *   - users/{uid}/plannerState/current
 *
 * Returns a cleanup unsubscribe function.
 */
export function subscribeFoliarCollections(uid: string, handlers: FoliarCloudListeners): () => void {
  let gotOrders = false;
  let gotOverhead = false;
  let gotLeads = false;
  let gotSnaps = false;
  let gotPlanner = false;

  let overheadList: Expense[] = [];
  let legacyList: Expense[] = [];

  const checkReady = () => {
    if (gotOrders && gotOverhead && gotLeads && gotSnaps && gotPlanner) {
      handlers.onReady?.();
    }
  };

  const emitMergedExpenses = () => {
    const merged = new Map<string, Expense>();
    for (const e of legacyList) merged.set(e.id, e);
    for (const e of overheadList) merged.set(e.id, e);
    const sorted = Array.from(merged.values()).sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
    mirrorToLocalStorage(LS_KEYS.expenses, sorted);
    handlers.onOverheadExpenses(sorted);
  };

  // 1. orders
  const ordersPath = `users/${uid}/orders`;
  const unsubOrders = onSnapshot(
    query(collection(db, 'users', uid, 'orders'), where('ownerId', '==', uid), limit(500)),
    (snapshot) => {
      const list: Order[] = snapshot.docs.map((d) => {
        const raw = d.data() as Partial<Order>;
        return {
          id: raw.id || d.id,
          orderNumber: raw.orderNumber || 'FLR-000',
          createdAt: raw.createdAt || new Date().toISOString(),
          customerName: raw.customerName || 'Client',
          customerPhone: raw.customerPhone || '',
          customerLocation: raw.customerLocation || '',
          items: Array.isArray(raw.items) ? raw.items : [],
          subtotal: Number(raw.subtotal) || 0,
          discount: Number(raw.discount) || 0,
          deliveryMode: raw.deliveryMode || 'kampala',
          deliveryFee: Number(raw.deliveryFee) || 0,
          freeDeliveryApplied: Boolean(raw.freeDeliveryApplied),
          total: Number(raw.total) || 0,
          payments: Array.isArray(raw.payments) ? raw.payments : [],
          fulfillmentStatus: raw.fulfillmentStatus || 'Pending',
          notes: raw.notes || undefined,
          dueDate: raw.dueDate || undefined,
          pieceCosts: raw.pieceCosts && typeof raw.pieceCosts === 'object' ? raw.pieceCosts : undefined,
          deliveredAt: raw.deliveredAt ? raw.deliveredAt : undefined,
          depositPaidUgx:
            typeof raw.depositPaidUgx === 'number' ? raw.depositPaidUgx : undefined,
          hasPhotoReview:
            typeof raw.hasPhotoReview === 'boolean' ? raw.hasPhotoReview : undefined,
          stage: raw.stage,
          finish: raw.finish,
        };
      });
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      handlers.onOrders(list);
      gotOrders = true;
      checkReady();
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, ordersPath);
    }
  );

  // 2a. overheadExpenses (primary)
  const overheadPath = `users/${uid}/overheadExpenses`;
  const unsubOverhead = onSnapshot(
    query(
      collection(db, 'users', uid, 'overheadExpenses'),
      where('ownerId', '==', uid),
      limit(500)
    ),
    (snapshot) => {
      overheadList = snapshot.docs.map((d) => {
        const raw = d.data() as Partial<Expense>;
        return {
          id: raw.id || d.id,
          date: raw.date || new Date().toISOString().slice(0, 10),
          category: raw.category || 'Other',
          description: raw.description || 'Expense',
          amount: Number(raw.amount) || 0,
          method: raw.method || 'MTN MoMo',
          vendor: raw.vendor || undefined,
        };
      });
      emitMergedExpenses();
      gotOverhead = true;
      checkReady();
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, overheadPath);
    }
  );

  // 2b. legacy expenses (read-only compatibility merge so earlier records stay visible)
  const legacyExpPath = `users/${uid}/expenses`;
  const unsubLegacy = onSnapshot(
    query(collection(db, 'users', uid, 'expenses'), where('ownerId', '==', uid), limit(500)),
    (snapshot) => {
      legacyList = snapshot.docs.map((d) => {
        const raw = d.data() as Partial<Expense>;
        return {
          id: raw.id || d.id,
          date: raw.date || new Date().toISOString().slice(0, 10),
          category: raw.category || 'Other',
          description: raw.description || 'Expense',
          amount: Number(raw.amount) || 0,
          method: raw.method || 'MTN MoMo',
          vendor: raw.vendor || undefined,
        };
      });
      emitMergedExpenses();
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, legacyExpPath);
    }
  );

  // 3. b2bLeads
  const leadsPath = `users/${uid}/b2bLeads`;
  const unsubLeads = onSnapshot(
    query(collection(db, 'users', uid, 'b2bLeads'), where('ownerId', '==', uid), limit(200)),
    (snapshot) => {
      const list: B2BLead[] = snapshot.docs.map((d) => {
        const raw = d.data() as Partial<B2BLead>;
        return {
          id: raw.id || d.id,
          name: raw.name || 'Lead',
          venueType: raw.venueType || 'cafe',
          contact: raw.contact || '',
          dealValueUgx: Number(raw.dealValueUgx) || 0,
          stage: raw.stage || 'pitched',
          note: raw.note || undefined,
          convertedOrderId: raw.convertedOrderId || undefined,
        };
      });
      mirrorToLocalStorage(LS_KEYS.leads, list);
      handlers.onB2BLeads(list);
      gotLeads = true;
      checkReady();
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, leadsPath);
    }
  );

  // 4. fridaySnapshots
  const snapsPath = `users/${uid}/fridaySnapshots`;
  const unsubSnaps = onSnapshot(
    query(
      collection(db, 'users', uid, 'fridaySnapshots'),
      where('ownerId', '==', uid),
      limit(200)
    ),
    (snapshot) => {
      const list: FridaySnapshot[] = snapshot.docs.map((d) => {
        const raw = d.data() as Partial<FridaySnapshot>;
        return {
          id: raw.id || d.id,
          date: raw.date || new Date().toISOString().slice(0, 10),
          revenueUgx: Number(raw.revenueUgx) || 0,
          outflowsUgx: Number(raw.outflowsUgx) || 0,
          netMoneyUgx: Number(raw.netMoneyUgx) || 0,
          marginPct: Number(raw.marginPct) || 0,
          deliveredOrders: Number(raw.deliveredOrders) || 0,
          setsCount: Number(raw.setsCount) || 0,
          b2bDeals: Number(raw.b2bDeals) || 0,
          topSize: raw.topSize || '—',
          videosPosted: Number(raw.videosPosted) || 0,
          note: raw.note || '',
        };
      });
      list.sort((a, b) => b.date.localeCompare(a.date));
      mirrorToLocalStorage(LS_KEYS.snapshots, list);
      handlers.onFridaySnapshots(list);
      gotSnaps = true;
      checkReady();
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, snapsPath);
    }
  );

  // 5. plannerState (singleton doc: current)
  const plannerPath = `users/${uid}/plannerState/${PLANNER_STATE_DOC_ID}`;
  const unsubPlanner = onSnapshot(
    doc(db, 'users', uid, 'plannerState', PLANNER_STATE_DOC_ID),
    (snap) => {
      if (!snap.exists()) {
        handlers.onPlannerState(null);
      } else {
        const raw = snap.data() as Partial<PlannerStatePayload>;
        const state: PlannerStatePayload = {
          manualOffsets:
            raw.manualOffsets && typeof raw.manualOffsets === 'object' ? raw.manualOffsets : {},
          extraManualValues:
            raw.extraManualValues && typeof raw.extraManualValues === 'object'
              ? raw.extraManualValues
              : {},
          orderMeta: raw.orderMeta && typeof raw.orderMeta === 'object' ? raw.orderMeta : {},
          doneWeeks: raw.doneWeeks && typeof raw.doneWeeks === 'object' ? raw.doneWeeks : {},
          weekNotes: raw.weekNotes && typeof raw.weekNotes === 'object' ? raw.weekNotes : {},
          shiftHandoverNote: typeof raw.shiftHandoverNote === 'string' ? raw.shiftHandoverNote : '',
          shiftHandoverUpdatedAt:
            typeof raw.shiftHandoverUpdatedAt === 'string' ? raw.shiftHandoverUpdatedAt : '',
        };
        mirrorToLocalStorage(LS_KEYS.swissPlan, {
          doneWeeks: state.doneWeeks,
          weekNotes: state.weekNotes,
        });
        mirrorToLocalStorage(LS_KEYS.shiftHandover, {
          note: state.shiftHandoverNote,
          updatedAt: state.shiftHandoverUpdatedAt,
        });
        handlers.onPlannerState(state);
      }
      gotPlanner = true;
      checkReady();
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, plannerPath);
    }
  );

  return () => {
    unsubOrders();
    unsubOverhead();
    unsubLegacy();
    unsubLeads();
    unsubSnaps();
    unsubPlanner();
  };
}

// ---- Write helpers for each collection ----

export async function syncUpsertOrder(uid: string, order: Order, isEdit: boolean): Promise<void> {
  const safeId = sanitizeId(order.id, 'ord');
  const path = `users/${uid}/orders/${safeId}`;
  const fields = toFirestoreOrderFields({ ...order, id: safeId }, uid);
  const ref = doc(db, 'users', uid, 'orders', safeId);
  try {
    if (isEdit) {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          orderNumber: fields.orderNumber,
          createdAt: fields.createdAt,
          customerName: fields.customerName,
          customerPhone: fields.customerPhone,
          customerLocation: fields.customerLocation,
          items: fields.items,
          subtotal: fields.subtotal,
          discount: fields.discount,
          deliveryMode: fields.deliveryMode,
          deliveryFee: fields.deliveryFee,
          freeDeliveryApplied: fields.freeDeliveryApplied,
          total: fields.total,
          payments: fields.payments,
          fulfillmentStatus: fields.fulfillmentStatus,
          notes: fields.notes,
          dueDate: fields.dueDate,
          pieceCosts: fields.pieceCosts,
          deliveredAt: fields.deliveredAt,
          depositPaidUgx: fields.depositPaidUgx,
          hasPhotoReview: fields.hasPhotoReview,
          stage: fields.stage,
          finish: fields.finish,
          serverUpdatedAt: serverTimestamp(),
        });
        return;
      }
    }
    await setDoc(ref, {
      ...fields,
      serverCreatedAt: serverTimestamp(),
      serverUpdatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function syncUpdateOrderStage(
  uid: string,
  orderId: string,
  fulfillmentStatus: FulfillmentStatus,
  stage: ProductionStage,
  deliveredAt?: string
): Promise<void> {
  const safeId = sanitizeId(orderId, 'ord');
  const path = `users/${uid}/orders/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'orders', safeId), {
      fulfillmentStatus,
      stage,
      deliveredAt: deliveredAt ?? '',
      serverUpdatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function syncUpdateOrderPieceCosts(
  uid: string,
  orderId: string,
  pieceCosts: PieceCosts
): Promise<void> {
  const safeId = sanitizeId(orderId, 'ord');
  const path = `users/${uid}/orders/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'orders', safeId), {
      pieceCosts: sanitizePieceCosts(pieceCosts),
      serverUpdatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function syncUpdateOrderPayments(
  uid: string,
  orderId: string,
  payments: PaymentEntry[]
): Promise<void> {
  const safeId = sanitizeId(orderId, 'ord');
  const path = `users/${uid}/orders/${safeId}`;
  const clean = sanitizePayments(payments);
  const depositPaidUgx = clean.reduce((sum, p) => sum + p.amount, 0);
  try {
    await updateDoc(doc(db, 'users', uid, 'orders', safeId), {
      payments: clean,
      depositPaidUgx,
      serverUpdatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function syncDeleteOrder(uid: string, orderId: string): Promise<void> {
  const safeId = sanitizeId(orderId, 'ord');
  const path = `users/${uid}/orders/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'orders', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function syncUpsertOverheadExpense(
  uid: string,
  expense: Expense,
  isEdit: boolean
): Promise<void> {
  const safeId = sanitizeId(expense.id, 'exp');
  const path = `users/${uid}/overheadExpenses/${safeId}`;
  const fields = toFirestoreExpenseFields({ ...expense, id: safeId }, uid);
  const ref = doc(db, 'users', uid, 'overheadExpenses', safeId);
  try {
    if (isEdit) {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          date: fields.date,
          category: fields.category,
          description: fields.description,
          amount: fields.amount,
          method: fields.method,
          vendor: fields.vendor,
          serverUpdatedAt: serverTimestamp(),
        });
        return;
      }
    }
    await setDoc(ref, {
      ...fields,
      serverCreatedAt: serverTimestamp(),
      serverUpdatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function syncDeleteOverheadExpense(uid: string, expenseId: string): Promise<void> {
  const safeId = sanitizeId(expenseId, 'exp');
  const path = `users/${uid}/overheadExpenses/${safeId}`;
  try {
    const overheadRef = doc(db, 'users', uid, 'overheadExpenses', safeId);
    const overheadSnap = await getDoc(overheadRef);
    if (overheadSnap.exists()) {
      await deleteDoc(overheadRef);
    }
    const legacyRef = doc(db, 'users', uid, 'expenses', safeId);
    const legacySnap = await getDoc(legacyRef);
    if (legacySnap.exists()) {
      await deleteDoc(legacyRef);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function syncUpsertB2BLead(uid: string, lead: B2BLead): Promise<void> {
  const safeId = sanitizeId(lead.id, 'lead');
  const path = `users/${uid}/b2bLeads/${safeId}`;
  const fields = toFirestoreB2BLeadFields({ ...lead, id: safeId }, uid);
  const ref = doc(db, 'users', uid, 'b2bLeads', safeId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const updatePayload: Record<string, unknown> = {
        name: fields.name,
        venueType: fields.venueType,
        contact: fields.contact,
        dealValueUgx: fields.dealValueUgx,
        stage: fields.stage,
        note: fields.note,
        serverUpdatedAt: serverTimestamp(),
      };
      if (fields.convertedOrderId) {
        updatePayload.convertedOrderId = fields.convertedOrderId;
      }
      await updateDoc(ref, updatePayload);
    } else {
      await setDoc(ref, {
        ...fields,
        serverCreatedAt: serverTimestamp(),
        serverUpdatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function syncDeleteB2BLead(uid: string, leadId: string): Promise<void> {
  const safeId = sanitizeId(leadId, 'lead');
  const path = `users/${uid}/b2bLeads/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'b2bLeads', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function syncSaveFridaySnapshot(
  uid: string,
  snapshot: FridaySnapshot
): Promise<void> {
  const safeId = sanitizeId(snapshot.id, 'snap');
  const path = `users/${uid}/fridaySnapshots/${safeId}`;
  const fields = toFirestoreFridaySnapshotFields({ ...snapshot, id: safeId }, uid);
  try {
    await setDoc(doc(db, 'users', uid, 'fridaySnapshots', safeId), {
      ...fields,
      serverCreatedAt: serverTimestamp(),
      serverUpdatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function syncDeleteFridaySnapshot(uid: string, snapshotId: string): Promise<void> {
  const safeId = sanitizeId(snapshotId, 'snap');
  const path = `users/${uid}/fridaySnapshots/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'fridaySnapshots', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function syncSavePlannerState(
  uid: string,
  partialState: Partial<PlannerStatePayload>
): Promise<void> {
  const path = `users/${uid}/plannerState/${PLANNER_STATE_DOC_ID}`;
  const ref = doc(db, 'users', uid, 'plannerState', PLANNER_STATE_DOC_ID);
  try {
    const snap = await getDoc(ref);
    const existingData = snap.exists() ? (snap.data() as Partial<PlannerStatePayload>) : {};
    const merged = toFirestorePlannerStateFields(
      {
        manualOffsets: partialState.manualOffsets ?? existingData.manualOffsets ?? {},
        extraManualValues:
          partialState.extraManualValues ?? existingData.extraManualValues ?? {},
        orderMeta: partialState.orderMeta ?? existingData.orderMeta ?? {},
        doneWeeks: partialState.doneWeeks ?? existingData.doneWeeks ?? {},
        weekNotes: partialState.weekNotes ?? existingData.weekNotes ?? {},
        shiftHandoverNote:
          partialState.shiftHandoverNote ?? existingData.shiftHandoverNote ?? '',
        shiftHandoverUpdatedAt:
          partialState.shiftHandoverUpdatedAt ?? existingData.shiftHandoverUpdatedAt ?? '',
      },
      uid
    );
    if (snap.exists()) {
      await updateDoc(ref, {
        manualOffsets: merged.manualOffsets,
        extraManualValues: merged.extraManualValues,
        orderMeta: merged.orderMeta,
        doneWeeks: merged.doneWeeks,
        weekNotes: merged.weekNotes,
        shiftHandoverNote: merged.shiftHandoverNote,
        shiftHandoverUpdatedAt: merged.shiftHandoverUpdatedAt,
        serverUpdatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...merged,
        serverCreatedAt: serverTimestamp(),
        serverUpdatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function syncBulkUpload(
  uid: string,
  ordersToPush: Order[],
  expensesToPush: Expense[],
  existingOrderIds: Set<string>,
  existingExpenseIds: Set<string>
): Promise<void> {
  const ops: Array<{ type: 'order' | 'expense'; data: Order | Expense }> = [
    ...ordersToPush.map((data) => ({ type: 'order' as const, data })),
    ...expensesToPush.map((data) => ({ type: 'expense' as const, data })),
  ];

  for (let i = 0; i < ops.length; i += 350) {
    const slice = ops.slice(i, i + 350);
    const batch = writeBatch(db);
    for (const op of slice) {
      if (op.type === 'order') {
        const ord = op.data as Order;
        const safeId = sanitizeId(ord.id, 'ord');
        const ref = doc(db, 'users', uid, 'orders', safeId);
        const fields = toFirestoreOrderFields({ ...ord, id: safeId }, uid);
        if (existingOrderIds.has(safeId)) {
          batch.update(ref, {
            orderNumber: fields.orderNumber,
            createdAt: fields.createdAt,
            customerName: fields.customerName,
            customerPhone: fields.customerPhone,
            customerLocation: fields.customerLocation,
            items: fields.items,
            subtotal: fields.subtotal,
            discount: fields.discount,
            deliveryMode: fields.deliveryMode,
            deliveryFee: fields.deliveryFee,
            freeDeliveryApplied: fields.freeDeliveryApplied,
            total: fields.total,
            payments: fields.payments,
            fulfillmentStatus: fields.fulfillmentStatus,
            notes: fields.notes,
            dueDate: fields.dueDate,
            pieceCosts: fields.pieceCosts,
            deliveredAt: fields.deliveredAt,
            depositPaidUgx: fields.depositPaidUgx,
            hasPhotoReview: fields.hasPhotoReview,
            stage: fields.stage,
            finish: fields.finish,
            serverUpdatedAt: serverTimestamp(),
          });
        } else {
          batch.set(ref, {
            ...fields,
            serverCreatedAt: serverTimestamp(),
            serverUpdatedAt: serverTimestamp(),
          });
        }
      } else {
        const exp = op.data as Expense;
        const safeId = sanitizeId(exp.id, 'exp');
        const ref = doc(db, 'users', uid, 'overheadExpenses', safeId);
        const fields = toFirestoreExpenseFields({ ...exp, id: safeId }, uid);
        if (existingExpenseIds.has(safeId)) {
          batch.update(ref, {
            date: fields.date,
            category: fields.category,
            description: fields.description,
            amount: fields.amount,
            method: fields.method,
            vendor: fields.vendor,
            serverUpdatedAt: serverTimestamp(),
          });
        } else {
          batch.set(ref, {
            ...fields,
            serverCreatedAt: serverTimestamp(),
            serverUpdatedAt: serverTimestamp(),
          });
        }
      }
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
    }
  }
}

export async function syncClearAll(
  uid: string,
  orderIds: string[],
  expenseIds: string[]
): Promise<void> {
  const existingExpenseRefs = [];
  for (const id of expenseIds) {
    const safeId = sanitizeId(id, 'exp');
    const ohRef = doc(db, 'users', uid, 'overheadExpenses', safeId);
    const ohSnap = await getDoc(ohRef);
    if (ohSnap.exists()) existingExpenseRefs.push(ohRef);
    const legRef = doc(db, 'users', uid, 'expenses', safeId);
    const legSnap = await getDoc(legRef);
    if (legSnap.exists()) existingExpenseRefs.push(legRef);
  }
  const targets = [
    ...orderIds.map((id) => doc(db, 'users', uid, 'orders', sanitizeId(id, 'ord'))),
    ...existingExpenseRefs,
  ];
  for (let i = 0; i < targets.length; i += 350) {
    const batch = writeBatch(db);
    for (const ref of targets.slice(i, i + 350)) {
      batch.delete(ref);
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
    }
  }
}
