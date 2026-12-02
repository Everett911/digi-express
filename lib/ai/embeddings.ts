import { embed } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { prisma } from "@/lib/prisma";

const google = createGoogleGenerativeAI({ apiKey: process.env.GEMINI_API_KEY });
export const EMBEDDING_DIMENSIONS = 1536;
const EMBED_TIMEOUT_MS = 10_000;

// Embeds a product's name and saves the vector. Throws if anything fails.
export async function refreshProductEmbedding(id: string, name: string): Promise<void> {
  const { embedding } = await embed({
    model: google.embedding("gemini-embedding-001"),
    value: name,
    providerOptions: {
      google: { taskType: "RETRIEVAL_DOCUMENT", outputDimensionality: EMBEDDING_DIMENSIONS },
    },
    abortSignal: AbortSignal.timeout(EMBED_TIMEOUT_MS),
  });
  if (embedding.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(`Expected ${EMBEDDING_DIMENSIONS} dimensions, got ${embedding.length}`);
  }
  const vectorText = JSON.stringify(embedding);
  const updated = await prisma.$executeRaw`
        UPDATE "Product" SET "embedding" = ${vectorText}::vector WHERE "id" = ${id}::uuid`;
  if (updated !== 1) {
    throw new Error(`No product with id ${id}`);
  }
}
