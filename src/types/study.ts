export interface FlashcardDTO {
  id: string;
  deckId: string;
  question: string;
  answer: string;
  mastered: boolean;
  easeFactor: number;
  interval: number;
  repetitions: number;
  nextReviewAt: string;
  lastReviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DeckDTO {
  id: string;
  topic: string;
  sourceNotes: string;
  createdAt: string;
  updatedAt: string;
  flashcards: FlashcardDTO[];
}

export interface StudyStatsDTO {
  totalDecks: number;
  totalCards: number;
  masteredCards: number;
  dueCards: number;
  reviewedToday: number;
  streakDays: number;
}
