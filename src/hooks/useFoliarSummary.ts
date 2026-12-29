import { useMemo } from 'react';
import {
  computePlanRollup,
  FoliarExpense,
  FoliarOrder,
  PlanOffsetKey,
} from '../utils/foliarLedgerSync';
import { buildUnifiedExpenseLedger } from '../utils/unifiedExpenses';

export function useFoliarSummary(
  orders: FoliarOrder[] = [],
  overheadExpenses: FoliarExpense[] = [],
  manualOffsets: Partial<Record<PlanOffsetKey, number>> = {}
) {
  return useMemo(() => {
    const rollup = computePlanRollup(orders, overheadExpenses, manualOffsets);
    const ledger = buildUnifiedExpenseLedger(orders, overheadExpenses);
    return { rollup, ledger };
  }, [orders, overheadExpenses, manualOffsets]);
}
