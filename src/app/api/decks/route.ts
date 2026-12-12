import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createDeckSchema } from "@/lib/validations";

/**
 * Computes consecutive daily review streak ending today or yesterday.
 */
function calculateStreakDays(reviewDates: Date[]): number {
  if (reviewDates.length === 0) return 0;

  const uniqueDays = new Set(
    reviewDates.map((date) => {
      const d = new Date(date);
      d.setHours(0, 0, 0, 0);
      return d.getTime();
    })
  );

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const oneDayMs = 24 * 60 * 60 * 1000;

  let cursor = today.getTime();
  if (!uniqueDays.has(cursor)) {
    cursor -= oneDayMs;
    if (!uniqueDays.has(cursor)) {
      return 0;
    }
  }

  let streak = 0;
  while (uniqueDays.has(cursor)) {
    streak += 1;
    cursor -= oneDayMs;
  }

  return streak;
}

export async function GET() {
  try {
    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);

    const sixtyDaysAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);

    const [decks, recentLogs] = await Promise.all([
      prisma.deck.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          flashcards: {
            orderBy: { createdAt: "asc" },
          },
        },
      }),
      prisma.reviewLog.findMany({
        where: { reviewedAt: { gte: sixtyDaysAgo } },
        select: { reviewedAt: true },
        orderBy: { reviewedAt: "desc" },
      }),
    ]);

    const allCards = decks.flatMap((deck) => deck.flashcards);
    const masteredCards = allCards.filter((card) => card.mastered).length;
    const dueCards = allCards.filter(
      (card) => new Date(card.nextReviewAt).getTime() <= now.getTime()
    ).length;
    const reviewedToday = recentLogs.filter(
      (log) => log.reviewedAt.getTime() >= startOfToday.getTime()
    ).length;

    return NextResponse.json({
      decks,
      stats: {
        totalDecks: decks.length,
        totalCards: allCards.length,
        masteredCards,
        dueCards,
        reviewedToday,
        streakDays: calculateStreakDays(recentLogs.map((l) => l.reviewedAt)),
      },
    });
  } catch (error) {
    console.error("[GET /api/decks]", error);
    return NextResponse.json(
      { error: "Failed to fetch study decks" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = createDeckSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid deck payload",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { topic, sourceNotes, flashcards } = parsed.data;

    const deck = await prisma.deck.create({
      data: {
        topic,
        sourceNotes,
        flashcards: flashcards?.length
          ? {
              create: flashcards.map((card) => ({
                question: card.question,
                answer: card.answer,
              })),
            }
          : undefined,
      },
      include: {
        flashcards: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    return NextResponse.json({ deck }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/decks]", error);
    return NextResponse.json(
      { error: "Failed to create study deck" },
      { status: 500 }
    );
  }
}
