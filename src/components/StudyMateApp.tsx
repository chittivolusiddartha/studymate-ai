"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import type { DeckDTO, StudyStatsDTO } from "@/types/study";
import type { ReviewRating } from "@/lib/spaced-repetition";
import { Navbar } from "./Navbar";
import { StatsBar } from "./StatsBar";
import { DeckSidebar } from "./DeckSidebar";
import { FlashcardStage } from "./FlashcardStage";
import { GenerateDeckModal } from "./GenerateDeckModal";

const EMPTY_STATS: StudyStatsDTO = {
  totalDecks: 0,
  totalCards: 0,
  masteredCards: 0,
  dueCards: 0,
  reviewedToday: 0,
  streakDays: 0,
};

export function StudyMateApp() {
  const [decks, setDecks] = useState<DeckDTO[]>([]);
  const [stats, setStats] = useState<StudyStatsDTO>(EMPTY_STATS);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedView, setSelectedView] = useState<"due-queue" | string>(
    "due-queue"
  );
  const [generatorOpen, setGeneratorOpen] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);

  const showToast = useCallback(
    (message: string, type: "success" | "error" = "success") => {
      setToast({ message, type });
      setTimeout(() => {
        setToast((current) => (current?.message === message ? null : current));
      }, 3500);
    },
    []
  );

  const applyLoadedPayload = useCallback(
    (data: { decks?: DeckDTO[]; stats?: StudyStatsDTO }) => {
      const fetchedDecks: DeckDTO[] = data.decks ?? [];
      setDecks(fetchedDecks);
      setStats(data.stats ?? EMPTY_STATS);

      setSelectedView((prev) => {
        if (prev === "due-queue") {
          if ((data.stats?.dueCards ?? 0) === 0 && fetchedDecks.length > 0) {
            return fetchedDecks[0].id;
          }
          return prev;
        }
        const stillExists = fetchedDecks.some((d) => d.id === prev);
        return stillExists ? prev : (fetchedDecks[0]?.id ?? "due-queue");
      });
    },
    []
  );

  const fetchDecks = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/decks", { cache: "no-store" });
      const data = await res.json();

      if (!res.ok) {
        setLoadError(data.error || "Failed to load study decks.");
        return;
      }

      applyLoadedPayload(data);
    } catch {
      setLoadError(
        "Unable to connect to the StudyMate API. Verify your PostgreSQL database connection in .env."
      );
    } finally {
      setLoading(false);
    }
  }, [applyLoadedPayload]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/decks", { cache: "no-store" });
        const data = await res.json();
        if (!active) return;

        if (!res.ok) {
          setLoadError(data.error || "Failed to load study decks.");
          return;
        }
        applyLoadedPayload(data);
      } catch {
        if (active) {
          setLoadError(
            "Unable to connect to the StudyMate API. Verify your PostgreSQL database connection in .env."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [applyLoadedPayload]);

  const activeDeck = useMemo(
    () =>
      selectedView === "due-queue"
        ? null
        : (decks.find((d) => d.id === selectedView) ?? null),
    [decks, selectedView]
  );

  const handleDeckCreated = (deck: DeckDTO) => {
    setDecks((prev) => [deck, ...prev]);
    setSelectedView(deck.id);
    showToast(`Created "${deck.topic}" with ${deck.flashcards.length} cards`);
    fetchDecks();
  };

  const handleDeleteDeck = async (deckId: string) => {
    const res = await fetch(`/api/decks/${deckId}`, { method: "DELETE" });
    if (!res.ok) {
      showToast("Failed to delete deck", "error");
      return;
    }
    setDecks((prev) => prev.filter((d) => d.id !== deckId));
    if (selectedView === deckId) {
      setSelectedView("due-queue");
    }
    showToast("Deck deleted");
    fetchDecks();
  };

  const handleRenameDeck = async (deckId: string, topic: string) => {
    const res = await fetch(`/api/decks/${deckId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topic }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Failed to rename deck", "error");
      return;
    }
    setDecks((prev) => prev.map((d) => (d.id === deckId ? data.deck : d)));
    showToast("Deck renamed");
  };

  const handleRateCard = async (cardId: string, rating: ReviewRating) => {
    const res = await fetch(`/api/flashcards/${cardId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rating }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Failed to record review", "error");
      return;
    }

    setDecks((prev) =>
      prev.map((deck) => ({
        ...deck,
        flashcards: deck.flashcards.map((card) =>
          card.id === cardId ? data.flashcard : card
        ),
      }))
    );
    fetchDecks();
  };

  const handleToggleMastered = async (cardId: string, mastered: boolean) => {
    const res = await fetch(`/api/flashcards/${cardId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mastered }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Failed to update mastery", "error");
      return;
    }

    setDecks((prev) =>
      prev.map((deck) => ({
        ...deck,
        flashcards: deck.flashcards.map((card) =>
          card.id === cardId ? data.flashcard : card
        ),
      }))
    );
    fetchDecks();
  };

  const handleEditCard = async (
    cardId: string,
    question: string,
    answer: string
  ) => {
    const res = await fetch(`/api/flashcards/${cardId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question, answer }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Failed to update flashcard", "error");
      return;
    }

    setDecks((prev) =>
      prev.map((deck) => ({
        ...deck,
        flashcards: deck.flashcards.map((card) =>
          card.id === cardId ? data.flashcard : card
        ),
      }))
    );
    showToast("Flashcard updated");
  };

  const handleDeleteCard = async (cardId: string) => {
    const res = await fetch(`/api/flashcards/${cardId}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      showToast("Failed to delete flashcard", "error");
      return;
    }
    setDecks((prev) =>
      prev.map((deck) => ({
        ...deck,
        flashcards: deck.flashcards.filter((card) => card.id !== cardId),
      }))
    );
    showToast("Flashcard removed");
    fetchDecks();
  };

  const handleAddCard = async (
    deckId: string,
    question: string,
    answer: string
  ) => {
    const res = await fetch("/api/flashcards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deckId, question, answer }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Failed to add flashcard", "error");
      return;
    }
    setDecks((prev) =>
      prev.map((deck) =>
        deck.id === deckId
          ? { ...deck, flashcards: [...deck.flashcards, data.flashcard] }
          : deck
      )
    );
    showToast("Flashcard added");
    fetchDecks();
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar
        dueCount={stats.dueCards}
        streakDays={stats.streakDays}
        onOpenGenerator={() => setGeneratorOpen(true)}
        onStartDueReview={() => setSelectedView("due-queue")}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {loadError && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
              <div>
                <p className="font-semibold">Database setup required</p>
                <p className="mt-0.5 text-xs opacity-90">
                  {loadError} Ensure PostgreSQL is running, update{" "}
                  <code className="rounded bg-black/10 px-1 py-0.5 font-mono dark:bg-white/10">
                    DATABASE_URL
                  </code>{" "}
                  in{" "}
                  <code className="rounded bg-black/10 px-1 py-0.5 font-mono dark:bg-white/10">
                    .env
                  </code>
                  , and run{" "}
                  <code className="rounded bg-black/10 px-1 py-0.5 font-mono dark:bg-white/10">
                    npx.cmd prisma db push
                  </code>
                  .
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={fetchDecks}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-500"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        )}

        <StatsBar stats={stats} />

        {loading && decks.length === 0 ? (
          <div className="grid gap-6 lg:grid-cols-[310px_1fr]">
            <div className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/50" />
            <div className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/50" />
          </div>
        ) : (
          <div className="grid items-start gap-6 lg:grid-cols-[310px_1fr]">
            <DeckSidebar
              decks={decks}
              selectedView={selectedView}
              dueTotalCount={stats.dueCards}
              onSelectView={setSelectedView}
              onDeleteDeck={handleDeleteDeck}
              onOpenGenerator={() => setGeneratorOpen(true)}
            />

            <FlashcardStage
              key={selectedView}
              mode={selectedView === "due-queue" ? "due-queue" : "deck"}
              deck={activeDeck}
              allDecks={decks}
              onRateCard={handleRateCard}
              onToggleMastered={handleToggleMastered}
              onEditCard={handleEditCard}
              onDeleteCard={handleDeleteCard}
              onAddCard={handleAddCard}
              onRenameDeck={handleRenameDeck}
              onOpenGenerator={() => setGeneratorOpen(true)}
            />
          </div>
        )}
      </main>

      <GenerateDeckModal
        isOpen={generatorOpen}
        onClose={() => setGeneratorOpen(false)}
        onDeckCreated={handleDeckCreated}
      />

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-lg ${
            toast.type === "error" ? "bg-rose-600" : "bg-slate-900 dark:bg-indigo-600"
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
