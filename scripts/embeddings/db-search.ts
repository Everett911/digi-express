import { prisma } from "@/lib/prisma";
import { searchProductsByMeaning } from "@/lib/ai/embeddings";

async function main() {
  const query = process.argv[2];
  if (!query) {
    throw new Error('Usage: db-search.ts "your query"');
  }
  const matches = await searchProductsByMeaning(query);
  console.log(`query: "${query}"`);
  for (const match of matches) {
    console.log(`${match.distance.toFixed(3)} ${match.name}`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
