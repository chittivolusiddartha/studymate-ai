export class GeminiConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GeminiConfigError";
  }
}

export class GeminiApiError extends Error {
  status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.name = "GeminiApiError";
    this.status = status;
  }
}

export interface GeminiInlineFile {
  mimeType: string;
  base64Data: string;
}

export interface GenerateFlashcardsParams {
  topic: string;
  notes: string;
  cardCount: number;
  files: GeminiInlineFile[];
}

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

/**
 * Resolves the Gemini API key and model name at request time so build-time
 * imports do not fail when GEMINI_API_KEY is not yet configured.
 */
export function getGeminiConfig(): { apiKey: string; model: string } {
  const apiKey =
    process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim();

  if (
    !apiKey ||
    apiKey === "your_gemini_api_key_here" ||
    apiKey === "your_google_api_key_here"
  ) {
    throw new GeminiConfigError(
      "GEMINI_API_KEY is not configured in environment variables"
    );
  }

  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  return { apiKey, model };
}

interface GeminiCandidatePart {
  text?: string;
  thought?: boolean;
}

interface GeminiGenerateResponse {
  candidates?: Array<{
    content?: {
      parts?: GeminiCandidatePart[];
    };
    finishReason?: string;
  }>;
  promptFeedback?: {
    blockReason?: string;
  };
  error?: {
    message?: string;
    status?: string;
    code?: number;
  };
}

/**
 * Generates structured flashcard JSON from notes, images, and PDFs via Gemini.
 */
export async function generateFlashcardsWithGemini({
  topic,
  notes,
  cardCount,
  files,
}: GenerateFlashcardsParams): Promise<unknown> {
  const { apiKey, model } = getGeminiConfig();

  const systemPrompt = `You are an expert academic tutor creating high-retention study flashcards from text notes, photos of notes/textbooks/slides, and PDF documents.
Convert the provided material into exactly ${cardCount} clear, focused question-and-answer flashcards.
Rules:
- Carefully read any attached images (including handwritten notes, diagrams, slides) and PDFs as well as any typed notes.
- Questions must test core concepts, definitions, mechanisms, formulas, or cause-and-effect relationships.
- Answers must be concise, accurate, and directly derived from the provided material (1-3 sentences).
- Also include a concise bullet-point summary of the key concepts in "extractedNotes" (especially helpful when files/photos were uploaded).
- Return ONLY valid JSON matching this exact structure:
{
  "extractedNotes": "...",
  "flashcards": [
    { "question": "...", "answer": "..." }
  ]
}`;

  const userPrompt = notes
    ? `Topic: ${topic}\n\nAdditional Study Notes:\n${notes}`
    : `Topic: ${topic}\n\nExtract the key concepts from the attached study photo(s)/PDF(s) and create ${cardCount} flashcards.`;

  const parts: Array<
    | { text: string }
    | { inlineData: { mimeType: string; data: string } }
  > = [
    { text: userPrompt },
    ...files.map((file) => ({
      inlineData: {
        mimeType: file.mimeType,
        data: file.base64Data,
      },
    })),
  ];

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents: [
        {
          role: "user",
          parts,
        },
      ],
      generationConfig: {
        temperature: 0.4,
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            extractedNotes: { type: "STRING" },
            flashcards: {
              type: "ARRAY",
              items: {
                type: "OBJECT",
                properties: {
                  question: { type: "STRING" },
                  answer: { type: "STRING" },
                },
                required: ["question", "answer"],
              },
            },
          },
          required: ["extractedNotes", "flashcards"],
        },
      },
    }),
  });

  const payload = (await response
    .json()
    .catch(() => null)) as GeminiGenerateResponse | null;

  if (!response.ok) {
    const apiMessage =
      payload?.error?.message ||
      `Gemini API request failed with status ${response.status}`;
    throw new GeminiApiError(apiMessage, response.status);
  }

  if (payload?.promptFeedback?.blockReason) {
    throw new GeminiApiError(
      `Gemini blocked the request (${payload.promptFeedback.blockReason})`,
      422
    );
  }

  const rawText = payload?.candidates?.[0]?.content?.parts
    ?.filter((part) => !part.thought)
    .map((part) => part.text ?? "")
    .join("")
    .trim();

  if (!rawText) {
    const reason = payload?.candidates?.[0]?.finishReason;
    throw new GeminiApiError(
      reason
        ? `Gemini returned an empty response (${reason})`
        : "AI returned an empty response",
      502
    );
  }

  const normalizedJson = rawText
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  try {
    return JSON.parse(normalizedJson);
  } catch {
    throw new GeminiApiError("AI returned malformed JSON", 502);
  }
}
