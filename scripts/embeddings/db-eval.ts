import { readFile } from "node:fs/promises";
import { embedMany } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { prisma } from "@/lib/prisma";
import { EMBEDDING_DIMENSIONS, searchProductsByVector } from "@/lib/ai/embeddings";

const google = createGoogleGenerativeAI({ apiKey: process.env.GEMINI_API_KEY });

type EvalCase = { query: string; expected: string[] };

async function main() {
  const cases: EvalCase[] = JSON.parse(
    await readFile("scripts/embeddings/db-eval-set.json", "utf8"),
  );

  // Every expected name must exist in the database (0 Gemini requests)
  const products = await prisma.product.findMany({ select: { name: true } });
  const names = products.map((product) => product.name);
  for (const c of cases) {
    for (const name of c.expected) {
      if (!names.includes(name)) {
        throw new Error(`"${c.query}": unknown product "${name}"`);
      }
    }
  }

  // Embed every query in 1 request.
  const { embeddings } = await embedMany({
    model: google.embedding("gemini-embedding-001"),
    values: cases.map((c) => c.query),
    providerOptions: {
      google: { taskType: "RETRIEVAL_QUERY", outputDimensionality: EMBEDDING_DIMENSIONS },
    },
  });

  // Search the database with each query's vector (0 requests)
  const recalls: number[] = [];
  for (let i = 0; i < cases.length; i++) {
    const c = cases[i];
    const matches = await searchProductsByVector(embeddings[i]);

    if (c.expected.length === 0) {
      const top = matches.length > 0 ? matches[0].distance.toFixed(3) : "none";
      console.log(
        `\n"${c.query}" should find nothing: kept ${matches.length}, top distance ${top}`,
      );
    } else {
      const found = c.expected.filter((name) => matches.some((match) => match.name === name));
      const recall = found.length / c.expected.length;
      recalls.push(recall);
      console.log(
        `\n"${c.query}" recall@5 ${found.length}/${c.expected.length} = ${recall.toFixed(2)}, kept ${matches.length}`,
      );
    }

    for (const match of matches) {
      const mark = c.expected.includes(match.name) ? "✓" : " ";
      console.log(` ${mark} ${match.distance.toFixed(3)} ${match.name}`);
    }
  }

  const average = recalls.reduce((sum, r) => sum + r, 0) / recalls.length;
  console.log(`\naverage recall@5: ${average.toFixed(2)} over ${recalls.length} queries`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
