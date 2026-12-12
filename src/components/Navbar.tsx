"use client";

import { Brain, Flame, Plus, Sparkles, Clock } from "lucide-react";

interface NavbarProps {
  dueCount: number;
  streakDays: number;
  onOpenGenerator: () => void;
  onStartDueReview: () => void;
}

export function Navbar({
  dueCount,
  streakDays,
  onOpenGenerator,
  onStartDueReview,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#0b1120]/85">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-purple-600 text-white shadow-sm shadow-indigo-500/30">
            <Brain className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                StudyMate AI
              </span>
              <span className="hidden rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-600/15 dark:bg-indigo-500/10 dark:text-indigo-300 dark:ring-indigo-400/20 sm:inline-flex">
                Spaced Repetition
              </span>
            </div>
            <p className="hidden text-xs text-slate-500 dark:text-slate-400 sm:block">
              Turn notes into high-retention flashcards
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {streakDays > 0 && (
            <div
              className="hidden items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300 md:flex"
              title="Consecutive days reviewed"
            >
              <Flame className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
              <span>{streakDays}d streak</span>
            </div>
          )}

          <button
            type="button"
            onClick={onStartDueReview}
            disabled={dueCount === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 sm:text-sm"
          >
            <Clock className="h-4 w-4 text-indigo-500" />
            <span className="hidden sm:inline">Review Due</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
                dueCount > 0
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
              }`}
            >
              {dueCount}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenGenerator}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm shadow-indigo-500/25 transition hover:from-indigo-500 hover:to-violet-500 active:scale-[0.98] sm:text-sm"
          >
            <Sparkles className="h-4 w-4 hidden sm:block" />
            <Plus className="h-4 w-4 sm:hidden" />
            <span>New AI Deck</span>
          </button>
        </div>
      </div>
    </header>
  );
}
