import { useCallback, useEffect, useMemo, useState } from 'react';
import { Expense, Order } from '../types/foliar';
import {
  FoliarExpense,
  FoliarOrder,
  mapAppExpenseToLedgerExpense,
  mapAppOrderToLedgerOrder,
  mapOverheadCategoryToApp,
  OrderLedgerMeta,
  OverheadCategory,
  PlanOffsetKey,
} from '../utils/foliarLedgerSync';
import { useFoliarSummary } from './useFoliarSummary';
import { createId, todayDateInputValue } from '../utils/format';

export const FOLIAR_LEDGER_STORAGE_KEY = 'foliar_ledger_v1';

interface StoredLedgerMetadata {
  orderMeta: Record<string, OrderLedgerMeta>;
  manualOffsets: Partial<Record<PlanOffsetKey, number>>;
  extraManualValues: Record<string, number>; // e.g., videos
}

interface PersistedLedgerPayload extends StoredLedgerMetadata {
  orders: FoliarOrder[];
  expenses: FoliarExpense[];
  updatedAt: string;
}

function readStoredLedger(): StoredLedgerMetadata {
  if (typeof window === 'undefined') {
    return { orderMeta: {}, manualOffsets: {}, extraManualValues: {} };
  }
  try {
    const raw = window.localStorage.getItem(FOLIAR_LEDGER_STORAGE_KEY);
    if (!raw) return { orderMeta: {}, manualOffsets: {}, extraManualValues: {} };
    const parsed = JSON.parse(raw) as Partial<PersistedLedgerPayload>;
    return {
      orderMeta:
        parsed?.orderMeta && typeof parsed.orderMeta === 'object' ? parsed.orderMeta : {},
      manualOffsets:
        parsed?.manualOffsets && typeof parsed.manualOffsets === 'object'
          ? parsed.manualOffsets
          : {},
      extraManualValues:
        parsed?.extraManualValues && typeof parsed.extraManualValues === 'object'
          ? parsed.extraManualValues
          : {},
    };
  } catch {
    return { orderMeta: {}, manualOffsets: {}, extraManualValues: {} };
  }
}

interface UseFoliarLedgerOptions {
  orders: Order[];
  expenses: Expense[];
  onAddAppExpense?: (expense: Expense) => void;
  remoteMeta?: Partial<StoredLedgerMetadata> | null;
  onPersistMeta?: (meta: StoredLedgerMetadata) => void;
}

export function useFoliarLedger({
  orders,
  expenses,
  onAddAppExpense,
  remoteMeta,
  onPersistMeta,
}: UseFoliarLedgerOptions) {
  const [meta, setMeta] = useState<StoredLedgerMetadata>(() => readStoredLedger());
  const [localFallbackExpenses, setLocalFallbackExpenses] = useState<FoliarExpense[]>([]);

  useEffect(() => {
    if (!remoteMeta) return;
    setMeta((prev) => {
      const next: StoredLedgerMetadata = {
        orderMeta: remoteMeta.orderMeta ?? prev.orderMeta,
        manualOffsets: remoteMeta.manualOffsets ?? prev.manualOffsets,
        extraManualValues: remoteMeta.extraManualValues ?? prev.extraManualValues,
      };
      if (
        JSON.stringify(prev.orderMeta) === JSON.stringify(next.orderMeta) &&
        JSON.stringify(prev.manualOffsets) === JSON.stringify(next.manualOffsets) &&
        JSON.stringify(prev.extraManualValues) === JSON.stringify(next.extraManualValues)
      ) {
        return prev;
      }
      return next;
    });
  }, [remoteMeta]);

  const ledgerOrders = useMemo(
    () => orders.map((order) => mapAppOrderToLedgerOrder(order, meta.orderMeta[order.id])),
    [orders, meta.orderMeta]
  );

  const ledgerExpenses = useMemo(() => {
    const mapped = expenses.map(mapAppExpenseToLedgerExpense);
    return onAddAppExpense ? mapped : [...localFallbackExpenses, ...mapped];
  }, [expenses, localFallbackExpenses, onAddAppExpense]);

  const { rollup, ledger: moneySummary } = useFoliarSummary(
    ledgerOrders,
    ledgerExpenses,
    meta.manualOffsets
  );

  useEffect(() => {
    try {
      const payload: PersistedLedgerPayload = {
        orders: ledgerOrders,
        expenses: ledgerExpenses,
        orderMeta: meta.orderMeta,
        manualOffsets: meta.manualOffsets,
        extraManualValues: meta.extraManualValues,
        updatedAt: new Date().toISOString(),
      };
      window.localStorage.setItem(FOLIAR_LEDGER_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [ledgerOrders, ledgerExpenses, meta]);

  const updateOrderMeta = useCallback(
    (orderId: string, patch: Partial<OrderLedgerMeta>) => {
      setMeta((prev) => {
        const next: StoredLedgerMetadata = {
          ...prev,
          orderMeta: {
            ...prev.orderMeta,
            [orderId]: {
              ...(prev.orderMeta[orderId] ?? {}),
              ...patch,
            },
          },
        };
        onPersistMeta?.(next);
        return next;
      });
    },
    [onPersistMeta]
  );

  const adjustOffset = useCallback(
    (key: PlanOffsetKey, delta: number) => {
      setMeta((prev) => {
        const cur = Number(prev.manualOffsets[key] ?? 0);
        const next: StoredLedgerMetadata = {
          ...prev,
          manualOffsets: {
            ...prev.manualOffsets,
            [key]: Number((cur + delta).toFixed(2)),
          },
        };
        onPersistMeta?.(next);
        return next;
      });
    },
    [onPersistMeta]
  );

  const adjustExtraValue = useCallback(
    (key: string, delta: number, step = 1) => {
      setMeta((prev) => {
        const cur = Number(prev.extraManualValues[key] ?? 0);
        const nextVal = Math.max(0, Number((cur + delta * step).toFixed(1)));
        const next: StoredLedgerMetadata = {
          ...prev,
          extraManualValues: {
            ...prev.extraManualValues,
            [key]: nextVal,
          },
        };
        onPersistMeta?.(next);
        return next;
      });
    },
    [onPersistMeta]
  );

  const addExpense = useCallback(
    (input: { amountUgx: number; category: OverheadCategory; note?: string; date?: string }) => {
      const amount = Math.round(Number(input.amountUgx || 0));
      if (amount <= 0) return;
      const date = input.date || todayDateInputValue();
      const description = input.note?.trim() || `${input.category} overhead`;

      if (onAddAppExpense) {
        const appExpense: Expense = {
          id: createId('exp'),
          date,
          category: mapOverheadCategoryToApp(input.category),
          description,
          amount,
          method: 'MTN MoMo',
        };
        onAddAppExpense(appExpense);
      } else {
        setLocalFallbackExpenses((prev) => [
          {
            id: createId('exp'),
            amountUgx: amount,
            category: input.category,
            note: description,
            date,
          },
          ...prev,
        ]);
      }
    },
    [onAddAppExpense]
  );

  const resetManualAdjustments = useCallback(() => {
    setMeta((prev) => {
      const next: StoredLedgerMetadata = {
        ...prev,
        manualOffsets: {},
        extraManualValues: {},
      };
      onPersistMeta?.(next);
      return next;
    });
  }, [onPersistMeta]);

  return {
    ledgerOrders,
    ledgerExpenses,
    rollup,
    moneySummary,
    orderMeta: meta.orderMeta,
    manualOffsets: meta.manualOffsets,
    extraManualValues: meta.extraManualValues,
    updateOrderMeta,
    adjustOffset,
    adjustExtraValue,
    addExpense,
    resetManualAdjustments,
  };
}
