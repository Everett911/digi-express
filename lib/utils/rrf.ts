// Merges ranked id lists into one list, best first (Reciprocal Rank Fusion).
export function reciprocalRankFusion(lists: string[][], k = 60): string[] {
  const scores = new Map<string, number>();

  for (const list of lists) {
    list.forEach((id, index) => {
      const rank = index + 1;
      const oldScore = scores.get(id) ?? 0;
      scores.set(id, oldScore + 1 / (k + rank));
    });
  }

  return [...scores.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}
