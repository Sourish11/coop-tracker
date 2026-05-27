const KEY = "coop_correction_pairs";
const MAX = 50;

export function loadCorrectionPairs() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || [];
  } catch {
    return [];
  }
}

export function saveCorrectionPairs(pairs) {
  localStorage.setItem(KEY, JSON.stringify(pairs));
}

export function addCorrectionPair(pairs, pair) {
  const next = [
    {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      ...pair,
    },
    ...pairs,
  ].slice(0, MAX);
  saveCorrectionPairs(next);
  return next;
}

// Build few-shot examples string for injection into AI prompts.
// Returns a markdown block of up to `limit` most recent bullet rewrites.
export function buildFewShotExamples(pairs, limit = 5) {
  const bulletEdits = pairs
    .filter((p) => p.type === "bullet_edit" && p.originalBullets && p.userBullets)
    .slice(0, limit);
  if (!bulletEdits.length) return "";
  const examples = bulletEdits.map((p, i) =>
    `Example ${i + 1}:\nOriginal: ${p.originalBullets[0] || ""}\nUser improved it to: ${p.userBullets[0] || ""}`
  ).join("\n\n");
  return `\nPAST USER CORRECTIONS — apply the same style and improvement pattern:\n${examples}\n`;
}

// Export all pairs as JSONL for future fine-tuning.
export function exportAsJsonl(pairs) {
  return pairs.map((p) => JSON.stringify(p)).join("\n");
}
