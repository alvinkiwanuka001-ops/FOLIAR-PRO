import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  PlannerStatePayload,
  testConnection,
} from '../lib/firebase';
import {
  subscribeFoliarCollections,
  syncBulkUpload,
  syncClearAll,
  syncDeleteB2BLead,
  syncDeleteFridaySnapshot,
  syncDeleteOrder,
  syncDeleteOverheadExpense,
  syncSaveFridaySnapshot,
  syncSavePlannerState,
  syncUpdateOrderPayments,
  syncUpdateOrderPieceCosts,
  syncUpdateOrderStage,
  syncUpsertB2BLead,
  syncUpsertOrder,
  syncUpsertOverheadExpense,
} from '../lib/firebaseSync';
import {
  Expense,
  FulfillmentStatus,
  Order,
  PaymentEntry,
  PieceCosts,
} from '../types/foliar';
import { B2BLead, FridaySnapshot, ProductionStage } from '../utils/foliarOpsSuite';
import { useOnlineStatus } from './useOnlineStatus';

export type SyncBadgeState = 'synced' | 'syncing' | 'offline' | 'local';

interface UseCloudSyncOptions {
  onRemoteOrders: (orders: Order[]) => void;
  onRemoteExpenses: (expenses: Expense[]) => void;
  onRemoteB2BLeads: (leads: B2BLead[]) => void;
  onRemoteFridaySnapshots: (snapshots: FridaySnapshot[]) => void;
  onRemotePlannerState: (state: PlannerStatePayload | null) => void;
  onToast: (message: string) => void;
}

export function useCloudSync({
  onRemoteOrders,
  onRemoteExpenses,
  onRemoteB2BLeads,
  onRemoteFridaySnapshots,
  onRemotePlannerState,
  onToast,
}: UseCloudSyncOptions) {
  const isOnline = useOnlineStatus();
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileReady, setProfileReady] = useState(false);
  const [syncReady, setSyncReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const cloudOrderIdsRef = useRef<Set<string>>(new Set());
  const cloudExpenseIdsRef = useRef<Set<string>>(new Set());
  const plannerDebounceRef = useRef<number | null>(null);

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setProfileReady(false);
      setSyncReady(false);

      if (!nextUser) {
        cloudOrderIdsRef.current = new Set();
        cloudExpenseIdsRef.current = new Set();
        return;
      }

      const userPath = `users/${nextUser.uid}`;
      try {
        const ref = doc(db, 'users', nextUser.uid);
        const snap = await getDoc(ref);
        const safeName = (
          nextUser.displayName ||
          nextUser.email?.split('@')[0] ||
          'Foliar Owner'
        ).slice(0, 120);
        const safeEmail = (nextUser.email || '').slice(0, 200);
        if (!snap.exists()) {
          await setDoc(ref, {
            ownerId: nextUser.uid,
            displayName: safeName,
            email: safeEmail,
            serverCreatedAt: serverTimestamp(),
            serverUpdatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(ref, {
            displayName: safeName,
            email: safeEmail,
            serverUpdatedAt: serverTimestamp(),
          });
        }
        setProfileReady(true);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, userPath);
      }
    });

    return () => unsub();
  }, []);

  useEffect(() => {
    const uid = user?.uid;
    if (!authReady || !profileReady || !uid) return;

    return subscribeFoliarCollections(uid, {
      onOrders: (list) => {
        cloudOrderIdsRef.current = new Set(list.map((o) => o.id));
        onRemoteOrders(list);
      },
      onOverheadExpenses: (list) => {
        cloudExpenseIdsRef.current = new Set(list.map((e) => e.id));
        onRemoteExpenses(list);
      },
      onB2BLeads: onRemoteB2BLeads,
      onFridaySnapshots: onRemoteFridaySnapshots,
      onPlannerState: onRemotePlannerState,
      onReady: () => setSyncReady(true),
    });
  }, [
    authReady,
    profileReady,
    user?.uid,
    onRemoteOrders,
    onRemoteExpenses,
    onRemoteB2BLeads,
    onRemoteFridaySnapshots,
    onRemotePlannerState,
  ]);

  useEffect(() => {
    return () => {
      if (plannerDebounceRef.current) {
        window.clearTimeout(plannerDebounceRef.current);
      }
    };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
      onToast('Signed in — cloud sync active');
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      onToast('Could not sign in. Please try again.');
    } finally {
      setSigningIn(false);
    }
  }, [onToast]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    onToast('Signed out (records remain on this device)');
  }, [onToast]);

  const upsertOrderCloud = useCallback(
    async (order: Order, isEdit: boolean) => {
      const uid = user?.uid;
      if (!uid || !profileReady) return;
      await syncUpsertOrder(uid, order, isEdit);
    },
    [user?.uid, profileReady]
  );

  const updateOrderStatusCloud = useCallback(
    async (
      orderId: string,
      fulfillmentStatus: FulfillmentStatus,
      stage?: ProductionStage,
      deliveredAt?: string
    ) => {
      const uid = user?.uid;
      if (!uid || !profileReady) return;
      const derivedStage: ProductionStage =
        stage ??
        (fulfillmentStatus === 'Delivered'
          ? 'delivered'
          : fulfillmentStatus === 'Ready'
          ? 'out_for_delivery'
          : fulfillmentStatus === 'In Production'
          ? 'framing'
          : 'mockup');
      await syncUpdateOrderStage(uid, orderId, fulfillmentStatus, derivedStage, deliveredAt);
    },
    [user?.uid, profileReady]
  );

  const updateOrderPieceCostsCloud = useCallback(
    async (orderId: string, pieceCosts: PieceCosts) => {
      const uid = user?.uid;
      if (!uid || !profileReady) return;
      await syncUpdateOrderPieceCosts(uid, orderId, pieceCosts);
    },
    [user?.uid, profileReady]
  );

  const updateOrderPaymentsCloud = useCallback(
    async (orderId: string, payments: PaymentEntry[]) => {
      const uid = user?.uid;
      if (!uid || !profileReady) return;
      await syncUpdateOrderPayments(uid, orderId, payments);
    },
    [user?.uid, profileReady]
  );

  const deleteOrderCloud = useCallback(
    async (orderId: string) => {
      const uid = user?.uid;
      if (!uid || !profileReady) return;
      await syncDeleteOrder(uid, orderId);
    },
    [user?.uid, profileReady]
  );

  const upsertExpenseCloud = useCallback(
    async (expense: Expense, isEdit: boolean) => {
      const uid = user?.uid;
      if (!uid || !profileReady) return;
      await syncUpsertOverheadExpense(uid, expense, isEdit);
    },
    [user?.uid, profileReady]
  );

  const deleteExpenseCloud = useCallback(
    async (expenseId: string) => {
      const uid = user?.uid;
      if (!uid || !profileReady) return;
      await syncDeleteOverheadExpense(uid, expenseId);
    },
    [user?.uid, profileReady]
  );

  const upsertB2BLeadCloud = useCallback(
    async (lead: B2BLead) => {
      const uid = user?.uid;
      if (!uid || !profileReady) return;
      await syncUpsertB2BLead(uid, lead);
    },
    [user?.uid, profileReady]
  );

  const deleteB2BLeadCloud = useCallback(
    async (leadId: string) => {
      const uid = user?.uid;
      if (!uid || !profileReady) return;
      await syncDeleteB2BLead(uid, leadId);
    },
    [user?.uid, profileReady]
  );

  const saveFridaySnapshotCloud = useCallback(
    async (snapshot: FridaySnapshot) => {
      const uid = user?.uid;
      if (!uid || !profileReady) return;
      await syncSaveFridaySnapshot(uid, snapshot);
    },
    [user?.uid, profileReady]
  );

  const deleteFridaySnapshotCloud = useCallback(
    async (snapshotId: string) => {
      const uid = user?.uid;
      if (!uid || !profileReady) return;
      await syncDeleteFridaySnapshot(uid, snapshotId);
    },
    [user?.uid, profileReady]
  );

  const savePlannerStateCloud = useCallback(
    (partialState: Partial<PlannerStatePayload>, debounceMs = 1200) => {
      const uid = user?.uid;
      if (!uid || !profileReady) return;
      if (debounceMs <= 0) {
        void syncSavePlannerState(uid, partialState);
        return;
      }
      if (plannerDebounceRef.current) {
        window.clearTimeout(plannerDebounceRef.current);
      }
      plannerDebounceRef.current = window.setTimeout(() => {
        void syncSavePlannerState(uid, partialState);
      }, debounceMs);
    },
    [user?.uid, profileReady]
  );

  const bulkUploadToCloud = useCallback(
    async (ordersToPush: Order[], expensesToPush: Expense[]) => {
      const uid = user?.uid;
      if (!uid || !profileReady) return;
      await syncBulkUpload(
        uid,
        ordersToPush,
        expensesToPush,
        cloudOrderIdsRef.current,
        cloudExpenseIdsRef.current
      );
    },
    [user?.uid, profileReady]
  );

  const clearAllCloud = useCallback(
    async (orderIds: string[], expenseIds: string[]) => {
      const uid = user?.uid;
      if (!uid || !profileReady) return;
      await syncClearAll(uid, orderIds, expenseIds);
    },
    [user?.uid, profileReady]
  );

  const syncStatus: SyncBadgeState = !isOnline
    ? 'offline'
    : user && syncReady
    ? 'synced'
    : user && !syncReady
    ? 'syncing'
    : 'local';

  return {
    user,
    authReady,
    syncReady,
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
  };
}
