export type ReviewRating = "again" | "hard" | "good" | "easy";

export interface SpacedRepetitionState {
  easeFactor: number;
  interval: number;
  repetitions: number;
}

export interface SpacedRepetitionResult extends SpacedRepetitionState {
  nextReviewAt: Date;
  lastReviewedAt: Date;
  mastered: boolean;
  quality: number;
}

const RATING_QUALITY: Record<ReviewRating, number> = {
  again: 1,
  hard: 3,
  good: 4,
  easy: 5,
};

/**
 * Calculates the next SM-2 spaced repetition schedule for a flashcard.
 */
export function calculateNextReview(
  current: SpacedRepetitionState,
  rating: ReviewRating,
  now: Date = new Date()
): SpacedRepetitionResult {
  const quality = RATING_QUALITY[rating];
  let { easeFactor, interval, repetitions } = current;

  if (rating === "again") {
    repetitions = 0;
    interval = 0;
    easeFactor = Math.max(1.3, Number((easeFactor - 0.2).toFixed(2)));
    const nextReviewAt = new Date(now.getTime() + 10 * 60 * 1000);

    return {
      easeFactor,
      interval,
      repetitions,
      nextReviewAt,
      lastReviewedAt: now,
      mastered: false,
      quality,
    };
  }

  const delta = 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02);
  easeFactor = Math.max(1.3, Number((easeFactor + delta).toFixed(2)));

  if (repetitions === 0) {
    if (rating === "easy") {
      interval = 4;
      repetitions = 2;
    } else {
      interval = 1;
      repetitions = 1;
    }
  } else if (repetitions === 1) {
    if (rating === "hard") {
      interval = 2;
    } else if (rating === "good") {
      interval = 6;
    } else {
      interval = 8;
    }
    repetitions = 2;
  } else {
    if (rating === "hard") {
      interval = Math.max(interval + 1, Math.round(interval * 1.2));
    } else if (rating === "good") {
      interval = Math.max(interval + 1, Math.round(interval * easeFactor));
    } else {
      interval = Math.max(interval + 2, Math.round(interval * easeFactor * 1.3));
    }
    repetitions += 1;
  }

  const nextReviewAt = new Date(now.getTime() + interval * 24 * 60 * 60 * 1000);
  const mastered = repetitions >= 2 && interval >= 6;

  return {
    easeFactor,
    interval,
    repetitions,
    nextReviewAt,
    lastReviewedAt: now,
    mastered,
    quality,
  };
}

/**
 * Formats the interval preview shown on spaced-repetition rating buttons.
 */
export function formatIntervalPreview(
  current: SpacedRepetitionState,
  rating: ReviewRating
): string {
  const result = calculateNextReview(current, rating);
  if (result.interval === 0) {
    return "10 min";
  }
  if (result.interval === 1) {
    return "1 day";
  }
  if (result.interval < 14) {
    return `${result.interval} days`;
  }
  if (result.interval < 30) {
    const weeks = Math.round(result.interval / 7);
    return `${weeks} wk${weeks > 1 ? "s" : ""}`;
  }
  const months = Math.round(result.interval / 30);
  return `${months} mo${months > 1 ? "s" : ""}`;
}

/**
 * Returns true if a flashcard is due for spaced repetition review.
 */
export function isCardDue(
  nextReviewAt: string | Date,
  now: Date = new Date()
): boolean {
  return new Date(nextReviewAt).getTime() <= now.getTime();
}
