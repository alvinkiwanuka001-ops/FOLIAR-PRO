import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  buildTaskSearchQueries,
  CAMPAIGN_FILTERS,
  getLinkedScriptId,
  getRelevantRules,
  LANE_STYLES,
  NEVER_LIST,
  PlaybookTask,
  WHATSAPP_SCRIPTS,
} from '../data/january2027Plan';

export interface PlaybookGuideResult {
  summary: string;
  links?: { title: string; url: string }[];
}

/**
 * Optional live lookup adapter interface.
 * Disabled by default — no network calls fire unless a host explicitly passes `fetchGuide`.
 */
export type FetchGuideAdapter = (task: PlaybookTask) => Promise<PlaybookGuideResult>;

interface TaskPlaybookDrawerProps {
  task: PlaybookTask | null;
  noteValue: string;
  onSaveNote: (noteKey: string, text: string) => void;
  onClose: () => void;
  onNotify: (message: string) => void;
  fetchGuide?: FetchGuideAdapter;
}

export function TaskPlaybookDrawer({
  task,
  noteValue,
  onSaveNote,
  onClose,
  onNotify,
  fetchGuide,
}: TaskPlaybookDrawerProps) {
  const [copiedScript, setCopiedScript] = useState(false);
  const [liveResult, setLiveResult] = useState<PlaybookGuideResult | null>(null);
  const [loadingLive, setLoadingLive] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);

  useEffect(() => {
    setCopiedScript(false);
    setLiveResult(null);
    setLiveError(null);
    setLoadingLive(false);
  }, [task?.noteKey]);

  useEffect(() => {
    if (!task) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [task, onClose]);

  if (!task) return null;

  const queries = buildTaskSearchQueries(task);
  const rules = getRelevantRules(task);
  const linkedScriptId = getLinkedScriptId(task);
  const linkedScript = linkedScriptId
    ? WHATSAPP_SCRIPTS.find((s) => s.id === linkedScriptId) ?? null
    : null;
  const phaseMeta = task.phase
    ? CAMPAIGN_FILTERS.find((c) => c.id === task.phase) ?? null
    : null;
  const laneStyle = LANE_STYLES[task.lane];

  const handleCopyLinkedScript = async () => {
    if (!linkedScript) return;
    try {
      await navigator.clipboard.writeText(linkedScript.body);
      setCopiedScript(true);
      onNotify(`Copied "${linkedScript.title}" script`);
      window.setTimeout(() => setCopiedScript(false), 1800);
    } catch {
      onNotify('Could not copy script on this browser');
    }
  };

  const handleRunLiveLookup = async () => {
    if (!fetchGuide) return;
    setLoadingLive(true);
    setLiveError(null);
    try {
      const res = await fetchGuide(task);
      setLiveResult(res);
    } catch {
      setLiveError('Live guide lookup failed. Use the Google Search links below.');
    } finally {
      setLoadingLive(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Playbook for ${task.dateLabel}`}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#0D0D10]/45 backdrop-blur-[2px] flex justify-end"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[500px] h-full bg-white text-[#0D0D10] shadow-[0_0_50px_rgba(13,13,16,0.22)] flex flex-col overflow-hidden"
      >
        {/* Sticky Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-black/[0.06] flex items-center justify-between gap-3 shrink-0 bg-white">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="h-4 w-4 text-[#0D0D10] shrink-0" />
            <span className="text-xs font-mono font-semibold text-[#6B707A] truncate">
              Playbook · {task.dateLabel}
              {task.week ? ` · ${task.week}` : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close playbook drawer"
            className="h-9 w-9 rounded-full bg-[#F4F5F7] hover:bg-[#ECEEF0] flex items-center justify-center text-[#0D0D10] cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
          {/* Task Grounding */}
          <section className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold"
                style={{ backgroundColor: laneStyle.bg, color: laneStyle.text }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: laneStyle.dot }}
                  aria-hidden="true"
                />
                {task.lane}
              </span>
              {phaseMeta && (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#6B707A]">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: phaseMeta.color }}
                    aria-hidden="true"
                  />
                  {phaseMeta.label}
                </span>
              )}
              <span className="text-[11px] text-[#6B707A]">
                · {task.kind === 'prep' ? 'Pre-Jan Prep' : 'Daily Action'}
              </span>
            </div>

            <h2 className="font-display text-xl font-bold tracking-tight text-[#0D0D10] leading-snug">
              {task.title}
            </h2>

            {task.post && (
              <div className="rounded-[18px] bg-[#F6F6F7] p-3.5 text-xs sm:text-sm">
                <span className="font-semibold text-[#0D0D10]">Planned post: </span>
                <span className="text-[#6B707A]">{task.post}</span>
              </div>
            )}

            {task.why && (
              <div className="rounded-[18px] bg-[#F6F6F7] p-3.5 text-xs leading-relaxed">
                <span className="font-semibold text-[#0D0D10]">Why it matters: </span>
                <span className="text-[#6B707A]">{task.why}</span>
              </div>
            )}
          </section>

          {/* Linked WhatsApp Script */}
          {linkedScript && (
            <section className="rounded-[22px] border border-black/[0.08] bg-white p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-medium text-[#6B707A]">
                    Linked WhatsApp script · {linkedScript.tag}
                  </div>
                  <h3 className="text-sm font-bold text-[#0D0D10]">{linkedScript.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={handleCopyLinkedScript}
                  className={`min-h-[34px] px-3 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer shrink-0 transition-colors ${
                    copiedScript ? 'bg-[#16A34A] text-white' : 'mono-btn-primary'
                  }`}
                >
                  {copiedScript ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <p className="text-xs leading-relaxed text-[#6B707A]">{linkedScript.body}</p>
            </section>
          )}

          {/* Relevant Rules (#1–#27) */}
          <section className="rounded-[22px] bg-[#F6F6F7] p-4 space-y-3">
            <h3 className="text-xs font-bold text-[#0D0D10]">
              PDF rules &amp; guardrails (#1–#27)
            </h3>
            <ul className="space-y-2.5">
              {rules.map((r) => (
                <li key={r.number} className="text-xs leading-relaxed flex items-start gap-2.5">
                  <span className="font-mono tabular-nums font-bold text-[#0D0D10] shrink-0 w-7">
                    #{r.number}
                  </span>
                  <div className="min-w-0">
                    <span className="text-[#0D0D10] font-medium">{r.rule}</span>{' '}
                    <span className="text-[#6B707A]">({r.why})</span>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {/* Never-List Warning */}
          <section className="rounded-[22px] border border-[#FCA5A5]/60 bg-[#FEF2F2]/60 p-4 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#B91C1C]">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>Never-list reminders</span>
            </div>
            <ul className="space-y-1 text-xs text-[#7F1D1D] leading-relaxed">
              {NEVER_LIST.slice(0, 3).map((item) => (
                <li key={item}>· {item}</li>
              ))}
            </ul>
          </section>

          {/* Search Guide Builder */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Search className="h-3.5 w-3.5 text-[#0D0D10]" />
                <h3 className="text-xs font-bold text-[#0D0D10]">Search guide builder</h3>
              </div>
              {fetchGuide ? (
                <button
                  type="button"
                  onClick={handleRunLiveLookup}
                  disabled={loadingLive}
                  className="mono-btn-secondary min-h-[30px] px-3 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="h-3 w-3" />
                  <span>{loadingLive ? 'Looking up…' : 'Run live lookup'}</span>
                </button>
              ) : (
                <span className="text-[11px] text-[#6B707A]">Live lookup off</span>
              )}
            </div>

            {liveError && (
              <p className="text-xs text-[#B91C1C] bg-[#FEE2E2] rounded-xl px-3 py-2">{liveError}</p>
            )}

            {liveResult && (
              <div className="rounded-[18px] bg-[#F6F6F7] p-3.5 text-xs text-[#0D0D10] space-y-2">
                <p className="leading-relaxed">{liveResult.summary}</p>
                {liveResult.links && liveResult.links.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {liveResult.links.map((l) => (
                      <a
                        key={l.url}
                        href={l.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline font-semibold"
                      >
                        {l.title}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="space-y-2">
              {queries.map((item) => (
                <a
                  key={item.q}
                  href={`https://www.google.com/search?q=${encodeURIComponent(item.q)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-start justify-between gap-3 rounded-[18px] border border-black/[0.08] bg-white hover:bg-[#F6F6F7] px-4 py-3 transition-colors group"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs font-semibold text-[#0D0D10]">{item.title}</div>
                    <div className="text-[11px] text-[#6B707A] leading-snug">{item.q}</div>
                  </div>
                  <ExternalLink className="h-3.5 w-3.5 text-[#6B707A] group-hover:text-[#0D0D10] shrink-0 mt-0.5" />
                </a>
              ))}
            </div>
          </section>

          {/* Team Guide Notes */}
          <section className="space-y-1.5">
            <label
              htmlFor={`playbook-note-${task.noteKey}`}
              className="block text-xs font-bold text-[#0D0D10]"
            >
              Team guide notes &amp; blockers
            </label>
            <textarea
              id={`playbook-note-${task.noteKey}`}
              rows={4}
              value={noteValue}
              onChange={(e) => onSaveNote(task.noteKey, e.target.value)}
              placeholder="Save verified dates, supplier quotes, mockup links, or blocker updates..."
              className="w-full rounded-[18px] bg-[#F4F5F7] px-4 py-3 text-xs sm:text-sm text-[#0D0D10] placeholder:text-[#8E939E] focus:outline-none focus:ring-2 focus:ring-[#0D0D10] focus:bg-white resize-none"
            />
            <p className="text-[11px] text-[#6B707A]">
              Auto-saved locally on this device and synced with this task row.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
