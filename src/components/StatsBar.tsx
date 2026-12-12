"use client";

import { BookOpen, CheckCircle2, Clock, TrendingUp } from "lucide-react";
import type { StudyStatsDTO } from "@/types/study";

interface StatsBarProps {
  stats: StudyStatsDTO;
}

export function StatsBar({ stats }: StatsBarProps) {
  const masteryPercent =
    stats.totalCards > 0
      ? Math.round((stats.masteredCards / stats.totalCards) * 100)
      : 0;

  return (
    <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Study Library
          </span>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400">
            <BookOpen className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {stats.totalDecks}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {stats.totalDecks === 1 ? "deck" : "decks"} · {stats.totalCards}{" "}
            cards
          </span>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Due for Review
          </span>
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-lg ${
              stats.dueCards > 0
                ? "bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400"
                : "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400"
            }`}
          >
            <Clock className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {stats.dueCards}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {stats.dueCards === 0 ? "All caught up!" : "cards ready now"}
          </span>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Mastery Rate
          </span>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-2">
          <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {masteryPercent}%
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {stats.masteredCards}/{stats.totalCards} mastered
          </span>
        </div>
        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-500"
            style={{ width: `${masteryPercent}%` }}
          />
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Reviewed Today
          </span>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-400">
            <TrendingUp className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {stats.reviewedToday}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {stats.streakDays > 0
              ? `${stats.streakDays}-day streak`
              : "Start a streak today"}
          </span>
        </div>
      </div>
    </section>
  );
}
