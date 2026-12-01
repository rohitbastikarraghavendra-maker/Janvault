import { useEffect, useState, type MouseEvent } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Pause,
  Play,
} from 'lucide-react';

interface WalkthroughStage {
  indexLabel: string;
  headerLabel: string;
}

const STAGES: WalkthroughStage[] = [
  { indexLabel: '1 / 8', headerLabel: 'ASK' },
  { indexLabel: '2 / 8', headerLabel: 'INTENT' },
  { indexLabel: '3 / 8', headerLabel: 'SUITABILITY' },
  { indexLabel: '4 / 8', headerLabel: 'AUTHORITY' },
  { indexLabel: '5 / 8', headerLabel: 'DRAFT' },
  { indexLabel: '6 / 8', headerLabel: 'CHECKS' },
  { indexLabel: '7 / 8', headerLabel: 'FILE' },
  { indexLabel: '8 / 8', headerLabel: 'FOLLOW UP' },
];

export function WalkthroughWidget() {
  const [stageIndex, setStageIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      setStageIndex((prev) => (prev + 1) % STAGES.length);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [paused]);

  const handleTogglePause = () => {
    setPaused((prev) => !prev);
  };

  const handlePrev = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setStageIndex((prev) => (prev - 1 + STAGES.length) % STAGES.length);
  };

  const handleNext = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setStageIndex((prev) => (prev + 1) % STAGES.length);
  };

  const handleSelectDot = (e: MouseEvent<HTMLButtonElement>, idx: number) => {
    e.stopPropagation();
    setStageIndex(idx);
  };

  const current = STAGES[stageIndex];

  return (
    <div
      role="region"
      aria-label="8-stage RTI workflow walkthrough"
      onClick={handleTogglePause}
      className="mt-7 rounded-xl border border-white/15 bg-[rgba(255,255,255,0.07)] backdrop-blur-sm p-4 sm:p-5 cursor-pointer select-none transition-colors hover:bg-[rgba(255,255,255,0.09)]"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <span className="text-[11px] font-bold tabular-nums tracking-wider text-primary-300">
            {current.indexLabel}
          </span>
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white">
            {current.headerLabel}
          </span>
        </div>

        <span className="inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-primary-200/90">
          {paused ? (
            <>
              <Play size={11} />
              Paused · click to resume
            </>
          ) : (
            <>
              <Pause size={11} />
              Click to pause
            </>
          )}
        </span>
      </div>

      {/* Fixed-height Viewport preventing vertical layout jump */}
      <div className="h-[208px] sm:h-[196px] overflow-hidden pt-3.5 flex flex-col justify-center">
        <div
          key={stageIndex}
          style={{ animation: 'rti-slide-in 0.28s ease-out both' }}
          className="w-full"
        >
          {stageIndex === 0 && (
            <div className="space-y-3">
              <p className="text-sm leading-relaxed text-white/95 italic">
                &ldquo;How much did the Ministry of Health spend on government hospitals in 2025?&rdquo;
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-primary-500/30 border border-primary-300/35 text-primary-100">
                  Central govt
                </span>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-primary-500/30 border border-primary-300/35 text-primary-100">
                  Health
                </span>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-primary-500/30 border border-primary-300/35 text-primary-100">
                  Expenditure
                </span>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-white/15 border border-white/20 text-white/90 tabular-nums">
                  2025
                </span>
              </div>
            </div>
          )}

          {stageIndex === 1 && (
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-lg bg-white/10 border border-white/10 p-2.5">
                <p className="text-[10px] uppercase tracking-wider text-primary-200">
                  Subject
                </p>
                <p className="mt-1 font-semibold text-white">
                  Hospital expenditure
                </p>
              </div>
              <div className="rounded-lg bg-white/10 border border-white/10 p-2.5">
                <p className="text-[10px] uppercase tracking-wider text-primary-200">
                  Jurisdiction Level
                </p>
                <p className="mt-1 font-semibold text-white">Central Govt</p>
              </div>
              <div className="rounded-lg bg-white/10 border border-white/10 p-2.5">
                <p className="text-[10px] uppercase tracking-wider text-primary-200">
                  Time Period
                </p>
                <p className="mt-1 font-semibold text-white tabular-nums">2025</p>
              </div>
              <div className="rounded-lg bg-white/10 border border-white/10 p-2.5">
                <p className="text-[10px] uppercase tracking-wider text-primary-200">
                  Record Type
                </p>
                <p className="mt-1 font-semibold text-white">
                  Budget &amp; accounts
                </p>
              </div>
            </div>
          )}

          {stageIndex === 2 && (
            <div className="space-y-2.5">
              <div className="rounded-lg bg-amber-500/20 border border-amber-400/40 px-3 py-2 flex items-start gap-2">
                <AlertTriangle
                  size={15}
                  className="text-amber-300 shrink-0 mt-0.5"
                />
                <div className="text-xs leading-snug">
                  <p className="font-semibold text-amber-200">
                    Looks like a grievance
                  </p>
                  <p className="text-white/85 mt-0.5">
                    &ldquo;The road outside my house is broken&rdquo;
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg bg-white/10 border border-white/15 p-2.5 text-white/90 font-medium">
                  Get it fixed &rarr; Grievance portal
                </div>
                <div className="rounded-lg bg-primary-500/25 border border-primary-300/40 p-2.5 text-white font-semibold">
                  Get records &rarr; Continue with RTI
                </div>
              </div>
            </div>
          )}

          {stageIndex === 3 && (
            <div className="rounded-lg bg-white/10 border border-white/15 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  HIGH CONFIDENCE
                </span>
                <span className="text-xs font-bold tabular-nums text-emerald-300">
                  92% MATCH
                </span>
              </div>
              <p className="text-sm font-semibold text-white">
                Ministry of Health and Family Welfare
              </p>
              <div className="h-2 w-full rounded-full bg-white/15 overflow-hidden">
                <div className="h-full w-[92%] rounded-full bg-emerald-500" />
              </div>
              <p className="text-[11px] text-white/80">
                CPIO · Nirman Bhawan, New Delhi · Central Jurisdiction
              </p>
            </div>
          )}

          {stageIndex === 4 && (
            <div className="rounded-lg bg-white/10 border border-white/15 p-3 text-xs space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-primary-200">
                Section 6 RTI Application
              </p>
              <p className="text-white/95">
                1. Total budget sanctioned &amp; actual hospital expenditure in 2025.
              </p>
              <p className="text-white/90">
                2. Category-wise breakup (infrastructure, equipment, salaries).
              </p>
              <p className="text-white/85">
                3. Unit-wise allocations &amp; utilization certificates.
              </p>
            </div>
          )}

          {stageIndex === 5 && (
            <ul className="space-y-1.5 text-xs">
              {[
                'Authority identified (MoHFW)',
                'Jurisdiction determined (Central)',
                'Clearly asks for identifiable records',
                'Specific enough to act on (2025)',
                'Within 3,000-character limit',
              ].map((label) => (
                <li
                  key={label}
                  className="flex items-center gap-2 text-white/95"
                >
                  <span className="w-4 h-4 rounded-full bg-emerald-500/25 text-emerald-300 flex items-center justify-center shrink-0">
                    <Check size={11} strokeWidth={3} />
                  </span>
                  <span>{label}</span>
                </li>
              ))}
            </ul>
          )}

          {stageIndex === 6 && (
            <div className="rounded-lg bg-white/10 border border-white/15 p-3.5 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-white/85">Simulated Mobile OTP</span>
                <span className="font-mono font-semibold text-emerald-300">
                  123456 · Verified
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-white/85">Statutory RTI Fee</span>
                <span className="font-semibold text-white">₹10 · Paid (Demo)</span>
              </div>
              <div className="pt-2 border-t border-white/15 flex items-center justify-between">
                <span className="text-primary-200 uppercase text-[10px] font-semibold tracking-wider">
                  Registration No.
                </span>
                <span className="font-mono font-bold text-sm text-white">
                  RTI/2026/00001
                </span>
              </div>
            </div>
          )}

          {stageIndex === 7 && (
            <div className="rounded-lg bg-white/10 border border-white/15 p-3.5 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300">
                  <Clock size={13} />
                  30-Day Statutory Window
                </span>
                <span className="font-bold tabular-nums text-red-300">
                  Day 31 · Overdue
                </span>
              </div>
              <p className="text-white/85 leading-relaxed">
                No reply within 30 days under Section 7(1). Deemed refusal under Section 7(2).
              </p>
              <div className="rounded bg-primary-500/25 border border-primary-300/35 px-2.5 py-1.5 text-primary-100 font-semibold">
                Section 19(1) First Appeal unlocked &rarr;
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer: 8-dot morphing indicator + Prev/Next controls */}
      <div className="pt-3 border-t border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-1.5" role="tablist" aria-label="Walkthrough stages">
          {STAGES.map((stage, idx) => {
            const active = idx === stageIndex;
            return (
              <button
                key={stage.headerLabel}
                type="button"
                aria-label={`Stage ${idx + 1}: ${stage.headerLabel}`}
                aria-selected={active}
                onClick={(e) => handleSelectDot(e, idx)}
                className={
                  active
                    ? 'h-1.5 w-3 rounded-full bg-primary-400 transition-all duration-300'
                    : 'h-1.5 w-1.5 rounded-full bg-white/30 hover:bg-white/55 transition-all duration-300'
                }
              />
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous stage"
            className="w-7 h-7 rounded-md border border-white/15 bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
          >
            <ChevronLeft size={13} />
          </button>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next stage"
            className="w-7 h-7 rounded-md border border-white/15 bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
          >
            <ChevronRight size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}
