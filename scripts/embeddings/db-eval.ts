import { readFile } from "node:fs/promises";
import { embedMany } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { prisma } from "@/lib/prisma";
import { EMBEDDING_DIMENSIONS, searchProductsByVector } from "@/lib/ai/embeddings";
import { searchProducts } from "@/lib/utils/productSearch";
import { reciprocalRankFusion } from "@/lib/utils/rrf";

const google = createGoogleGenerativeAI({ apiKey: process.env.GEMINI_API_KEY });

type EvalCase = { query: string; expected: string[] };

async function main() {
  const cases: EvalCase[] = JSON.parse(
    await readFile("scripts/embeddings/db-eval-set.json", "utf8"),
  );

  // Every expected name must exist in the database (0 Gemini requests)

  const products = await prisma.product.findMany({ select: { id: true, name: true } });
  const names = products.map((product) => product.name);
  const nameById = new Map(products.map((product) => [product.id, product.name]));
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
  const hybridRecalls: number[] = [];
  for (let i = 0; i < cases.length; i++) {
    const c = cases[i];
    const matches = await searchProductsByVector(embeddings[i]);

    // Keyword ids (0 Gemini requests) + vector ids, merged with RRF, top 5
    const keyword = await searchProducts(c.query);
    const hybridIds = reciprocalRankFusion([keyword.ids, matches.map((match) => match.id)]).slice(
      0,
      5,
    );
    const hybridNames = hybridIds.map((id) => nameById.get(id) ?? id);

    if (c.expected.length === 0) {
      const top = matches.length > 0 ? matches[0].distance.toFixed(3) : "none";
      console.log(
        `\n"${c.query}" should find nothing: kept ${matches.length}, top distance ${top}`,
      );
      console.log(`   hybrid kept ${hybridIds.length}: ${hybridNames.join(", ")}`);
    } else {
      const found = c.expected.filter((name) => matches.some((match) => match.name === name));
      const recall = found.length / c.expected.length;
      recalls.push(recall);
      const hybridFound = c.expected.filter((name) => hybridNames.includes(name));
      const hybridRecall = hybridFound.length / c.expected.length;
      hybridRecalls.push(hybridRecall);
      console.log(
        `\n"${c.query}" recall@5 ${found.length}/${c.expected.length} = ${recall.toFixed(2)}, kept ${matches.length}`,
      );
      console.log(
        `   hybrid recall@5 ${hybridFound.length}/${c.expected.length} = ${hybridRecall.toFixed(2)}`,
      );
    }

    for (const match of matches) {
      const mark = c.expected.includes(match.name) ? "✓" : " ";
      console.log(` ${mark} ${match.distance.toFixed(3)} ${match.name}`);
    }
  }

  const average = recalls.reduce((sum, r) => sum + r, 0) / recalls.length;
  console.log(`\naverage recall@5: ${average.toFixed(2)} over ${recalls.length} queries`);
  const hybridAverage = hybridRecalls.reduce((sum, r) => sum + r, 0) / hybridRecalls.length;
  console.log(
    `\nhybrid average recall@5: ${hybridAverage.toFixed(2)} over ${hybridRecalls.length} queries`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
