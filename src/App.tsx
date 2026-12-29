/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { AddExpenseSheet } from './components/AddExpenseSheet';
import { AnalyticsView } from './components/AnalyticsView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FoliarLogoLoader } from './components/FoliarLogoLoader';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { JanuaryPlanView } from './components/JanuaryPlanView';
import { MobileDock } from './components/MobileDock';
import { OrderDetailModal } from './components/OrderDetailModal';
import { OrdersView } from './components/OrdersView';
import { RecordSaleSheet } from './components/RecordSaleSheet';
import { useCloudSync } from './hooks/useCloudSync';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  Expense,
  FulfillmentStatus,
  Order,
  PaymentEntry,
  PieceCosts,
  TabId,
} from './types/foliar';
import {
  createId,
  exportExpensesToCsv,
  exportOrdersToCsv,
  generateOrderNumber,
  getOrderMetrics,
} from './utils/format';
import {
  B2BLead,
  FridaySnapshot,
  mapStageToFulfillmentStatus,
  ProductionStage,
} from './utils/foliarOpsSuite';
import { PlannerStatePayload } from './lib/firebase';

function FoliarApp() {
  const [orders, setOrders] = useLocalStorage<Order[]>('foliar_orders_v1', []);
  const [expenses, setExpenses] = useLocalStorage<Expense[]>('foliar_expenses_v1', []);
  const [b2bLeads, setB2BLeads] = useLocalStorage<B2BLead[]>('foliar_b2b_leads_v1', []);
  const [fridaySnapshots, setFridaySnapshots] = useLocalStorage<FridaySnapshot[]>(
    'foliar_friday_snapshots_v1',
    []
  );
  const [remotePlannerState, setRemotePlannerState] = useState<PlannerStatePayload | null>(null);
  const [handoverNote, setHandoverNote] = useState<string | undefined>(undefined);
  const [handoverUpdatedAt, setHandoverUpdatedAt] = useState<string | undefined>(undefined);

  const [activeTab, setActiveTab] = useState<TabId>(() => {
    if (typeof window !== 'undefined' && window.location.hash === '#january-plan') {
      return 'january-plan';
    }
    return 'home';
  });
  const [ordersInitialFilter, setOrdersInitialFilter] = useState<'All' | 'Balance Due'>('All');
  const [saleSheetOpen, setSaleSheetOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [expenseSheetOpen, setExpenseSheetOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [selectedOrderTab, setSelectedOrderTab] = useState<'receipt' | 'manage'>('receipt');
  const [toast, setToast] = useState<string | null>(null);
  const isOnline = useOnlineStatus();

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  const handleRemoteOrders = useCallback(
    (remote: Order[]) => {
      setOrders((prev) => {
        const localById = new Map(prev.map((o) => [o.id, o]));
        return remote.map((r) => {
          const local = localById.get(r.id);
          if (!local) return r;
          return {
            ...r,
            pieceCosts: r.pieceCosts ?? local.pieceCosts,
            deliveredAt: r.deliveredAt ?? local.deliveredAt,
            depositPaidUgx: r.depositPaidUgx ?? local.depositPaidUgx,
            hasPhotoReview: r.hasPhotoReview ?? local.hasPhotoReview,
            stage: r.stage ?? local.stage,
            finish: r.finish ?? local.finish,
          };
        });
      });
    },
    [setOrders]
  );

  const handleRemoteExpenses = useCallback(
    (remote: Expense[]) => {
      setExpenses(remote);
    },
    [setExpenses]
  );

  const handleRemoteB2BLeads = useCallback(
    (remote: B2BLead[]) => {
      setB2BLeads(remote);
    },
    [setB2BLeads]
  );

  const handleRemoteFridaySnapshots = useCallback(
    (remote: FridaySnapshot[]) => {
      setFridaySnapshots(remote);
    },
    [setFridaySnapshots]
  );

  const handleRemotePlannerState = useCallback((remote: PlannerStatePayload | null) => {
    setRemotePlannerState(remote);
    if (remote) {
      setHandoverNote(remote.shiftHandoverNote);
      setHandoverUpdatedAt(remote.shiftHandoverUpdatedAt);
    }
  }, []);

  const {
    user,
    syncStatus,
    signingIn,
    signInWithGoogle,
    signOutUser,
    upsertOrderCloud,
    updateOrderStatusCloud,
    updateOrderPieceCostsCloud,
    updateOrderPaymentsCloud,
    deleteOrderCloud,
    upsertExpenseCloud,
    deleteExpenseCloud,
    upsertB2BLeadCloud,
    deleteB2BLeadCloud,
    saveFridaySnapshotCloud,
    deleteFridaySnapshotCloud,
    savePlannerStateCloud,
    bulkUploadToCloud,
    clearAllCloud,
  } = useCloudSync({
    onRemoteOrders: handleRemoteOrders,
    onRemoteExpenses: handleRemoteExpenses,
    onRemoteB2BLeads: handleRemoteB2BLeads,
    onRemoteFridaySnapshots: handleRemoteFridaySnapshots,
    onRemotePlannerState: handleRemotePlannerState,
    onToast: showToast,
  });

  const openOrder = (order: Order, tab: 'receipt' | 'manage' = 'manage') => {
    setSelectedOrderTab(tab);
    setSelectedOrderId(order.id);
  };

  const handleTabChange = (tab: TabId, ordersFilter?: 'All' | 'Balance Due') => {
    if (tab === 'orders') {
      setOrdersInitialFilter(ordersFilter ?? 'All');
    }
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      if (tab === 'january-plan') {
        if (window.location.hash !== '#january-plan') {
          window.history.replaceState(null, '', '#january-plan');
        }
      } else if (window.location.hash === '#january-plan') {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const syncFromHash = () => {
      if (window.location.hash === '#january-plan') {
        setActiveTab('january-plan');
      }
    };
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const selectedOrder = selectedOrderId
    ? orders.find((o) => o.id === selectedOrderId) ?? null
    : null;

  const pendingBalanceCount = orders.filter((o) => getOrderMetrics(o).balanceDue > 0).length;

  const handleSaveOrder = (order: Order, isEdit: boolean) => {
    const normalizedOrder: Order = {
      ...order,
      deliveredAt:
        order.fulfillmentStatus === 'Delivered'
          ? order.deliveredAt || new Date().toISOString().slice(0, 10)
          : undefined,
    };

    if (isEdit) {
      setOrders((prev) => prev.map((o) => (o.id === normalizedOrder.id ? normalizedOrder : o)));
      setSaleSheetOpen(false);
      setEditingOrder(null);
      setSelectedOrderId(normalizedOrder.id);
      setSelectedOrderTab('manage');
      showToast(`Updated ${normalizedOrder.orderNumber}`);
    } else {
      setOrders((prev) => [normalizedOrder, ...prev]);
      setSaleSheetOpen(false);
      setEditingOrder(null);
      setSelectedOrderTab('receipt');
      setSelectedOrderId(normalizedOrder.id);
      setActiveTab('orders');
      showToast(`Saved ${normalizedOrder.orderNumber} for ${normalizedOrder.customerName}`);
    }
    if (user) {
      void upsertOrderCloud(normalizedOrder, isEdit);
    }
  };

  const handleStartEditOrder = (order: Order) => {
    setSelectedOrderId(null);
    setEditingOrder(order);
    setSaleSheetOpen(true);
  };

  const handleUpdateOrderStatus = (orderId: string, status: FulfillmentStatus) => {
    const today = new Date().toISOString().slice(0, 10);
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              fulfillmentStatus: status,
              stage:
                status === 'Delivered'
                  ? 'delivered'
                  : status === 'Ready'
                  ? 'out_for_delivery'
                  : status === 'In Production'
                  ? o.stage === 'printing' || o.stage === 'framing'
                    ? o.stage
                    : 'framing'
                  : 'mockup',
              deliveredAt: status === 'Delivered' ? o.deliveredAt || today : undefined,
            }
          : o
      )
    );
    showToast(
      status === 'Delivered'
        ? `Delivered (${today}) — counted in January Plan`
        : `Status updated to ${status}`
    );
    if (user) {
      const nextStage: ProductionStage =
        status === 'Delivered'
          ? 'delivered'
          : status === 'Ready'
          ? 'out_for_delivery'
          : status === 'In Production'
          ? 'framing'
          : 'mockup';
      void updateOrderStatusCloud(
        orderId,
        status,
        nextStage,
        status === 'Delivered' ? today : ''
      );
    }
  };

  const handleUpdateOrderStage = (orderId: string, stage: ProductionStage) => {
    const mappedStatus = mapStageToFulfillmentStatus(stage);
    const today = new Date().toISOString().slice(0, 10);
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              stage,
              fulfillmentStatus: mappedStatus,
              deliveredAt: stage === 'delivered' ? o.deliveredAt || today : undefined,
            }
          : o
      )
    );
    showToast(
      stage === 'delivered'
        ? `Delivered (${today}) — counted in January Plan`
        : `Stage updated to ${stage.replace(/_/g, ' ')}`
    );
    if (user) {
      void updateOrderStatusCloud(
        orderId,
        mappedStatus,
        stage,
        stage === 'delivered' ? today : ''
      );
    }
  };

  const handleConvertLeadToOrder = (lead: B2BLead): string => {
    const orderId = createId('ord');
    const nowIso = new Date().toISOString();
    const total = Math.max(0, Math.round(Number(lead.dealValueUgx || 0)));
    const newOrder: Order = {
      id: orderId,
      orderNumber: generateOrderNumber(orders),
      createdAt: nowIso,
      customerName: lead.name,
      customerPhone: lead.contact || '',
      customerLocation: 'Kampala',
      items: [
        {
          id: createId('item'),
          label: `B2B ${lead.venueType.toUpperCase()} Canvas Package`,
          widthCm: 60,
          heightCm: 80,
          orientation: 'Landscape',
          category: 'Custom',
          unitPrice: total,
          quantity: 1,
          isCustom: true,
          artworkNote: lead.note || `Converted from B2B lead (${lead.venueType})`,
        },
      ],
      subtotal: total,
      discount: 0,
      deliveryMode: 'kampala',
      deliveryFee: 0,
      freeDeliveryApplied: true,
      total,
      payments: [],
      fulfillmentStatus: 'Pending',
      stage: 'mockup',
      finish: 'frame',
      notes: `B2B ${lead.venueType} deal${lead.note ? ` · ${lead.note}` : ''}`,
    };

    setOrders((prev) => [newOrder, ...prev]);
    if (user) {
      void upsertOrderCloud(newOrder, false);
    }
    showToast(`Converted ${lead.name} to B2B order ${newOrder.orderNumber}`);
    return orderId;
  };

  const handleUpdateOrderCosts = (orderId: string, pieceCosts: PieceCosts) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, pieceCosts } : o))
    );
    if (user) {
      void updateOrderPieceCostsCloud(orderId, pieceCosts);
    }
  };

  const handleUpsertLead = (lead: B2BLead) => {
    setB2BLeads((prev) => {
      const exists = prev.some((l) => l.id === lead.id);
      return exists ? prev.map((l) => (l.id === lead.id ? lead : l)) : [lead, ...prev];
    });
    if (user) {
      void upsertB2BLeadCloud(lead);
    }
  };

  const handleDeleteLead = (leadId: string) => {
    setB2BLeads((prev) => prev.filter((l) => l.id !== leadId));
    if (user) {
      void deleteB2BLeadCloud(leadId);
    }
  };

  const handleSaveSnapshot = (snapshot: FridaySnapshot) => {
    setFridaySnapshots((prev) => [snapshot, ...prev]);
    if (user) {
      void saveFridaySnapshotCloud(snapshot);
    }
  };

  const handleDeleteSnapshot = (snapshotId: string) => {
    setFridaySnapshots((prev) => prev.filter((s) => s.id !== snapshotId));
    if (user) {
      void deleteFridaySnapshotCloud(snapshotId);
    }
  };

  const handleHandoverChange = (note: string, updatedAt: string) => {
    setHandoverNote(note);
    setHandoverUpdatedAt(updatedAt);
    savePlannerStateCloud({
      shiftHandoverNote: note,
      shiftHandoverUpdatedAt: updatedAt,
    }, 1200);
  };

  const handleSyncBadgeClick = () => {
    if (!user) {
      void signInWithGoogle();
    } else {
      handleTabChange('analytics');
    }
  };

  const handleAddPayment = (orderId: string, payment: PaymentEntry) => {
    const existing = orders.find((o) => o.id === orderId);
    const nextPayments = existing ? [...existing.payments, payment] : [payment];
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, payments: nextPayments } : o))
    );
    if (user) {
      void updateOrderPaymentsCloud(orderId, nextPayments);
    }
  };

  const handleDeletePayment = (orderId: string, paymentId: string) => {
    const existing = orders.find((o) => o.id === orderId);
    const nextPayments = existing
      ? existing.payments.filter((p) => p.id !== paymentId)
      : [];
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, payments: nextPayments } : o))
    );
    showToast('Payment entry removed');
    if (user) {
      void updateOrderPaymentsCloud(orderId, nextPayments);
    }
  };

  const handleDeleteOrder = (orderId: string) => {
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
    if (selectedOrderId === orderId) setSelectedOrderId(null);
    showToast('Order deleted');
    if (user) {
      void deleteOrderCloud(orderId);
    }
  };

  const handleSaveExpense = (expense: Expense, isEdit: boolean) => {
    if (isEdit) {
      setExpenses((prev) => prev.map((e) => (e.id === expense.id ? expense : e)));
      showToast(`Updated expense: ${expense.description}`);
    } else {
      setExpenses((prev) => [expense, ...prev]);
      showToast(`Logged expense: ${expense.description}`);
    }
    setEditingExpense(null);
    if (user) {
      void upsertExpenseCloud(expense, isEdit);
    }
  };

  const handleStartEditExpense = (expense: Expense) => {
    setEditingExpense(expense);
    setExpenseSheetOpen(true);
  };

  const handleDeleteExpense = (id: string) => {
    setExpenses((prev) => prev.filter((e) => e.id !== id));
    showToast('Expense removed');
    if (user) {
      void deleteExpenseCloud(id);
    }
  };

  const handleImportBackup = (
    data: { orders: Order[]; expenses: Expense[] },
    mode: 'merge' | 'replace'
  ) => {
    let finalOrders: Order[];
    let finalExpenses: Expense[];

    if (mode === 'replace') {
      finalOrders = data.orders;
      finalExpenses = data.expenses;
      if (user) {
        void clearAllCloud(
          orders.map((o) => o.id),
          expenses.map((e) => e.id)
        ).then(() => bulkUploadToCloud(finalOrders, finalExpenses));
      }
    } else {
      const orderMap = new Map<string, Order>();
      for (const o of orders) orderMap.set(o.id, o);
      for (const o of data.orders) orderMap.set(o.id, o);
      finalOrders = Array.from(orderMap.values()).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );

      const expMap = new Map<string, Expense>();
      for (const e of expenses) expMap.set(e.id, e);
      for (const e of data.expenses) expMap.set(e.id, e);
      finalExpenses = Array.from(expMap.values()).sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      );

      if (user) {
        void bulkUploadToCloud(data.orders, data.expenses);
      }
    }

    setOrders(finalOrders);
    setExpenses(finalExpenses);
    showToast(
      `Restored ${data.orders.length} orders & ${data.expenses.length} expenses (${mode})`
    );
  };

  const handleCloudUploadLocal = async () => {
    if (!user) return;
    await bulkUploadToCloud(orders, expenses);
    showToast(`Synced ${orders.length} orders & ${expenses.length} expenses to cloud`);
  };

  const handleExportOrdersCsv = () => {
    exportOrdersToCsv(orders);
    showToast(orders.length > 0 ? 'Exported orders CSV' : 'Exported empty orders CSV template');
  };

  const handleExportExpensesCsv = () => {
    exportExpensesToCsv(expenses);
    showToast(
      expenses.length > 0 ? 'Exported expenses CSV' : 'Exported empty expenses CSV template'
    );
  };

  const handleClearAllData = () => {
    const oldOrderIds = orders.map((o) => o.id);
    const oldExpenseIds = expenses.map((e) => e.id);
    setOrders([]);
    setExpenses([]);
    setSelectedOrderId(null);
    showToast('All studio data reset to UGX 0');
    if (user) {
      void clearAllCloud(oldOrderIds, oldExpenseIds);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#111114]">
      {!isOnline && (
        <div
          role="status"
          className="sticky top-0 z-40 w-full bg-[#0D0D10] text-white text-xs font-medium py-2 px-4 flex items-center justify-center gap-2"
        >
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>Offline mode — changes stay saved on this device</span>
        </div>
      )}

      <div className="flex flex-col flex-1 min-h-screen">
        <Header
          activeTab={activeTab}
          onTabChange={(tab) => handleTabChange(tab)}
          pendingBalanceCount={pendingBalanceCount}
          syncStatus={syncStatus}
          onSyncBadgeClick={handleSyncBadgeClick}
        />

        <main className="flex-1 mx-auto w-full max-w-[1120px] px-4 md:px-6 lg:px-8 pb-28 md:pb-12 pt-3 md:pt-6">
          {activeTab === 'home' && (
            <HomeView
              orders={orders}
              expenses={expenses}
              onOpenSale={() => {
                setEditingOrder(null);
                setSaleSheetOpen(true);
              }}
              onOpenExpense={() => {
                setEditingExpense(null);
                setExpenseSheetOpen(true);
              }}
              onNavigate={handleTabChange}
              onSelectOrder={openOrder}
              handoverNote={handoverNote}
              handoverUpdatedAt={handoverUpdatedAt}
              onHandoverChange={handleHandoverChange}
            />
          )}

          {activeTab === 'orders' && (
            <OrdersView
              orders={orders}
              initialFilter={ordersInitialFilter}
              onSelectOrder={openOrder}
              onNewOrder={() => {
                setEditingOrder(null);
                setSaleSheetOpen(true);
              }}
              onExportCsv={handleExportOrdersCsv}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsView
              orders={orders}
              expenses={expenses}
              onSelectOrder={openOrder}
              onEditExpense={handleStartEditExpense}
              onDeleteExpense={handleDeleteExpense}
              onExportOrdersCsv={handleExportOrdersCsv}
              onExportExpensesCsv={handleExportExpensesCsv}
              onImportBackup={handleImportBackup}
              onClearAllData={handleClearAllData}
              onNotify={showToast}
              cloudUserEmail={user?.email ?? null}
              cloudSigningIn={signingIn}
              onCloudSignIn={() => void signInWithGoogle()}
              onCloudSignOut={() => void signOutUser()}
              onCloudUploadLocal={() => void handleCloudUploadLocal()}
            />
          )}

          {activeTab === 'january-plan' && (
            <JanuaryPlanView
              orders={orders}
              expenses={expenses}
              onAddExpense={(expense) => handleSaveExpense(expense, false)}
              onUpdateOrderStage={handleUpdateOrderStage}
              onConvertLeadToOrder={handleConvertLeadToOrder}
              b2bLeads={b2bLeads}
              fridaySnapshots={fridaySnapshots}
              remotePlannerState={remotePlannerState}
              onUpsertLead={handleUpsertLead}
              onDeleteLead={handleDeleteLead}
              onSaveSnapshot={handleSaveSnapshot}
              onDeleteSnapshot={handleDeleteSnapshot}
              onSavePlannerState={savePlannerStateCloud}
              onNotify={showToast}
            />
          )}
        </main>

        <footer className="hidden md:flex items-center justify-center py-4 text-[11px] text-[#6B707A]">
          <button
            type="button"
            onClick={handleSyncBadgeClick}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full hover:bg-[#F4F5F7] transition-colors cursor-pointer"
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                syncStatus === 'synced'
                  ? 'bg-[#16A34A]'
                  : syncStatus === 'syncing'
                  ? 'bg-[#D97706]'
                  : syncStatus === 'offline'
                  ? 'bg-[#DC2626]'
                  : 'bg-[#8E939E]'
              }`}
            />
            <span>
              {syncStatus === 'synced'
                ? 'Cloud Synced'
                : syncStatus === 'syncing'
                ? 'Syncing...'
                : syncStatus === 'offline'
                ? 'Offline (saved locally)'
                : 'Local storage · Sign in to sync'}
            </span>
          </button>
        </footer>
      </div>

      <MobileDock
        activeTab={activeTab}
        onTabChange={(tab) => handleTabChange(tab)}
        pendingBalanceCount={pendingBalanceCount}
      />

      {saleSheetOpen && (
        <RecordSaleSheet
          existingOrders={orders}
          initialOrder={editingOrder}
          onClose={() => {
            setSaleSheetOpen(false);
            setEditingOrder(null);
          }}
          onSaveOrder={handleSaveOrder}
        />
      )}

      {expenseSheetOpen && (
        <AddExpenseSheet
          initialExpense={editingExpense}
          onClose={() => {
            setExpenseSheetOpen(false);
            setEditingExpense(null);
          }}
          onSaveExpense={handleSaveExpense}
        />
      )}

      {selectedOrder && (
        <OrderDetailModal
          order={selectedOrder}
          initialTab={selectedOrderTab}
          onClose={() => setSelectedOrderId(null)}
          onEditOrder={handleStartEditOrder}
          onUpdateStatus={handleUpdateOrderStatus}
          onUpdateStage={handleUpdateOrderStage}
          onUpdatePieceCosts={handleUpdateOrderCosts}
          onAddPayment={handleAddPayment}
          onDeletePayment={handleDeletePayment}
          onDeleteOrder={handleDeleteOrder}
          onNotify={showToast}
        />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-[#0D0D10] text-white text-xs font-semibold whitespace-nowrap shadow-[0_12px_28px_rgba(13,13,16,0.22)]"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FoliarLogoLoader logoSrc="/assets/aistudio/image_93b29238.png" />
      <FoliarApp />
    </ErrorBoundary>
  );
}
