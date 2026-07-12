import { callOllama, callOllamaJson, callDigestModelJson } from "./ollama";
import { resumeDataToText } from "./resumeData";

const MAX_ITER = 4;
const THRESHOLD = 8;

// --- Helpers ---

function cleanLetterOutput(text) {
  let lines = text.trim().split("\n");

  lines = lines.map((l) =>
    l.replace(/\*\*(Hook|Narrative Proof|Role Connection|Close|Opening|Body|Closing|Alignment|Proof of Work|Mission Hook)\*\*:?\s*/gi, "")
  );

  lines = lines.filter((l) => !/^---+\s*$/.test(l.trim()));

  const preambleRe = /^(here[''`]?s?\s|here is|below is|the following|i[''`]?ve revised|revised version|updated version|dear hiring manager|dear [a-z])/i;
  while (lines.length && (preambleRe.test(lines[0].trim()) || !lines[0].trim())) {
    lines.shift();
  }

  const trailerRe = /^(this version|changes (i |)made|note:|i (have|'ve) (revised|updated|improved|rewritten)|the (revised|updated|new) (version|letter))/i;
  const trailerIdx = lines.findIndex((l) => trailerRe.test(l.trim()));
  if (trailerIdx !== -1) lines = lines.slice(0, trailerIdx);

  return lines.join("\n").trim();
}

function tryParseJson(text) {
  if (!text) return null;
  let cleaned = text.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*([\s\S]*?)```\s*$/m, "$1").trim();
  try { return JSON.parse(cleaned); } catch { /* try harder */ }
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (match) {
    try { return JSON.parse(match[0]); } catch { /* fall through */ }
  }
  return null;
}

function compactForStoryMiner(resumeData) {
  const experience = (resumeData.experience || []).map((e) => ({
    id: e.id,
    type: "experience",
    label: `${e.role} at ${e.company}`,
    dates: `${e.startDate || ""} – ${e.isCurrent ? "Present" : (e.endDate || "")}`.trim(),
    bullets: (e.bullets || []).filter((b) => b.trim()),
    skills: e.skills || [],
    tags: e.tags || [],
    notes: e.notes || "",
  }));

  const projects = (resumeData.projects || []).map((p) => ({
    id: p.id,
    type: "project",
    label: p.name,
    description: p.description || "",
    bullets: (p.bullets || []).filter((b) => b.trim()),
    technologies: p.technologies || [],
    tags: p.tags || [],
    notes: p.notes || "",
  }));

  return { experience, projects };
}

// --- Stage 0a: JD Enrichment ---

function buildJDEnrichmentPrompt(job) {
  const skills = job.skills?.length
    ? job.skills
    : Object.values(job.skillClusters || {}).flat();

  const content = [
    job.description && `Description:\n${job.description}`,
    job.requirements?.length && `Requirements:\n${job.requirements.join("\n")}`,
    skills.length && `Skills listed: ${skills.join(", ")}`,
  ].filter(Boolean).join("\n\n");

  return `Analyze this job posting and output ONLY a JSON object — no prose, no markdown fences.

OUTPUT SCHEMA:
{
  "coreChallenge": "one sentence: the main technical or product problem this team is solving day-to-day",
  "standoutSignals": ["what would make one intern/co-op candidate stand out over another — be specific, not generic"],
  "mustHaveSkills": ["skill1", "skill2"],
  "hookableThemes": ["a theme or technical bet the company is making that a candidate could have a real opinion about"],
  "toneSignals": "one word or phrase describing how the JD sounds: startup-casual | enterprise-formal | research-academic | etc"
}

JOB: ${job.role} at ${job.company}
${content || "(no description provided)"}`;
}

// --- Stage 0b: Story Pre-Miner ---

function buildStoryMinerPrompt(resumeCompact, jdEnrichment, job) {
  return `You are selecting the 1–2 strongest stories from a candidate's resume for a specific cover letter. Output ONLY a JSON object — no prose, no markdown fences.

OUTPUT SCHEMA:
{
  "topStories": [
    {
      "entryId": "the id field from the entry exactly as given",
      "entryLabel": "role or project name for reference",
      "situation": "the specific context the candidate was operating in — name the company, project, or team",
      "obstacle": "the concrete technical or design challenge they hit — specific, not generic",
      "action": "what they specifically built, decided, or changed — name technologies and approaches used",
      "result": "the outcome — include a metric if one exists in the bullets, otherwise describe qualitative impact",
      "whyThisRole": "one sentence connecting this story to the job's coreChallenge or standoutSignals"
    }
  ]
}

RULES:
- Select 1–2 entries total (experiences + projects combined) that are the strongest match for THIS specific job
- Prefer entries that have concrete bullets or notes — they give more material to build a story from
- The situation/obstacle/action/result MUST derive strictly from the entry's bullets, description, and notes — do not invent facts
- If a metric appears in the bullets, carry it into the result field exactly as stated — do not modify numbers
- If selecting 2, prefer one experience and one project rather than two of the same type
- Do not select entries with no bullets and no notes — there is nothing to build a story from

JOB CONTEXT:
Role: ${job.role} at ${job.company}
Core challenge: ${jdEnrichment.coreChallenge || "N/A"}
Standout signals: ${(jdEnrichment.standoutSignals || []).join("; ") || "N/A"}
Must-have skills: ${(jdEnrichment.mustHaveSkills || []).join(", ") || "N/A"}

CANDIDATE EXPERIENCE ENTRIES:
${JSON.stringify(resumeCompact.experience, null, 2)}

CANDIDATE PROJECT ENTRIES:
${JSON.stringify(resumeCompact.projects, null, 2)}`;
}

// --- Stage 0c: Hook Pre-Generator ---

function buildHookMinerPrompt(job, jdEnrichment) {
  const companySection = job.companyResearch
    ? `COMPANY RESEARCH:\n${job.companyResearch}`
    : `Company: ${job.company}\nRole: ${job.role}`;

  return `You are generating candidate opening sentences for a cover letter's first paragraph. Output ONLY a JSON object — no prose, no markdown fences.

OUTPUT SCHEMA:
{
  "hookCandidates": [
    { "archetype": "A|B|C|D|E", "hook": "the opening sentence or two", "specificity": 0 }
  ],
  "bestHook": "the full text of the highest-specificity hook candidate"
}

RULES:
- Generate 2–3 hook candidates, each using a different archetype
- Each hook is 1–2 sentences maximum — the opening only, not a full paragraph
- The hook must be about ${job.company} and what THEY are building or solving — NOT about the candidate
- NEVER start a hook with "I", the candidate's name, or any form of "I am applying"
- Score specificity 1–10: score 1–4 if the hook is generic enough to apply to any company in the space; score 7–10 only if it contains a specific non-obvious observation grounded in the company research below
- bestHook must be the full text of the candidate with the highest specificity score

ARCHETYPE GUIDE:
A) A specific product, technical decision, or research direction ${job.company} made — explain the insight, not just the fact
B) A tension or unsolved problem in the field — and why ${job.company}'s approach is the most interesting attempt at solving it
C) Something about how ${job.company} describes this role or their team that reveals how they actually think
D) A specific mission statement or public commitment, paired with a concrete observation about where you've seen it matter
E) A recent initiative or architectural direction from the company research — what it tells you about how the team thinks

HOOKABLE THEMES FROM JD: ${(jdEnrichment.hookableThemes || []).join("; ") || "N/A"}
JD TONE: ${jdEnrichment.toneSignals || "N/A"}

${companySection}`;
}

// --- Generation prompt ---

function buildGenerationPrompt(resumeContext, job, jdEnrichment, bestHook, topStories, tone = "confident", focus = "projects") {
  const skills = job.skills?.length
    ? job.skills.join(", ")
    : Object.values(job.skillClusters || {}).flat().join(", ") || "N/A";

  const companySection = job.companyResearch
    ? `\nCOMPANY INTELLIGENCE (ground your hook and mission-alignment paragraph in specific details from here — do not invent facts not present):\n${job.companyResearch}`
    : "";

  const enrichmentSection = jdEnrichment
    ? `\nJD ENRICHMENT:
Core challenge: ${jdEnrichment.coreChallenge || "N/A"}
Standout signals: ${(jdEnrichment.standoutSignals || []).join("; ") || "N/A"}
Must-have skills: ${(jdEnrichment.mustHaveSkills || []).join(", ") || "N/A"}
Hookable themes: ${(jdEnrichment.hookableThemes || []).join("; ") || "N/A"}`
    : job.descriptionDigest
    ? `\nROLE ANALYSIS:\n${job.descriptionDigest}`
    : "";

  const hookSection = bestHook
    ? `\nPRE-MINED HOOK SEED — this IS your P1 opening sentence(s). Extend it into a full paragraph. Do NOT replace it with something generic:
${bestHook}`
    : "";

  const storySection = topStories?.length
    ? `\nPRE-MINED SOAR STORIES — use these as the factual backbone of P2. Write the prose around these beats; do NOT restate them as bullets and do NOT change any facts or metrics:
${topStories.map((s, i) => `Story ${i + 1} — ${s.entryLabel}
  Situation: ${s.situation}
  Obstacle: ${s.obstacle}
  Action: ${s.action}
  Result: ${s.result}
  Why this role: ${s.whyThisRole}`).join("\n\n")}`
    : "";

  const p1Instruction = bestHook
    ? `Extend the PRE-MINED HOOK SEED above into a complete paragraph. The seed IS your opening — build from it. Add 1–2 sentences that deepen the observation, connect it to a broader tension in the space, or show what specifically about ${job.company}'s approach you find most compelling. The reader should feel you've done real research and formed a real opinion.`
    : `Open with genuine curiosity or engagement with what ${job.company} is building or solving in the world. This paragraph is about THEM — their work, their approach, their bet on the future. The reader should feel you've done real research and formed a real opinion.

Choose the hook archetype that fits the company research best:
A) A specific product, technical decision, or research direction ${job.company} made that genuinely changed how you think about a problem in this space — explain the insight, not just the fact
B) A tension or unsolved problem in the field you've spent real time thinking about — and why ${job.company}'s approach is the most interesting or honest attempt at solving it
C) A moment from your own work where you ran directly into the problem ${job.company} is trying to solve — open with that shared ground, then pivot to why their approach is the one you want to work on
D) A specific mission statement, principle, or public commitment ${job.company} has made, paired with a concrete observation about where you've seen it matter (or fall short) in the industry
E) Something from the company research above — a recent initiative, architectural decision, or product direction — and what it tells you about how the team actually thinks`;

  const p2Instruction = topStories?.length
    ? `The PRE-MINED SOAR STORIES above are your raw material. Write the narrative prose around those beats — technically honest, specific, no unnecessary hedging. Do NOT restate them as bullet points. Do NOT invent new facts.

Pick whichever story (or both) best answers the core challenge: "${jdEnrichment?.coreChallenge || "the role's needs"}". If you use two stories, connect them with a through-line so they read as a coherent argument, not two unrelated examples.

Naturally integrate 2–3 key skill terms from the job description into the narrative. Do not list them — weave them in as part of describing what you actually did.`
    : `Scan the role analysis and required skills. Identify which 1–2 experiences or projects from the resume are the strongest match for THIS specific role — ignore everything else.

This paragraph must add what the resume cannot: the story behind the bullet, not a restatement of it.

Use the SOAR structure for each chosen experience:
1. Situation — the specific context you were operating in
2. Obstacle — the concrete technical or design challenge you hit
3. Action — what you specifically built, decided, or changed
4. Result — the outcome, with a metric if the resume has one

Write it like you're explaining to a peer engineer who works in this space — technically honest, no unnecessary hedging.

Naturally integrate 2–3 key skill terms from the job description into the narrative. Do not list them — weave them in as part of describing what you actually did.`;

  return `You are writing a cover letter for a CS student applying to a competitive tech role.
The quality bar: a top-tier CS student (MIT, Waterloo, CMU) applying to a company whose mission they genuinely believe in — the letter must read as authentic, thoughtful, and human. Not polished-for-the-sake-of-polished. Not corporate. Real.

CANDIDATE RESUME:
${resumeContext}

TARGET ROLE:
Role: ${job.role}
Company: ${job.company}
Location: ${job.location || "N/A"}
Description: ${job.description || "N/A"}
Key Skills Required: ${skills}
Requirements: ${job.requirements?.join("; ") || "N/A"}
${companySection}${enrichmentSection}${hookSection}${storySection}

Write a cover letter with this EXACT structure (4 paragraphs, 320–380 words total):

---

PARAGRAPH 1 — MISSION HOOK (never about yourself first):
${p1Instruction}

NEVER open with: "I am applying for...", "I am excited/thrilled about the opportunity", "I have always been passionate about...", or any sentence beginning with "I". Do not start with your name or a salutation — begin directly with the hook.

---

PARAGRAPH 2 — PROOF OF WORK (the core of the letter):
${p2Instruction}

---

PARAGRAPH 3 — ALIGNMENT (why you + why them):
Two sentences:
1. One authentic sentence about what specifically draws you to ${job.company}'s mission or approach given what you learned in paragraph 2 — not generic admiration, but a real observation about why this is the natural next step given your interests and the direction you want your work to go.
2. One specific sentence about what you'd bring to this role, grounded directly in the experience from paragraph 2 — not abstract skills, but the concrete capability or perspective you'd contribute.

This paragraph proves both sides: why you fit them, and why they fit where you're headed.

---

PARAGRAPH 4 — CLOSE (2 sentences, must feel earned):
Sentence 1: A callback — reference something specific from the hook or the narrative in paragraph 2, tying the letter together as a complete thought. This sentence should feel like it closes a loop, not like a generic sign-off.
Sentence 2: A specific next step. Use the candidate's email address from the resume profile section above. Write something like: "I'll follow up in the next week or two — or feel free to reach me directly at [email]." Make it direct and human, not corporate.

---

TONE: Mission-driven warmth. Write like someone who genuinely thinks about this space — not like someone performing enthusiasm for a form letter. The letter should feel like it was written by a person with strong opinions and specific knowledge, not by a template engine.

VOICE: Study the writing style of the experience bullets in the resume — their rhythm, directness, level of technical detail. The letter should sound unmistakably like the same person who wrote those bullets.

ABSOLUTE RULES — violating any of these is disqualifying:
- NEVER write: "leverage", "passionate", "synergy", "results-oriented", "team player", "excited about the opportunity", "strong communication skills", "dynamic environment", "thrilled", "I am a quick learner", "I believe I would be a great fit"
- NEVER use: "I look forward to hearing from you", "thank you for your time and consideration", "I would love to discuss how I can contribute", "please feel free to contact me", "I welcome the opportunity to further discuss"
- Only include experiences directly relevant to the role's domain or skill requirements — ignore irrelevant entries
- Every claim must trace to something explicitly stated in the resume — do not infer or extrapolate
- Do NOT restate resume bullets verbatim — tell the story behind them
- Write entirely in English
- Output the letter body only — no preamble, no "Here is the cover letter:", no meta-commentary

Tone instruction: Write in a ${tone} tone — ${tone === "confident" ? "assertive, direct, no hedging" : tone === "casual" ? "conversational and warm, not overly formal" : "professional and structured"}.
Focus instruction: Emphasize the candidate's ${focus === "projects" ? "personal and side projects above work experience where relevant" : focus === "skills" ? "specific technical skills and tools matching the job" : "career journey, motivations, and why this role fits their path"}.`;
}

// --- Scoring prompt ---

function buildScoringPrompt(draft, job) {
  return `You are a ruthless cover letter evaluator. You have read thousands of cover letters. Most are generic. Your job is to identify exactly what makes this one weak and what would make it elite.

COVER LETTER TO EVALUATE:
"""
${draft}
"""

CONTEXT — Role: ${job.role} at ${job.company}

Score each criterion 1–10. Be strict. A 7 means "decent but has a clear improvable flaw." An 8 means "genuinely strong." A 9–10 is near-perfect. Bias hard toward lower scores when you see generic language, unprovable claims, or content that could apply to any company.

SCORING CRITERIA:

1. hook_strength: Does the opening demonstrate real knowledge of and genuine engagement with ${job.company}? Is it about THEM before it's about the candidate? (Score 1–2 if it opens with "I am applying", "I am excited", "I have always been passionate", or any sentence starting with "I". Score 3–5 if the hook names the company but feels generic. Score 8–10 only if it contains a specific, non-obvious observation about the company's work.)

2. mission_authenticity: Does the letter feel like it was written by someone who genuinely cares about this problem space — or does it feel like manufactured enthusiasm? Does it reveal a real perspective, not just admiration? (Score 1–3 for corporate enthusiasm language. Score 8–10 only if the candidate demonstrates a specific point of view grounded in their own experience.)

3. specificity: Are concrete named projects, technologies, and outcomes used? (Score 1–3 if it relies on phrases like "strong background in", "experience with", or abstract skill claims. Score 8–10 only if every proof point is named and quantified where the resume supports it.)

4. narrative_coherence: Does paragraph 2 tell a story with SOAR beats (Situation → Obstacle → Action → Result) rather than listing resume items? Does cause and effect come through clearly?

5. ats_alignment: Are 2–3 key skill terms from the job description woven naturally into the narrative? (Not listed, but integrated as part of describing actual work.)

6. dual_match: Does the letter argue both directions — that the candidate fits the company AND that this company fits where the candidate wants to go? (Score 1–3 if alignment paragraph reads as one-sided flattery. Score 8–10 if it shows genuine intentionality about career direction.)

7. closing_strength: Does the closing callback feel earned — referencing something specific from the hook or narrative? Does it include a concrete next step with contact info rather than a passive "hope to hear from you"? (Score 1–3 for any generic closing. Score 1 for "I look forward to hearing from you", "thank you for your time and consideration", or "I would love to discuss how I can contribute".)

8. word_economy: Is every sentence load-bearing? Are there padded phrases, redundant ideas, or filler that could be cut without losing meaning? (Score 1–3 if multiple sentences could be removed without losing anything. Score 8–10 only if every sentence is irreplaceable.)

9. factual_grounding: Does every skill, tool, project, and experience mentioned trace directly to something stated in the resume? (Score 1–3 if anything is inferred, extrapolated, or invented — even if plausible.)

10. tone_voice: Does the letter sound human and conversational — like a real person with strong opinions explaining their work to a peer? Not corporate, not performative, not stiff? Does it match the voice of the resume bullets?

Compute the average of all 10 criterion scores. The overall score MUST be less than or equal to that average — never inflate the overall above the average.

Output ONLY this JSON object with no other text:
{
  "scores": {
    "hook_strength": 0,
    "mission_authenticity": 0,
    "specificity": 0,
    "narrative_coherence": 0,
    "ats_alignment": 0,
    "dual_match": 0,
    "closing_strength": 0,
    "word_economy": 0,
    "factual_grounding": 0,
    "tone_voice": 0
  },
  "overall": 0,
  "critique": "3–5 sentences identifying the most important weaknesses. Be specific — quote the exact phrase that's weak. Prioritize the highest-leverage fixes. No compliments in this field.",
  "strengths": ["one specific strength worth keeping", "second strength if any"]
}`;
}

// --- Refinement prompt ---

function buildRefinementPrompt(previousDraft, critique, strengths, resumeContext, job, jdEnrichment, bestHook, topStories) {
  const hookReminder = bestHook
    ? `\nORIGINAL HOOK SEED (P1 must still be grounded in this specific observation — do not swap it for something generic during revision):\n${bestHook}`
    : "";

  const storyReminder = topStories?.length
    ? `\nPRE-MINED SOAR FACTS (P2 claims must still trace to these — do not invent new facts during revision):\n${topStories.map((s) => `${s.entryLabel}: ${s.action} → ${s.result}`).join("\n")}`
    : "";

  return `You are revising a cover letter based on expert critique. Surgically fix what's weak. Keep what works. Do not rewrite from scratch unless the critique says the structure is fundamentally broken.

ORIGINAL LETTER:
"""
${previousDraft}
"""

CRITIC'S FEEDBACK (address every point specifically — do not ignore any):
"""
${critique}
"""

STRENGTHS TO PRESERVE (do not weaken or remove these):
${strengths.map((s) => `- ${s}`).join("\n") || "- None identified yet"}

CANDIDATE RESUME (the only source of truth — never add facts not found here):
${resumeContext}

TARGET ROLE: ${job.role} at ${job.company}
${jdEnrichment?.coreChallenge ? `Core challenge: ${jdEnrichment.coreChallenge}` : ""}${hookReminder}${storyReminder}

REVISION REQUIREMENTS:
- Fix every weakness the critique identifies, in order of importance
- Keep the 4-paragraph structure (320–380 words total)
- Mission hook must be company-specific and not start with "I"
- Paragraph 2 must use SOAR beats with concrete project names and metrics
- Paragraph 3 must argue both "I fit them" AND "they fit my career direction"
- Closing must callback to the hook AND include a specific next step with the candidate's email
- 2–3 key skill terms from the job description must appear naturally in paragraph 2
- Tone: mission-driven warmth — genuine, direct, not corporate

ABSOLUTE RULES (no exceptions):
- No buzzwords: "leverage", "passionate", "synergy", "thrilled", "excited about the opportunity", "strong communication skills", "I am a quick learner", "dynamic environment", "results-oriented"
- No generic closings: "I look forward to hearing from you", "thank you for your time and consideration", "I would love to discuss how I can contribute", or any variant
- No invented claims — every skill, tool, and experience must be directly stated in the resume above
- No sentences that could appear in any other cover letter — every sentence must be specific to this candidate and this company
- Company-specific hook — if the opening is generic, rewrite it completely
- English only

Output the revised letter only — no preamble, no commentary, no "Here is the revised version:".`;
}

// --- Score parser ---

function parseScoreResult(raw) {
  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    const scores = parsed?.scores || {};
    const vals = Object.values(scores).map(Number).filter((n) => !isNaN(n) && n > 0);
    const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 5;
    const reported = Math.min(10, Math.max(1, Number(parsed?.overall) || 5));
    const overall = Math.min(Math.round(Math.min(reported, avg) * 10) / 10, 10);
    const critique = parsed?.critique || "";
    const strengths = Array.isArray(parsed?.strengths) ? parsed.strengths : [];
    return { overall, critique, strengths };
  } catch {
    return { overall: 5, critique: "", strengths: [] };
  }
}

// --- Main export ---

export async function generateCoverLetter(resumeData, jobResumeData, job, onProgress, clDefaults = {}) {
  const { tone = "confident", focus = "projects" } = clDefaults;
  // Resume context for generation/refinement prompts — prefer tailored job resume if available
  const resumeContext = resumeDataToText(jobResumeData || resumeData);

  // Pre-stage 1: JD Enrichment
  onProgress?.("Analyzing role requirements...");
  let jdEnrichment = null;
  try {
    const raw = await callDigestModelJson(buildJDEnrichmentPrompt(job));
    jdEnrichment = tryParseJson(raw);
  } catch (e) {
    console.warn("[coverLetterAI] JD enrichment failed:", e.message);
  }

  // Pre-stage 2: Story Pre-Miner (uses master resumeData, not jobResumeData)
  onProgress?.("Mining best stories from your resume...");
  let topStories = null;
  try {
    const compact = compactForStoryMiner(resumeData);
    const raw = await callDigestModelJson(buildStoryMinerPrompt(compact, jdEnrichment || {}, job));
    const parsed = tryParseJson(raw);
    topStories = Array.isArray(parsed?.topStories) && parsed.topStories.length ? parsed.topStories : null;
  } catch (e) {
    console.warn("[coverLetterAI] Story miner failed:", e.message);
  }

  // Pre-stage 3: Hook Pre-Generator
  onProgress?.("Generating hook candidates...");
  let bestHook = null;
  try {
    const raw = await callOllamaJson(buildHookMinerPrompt(job, jdEnrichment || {}));
    const parsed = tryParseJson(raw);
    bestHook = parsed?.bestHook?.trim() || null;
  } catch (e) {
    console.warn("[coverLetterAI] Hook miner failed:", e.message);
  }

  // Generate → Score → Refine loop
  let draft = "";
  let score = 5;
  let critique = "";
  let strengths = [];
  let passes = 0;
  let lastScores = {};

  for (let i = 0; i < MAX_ITER; i++) {
    passes = i + 1;

    if (i === 0) {
      onProgress?.("Drafting...");
      draft = cleanLetterOutput(
        await callOllama(buildGenerationPrompt(resumeContext, job, jdEnrichment, bestHook, topStories, tone, focus))
      );
    } else {
      onProgress?.(`Refining (score: ${score}/10)...`);
      draft = cleanLetterOutput(
        await callOllama(buildRefinementPrompt(draft, critique, strengths, resumeContext, job, jdEnrichment, bestHook, topStories))
      );
    }

    onProgress?.(`Scoring (pass ${passes}/${MAX_ITER})...`);
    const raw = await callOllamaJson(buildScoringPrompt(draft, job));
    let parsed = null;
    try { parsed = typeof raw === "string" ? JSON.parse(raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim().replace(/^```(?:json)?\s*([\s\S]*?)```\s*$/m, "$1").trim()) : raw; } catch { /* ignore */ }
    const result = parseScoreResult(raw);
    score = result.overall;
    critique = result.critique;
    strengths = result.strengths;
    lastScores = parsed?.scores || {};

    if (score >= THRESHOLD) break;
  }

  const belowThreshold = score < THRESHOLD;
  onProgress?.(`Final: ${score}/10${belowThreshold ? " (max passes reached)" : ""}`);

  return { letter: draft, score, passes, belowThreshold, critique, scores: lastScores };
}

// --- Targeted fix for existing letter ---

export async function fixCoverLetter(existingLetter, existingCritique, existingScores, resumeData, jobResumeData, job, onProgress) {
  const resumeContext = resumeDataToText(jobResumeData || resumeData);

  // Build targeted critique that leads with the lowest-scoring criteria
  const CRITERION_LABELS = {
    hook_strength: "Opening hook",
    mission_authenticity: "Mission authenticity",
    specificity: "Specificity",
    narrative_coherence: "Narrative coherence",
    ats_alignment: "ATS skill alignment",
    dual_match: "Dual match (you↔them)",
    closing_strength: "Closing",
    word_economy: "Word economy",
    factual_grounding: "Factual grounding",
    tone_voice: "Tone/voice",
  };

  const weak = Object.entries(existingScores || {})
    .map(([k, v]) => ({ key: k, score: Number(v) }))
    .filter((e) => !isNaN(e.score) && e.score < 7)
    .sort((a, b) => a.score - b.score);

  const weakSummary = weak.length
    ? weak.map((e) => `${CRITERION_LABELS[e.key] || e.key}: ${e.score}/10`).join(", ")
    : "general quality";

  const targetedCritique = [
    existingCritique,
    weak.length ? `\n\nPRIORITY FIXES — address these in order (lowest score first): ${weakSummary}.` : "",
  ].filter(Boolean).join("");

  let draft = existingLetter;
  let score = 5;
  let critique = existingCritique || "";
  let strengths = [];
  let lastScores = existingScores || {};
  let passes = 0;

  for (let i = 0; i < 3; i++) {
    passes = i + 1;
    onProgress?.(`Fixing weak areas (pass ${passes}/3)...`);
    draft = cleanLetterOutput(
      await callOllama(buildRefinementPrompt(draft, targetedCritique, strengths, resumeContext, job, null, null, null))
    );

    onProgress?.(`Scoring (pass ${passes}/3)...`);
    const raw = await callOllamaJson(buildScoringPrompt(draft, job));
    let parsed = null;
    try { parsed = typeof raw === "string" ? JSON.parse(raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim().replace(/^```(?:json)?\s*([\s\S]*?)```\s*$/m, "$1").trim()) : raw; } catch { /* ignore */ }
    const result = parseScoreResult(raw);
    score = result.overall;
    critique = result.critique;
    strengths = result.strengths;
    lastScores = parsed?.scores || {};

    if (score >= THRESHOLD) break;
  }

  onProgress?.(`Fixed: ${score}/10`);
  return { letter: draft, score, passes, belowThreshold: score < THRESHOLD, critique, scores: lastScores };
}
