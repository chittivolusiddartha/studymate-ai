import { z } from "zod";

export const generateDeckSchema = z.object({
  topic: z
    .string()
    .trim()
    .min(2, "Topic must be at least 2 characters long")
    .max(120, "Topic must be under 120 characters"),
  notes: z
    .string()
    .trim()
    .min(30, "Please paste at least 30 characters of study notes")
    .max(15000, "Study notes cannot exceed 15,000 characters"),
  cardCount: z.number().int().min(3).max(15).default(6),
});

export const generateDeckMultipartSchema = z
  .object({
    topic: z
      .string()
      .trim()
      .min(2, "Topic must be at least 2 characters long")
      .max(120, "Topic must be under 120 characters"),
    notes: z
      .string()
      .trim()
      .max(15000, "Study notes cannot exceed 15,000 characters")
      .default(""),
    cardCount: z.coerce.number().int().min(3).max(15).default(6),
    fileCount: z.number().int().min(0).max(5),
  })
  .refine((data) => data.fileCount > 0 || data.notes.length >= 30, {
    message:
      "Please upload at least one photo or PDF, or paste at least 30 characters of study notes",
    path: ["notes"],
  });

export const aiFlashcardsResponseSchema = z.object({
  extractedNotes: z.string().trim().optional(),
  flashcards: z
    .array(
      z.object({
        question: z.string().trim().min(5),
        answer: z.string().trim().min(2),
      })
    )
    .min(1),
});

export const createDeckSchema = z.object({
  topic: z
    .string()
    .trim()
    .min(2, "Topic must be at least 2 characters long")
    .max(120, "Topic must be under 120 characters"),
  sourceNotes: z.string().trim().max(15000).default(""),
  flashcards: z
    .array(
      z.object({
        question: z.string().trim().min(3, "Question is too short").max(2000),
        answer: z.string().trim().min(1, "Answer cannot be empty").max(4000),
      })
    )
    .optional(),
});

export const updateDeckSchema = z.object({
  topic: z
    .string()
    .trim()
    .min(2, "Topic must be at least 2 characters long")
    .max(120, "Topic must be under 120 characters"),
});

export const createFlashcardSchema = z.object({
  deckId: z.string().trim().min(1, "Deck ID is required"),
  question: z
    .string()
    .trim()
    .min(3, "Question must be at least 3 characters")
    .max(2000),
  answer: z
    .string()
    .trim()
    .min(1, "Answer is required")
    .max(4000),
});

export const reviewRatingSchema = z.enum(["again", "hard", "good", "easy"]);

export const updateFlashcardSchema = z
  .object({
    mastered: z.boolean().optional(),
    question: z.string().trim().min(3).max(2000).optional(),
    answer: z.string().trim().min(1).max(4000).optional(),
    rating: reviewRatingSchema.optional(),
  })
  .refine(
    (data) =>
      data.mastered !== undefined ||
      data.question !== undefined ||
      data.answer !== undefined ||
      data.rating !== undefined,
    { message: "At least one update field must be provided" }
  );

export type GenerateDeckInput = z.infer<typeof generateDeckSchema>;
export type ReviewRatingInput = z.infer<typeof reviewRatingSchema>;
