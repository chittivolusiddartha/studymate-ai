import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { updateFlashcardSchema } from "@/lib/validations";
import { calculateNextReview } from "@/lib/spaced-repetition";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const parsed = updateFlashcardSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid request payload",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const existing = await prisma.flashcard.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Flashcard not found" },
        { status: 404 }
      );
    }

    const { rating, mastered, question, answer } = parsed.data;

    if (rating) {
      const schedule = calculateNextReview(
        {
          easeFactor: existing.easeFactor,
          interval: existing.interval,
          repetitions: existing.repetitions,
        },
        rating
      );

      const flashcard = await prisma.$transaction(async (tx) => {
        const updated = await tx.flashcard.update({
          where: { id },
          data: {
            easeFactor: schedule.easeFactor,
            interval: schedule.interval,
            repetitions: schedule.repetitions,
            nextReviewAt: schedule.nextReviewAt,
            lastReviewedAt: schedule.lastReviewedAt,
            mastered: mastered ?? schedule.mastered,
            ...(question !== undefined ? { question } : {}),
            ...(answer !== undefined ? { answer } : {}),
          },
        });

        await tx.reviewLog.create({
          data: {
            flashcardId: id,
            rating: schedule.quality,
          },
        });

        return updated;
      });

      return NextResponse.json({ flashcard });
    }

    const flashcard = await prisma.flashcard.update({
      where: { id },
      data: {
        ...(mastered !== undefined ? { mastered } : {}),
        ...(question !== undefined ? { question } : {}),
        ...(answer !== undefined ? { answer } : {}),
      },
    });

    return NextResponse.json({ flashcard });
  } catch (error) {
    console.error("[PATCH /api/flashcards/[id]]", error);
    return NextResponse.json(
      { error: "Failed to update flashcard" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const existing = await prisma.flashcard.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Flashcard not found" },
        { status: 404 }
      );
    }

    await prisma.flashcard.delete({ where: { id } });

    return NextResponse.json({ deletedId: id });
  } catch (error) {
    console.error("[DELETE /api/flashcards/[id]]", error);
    return NextResponse.json(
      { error: "Failed to delete flashcard" },
      { status: 500 }
    );
  }
}
