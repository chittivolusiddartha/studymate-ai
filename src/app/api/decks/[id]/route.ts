import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { updateDeckSchema } from "@/lib/validations";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const deck = await prisma.deck.findUnique({
      where: { id },
      include: {
        flashcards: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!deck) {
      return NextResponse.json({ error: "Deck not found" }, { status: 404 });
    }

    return NextResponse.json({ deck });
  } catch (error) {
    console.error("[GET /api/decks/[id]]", error);
    return NextResponse.json(
      { error: "Failed to fetch study deck" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const parsed = updateDeckSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid deck topic",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const existing = await prisma.deck.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Deck not found" }, { status: 404 });
    }

    const deck = await prisma.deck.update({
      where: { id },
      data: { topic: parsed.data.topic },
      include: {
        flashcards: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    return NextResponse.json({ deck });
  } catch (error) {
    console.error("[PATCH /api/decks/[id]]", error);
    return NextResponse.json(
      { error: "Failed to update study deck" },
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

    const existing = await prisma.deck.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Deck not found" }, { status: 404 });
    }

    await prisma.deck.delete({ where: { id } });

    return NextResponse.json({ deletedId: id });
  } catch (error) {
    console.error("[DELETE /api/decks/[id]]", error);
    return NextResponse.json(
      { error: "Failed to delete study deck" },
      { status: 500 }
    );
  }
}
