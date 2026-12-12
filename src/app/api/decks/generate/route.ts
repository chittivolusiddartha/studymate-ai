import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  GeminiApiError,
  GeminiConfigError,
  generateFlashcardsWithGemini,
} from "@/lib/gemini";
import {
  generateDeckMultipartSchema,
  aiFlashcardsResponseSchema,
} from "@/lib/validations";

const MAX_FILES = 5;
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB per file
const MAX_TOTAL_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB total

const IMAGE_EXTENSION_TO_MIME: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

function resolveFileMimeType(file: File): string | null {
  const mime = file.type.toLowerCase();
  if (mime === "application/pdf") return "application/pdf";
  if (
    mime === "image/png" ||
    mime === "image/jpeg" ||
    mime === "image/jpg" ||
    mime === "image/webp" ||
    mime === "image/gif"
  ) {
    return mime === "image/jpg" ? "image/jpeg" : mime;
  }

  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith(".pdf")) return "application/pdf";
  for (const [ext, mappedMime] of Object.entries(IMAGE_EXTENSION_TO_MIME)) {
    if (lowerName.endsWith(ext)) return mappedMime;
  }

  return null;
}

export async function POST(req: Request) {
  try {
    const contentType = req.headers.get("content-type") ?? "";
    let topic = "";
    let notes = "";
    let cardCount: unknown = 6;
    let uploadedFiles: File[] = [];

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      topic = String(formData.get("topic") ?? "");
      notes = String(formData.get("notes") ?? "");
      cardCount = formData.get("cardCount") ?? 6;
      uploadedFiles = formData
        .getAll("files")
        .filter((entry): entry is File => entry instanceof File && entry.size > 0);
    } else {
      const body = await req.json();
      topic = String(body?.topic ?? "");
      notes = String(body?.notes ?? "");
      cardCount = body?.cardCount ?? 6;
    }

    if (uploadedFiles.length > MAX_FILES) {
      return NextResponse.json(
        { error: `You can upload up to ${MAX_FILES} files at once.` },
        { status: 400 }
      );
    }

    let totalSize = 0;
    const validatedFiles: { file: File; mimeType: string }[] = [];

    for (const file of uploadedFiles) {
      const mimeType = resolveFileMimeType(file);
      if (!mimeType) {
        return NextResponse.json(
          {
            error: `Unsupported file "${file.name}". Please upload PDF, PNG, JPG, WEBP, or GIF files.`,
          },
          { status: 400 }
        );
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        return NextResponse.json(
          {
            error: `File "${file.name}" exceeds the 10 MB per-file limit.`,
          },
          { status: 400 }
        );
      }
      totalSize += file.size;
      if (totalSize > MAX_TOTAL_SIZE_BYTES) {
        return NextResponse.json(
          { error: "Total uploaded files size cannot exceed 20 MB." },
          { status: 400 }
        );
      }
      validatedFiles.push({ file, mimeType });
    }

    const parsedInput = generateDeckMultipartSchema.safeParse({
      topic,
      notes,
      cardCount,
      fileCount: validatedFiles.length,
    });

    if (!parsedInput.success) {
      const fieldErrors = parsedInput.error.flatten().fieldErrors;
      const firstError =
        fieldErrors.topic?.[0] ||
        fieldErrors.notes?.[0] ||
        fieldErrors.cardCount?.[0] ||
        "Invalid input";
      return NextResponse.json(
        {
          error: firstError,
          details: fieldErrors,
        },
        { status: 400 }
      );
    }

    const cleanTopic = parsedInput.data.topic;
    const cleanNotes = parsedInput.data.notes;
    const cleanCardCount = parsedInput.data.cardCount;

    const inlineFiles = await Promise.all(
      validatedFiles.map(async ({ file, mimeType }) => {
        const arrayBuffer = await file.arrayBuffer();
        return {
          mimeType,
          base64Data: Buffer.from(arrayBuffer).toString("base64"),
        };
      })
    );

    const parsedJson = await generateFlashcardsWithGemini({
      topic: cleanTopic,
      notes: cleanNotes,
      cardCount: cleanCardCount,
      files: inlineFiles,
    });

    const parsedAI = aiFlashcardsResponseSchema.safeParse(parsedJson);

    if (!parsedAI.success) {
      return NextResponse.json(
        { error: "AI response did not match expected flashcard format" },
        { status: 502 }
      );
    }

    const fileNamesHeader =
      validatedFiles.length > 0
        ? `[Uploaded files: ${validatedFiles.map((f) => f.file.name).join(", ")}]`
        : "";

    const storedNotesParts = [
      fileNamesHeader,
      cleanNotes,
      parsedAI.data.extractedNotes && validatedFiles.length > 0
        ? `AI Summary from Uploads:\n${parsedAI.data.extractedNotes}`
        : "",
    ].filter(Boolean);

    const storedSourceNotes = storedNotesParts.join("\n\n");

    const deck = await prisma.deck.create({
      data: {
        topic: cleanTopic,
        sourceNotes: storedSourceNotes,
        flashcards: {
          create: parsedAI.data.flashcards.map((card) => ({
            question: card.question,
            answer: card.answer,
          })),
        },
      },
      include: {
        flashcards: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    return NextResponse.json({ deck }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/decks/generate]", error);
    if (error instanceof GeminiConfigError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    if (error instanceof GeminiApiError) {
      const status =
        error.status >= 400 && error.status < 600 ? error.status : 502;
      return NextResponse.json({ error: error.message }, { status });
    }
    const message =
      error instanceof Error && error.message
        ? `Failed to generate flashcards: ${error.message}`
        : "Failed to generate flashcards. Check your API key and database connection.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
