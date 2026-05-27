// Shared Ollama API helpers.

const MODEL_KEY = "coop_ollama_model";
const DIGEST_MODEL_KEY = "coop_digest_model";
const BASE_KEY = "coop_ollama_base";
const DEFAULT_MODEL = "deepseek-r1:7b";
const DEFAULT_DIGEST_MODEL = "qwen2.5:7b";
const DEFAULT_BASE = "http://localhost:11434";

export function getMainConfig() {
  return {
    model: localStorage.getItem(MODEL_KEY) || DEFAULT_MODEL,
    base: localStorage.getItem(BASE_KEY) || DEFAULT_BASE,
  };
}

export function getDigestConfig() {
  return {
    model: localStorage.getItem(DIGEST_MODEL_KEY) || DEFAULT_DIGEST_MODEL,
    base: localStorage.getItem(BASE_KEY) || DEFAULT_BASE,
  };
}

export function stripThinkBlocks(text) {
  return text.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
}

export function stripCodeFence(text) {
  return text.replace(/^```[\w]*\n?([\s\S]*?)```\s*$/m, "$1").trim();
}

// OpenAI-compatible endpoint — used for free-text outputs (cover letters, research, etc.)
async function call(model, base, prompt) {
  const res = await fetch(`${base}/v1/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model, messages: [{ role: "user", content: prompt }] }),
  });
  if (!res.ok) throw new Error(`Ollama error: HTTP ${res.status}`);
  const data = await res.json();
  const raw = data.choices?.[0]?.message?.content || "No response.";
  return stripCodeFence(stripThinkBlocks(raw));
}

// Native Ollama /api/chat with format:"json" — grammar-constrained decoding.
// The model cannot physically emit non-JSON tokens. Use this for structured output.
async function callNativeJson(model, base, prompt) {
  const res = await fetch(`${base}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content: prompt }],
      format: "json",
      stream: false,
    }),
  });
  if (!res.ok) throw new Error(`Ollama error: HTTP ${res.status}`);
  const data = await res.json();
  const raw = data.message?.content || "";
  return stripThinkBlocks(raw).trim();
}

export async function callOllama(prompt) {
  const { model, base } = getMainConfig();
  return call(model, base, prompt);
}

export async function callOllamaJson(prompt) {
  const { model, base } = getMainConfig();
  return callNativeJson(model, base, prompt);
}

export async function callDigestModel(prompt) {
  const { model, base } = getDigestConfig();
  return call(model, base, prompt);
}

export async function callDigestModelJson(prompt) {
  const { model, base } = getDigestConfig();
  return callNativeJson(model, base, prompt);
}
