import { embedMany } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { prisma } from "@/lib/prisma";

const google = createGoogleGenerativeAI({ apiKey: process.env.GEMINI_API_KEY });
const DIMENSIONS = 1536;

async function main() {
  const products = await prisma.product.findMany({ select: { id: true, name: true } });
  if (products.length === 0) {
    throw new Error("No products found");
  }

  const { embeddings } = await embedMany({
    model: google.embedding("gemini-embedding-001"),
    values: products.map((product) => product.name),
    providerOptions: {
      google: { taskType: "RETRIEVAL_DOCUMENT", outputDimensionality: DIMENSIONS },
    },
  });
  if (embeddings[0].length !== DIMENSIONS) {
    throw new Error(`Expected ${DIMENSIONS} dimensions, got ${embeddings[0].length}`);
  }

  let updated = 0;
  for (let i = 0; i < products.length; i++) {
    const vectorText = JSON.stringify(embeddings[i]);
    updated += await prisma.$executeRaw`
            UPDATE "Product" SET "embedding" = ${vectorText}::vector WHERE "id" = ${products[i].id}::uuid`;
  }

  console.log("products:", products.length);
  console.log("updated:", updated);
  console.log("dimensions:", embeddings[0].length);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
