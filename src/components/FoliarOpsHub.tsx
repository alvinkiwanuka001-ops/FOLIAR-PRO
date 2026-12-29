import { type FormEvent, useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  CalendarClock,
  Check,
  Copy,
  Plus,
  Trash2,
  Truck,
  Users,
  Building2,
} from 'lucide-react';
import {
  B2BLead,
  buildFollowUpMessage,
  buildRiderHandoverMessage,
  buildWhatsAppApprovalMessage,
  deriveCustomerCrm,
  ExtendedOrder,
  FridaySnapshot,
  LeadStage,
  PRODUCTION_STAGES,
  ProductionStage,
} from '../utils/foliarOpsSuite';
import { formatUGX } from '../utils/format';

interface FoliarOpsHubProps {
  orders: ExtendedOrder[];
  netMoneyUgx: number;
  revenueUgx: number;
  outflowsUgx: number;
  marginPct: number;
  setsCount: number;
  topSize: string;
  videosPostedDefault?: number;
  onUpdateOrderStage: (orderId: string, stage: ProductionStage) => void;
  onConvertLeadToOrder: (lead: B2BLead) => void;
  externalLeads?: B2BLead[];
  externalSnapshots?: FridaySnapshot[];
  onUpsertLead?: (lead: B2BLead) => void;
  onDeleteLead?: (leadId: string) => void;
  onSaveSnapshot?: (snapshot: FridaySnapshot) => void;
  onDeleteSnapshot?: (snapshotId: string) => void;
  onNotify: (message: string) => void;
}

const LEADS_KEY = 'foliar_b2b_leads_v1';
const SNAPS_KEY = 'foliar_friday_snapshots_v1';

const VENUE_LABELS: Record<B2BLead['venueType'], string> = {
  cafe: 'Café',
  salon: 'Salon',
  airbnb: 'Airbnb',
  office: 'Office',
};

const LEAD_STAGE_LABELS: Record<LeadStage, string> = {
  pitched: 'Pitched',
  mockup: 'Mockup Sent',
  proposal: 'Proposal',
  closed: 'Closed',
};

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      return true;
    } catch {
      return false;
    }
  }
}

export function FoliarOpsHub({
  orders,
  netMoneyUgx,
  revenueUgx,
  outflowsUgx,
  marginPct,
  setsCount,
  topSize,
  videosPostedDefault = 0,
  onUpdateOrderStage,
  onConvertLeadToOrder,
  externalLeads,
  externalSnapshots,
  onUpsertLead,
  onDeleteLead,
  onSaveSnapshot,
  onDeleteSnapshot,
  onNotify,
}: FoliarOpsHubProps) {
  const [tab, setTab] = useState<'stages' | 'crm' | 'b2b' | 'friday'>('stages');
  const [copiedKey, setCopiedKey] = useState<string>('');
  const [followUpOccasion, setFollowUpOccasion] = useState<'general' | 'valentine' | 'graduation'>(
    'valentine'
  );

  const [leads, setLeads] = useState<B2BLead[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const parsed = JSON.parse(window.localStorage.getItem(LEADS_KEY) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [newLead, setNewLead] = useState({
    name: '',
    contact: '',
    value: '420000',
    venueType: 'cafe' as B2BLead['venueType'],
    note: '',
  });

  const [snapshots, setSnapshots] = useState<FridaySnapshot[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const parsed = JSON.parse(window.localStorage.getItem(SNAPS_KEY) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [snapNote, setSnapNote] = useState('');
  const [videosPosted, setVideosPosted] = useState(String(videosPostedDefault));

  useEffect(() => {
    setVideosPosted((prev) => (prev === '0' && videosPostedDefault > 0 ? String(videosPostedDefault) : prev));
  }, [videosPostedDefault]);

  useEffect(() => {
    if (Array.isArray(externalLeads)) {
      setLeads(externalLeads);
    }
  }, [externalLeads]);

  useEffect(() => {
    if (Array.isArray(externalSnapshots)) {
      setSnapshots(externalSnapshots);
    }
  }, [externalSnapshots]);

  useEffect(() => {
    try {
      window.localStorage.setItem(LEADS_KEY, JSON.stringify(leads));
    } catch {
      // ignore storage quota errors
    }
  }, [leads]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SNAPS_KEY, JSON.stringify(snapshots));
    } catch {
      // ignore storage quota errors
    }
  }, [snapshots]);

  const activeOrders = useMemo(() => orders.filter((o) => o.status !== 'cancelled'), [orders]);
  const customers = useMemo(() => deriveCustomerCrm(orders), [orders]);

  const handleCopy = async (text: string, key: string, label: string) => {
    const ok = await copyText(text);
    if (!ok) {
      onNotify('Could not copy automatically');
      return;
    }
    setCopiedKey(key);
    onNotify(`${label} copied`);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? '' : prev));
    }, 1500);
  };

  const handleAddLead = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = newLead.name.trim();
    if (!cleanName) return;
    const value = Math.max(0, Math.round(Number(newLead.value || 0)));
    const createdLead: B2BLead = {
      id: `lead_${Date.now().toString(36)}`,
      name: cleanName,
      venueType: newLead.venueType,
      contact: newLead.contact.trim(),
      dealValueUgx: value,
      stage: 'pitched',
      note: newLead.note.trim() || undefined,
    };
    setLeads((prev) => [createdLead, ...prev]);
    onUpsertLead?.(createdLead);
    setNewLead({ name: '', contact: '', value: '420000', venueType: 'cafe', note: '' });
    onNotify(`Added B2B lead: ${cleanName}`);
  };

  const handleConvertLead = (lead: B2BLead) => {
    if (lead.convertedOrderId) return;
    onConvertLeadToOrder(lead);
    const updatedLead: B2BLead = {
      ...lead,
      stage: 'closed',
      convertedOrderId: `converted_${Date.now().toString(36)}`,
    };
    setLeads((prev) => prev.map((x) => (x.id === lead.id ? updatedLead : x)));
    onUpsertLead?.(updatedLead);
  };

  const handleDeleteLead = (id: string) => {
    setLeads((prev) => prev.filter((x) => x.id !== id));
    onDeleteLead?.(id);
    onNotify('Lead removed');
  };

  const handleSaveSnapshot = () => {
    const snap: FridaySnapshot = {
      id: `snap_${Date.now().toString(36)}`,
      date: new Date().toISOString().slice(0, 10),
      revenueUgx,
      outflowsUgx,
      netMoneyUgx,
      marginPct,
      deliveredOrders: orders.filter((o) => o.status === 'delivered').length,
      setsCount,
      b2bDeals: orders.filter((o) => o.status === 'delivered' && o.channel === 'b2b').length,
      topSize,
      videosPosted: Math.max(0, Math.round(Number(videosPosted || 0))),
      note: snapNote.trim(),
    };
    setSnapshots((prev) => [snap, ...prev]);
    onSaveSnapshot?.(snap);
    setSnapNote('');
    onNotify(`Friday snapshot saved (${snap.date})`);
  };

  const handleDeleteSnapshot = (id: string) => {
    setSnapshots((prev) => prev.filter((s) => s.id !== id));
    onDeleteSnapshot?.(id);
    onNotify('Snapshot removed');
  };

  const pipelineValueUgx = useMemo(
    () => leads.filter((l) => !l.convertedOrderId).reduce((sum, l) => sum + Number(l.dealValueUgx || 0), 0),
    [leads]
  );

  return (
    <section
      aria-label="Foliar Operations Engine"
      className="mt-10 pt-8 border-t border-black/[0.12] space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#5A5A5A]">
            v1.0 Operations Engine
          </p>
          <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#0A0A0A] mt-0.5">
            Stages, Customers, B2B &amp; Friday Reviews
          </h2>
        </div>

        <div className="text-xs font-mono tabular-nums text-[#5A5A5A]">
          {activeOrders.length} active · {customers.length} clients · {leads.length} leads
        </div>
      </div>

      {/* Tab Pill Bar */}
      <div className="sw-pill-bar flex flex-wrap items-center gap-1.5 p-1 rounded-full bg-[#F5F5F4] border border-black/[0.10] w-fit max-w-full overflow-x-auto no-scrollbar">
        {(
          [
            { key: 'stages', label: 'Stages & WhatsApp', icon: Truck },
            { key: 'crm', label: `Customers (${customers.length})`, icon: Users },
            { key: 'b2b', label: `B2B Pipeline (${leads.length})`, icon: Building2 },
            { key: 'friday', label: `Friday Snapshots (${snapshots.length})`, icon: CalendarClock },
          ] as const
        ).map(({ key, label, icon: Icon }) => {
          const active = tab === key;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={active}
              onClick={() => setTab(key)}
              className={`min-h-[40px] px-4 rounded-full text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                active
                  ? 'bg-[#0A0A0A] text-white font-semibold'
                  : 'text-[#0A0A0A] hover:bg-black/[0.05]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: Production Stages + WhatsApp Receipts */}
      {tab === 'stages' && (
        <div className="space-y-3">
          {activeOrders.length === 0 ? (
            <div className="rounded-[20px] border border-black/[0.12] bg-white p-8 text-center">
              <p className="text-sm font-semibold text-[#0A0A0A]">No active orders yet</p>
              <p className="text-xs text-[#5A5A5A] mt-1">
                Record a sale or convert a closed B2B lead to track production stages and send WhatsApp mockups.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-px bg-black/[0.12] border border-black/[0.12] rounded-[20px] overflow-hidden">
              {activeOrders.map((o) => {
                const currentStage: ProductionStage =
                  o.status === 'delivered' ? 'delivered' : o.stage || 'mockup';
                const total = Math.max(0, Number(o.amountUgx || 0));
                const deposit = Math.max(0, Number(o.depositPaidUgx || 0));
                const balance = Math.max(0, total - deposit);
                const approvalKey = `wa_${o.id}`;
                const riderKey = `rider_${o.id}`;

                return (
                  <div key={o.id} className="bg-white p-4 sm:p-5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm sm:text-base text-[#0A0A0A] truncate">
                          {o.customerName || 'Client'}{' '}
                          <span className="font-normal text-[#5A5A5A]">· {o.sizeLabel || o.orderNumber || o.id}</span>
                        </div>
                        <div className="text-xs font-mono tabular-nums text-[#5A5A5A] mt-0.5">
                          {o.orderNumber ? `${o.orderNumber} · ` : ''}
                          {formatUGX(total)} total · {formatUGX(deposit)} paid ·{' '}
                          <span className={balance > 0 ? 'font-semibold text-[#0A0A0A]' : ''}>
                            {formatUGX(balance)} due
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopy(buildWhatsAppApprovalMessage(o), approvalKey, 'WA Approval')
                          }
                          className="min-h-[38px] px-3.5 rounded-full border border-black/[0.18] bg-white hover:bg-[#F5F5F4] text-xs font-medium text-[#0A0A0A] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          {copiedKey === approvalKey ? (
                            <Check className="h-3.5 w-3.5 shrink-0" />
                          ) : (
                            <Copy className="h-3.5 w-3.5 shrink-0" />
                          )}
                          <span>{copiedKey === approvalKey ? 'Copied' : 'Copy WA Approval'}</span>
                        </button>

                        {currentStage === 'out_for_delivery' && (
                          <button
                            type="button"
                            onClick={() =>
                              void handleCopy(buildRiderHandoverMessage(o), riderKey, 'Rider handover')
                            }
                            className="min-h-[38px] px-3.5 rounded-full bg-[#0A0A0A] hover:bg-[#232329] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            {copiedKey === riderKey ? (
                              <Check className="h-3.5 w-3.5 shrink-0" />
                            ) : (
                              <Truck className="h-3.5 w-3.5 shrink-0" />
                            )}
                            <span>{copiedKey === riderKey ? 'Copied' : 'Copy Rider Handover'}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {PRODUCTION_STAGES.map((st) => {
                        const isCurrent = currentStage === st.key;
                        return (
                          <button
                            key={st.key}
                            type="button"
                            aria-pressed={isCurrent}
                            onClick={() => onUpdateOrderStage(o.id, st.key)}
                            className={`min-h-[34px] px-3 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                              isCurrent
                                ? 'bg-[#0A0A0A] text-white font-semibold'
                                : 'bg-[#F5F5F4] text-[#0A0A0A] hover:bg-[#E7E9ED]'
                            }`}
                          >
                            {st.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Derived Customer CRM */}
      {tab === 'crm' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-[#5A5A5A]">
              Auto-grouped from non-cancelled orders by phone or customer name.
            </span>
            <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#F5F5F4] border border-black/[0.08]">
              {(
                [
                  { id: 'valentine', label: 'Valentine' },
                  { id: 'graduation', label: 'Graduation' },
                  { id: 'general', label: 'General' },
                ] as const
              ).map((occ) => (
                <button
                  key={occ.id}
                  type="button"
                  onClick={() => setFollowUpOccasion(occ.id)}
                  className={`min-h-[32px] px-3 rounded-full text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                    followUpOccasion === occ.id
                      ? 'bg-[#0A0A0A] text-white font-semibold'
                      : 'text-[#5A5A5A] hover:text-[#0A0A0A]'
                  }`}
                >
                  {occ.label}
                </button>
              ))}
            </div>
          </div>

          {customers.length === 0 ? (
            <div className="rounded-[20px] border border-black/[0.12] bg-white p-8 text-center">
              <p className="text-sm font-semibold text-[#0A0A0A]">No customers derived yet</p>
              <p className="text-xs text-[#5A5A5A] mt-1">
                Customers appear here automatically as orders are recorded.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-black/[0.12] border border-black/[0.12] rounded-[20px] overflow-hidden">
              {customers.map((c) => {
                const key = `crm_${c.key}`;
                return (
                  <div key={c.key} className="bg-white p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-bold text-sm text-[#0A0A0A] truncate">{c.name}</div>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap shrink-0 ${
                            c.hasReview
                              ? 'bg-[#0A0A0A] text-white'
                              : 'bg-[#F5F5F4] text-[#5A5A5A]'
                          }`}
                        >
                          {c.hasReview ? 'Reviewed ✓' : 'Needs review'}
                        </span>
                      </div>
                      <div className="text-xs text-[#5A5A5A] font-mono tabular-nums truncate">
                        {c.phone || 'No phone'} · {c.ordersCount} order{c.ordersCount === 1 ? '' : 's'}
                        {c.deliveredCount > 0 ? ` (${c.deliveredCount} delivered)` : ''}
                      </div>
                      <div className="font-display font-bold text-lg text-[#0A0A0A] tabular-nums pt-1">
                        {formatUGX(c.totalSpentUgx)}
                        <span className="text-xs font-sans font-normal text-[#5A5A5A] ml-1.5">
                          delivered
                        </span>
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-[#5A5A5A]">
                        Last: {c.lastOrderDate || '—'}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        void handleCopy(
                          buildFollowUpMessage(c.name, followUpOccasion),
                          key,
                          `${followUpOccasion} follow-up`
                        )
                      }
                      className="self-start min-h-[38px] px-3.5 rounded-full border border-black/[0.18] bg-white hover:bg-[#F5F5F4] text-xs font-medium text-[#0A0A0A] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      {copiedKey === key ? (
                        <Check className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span>
                        {copiedKey === key
                          ? 'Copied'
                          : `Copy ${followUpOccasion === 'valentine' ? 'Valentine' : followUpOccasion === 'graduation' ? 'Grad' : 'Follow-Up'}`}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: B2B & Foliar Corners Mini-Pipeline */}
      {tab === 'b2b' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddLead}
            className="rounded-[20px] border border-black/[0.12] bg-white p-4 flex flex-wrap items-center gap-2.5"
          >
            <input
              type="text"
              value={newLead.name}
              onChange={(e) => setNewLead((s) => ({ ...s, name: e.target.value }))}
              placeholder="Venue / Brand name"
              aria-label="Venue or brand name"
              className="flex-1 min-w-[170px] min-h-[42px] px-3.5 rounded-full bg-[#F5F5F4] text-xs sm:text-sm text-[#0A0A0A] placeholder:text-[#5A5A5A]/70 focus:outline-none focus:bg-white focus:ring-1 focus:ring-[#0A0A0A]"
            />
            <input
              type="text"
              value={newLead.contact}
              onChange={(e) => setNewLead((s) => ({ ...s, contact: e.target.value }))}
              placeholder="Contact / Phone"
              aria-label="Contact or phone"
              className="flex-1 min-w-[140px] min-h-[42px] px-3.5 rounded-full bg-[#F5F5F4] text-xs sm:text-sm text-[#0A0A0A] placeholder:text-[#5A5A5A]/70 focus:outline-none focus:bg-white focus:ring-1 focus:ring-[#0A0A0A]"
            />
            <select
              value={newLead.venueType}
              onChange={(e) =>
                setNewLead((s) => ({ ...s, venueType: e.target.value as B2BLead['venueType'] }))
              }
              aria-label="Venue type"
              className="min-h-[42px] px-3.5 rounded-full border border-black/[0.16] bg-white text-xs sm:text-sm text-[#0A0A0A] focus:outline-none focus:ring-1 focus:ring-[#0A0A0A]"
            >
              <option value="cafe">Café</option>
              <option value="salon">Salon</option>
              <option value="airbnb">Airbnb</option>
              <option value="office">Office</option>
            </select>
            <input
              type="number"
              min={0}
              step={1000}
              value={newLead.value}
              onChange={(e) => setNewLead((s) => ({ ...s, value: e.target.value }))}
              placeholder="Deal UGX"
              aria-label="Deal value in UGX"
              className="w-[140px] min-w-[130px] min-h-[42px] px-3.5 rounded-full bg-[#F5F5F4] text-xs sm:text-sm font-mono tabular-nums text-[#0A0A0A] focus:outline-none focus:bg-white focus:ring-1 focus:ring-[#0A0A0A]"
            />
            <button
              type="submit"
              className="min-h-[42px] px-4 rounded-full bg-[#0A0A0A] hover:bg-[#232329] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              <span>Add Lead</span>
            </button>
          </form>

          {pipelineValueUgx > 0 && (
            <div className="text-xs font-mono tabular-nums text-[#5A5A5A] px-1">
              Open B2B pipeline value: <strong className="text-[#0A0A0A]">{formatUGX(pipelineValueUgx)}</strong>
            </div>
          )}

          {leads.length === 0 ? (
            <div className="rounded-[20px] border border-black/[0.12] bg-white p-8 text-center">
              <p className="text-sm font-semibold text-[#0A0A0A]">No B2B leads yet</p>
              <p className="text-xs text-[#5A5A5A] mt-1">
                Track cafés, salons, Airbnbs, and offices. Mark a deal Closed to convert it straight into a B2B order.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-px bg-black/[0.12] border border-black/[0.12] rounded-[20px] overflow-hidden">
              {leads.map((l) => (
                <div
                  key={l.id}
                  className="bg-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-sm sm:text-base text-[#0A0A0A]">{l.name}</strong>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#F5F5F4] text-[#0A0A0A]">
                        {VENUE_LABELS[l.venueType]}
                      </span>
                      <span className="text-xs font-mono tabular-nums font-semibold text-[#0A0A0A]">
                        {formatUGX(l.dealValueUgx)}
                      </span>
                    </div>
                    <div className="text-xs text-[#5A5A5A] mt-0.5">
                      {l.contact || 'No contact'}
                      {l.convertedOrderId ? ' · Converted to order ✓' : ''}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <select
                      value={l.stage}
                      aria-label={`Stage for ${l.name}`}
                      onChange={(e) => {
                        const updatedLead: B2BLead = {
                          ...l,
                          stage: e.target.value as LeadStage,
                        };
                        setLeads((prev) =>
                          prev.map((x) => (x.id === l.id ? updatedLead : x))
                        );
                        onUpsertLead?.(updatedLead);
                      }}
                      className="min-h-[38px] px-3 rounded-full border border-black/[0.16] bg-white text-xs font-medium text-[#0A0A0A] focus:outline-none focus:ring-1 focus:ring-[#0A0A0A]"
                    >
                      {(Object.keys(LEAD_STAGE_LABELS) as LeadStage[]).map((st) => (
                        <option key={st} value={st}>
                          {LEAD_STAGE_LABELS[st]}
                        </option>
                      ))}
                    </select>

                    {l.stage === 'closed' && !l.convertedOrderId && (
                      <button
                        type="button"
                        onClick={() => handleConvertLead(l)}
                        className="min-h-[38px] px-3.5 rounded-full bg-[#0A0A0A] hover:bg-[#232329] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <span>Convert to Order</span>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDeleteLead(l.id)}
                      aria-label={`Delete lead ${l.name}`}
                      className="h-9 w-9 rounded-full flex items-center justify-center text-[#5A5A5A] hover:bg-[#F5F5F4] hover:text-[#0A0A0A] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Automated Friday Review Snapshots */}
      {tab === 'friday' && (
        <div className="space-y-4">
          <div className="rounded-[20px] border border-black/[0.12] bg-white p-4 flex flex-wrap items-center gap-2.5">
            <div className="text-xs font-mono tabular-nums text-[#5A5A5A] px-2">
              Current: <strong className="text-[#0A0A0A]">{formatUGX(netMoneyUgx)}</strong> net ({marginPct}%) · Top: {topSize}
            </div>
            <input
              type="number"
              min={0}
              value={videosPosted}
              onChange={(e) => setVideosPosted(e.target.value)}
              placeholder="Videos"
              aria-label="Videos posted this week"
              className="w-[100px] min-h-[42px] px-3.5 rounded-full bg-[#F5F5F4] text-xs sm:text-sm font-mono tabular-nums text-[#0A0A0A] focus:outline-none focus:bg-white focus:ring-1 focus:ring-[#0A0A0A]"
            />
            <input
              type="text"
              value={snapNote}
              onChange={(e) => setSnapNote(e.target.value)}
              placeholder="Wins / blockers this week..."
              aria-label="Weekly wins and blockers note"
              className="flex-1 min-w-[200px] min-h-[42px] px-4 rounded-full bg-[#F5F5F4] text-xs sm:text-sm text-[#0A0A0A] placeholder:text-[#5A5A5A]/70 focus:outline-none focus:bg-white focus:ring-1 focus:ring-[#0A0A0A]"
            />
            <button
              type="button"
              onClick={handleSaveSnapshot}
              className="min-h-[42px] px-4 rounded-full bg-[#0A0A0A] hover:bg-[#232329] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <CalendarClock className="h-3.5 w-3.5 shrink-0" />
              <span>Save Friday Snapshot</span>
            </button>
          </div>

          {snapshots.length === 0 ? (
            <div className="rounded-[20px] border border-black/[0.12] bg-white p-8 text-center">
              <p className="text-sm font-semibold text-[#0A0A0A]">No Friday snapshots saved yet</p>
              <p className="text-xs text-[#5A5A5A] mt-1">
                Capture weekly KPIs side-by-side to track revenue, outflows, margin %, top size, and notes.
              </p>
            </div>
          ) : (
            <div className="rounded-[20px] border border-black/[0.12] bg-white overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-black/[0.10] text-[#5A5A5A] bg-[#F5F5F4]/60">
                      <th className="py-3 px-4 font-semibold whitespace-nowrap">Date</th>
                      <th className="py-3 px-3 font-semibold text-right whitespace-nowrap">Revenue</th>
                      <th className="py-3 px-3 font-semibold text-right whitespace-nowrap">Outflows</th>
                      <th className="py-3 px-3 font-semibold text-right whitespace-nowrap">Net</th>
                      <th className="py-3 px-3 font-semibold text-right whitespace-nowrap">Margin</th>
                      <th className="py-3 px-3 font-semibold text-right whitespace-nowrap">Orders</th>
                      <th className="py-3 px-3 font-semibold text-right whitespace-nowrap">Sets</th>
                      <th className="py-3 px-3 font-semibold text-right whitespace-nowrap">B2B</th>
                      <th className="py-3 px-3 font-semibold whitespace-nowrap">Top Size</th>
                      <th className="py-3 px-3 font-semibold text-right whitespace-nowrap">Videos</th>
                      <th className="py-3 px-3 font-semibold min-w-[160px]">Notes</th>
                      <th className="py-3 px-3 font-semibold text-right whitespace-nowrap" aria-label="Actions" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.06] font-mono tabular-nums">
                    {snapshots.map((s) => (
                      <tr key={s.id} className="hover:bg-[#F5F5F4]/50">
                        <td className="py-3 px-4 font-semibold text-[#0A0A0A] whitespace-nowrap">
                          {s.date}
                        </td>
                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          {s.revenueUgx.toLocaleString('en-UG')}
                        </td>
                        <td className="py-3 px-3 text-right whitespace-nowrap text-[#5A5A5A]">
                          {s.outflowsUgx.toLocaleString('en-UG')}
                        </td>
                        <td className="py-3 px-3 text-right font-bold text-[#0A0A0A] whitespace-nowrap">
                          {s.netMoneyUgx.toLocaleString('en-UG')}
                        </td>
                        <td className="py-3 px-3 text-right whitespace-nowrap">{s.marginPct}%</td>
                        <td className="py-3 px-3 text-right whitespace-nowrap">{s.deliveredOrders}</td>
                        <td className="py-3 px-3 text-right whitespace-nowrap">{s.setsCount ?? 0}</td>
                        <td className="py-3 px-3 text-right whitespace-nowrap">{s.b2bDeals}</td>
                        <td className="py-3 px-3 font-sans whitespace-nowrap">{s.topSize || '—'}</td>
                        <td className="py-3 px-3 text-right whitespace-nowrap">{s.videosPosted}</td>
                        <td className="py-3 px-3 font-sans text-[#5A5A5A]">{s.note || '—'}</td>
                        <td className="py-3 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteSnapshot(s.id)}
                            aria-label={`Delete snapshot ${s.date}`}
                            className="h-7 w-7 rounded-full inline-flex items-center justify-center text-[#5A5A5A] hover:bg-black/[0.06] hover:text-[#0A0A0A] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export default FoliarOpsHub;
