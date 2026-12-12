"use client";

import { useMemo, useState } from "react";
import { Clock, Layers, Plus, Search, Trash2 } from "lucide-react";
import type { DeckDTO } from "@/types/study";
import { isCardDue } from "@/lib/spaced-repetition";

interface DeckSidebarProps {
  decks: DeckDTO[];
  selectedView: "due-queue" | string;
  dueTotalCount: number;
  onSelectView: (view: "due-queue" | string) => void;
  onDeleteDeck: (deckId: string) => Promise<void>;
  onOpenGenerator: () => void;
}

export function DeckSidebar({
  decks,
  selectedView,
  dueTotalCount,
  onSelectView,
  onDeleteDeck,
  onOpenGenerator,
}: DeckSidebarProps) {
  const [search, setSearch] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filteredDecks = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return decks;
    return decks.filter((deck) => deck.topic.toLowerCase().includes(q));
  }, [decks, search]);

  const handleConfirmDelete = async (deckId: string) => {
    setDeletingId(deckId);
    try {
      await onDeleteDeck(deckId);
    } finally {
      setDeletingId(null);
      setConfirmDeleteId(null);
    }
  };

  return (
    <aside className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/70">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
          Study Decks
        </h2>
        <button
          type="button"
          onClick={onOpenGenerator}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-indigo-600 transition hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-500/10"
        >
          <Plus className="h-3.5 w-3.5" />
          New
        </button>
      </div>

      <div className="relative mt-3">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search decks..."
          className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700/80 dark:bg-slate-950/60 dark:text-slate-100 dark:focus:bg-slate-950"
        />
      </div>

      <div className="mt-3 space-y-1.5">
        <button
          type="button"
          onClick={() => onSelectView("due-queue")}
          className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition ${
            selectedView === "due-queue"
              ? "bg-indigo-600 text-white shadow-sm shadow-indigo-500/25"
              : "bg-slate-50 text-slate-700 hover:bg-slate-100 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:bg-slate-800"
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Clock className="h-4 w-4 shrink-0" />
            <div>
              <p className="text-xs font-semibold">Smart Due Queue</p>
              <p
                className={`text-[11px] ${
                  selectedView === "due-queue"
                    ? "text-indigo-100"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                All due cards across decks
              </p>
            </div>
          </div>
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-bold ${
              selectedView === "due-queue"
                ? "bg-white/20 text-white"
                : "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300"
            }`}
          >
            {dueTotalCount}
          </span>
        </button>
      </div>

      <div className="mt-4 flex-1 space-y-2 overflow-y-auto pr-0.5 max-h-[460px]">
        {filteredDecks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center dark:border-slate-800">
            <Layers className="mx-auto h-7 w-7 text-slate-300 dark:text-slate-600" />
            <p className="mt-2 text-xs font-medium text-slate-600 dark:text-slate-400">
              {decks.length === 0
                ? "No decks yet. Generate your first deck from study notes!"
                : "No decks match your search."}
            </p>
          </div>
        ) : (
          filteredDecks.map((deck) => {
            const total = deck.flashcards.length;
            const mastered = deck.flashcards.filter((c) => c.mastered).length;
            const due = deck.flashcards.filter((c) =>
              isCardDue(c.nextReviewAt)
            ).length;
            const pct = total > 0 ? Math.round((mastered / total) * 100) : 0;
            const isSelected = selectedView === deck.id;

            return (
              <div
                key={deck.id}
                className={`group rounded-xl border p-3 transition ${
                  isSelected
                    ? "border-indigo-500 bg-indigo-50/70 shadow-xs dark:border-indigo-500/60 dark:bg-indigo-500/10"
                    : "border-slate-200/80 bg-white hover:border-slate-300 hover:bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/40 dark:hover:border-slate-700 dark:hover:bg-slate-800/50"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectView(deck.id)}
                    className="flex-1 text-left"
                  >
                    <p className="line-clamp-1 text-sm font-semibold text-slate-900 dark:text-white">
                      {deck.topic}
                    </p>
                    <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>{total} cards</span>
                      <span>·</span>
                      <span>{pct}% mastered</span>
                      {due > 0 && (
                        <>
                          <span>·</span>
                          <span className="font-medium text-amber-600 dark:text-amber-400">
                            {due} due
                          </span>
                        </>
                      )}
                    </div>
                  </button>

                  {confirmDeleteId === deck.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={deletingId === deck.id}
                        onClick={() => handleConfirmDelete(deck.id)}
                        className="rounded-md bg-rose-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                      >
                        {deletingId === deck.id ? "..." : "Delete"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-md px-1.5 py-1 text-[11px] text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-700"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(deck.id)}
                      title="Delete deck"
                      className="rounded-lg p-1.5 text-slate-400 opacity-0 transition hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
