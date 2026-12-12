"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  FileText,
  Layers,
  Plus,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type { DeckDTO, FlashcardDTO } from "@/types/study";
import {
  formatIntervalPreview,
  isCardDue,
  type ReviewRating,
} from "@/lib/spaced-repetition";

interface FlashcardStageProps {
  mode: "due-queue" | "deck";
  deck: DeckDTO | null;
  allDecks: DeckDTO[];
  onRateCard: (cardId: string, rating: ReviewRating) => Promise<void>;
  onToggleMastered: (cardId: string, mastered: boolean) => Promise<void>;
  onEditCard: (
    cardId: string,
    question: string,
    answer: string
  ) => Promise<void>;
  onDeleteCard: (cardId: string) => Promise<void>;
  onAddCard: (
    deckId: string,
    question: string,
    answer: string
  ) => Promise<void>;
  onRenameDeck: (deckId: string, topic: string) => Promise<void>;
  onOpenGenerator: () => void;
}

const RATING_BUTTONS: {
  rating: ReviewRating;
  label: string;
  shortcut: string;
  className: string;
}[] = [
  {
    rating: "again",
    label: "Again",
    shortcut: "1",
    className:
      "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20",
  },
  {
    rating: "hard",
    label: "Hard",
    shortcut: "2",
    className:
      "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300 dark:hover:bg-amber-500/20",
  },
  {
    rating: "good",
    label: "Good",
    shortcut: "3",
    className:
      "border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300 dark:hover:bg-indigo-500/20",
  },
  {
    rating: "easy",
    label: "Easy",
    shortcut: "4",
    className:
      "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/20",
  },
];

export function FlashcardStage({
  mode,
  deck,
  allDecks,
  onRateCard,
  onToggleMastered,
  onEditCard,
  onDeleteCard,
  onAddCard,
  onRenameDeck,
  onOpenGenerator,
}: FlashcardStageProps) {
  const [studyTab, setStudyTab] = useState<"spaced" | "browse">("spaced");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [shuffledIds, setShuffledIds] = useState<string[] | null>(null);
  const [showNotes, setShowNotes] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newQuestion, setNewQuestion] = useState("");
  const [newAnswer, setNewAnswer] = useState("");
  const [editingCard, setEditingCard] = useState<FlashcardDTO | null>(null);
  const [editQuestion, setEditQuestion] = useState("");
  const [editAnswer, setEditAnswer] = useState("");
  const [renamingDeck, setRenamingDeck] = useState(false);
  const [deckTopicDraft, setDeckTopicDraft] = useState("");
  const [sessionReviewed, setSessionReviewed] = useState(0);

  const deckTopicById = useMemo(() => {
    const map = new Map<string, string>();
    for (const d of allDecks) {
      map.set(d.id, d.topic);
    }
    return map;
  }, [allDecks]);

  const sourceCards: FlashcardDTO[] = useMemo(() => {
    if (mode === "due-queue") {
      return allDecks
        .flatMap((d) => d.flashcards)
        .filter((card) => isCardDue(card.nextReviewAt))
        .sort(
          (a, b) =>
            new Date(a.nextReviewAt).getTime() -
            new Date(b.nextReviewAt).getTime()
        );
    }
    if (!deck) return [];
    if (studyTab === "spaced") {
      return deck.flashcards.filter((card) => isCardDue(card.nextReviewAt));
    }
    return deck.flashcards;
  }, [mode, allDecks, deck, studyTab]);

  const cards: FlashcardDTO[] = useMemo(() => {
    if (!shuffledIds) return sourceCards;
    const byId = new Map(sourceCards.map((c) => [c.id, c]));
    const ordered = shuffledIds
      .map((id) => byId.get(id))
      .filter((c): c is FlashcardDTO => Boolean(c));
    const missing = sourceCards.filter((c) => !shuffledIds.includes(c.id));
    return [...ordered, ...missing];
  }, [sourceCards, shuffledIds]);

  const safeIndex =
    cards.length === 0 ? 0 : Math.min(currentIndex, cards.length - 1);
  const activeCard = cards[safeIndex] ?? null;

  const handleNext = useCallback(() => {
    if (cards.length <= 1) return;
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev + 1) % cards.length);
  }, [cards.length]);

  const handlePrev = useCallback(() => {
    if (cards.length <= 1) return;
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev - 1 + cards.length) % cards.length);
  }, [cards.length]);

  const handleRate = useCallback(
    async (rating: ReviewRating) => {
      if (!activeCard || submitting) return;
      setSubmitting(true);
      try {
        await onRateCard(activeCard.id, rating);
        setSessionReviewed((prev) => prev + 1);
        setIsFlipped(false);
        if (studyTab === "browse" && cards.length > 1) {
          setCurrentIndex((prev) => (prev + 1) % cards.length);
        }
      } finally {
        setSubmitting(false);
      }
    },
    [activeCard, submitting, onRateCard, studyTab, cards.length]
  );

  const handleShuffle = () => {
    const ids = [...sourceCards.map((c) => c.id)];
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    setShuffledIds(ids);
    setCurrentIndex(0);
    setIsFlipped(false);
  };

  // Keyboard shortcuts for fast study flow
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (!activeCard) return;

      if (e.code === "Space") {
        e.preventDefault();
        setIsFlipped((prev) => !prev);
      } else if (e.code === "ArrowRight") {
        e.preventDefault();
        handleNext();
      } else if (e.code === "ArrowLeft") {
        e.preventDefault();
        handlePrev();
      } else if (e.key.toLowerCase() === "m") {
        e.preventDefault();
        onToggleMastered(activeCard.id, !activeCard.mastered);
      } else if (isFlipped && studyTab === "spaced") {
        if (e.key === "1") handleRate("again");
        if (e.key === "2") handleRate("hard");
        if (e.key === "3") handleRate("good");
        if (e.key === "4") handleRate("easy");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    activeCard,
    isFlipped,
    studyTab,
    handleNext,
    handlePrev,
    handleRate,
    onToggleMastered,
  ]);

  const handleSaveNewCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deck || newQuestion.trim().length < 3 || !newAnswer.trim()) return;
    setSubmitting(true);
    try {
      await onAddCard(deck.id, newQuestion.trim(), newAnswer.trim());
      setNewQuestion("");
      setNewAnswer("");
      setShowAddForm(false);
      setStudyTab("browse");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEditCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCard || editQuestion.trim().length < 3 || !editAnswer.trim())
      return;
    setSubmitting(true);
    try {
      await onEditCard(
        editingCard.id,
        editQuestion.trim(),
        editAnswer.trim()
      );
      setEditingCard(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deck || deckTopicDraft.trim().length < 2) return;
    setSubmitting(true);
    try {
      await onRenameDeck(deck.id, deckTopicDraft.trim());
      setRenamingDeck(false);
    } finally {
      setSubmitting(false);
    }
  };

  // Empty library welcome state
  if (allDecks.length === 0) {
    return (
      <div className="flex min-h-[480px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900/50">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500/15 to-violet-500/15 text-indigo-600 dark:text-indigo-400">
          <Sparkles className="h-7 w-7" />
        </div>
        <h2 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
          Welcome to StudyMate AI
        </h2>
        <p className="mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
          Paste your lecture notes or textbook summaries, and AI will turn them
          into interactive flashcards scheduled with SM-2 spaced repetition.
        </p>
        <button
          type="button"
          onClick={onOpenGenerator}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-500/25 transition hover:from-indigo-500 hover:to-violet-500"
        >
          <Sparkles className="h-4 w-4" />
          Generate Your First Deck
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/70 sm:p-6">
      {/* Stage Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
        <div className="min-w-0 flex-1">
          {mode === "due-queue" ? (
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                  <Clock className="h-3 w-3" />
                  Spaced Repetition Queue
                </span>
              </div>
              <h2 className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white sm:text-xl">
                Due Cards Across All Decks
              </h2>
            </div>
          ) : deck ? (
            <div>
              {renamingDeck ? (
                <form
                  onSubmit={handleSaveRename}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={deckTopicDraft}
                    onChange={(e) => setDeckTopicDraft(e.target.value)}
                    autoFocus
                    className="rounded-lg border border-indigo-400 bg-white px-2.5 py-1 text-base font-bold text-slate-900 focus:outline-none dark:bg-slate-950 dark:text-white"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setRenamingDeck(false)}
                    className="rounded-lg px-2 py-1 text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                </form>
              ) : (
                <div className="flex items-center gap-2">
                  <h2 className="truncate text-lg font-bold text-slate-900 dark:text-white sm:text-xl">
                    {deck.topic}
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setDeckTopicDraft(deck.topic);
                      setRenamingDeck(true);
                    }}
                    title="Rename deck"
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                <span>{deck.flashcards.length} total cards</span>
                <span>·</span>
                <span className="text-emerald-600 dark:text-emerald-400">
                  {deck.flashcards.filter((c) => c.mastered).length} mastered
                </span>
                <span>·</span>
                <span className="text-amber-600 dark:text-amber-400">
                  {
                    deck.flashcards.filter((c) => isCardDue(c.nextReviewAt))
                      .length
                  }{" "}
                  due now
                </span>
              </div>
            </div>
          ) : null}
        </div>

        {/* Mode & Deck Actions */}
        <div className="flex flex-wrap items-center gap-2">
          {mode === "deck" && deck && (
            <>
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-950/60">
                <button
                  type="button"
                  onClick={() => {
                    setStudyTab("spaced");
                    setCurrentIndex(0);
                    setIsFlipped(false);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    studyTab === "spaced"
                      ? "bg-white text-indigo-600 shadow-xs dark:bg-slate-800 dark:text-indigo-400"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
                  }`}
                >
                  Spaced Review
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStudyTab("browse");
                    setCurrentIndex(0);
                    setIsFlipped(false);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    studyTab === "browse"
                      ? "bg-white text-indigo-600 shadow-xs dark:bg-slate-800 dark:text-indigo-400"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
                  }`}
                >
                  All Cards ({deck.flashcards.length})
                </button>
              </div>

              {deck.sourceNotes && (
                <button
                  type="button"
                  onClick={() => setShowNotes((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    showNotes
                      ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" />
                  Notes
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowAddForm((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Card
              </button>
            </>
          )}

          {cards.length > 1 && (
            <button
              type="button"
              onClick={handleShuffle}
              title="Shuffle current deck order"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Shuffle className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Source Notes */}
      <AnimatePresence>
        {showNotes && deck?.sourceNotes && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Source Study Notes
                </span>
                <button
                  type="button"
                  onClick={() => setShowNotes(false)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="max-h-40 overflow-y-auto whitespace-pre-wrap text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                {deck.sourceNotes}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Collapsible Add Card Form */}
      <AnimatePresence>
        {showAddForm && deck && (
          <motion.form
            onSubmit={handleSaveNewCard}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-4 space-y-2.5 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 dark:border-indigo-500/30 dark:bg-indigo-500/5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                  Add Flashcard to {deck.topic}
                </span>
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <input
                type="text"
                value={newQuestion}
                onChange={(e) => setNewQuestion(e.target.value)}
                placeholder="Question..."
                required
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              <textarea
                rows={2}
                value={newAnswer}
                onChange={(e) => setNewAnswer(e.target.value)}
                placeholder="Answer..."
                required
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  {submitting ? "Adding..." : "Save Card"}
                </button>
              </div>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Main Flashcard Area */}
      {!activeCard ? (
        <div className="flex min-h-[360px] flex-col items-center justify-center py-12 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
            {studyTab === "spaced"
              ? "All due cards reviewed!"
              : "This deck has no cards yet"}
          </h3>
          <p className="mt-1.5 max-w-sm text-sm text-slate-500 dark:text-slate-400">
            {sessionReviewed > 0
              ? `Great session! You reviewed ${sessionReviewed} card${
                  sessionReviewed === 1 ? "" : "s"
                } and updated their spaced repetition intervals.`
              : studyTab === "spaced"
                ? "You're caught up on scheduled reviews. Switch to All Cards to freely revise anytime."
                : "Add a card manually or generate a new AI deck."}
          </p>
          {mode === "deck" && deck && deck.flashcards.length > 0 && (
            <button
              type="button"
              onClick={() => setStudyTab("browse")}
              className="mt-5 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Revise All {deck.flashcards.length} Cards
            </button>
          )}
        </div>
      ) : (
        <div className="mt-5 flex flex-col">
          {/* Card Progress Row */}
          <div className="mb-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Card {safeIndex + 1} of {cards.length}
              </span>
              {mode === "due-queue" && (
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {deckTopicById.get(activeCard.deckId) ?? "Deck"}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onToggleMastered(activeCard.id, !activeCard.mastered)
                }
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  activeCard.mastered
                    ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-300"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {activeCard.mastered ? "Mastered" : "Mark Mastered"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setEditingCard(activeCard);
                  setEditQuestion(activeCard.question);
                  setEditAnswer(activeCard.answer);
                }}
                title="Edit flashcard"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <Edit3 className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => onDeleteCard(activeCard.id)}
                title="Delete flashcard"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Inline Edit Form */}
          {editingCard?.id === activeCard.id ? (
            <form
              onSubmit={handleSaveEditCard}
              className="mb-4 space-y-3 rounded-2xl border border-indigo-300 bg-indigo-50/40 p-5 dark:border-indigo-500/40 dark:bg-indigo-500/5"
            >
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Question
                </label>
                <input
                  type="text"
                  value={editQuestion}
                  onChange={(e) => setEditQuestion(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Answer
                </label>
                <textarea
                  rows={3}
                  value={editAnswer}
                  onChange={(e) => setEditAnswer(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingCard(null)}
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200/70 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                >
                  Save Changes
                </button>
              </div>
            </form>
          ) : (
            /* 3D Interactive Flashcard */
            <div className="perspective-1200">
              <motion.div
                key={activeCard.id}
                onClick={() => setIsFlipped((prev) => !prev)}
                animate={{ rotateY: isFlipped ? 180 : 0 }}
                transition={{
                  duration: 0.45,
                  type: "spring",
                  stiffness: 250,
                  damping: 24,
                }}
                className="transform-style-3d relative min-h-[290px] w-full cursor-pointer select-none sm:min-h-[320px]"
              >
                {/* Front Face (Question) */}
                <div className="backface-hidden absolute inset-0 flex flex-col justify-between rounded-2xl border border-slate-200 bg-gradient-to-br from-white via-slate-50/70 to-indigo-50/40 p-6 shadow-md shadow-slate-200/50 dark:border-slate-700/80 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/30 dark:shadow-none sm:p-8">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                      <BookOpen className="h-3.5 w-3.5" />
                      Question
                    </span>
                    <span className="text-xs font-medium text-slate-400">
                      {activeCard.repetitions === 0
                        ? "New card"
                        : `Interval: ${activeCard.interval}d · Ease ${activeCard.easeFactor.toFixed(2)}`}
                    </span>
                  </div>

                  <div className="my-auto py-4 text-center">
                    <p className="text-lg font-semibold leading-relaxed text-slate-900 dark:text-white sm:text-xl">
                      {activeCard.question}
                    </p>
                  </div>

                  <div className="flex items-center justify-center gap-2 text-xs text-slate-400">
                    <Layers className="h-3.5 w-3.5" />
                    <span>Click card or press Space to reveal answer</span>
                  </div>
                </div>

                {/* Back Face (Answer) */}
                <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/60 via-white to-violet-50/60 p-6 shadow-md shadow-indigo-100/50 dark:border-indigo-500/30 dark:from-indigo-950/40 dark:via-slate-900 dark:to-violet-950/30 dark:shadow-none sm:p-8">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Answer
                    </span>
                    <span className="text-xs text-slate-400">
                      Click to flip back
                    </span>
                  </div>

                  <div className="my-auto py-4 text-center">
                    <p className="text-base leading-relaxed text-slate-800 dark:text-slate-100 sm:text-lg">
                      {activeCard.answer}
                    </p>
                  </div>

                  <div className="text-center text-xs text-slate-400">
                    {studyTab === "spaced"
                      ? "Rate how well you recalled this card below"
                      : "Use arrows or rating buttons to record progress"}
                  </div>
                </div>
              </motion.div>
            </div>
          )}

          {/* Controls: Spaced Repetition Rating OR Browse Navigation */}
          <div className="mt-5">
            {isFlipped || studyTab === "spaced" ? (
              <div className="space-y-3">
                {!isFlipped ? (
                  <div className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={handlePrev}
                      disabled={cards.length <= 1}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Prev
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsFlipped(true)}
                      className="flex-1 max-w-xs rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-500/20 transition hover:bg-indigo-500"
                    >
                      Show Answer
                    </button>

                    <button
                      type="button"
                      onClick={handleNext}
                      disabled={cards.length <= 1}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      Next
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {RATING_BUTTONS.map((btn) => {
                      const preview = formatIntervalPreview(
                        {
                          easeFactor: activeCard.easeFactor,
                          interval: activeCard.interval,
                          repetitions: activeCard.repetitions,
                        },
                        btn.rating
                      );
                      return (
                        <button
                          key={btn.rating}
                          type="button"
                          disabled={submitting}
                          onClick={() => handleRate(btn.rating)}
                          className={`flex flex-col items-center rounded-xl border px-3 py-2.5 transition active:scale-[0.98] disabled:opacity-50 ${btn.className}`}
                        >
                          <div className="flex items-center gap-1.5 text-xs font-bold">
                            <span>{btn.label}</span>
                            <kbd className="hidden rounded bg-black/10 px-1.5 py-0.5 font-mono text-[10px] dark:bg-white/10 sm:inline">
                              {btn.shortcut}
                            </kbd>
                          </div>
                          <span className="mt-0.5 text-[11px] opacity-80">
                            {preview}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handlePrev}
                  disabled={cards.length <= 1}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </button>

                <button
                  type="button"
                  onClick={() => setIsFlipped((prev) => !prev)}
                  className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
                >
                  Flip Card
                </button>

                <button
                  type="button"
                  onClick={handleNext}
                  disabled={cards.length <= 1}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}

            <div className="mt-4 hidden items-center justify-center gap-4 text-[11px] text-slate-400 sm:flex">
              <span>
                <kbd className="rounded border border-slate-200 px-1.5 py-0.5 font-mono dark:border-slate-700">
                  Space
                </kbd>{" "}
                Flip
              </span>
              <span>
                <kbd className="rounded border border-slate-200 px-1.5 py-0.5 font-mono dark:border-slate-700">
                  ← / →
                </kbd>{" "}
                Navigate
              </span>
              <span>
                <kbd className="rounded border border-slate-200 px-1.5 py-0.5 font-mono dark:border-slate-700">
                  1–4
                </kbd>{" "}
                Rate Recall
              </span>
              <span>
                <kbd className="rounded border border-slate-200 px-1.5 py-0.5 font-mono dark:border-slate-700">
                  M
                </kbd>{" "}
                Toggle Mastered
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
