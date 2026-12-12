import OpenAI from "openai";

let cachedClient: OpenAI | null = null;

/**
 * Lazily instantiates the OpenAI client so build-time imports do not fail
 * when OPENAI_API_KEY is not yet configured.
 */
export function getOpenAIClient(): OpenAI {
  const apiKey = process.env.OPENAI_API_KEY?.trim();

  if (!apiKey || apiKey === "your_openai_api_key_here") {
    throw new Error("OPENAI_API_KEY is not configured in environment variables");
  }

  if (!cachedClient) {
    cachedClient = new OpenAI({ apiKey });
  }

  return cachedClient;
}
