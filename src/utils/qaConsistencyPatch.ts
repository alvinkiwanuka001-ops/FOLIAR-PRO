import { FoliarExpense, FoliarOrder } from './foliarLedgerSync';
import { buildUnifiedExpenseLedger } from './unifiedExpenses';

export interface AnalyticsHeroSnapshot {
  netMoneyAvailableUgx: number;
  bankedRevenueUgx: number;
  realizedOrderCogsUgx: number;
  overheadExpensesUgx: number;
  realizedTotalOutflowsUgx: number;
  revenueMillionsExact: number;
  ordersCount: number;
}

export function getAnalyticsHeroSnapshot(
  orders: FoliarOrder[],
  overheadExpenses: FoliarExpense[]
): AnalyticsHeroSnapshot {
  const ledger = buildUnifiedExpenseLedger(orders, overheadExpenses);
  const ordersCount = orders.filter((o) => o.status === 'delivered').length;

  return {
    netMoneyAvailableUgx: ledger.netMoneyAvailableUgx,
    bankedRevenueUgx: ledger.bankedRevenueUgx,
    realizedOrderCogsUgx: ledger.realizedOrderCogsUgx,
    overheadExpensesUgx: ledger.overheadExpensesUgx,
    realizedTotalOutflowsUgx: ledger.realizedTotalOutflowsUgx,
    revenueMillionsExact: Number((ledger.bankedRevenueUgx / 1_000_000).toFixed(2)),
    ordersCount,
  };
}

export function computeUnifiedPlanPercent(
  actuals: Record<string, number>,
  goals: { key: string; target: number }[]
): number {
  if (!goals.length) return 0;
  const sum = goals.reduce((acc, g) => {
    const cur = Math.max(0, Number(actuals[g.key] || 0));
    return acc + Math.min(1, cur / Math.max(1, g.target));
  }, 0);
  return Math.round((sum / goals.length) * 100);
}

export function formatLocationLabel(raw?: string): string {
  if (!raw) return '';
  return raw.replace(/\s+/g, ' ').replace(/[,;:\s]+$/, '').trim();
}

export interface BackupPayload {
  orders: FoliarOrder[];
  expenses: FoliarExpense[];
  plan?: Record<string, unknown>;
}

export function validateBackupJson(
  raw: string
): { ok: true; data: BackupPayload } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(raw) as Partial<BackupPayload>;
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Invalid JSON file.' };
    }
    if (!Array.isArray(parsed.orders) || !Array.isArray(parsed.expenses)) {
      return { ok: false, error: 'Backup must include orders and expenses arrays.' };
    }
    return {
      ok: true,
      data: {
        orders: parsed.orders,
        expenses: parsed.expenses,
        plan: typeof parsed.plan === 'object' && parsed.plan !== null ? parsed.plan : {},
      },
    };
  } catch {
    return { ok: false, error: 'Invalid JSON file.' };
  }
}

export function formatDisplayLocation(location?: string): string {
  if (!location || !location.trim()) return 'Kampala';
  return location
    .replace(/\s+/g, ' ')
    .replace(/[,;:\s]+$/, '')
    .trim()
    .replace(/^nmaugongo$/i, 'Namugongo');
}

export function computeOrderBalanceDue(
  order: FoliarOrder & { depositPaidUgx?: number }
): number {
  if (order.status === 'cancelled' || order.status === 'delivered') return 0;
  const total = Math.max(0, Number(order.amountUgx || 0));
  const paid = Math.max(0, Number(order.depositPaidUgx || 0));
  return Math.max(0, total - paid);
}
