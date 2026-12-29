import { useEffect, useState } from 'react';
import { ClipboardList } from 'lucide-react';

const HANDOVER_STORAGE_KEY = 'foliar_shift_handover_v1';

interface HandoverData {
  note: string;
  updatedAt: string;
}

function readHandover(): HandoverData {
  if (typeof window === 'undefined') return { note: '', updatedAt: '' };
  try {
    const raw = window.localStorage.getItem(HANDOVER_STORAGE_KEY);
    if (!raw) return { note: '', updatedAt: '' };
    const parsed = JSON.parse(raw) as Partial<HandoverData>;
    return {
      note: typeof parsed?.note === 'string' ? parsed.note : '',
      updatedAt: typeof parsed?.updatedAt === 'string' ? parsed.updatedAt : '',
    };
  } catch {
    return { note: '', updatedAt: '' };
  }
}

interface ShiftHandoverBoxProps {
  externalNote?: string;
  externalUpdatedAt?: string;
  onSyncChange?: (note: string, updatedAt: string) => void;
}

export function ShiftHandoverBox({
  externalNote,
  externalUpdatedAt,
  onSyncChange,
}: ShiftHandoverBoxProps) {
  const [data, setData] = useState<HandoverData>(() => readHandover());

  // Sync in remote cloud updates when they arrive
  useEffect(() => {
    if (typeof externalNote !== 'string') return;
    setData((prev) => {
      if (prev.note === externalNote && prev.updatedAt === (externalUpdatedAt ?? prev.updatedAt)) {
        return prev;
      }
      return {
        note: externalNote,
        updatedAt: externalUpdatedAt ?? prev.updatedAt,
      };
    });
  }, [externalNote, externalUpdatedAt]);

  useEffect(() => {
    try {
      window.localStorage.setItem(HANDOVER_STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore quota errors
    }
  }, [data]);

  return (
    <section className="rounded-[24px] border border-black/[0.08] bg-white p-4 space-y-2">
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D0D10]">
          <ClipboardList className="h-3.5 w-3.5 shrink-0" />
          <span>Shift handover</span>
        </div>
        {data.updatedAt && (
          <span className="text-[10px] font-mono tabular-nums text-[#6B707A]">
            Saved {data.updatedAt}
          </span>
        )}
      </div>

      <textarea
        value={data.note}
        onChange={(e) => {
          const now = new Date();
          const hhmm = now.toLocaleTimeString('en-GB', {
            hour: '2-digit',
            minute: '2-digit',
          });
          const nextNote = e.target.value;
          setData({ note: nextNote, updatedAt: hhmm });
          onSyncChange?.(nextNote, hhmm);
        }}
        rows={2}
        placeholder="Quick note for the next shift (e.g., pending pickup, frame glue drying, client callback)..."
        aria-label="Shift handover note"
        className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F6F6F7] border border-transparent text-xs text-[#0D0D10] placeholder:text-[#6B707A] focus:outline-none focus:bg-white focus:border-black/[0.18] resize-none"
      />
    </section>
  );
}

export default ShiftHandoverBox;
