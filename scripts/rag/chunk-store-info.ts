import { readFile } from "node:fs/promises";

type Chunk = { source: string; text: string };

export function chunkByHeading(markdown: string): Chunk[] {
  return markdown
    .split("## ")
    .filter((part) => part.trim())
    .map((part) => {
      const [heading, ...lines] = part.split("\n");
      return { source: heading.trim(), text: lines.join("\n").trim() };
    });
}

async function main() {
  const markdown = await readFile("content/store-info.md", "utf8");
  const chunks = chunkByHeading(markdown);
  console.log(`${chunks.length} chunks`);
  for (const chunk of chunks) {
    console.log(`- ${chunk.source} (${chunk.text.length} chars)`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
