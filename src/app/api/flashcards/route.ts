import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createFlashcardSchema } from "@/lib/validations";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = createFlashcardSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid flashcard input",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { deckId, question, answer } = parsed.data;

    const deck = await prisma.deck.findUnique({ where: { id: deckId } });
    if (!deck) {
      return NextResponse.json({ error: "Deck not found" }, { status: 404 });
    }

    const flashcard = await prisma.flashcard.create({
      data: {
        deckId,
        question,
        answer,
      },
    });

    return NextResponse.json({ flashcard }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/flashcards]", error);
    return NextResponse.json(
      { error: "Failed to create flashcard" },
      { status: 500 }
    );
  }
}
