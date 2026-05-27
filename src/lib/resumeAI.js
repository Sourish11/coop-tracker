// Multi-stage AI resume tailoring pipeline.
// Stage 1: analyzeJob       — extract role type, skills, themes from the job posting
// Stage 2: scoreEntries     — relevance-score every experience + project entry
// Stage 3: generateEntryBullets — write 2-3 bullets for one entry (run in parallel)
// Stage 4: generateSummary  — write a tailored profile summary

import { callDigestModelJson } from "./ollama";

// --- Compact helpers ---

function compactExperience(e) {
  return {
    id: e.id,
    role: e.role,
    company: e.company,
    dates: `${e.startDate || ""} – ${e.isCurrent ? "Present" : (e.endDate || "")}`.trim(),
    type: e.type,
    bullets: e.bullets || [],
    skills: e.skills || [],
    tags: e.tags || [],
    notes: e.notes || "",
  };
}

function compactProject(p) {
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    bullets: p.bullets || [],
    technologies: p.technologies || [],
    tags: p.tags || [],
    isHighlight: !!p.isHighlight,
    notes: p.notes || "",
  };
}

function jobBlock(job) {
  const effectiveSkills = job.skills?.length
    ? job.skills
    : Object.values(job.skillClusters || {}).flat();
  return [
    `Role: ${job.role || ""}`,
    `Company: ${job.company || ""}`,
    job.location && `Location: ${job.location}`,
    effectiveSkills.length && `Listed skills: ${effectiveSkills.join(", ")}`,
    job.requirements?.length && `Requirements:\n- ${job.requirements.join("\n- ")}`,
    job.description && `Description:\n${job.description}`,
  ].filter(Boolean).join("\n");
}

function tryParseJson(text) {
  let cleaned = text.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*([\s\S]*?)```\s*$/m, "$1").trim();
  try { return JSON.parse(cleaned); } catch { /* try harder */ }
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (match) {
    try { return JSON.parse(match[0]); } catch { /* fall through */ }
  }
  console.error("[resumeAI] Raw model output that failed to parse:\n", text);
  throw new Error("Could not parse AI response as JSON");
}

// --- Stage 1: Analyze the job posting ---

async function analyzeJob(job) {
  const prompt = `You are analyzing a job posting. Output ONLY a JSON object — no prose, no markdown fences.

OUTPUT SCHEMA:
{
  "roleType": "backend|frontend|ML|data|infra|fullstack|other",
  "seniorityLevel": "intern|junior|mid|senior",
  "mustHaveSkills": ["skill1", "skill2"],
  "niceToHaveSkills": ["skill3"],
  "themes": ["theme1", "theme2"],
  "oneLiner": "One sentence: what this role needs most from a candidate"
}

JOB POSTING:
${jobBlock(job)}`;

  const raw = await callDigestModelJson(prompt);
  return tryParseJson(raw);
}

// --- Stage 2: Score every entry for relevance ---

async function scoreEntries(resumeData, jobAnalysis) {
  const experiences = (resumeData.experience || []).map(compactExperience);
  const projects = (resumeData.projects || []).map(compactProject);

  // Send brief summaries to keep the scoring prompt focused
  const forScoring = (items) => items.map(({ bullets, ...rest }) => ({
    ...rest,
    topBullets: bullets.filter((b) => b.trim()).slice(0, 2),
  }));

  const prompt = `You are scoring resume entries for relevance to a job posting. Output ONLY a JSON object — no prose, no markdown fences.

OUTPUT SCHEMA:
{
  "experienceScores": [
    { "id": "...", "score": 0-10, "reason": "one sentence", "relevanceType": "high|moderate|tangential" }
  ],
  "projectScores": [
    { "id": "...", "score": 0-10, "reason": "one sentence", "relevanceType": "high|moderate|tangential", "hidden": false }
  ],
  "skills": { "languages": [], "frameworks": [], "tools": [], "technical": [] }
}

SCORING RULES:
- 8-10: directly matches core requirements of this role
- 5-7: partial overlap — transferable skills or adjacent domain
- 1-4: tangential — weak match but some value
- 0 + hidden:true: zero relevance — only for projects, never for experience
- Include EVERY id from the input. Do not skip any.
- For skills: include only skills from master data that are directly relevant to this job.
- All experience ids: ${JSON.stringify(experiences.map((e) => e.id))}
- All project ids: ${JSON.stringify(projects.map((p) => p.id))}

JOB ANALYSIS:
${JSON.stringify(jobAnalysis, null, 2)}

EXPERIENCE ENTRIES:
${JSON.stringify(forScoring(experiences), null, 2)}

PROJECT ENTRIES:
${JSON.stringify(forScoring(projects), null, 2)}`;

  const raw = await callDigestModelJson(prompt);
  return tryParseJson(raw);
}

// --- Stage 3: Write bullets for a single entry ---

async function generateEntryBullets(entry, entryType, jobAnalysis, relevanceType) {
  const isProject = entryType === "project";
  const bulletCount = relevanceType === "high" ? 3 : 2;

  const rawBullets = (entry.bullets || []).filter((b) => b.trim()).map((b) => `- ${b}`).join("\n");
  const notesBlock = entry.notes?.trim() ? `\nContext / extra details (use this — not shown in resume):\n${entry.notes}` : "";

  const entryBlock = isProject
    ? `Type: project
Name: ${entry.name || ""}
Description: ${entry.description || ""}
Technologies: ${(entry.technologies || []).join(", ")}
Tags: ${(entry.tags || []).join(", ")}
Existing bullets (raw material — rewrite completely):
${rawBullets}${notesBlock}`
    : `Type: work experience
Role: ${entry.role || ""}
Company: ${entry.company || ""}
Skills used: ${(entry.skills || []).join(", ")}
Tags: ${(entry.tags || []).join(", ")}
Existing bullets (raw material — rewrite completely):
${rawBullets}${notesBlock}`;

  const prompt = `You are selecting and polishing resume bullets for a job application. Output ONLY a JSON object — no prose, no markdown fences.

OUTPUT SCHEMA:
{ "bullets": ["bullet 1", "bullet 2"] }

RULES — MANDATORY, no exceptions:
1. Return exactly ${bulletCount} bullets. No more, no fewer.
2. ONLY use facts from the existing bullets and entry data provided. Do NOT invent facts, metrics, or outcomes. If a number appears in the original, you may keep it. If no number exists, do not add one.
3. Select the ${bulletCount} most relevant existing bullets for this job. If there are fewer than ${bulletCount} bullets in the raw material, use all of them and only add a bullet if it can be derived strictly from other fields in the entry (description, skills, technologies) — never from imagination.
4. Lightly rewrite for clarity and impact: stronger opening verb, tighter phrasing, weave in 1-2 job keywords naturally. Do NOT change the meaning or add claims not in the source.
5. Start with a strong action verb: Architected, Automated, Built, Deployed, Designed, Engineered, Implemented, Launched, Optimized, Reduced, Refactored, Scaled, Shipped, Streamlined — NO weak verbs (Worked, Helped, Assisted, Supported).
6. Each bullet: one sentence, under 25 words. Dense. No filler words.
7. The job needs: "${jobAnalysis.oneLiner}"

ENTRY:
${entryBlock}

TARGET JOB:
Role type: ${jobAnalysis.roleType}
Must-have skills (weave in where truthful): ${(jobAnalysis.mustHaveSkills || []).join(", ")}
Key themes: ${(jobAnalysis.themes || []).join(", ")}`;

  const raw = await callDigestModelJson(prompt);
  const parsed = tryParseJson(raw);
  if (!Array.isArray(parsed.bullets) || parsed.bullets.length === 0) {
    throw new Error(`No bullets returned for ${isProject ? entry.name : entry.role}`);
  }
  return parsed.bullets.slice(0, 3);
}

// --- Stage 4: Write a tailored profile summary ---

async function generateSummary(profile, jobAnalysis, topExpEntries) {
  const topBlurbs = topExpEntries
    .slice(0, 3)
    .map((e) => `${e.role} at ${e.company}`)
    .join(", ");

  const prompt = `Write a high-impact resume summary for a top-tier tech company application. Output ONLY a JSON object — no prose, no markdown fences.

OUTPUT SCHEMA:
{ "summary": "1-2 sentence summary" }

RULES — MANDATORY:
- Exactly 1-2 sentences. Under 40 words total.
- Write in third person without using the candidate's name or the word "I".
- Sentence 1: Positioning statement — WHO the candidate is + their defining technical strength. Mention 1-2 must-have skills from the role naturally.
- Sentence 2 (optional, only if adds real value): The specific impact they drive or an edge they bring to THIS role.
- AVOID: generic phrases like "passionate", "driven", "results-oriented", "team player", "looking for opportunities". These are noise.
- AVOID: listing skills — the skills section handles that.
- AIM FOR: "Software engineer specializing in [skill] with a track record of [concrete achievement type] — [role-specific hook]."
- Make it sound like a human expert wrote it, not an AI.

CANDIDATE:
Top roles: ${topBlurbs || "—"}
Existing summary: ${profile.summary || "(none)"}

TARGET ROLE:
${jobAnalysis.roleType} engineer, ${jobAnalysis.seniorityLevel} level
Key need: ${jobAnalysis.oneLiner}
Must-have skills: ${(jobAnalysis.mustHaveSkills || []).slice(0, 4).join(", ")}`;

  const raw = await callDigestModelJson(prompt);
  const parsed = tryParseJson(raw);
  return parsed.summary || profile.summary || "";
}

// --- applyAISelection: merge AI output into master data ---
// jobResume has the same shape as resumeData — all helpers accept either.

export function applyAISelection(resumeData, selection, job) {
  const lookup = (list, id) => (list || []).find((x) => x.id === id);
  const cloneAndStamp = (item) => {
    const c = JSON.parse(JSON.stringify(item));
    c.sourceId = item.id;
    c.id = `${item.id}_${Math.random().toString(36).slice(2, 6)}`;
    return c;
  };

  const entries = selection.entries || {};

  // Education — include all
  const eduIds = selection.selectedEducationIds || [];
  const education = (eduIds.length ? eduIds : (resumeData.education || []).map((e) => e.id))
    .map((id) => lookup(resumeData.education, id))
    .filter(Boolean)
    .map(cloneAndStamp);

  const applyEntry = (cloned, id) => {
    const entry = entries[id];
    if (!entry) {
      console.warn(`[resumeAI] entries missing id "${id}" — keeping master bullets (capped at 3)`);
      cloned.bullets = (cloned.bullets || []).slice(0, 3);
      return cloned;
    }
    if (entry.hidden) {
      cloned._hidden = true;
      cloned.bullets = [];
      return cloned;
    }
    if (Array.isArray(entry.bullets) && entry.bullets.length >= 1) {
      cloned.bullets = entry.bullets.slice(0, 3);
    } else {
      console.warn(`[resumeAI] entries["${id}"].bullets empty — keeping master bullets (capped at 3)`);
      cloned.bullets = (cloned.bullets || []).slice(0, 3);
    }
    return cloned;
  };

  // Experience — AI-ordered, always visible
  const masterExpIds = (resumeData.experience || []).map((e) => e.id);
  const aiExpOrder = Array.isArray(selection.experienceOrder) && selection.experienceOrder.length
    ? selection.experienceOrder
    : masterExpIds;
  const expOrder = [...aiExpOrder, ...masterExpIds.filter((id) => !aiExpOrder.includes(id))];
  const experience = expOrder.map((id) => {
    const src = lookup(resumeData.experience, id);
    if (!src) return null;
    const item = applyEntry(cloneAndStamp(src), id);
    delete item._hidden;
    return item;
  }).filter(Boolean);

  // Projects — can be hidden
  const projOrder = Array.isArray(selection.projectOrder) && selection.projectOrder.length
    ? selection.projectOrder
    : (resumeData.projects || []).map((p) => p.id);
  // Include hidden projects too (they're marked _hidden, filtered in render)
  const allProjIds = [
    ...projOrder,
    ...(resumeData.projects || []).map((p) => p.id).filter((id) => !projOrder.includes(id)),
  ];
  const projects = allProjIds.map((id) => {
    const src = lookup(resumeData.projects, id);
    if (!src) return null;
    return applyEntry(cloneAndStamp(src), id);
  }).filter(Boolean);

  // Achievements
  const achOrder = Array.isArray(selection.achievementOrder) && selection.achievementOrder.length
    ? selection.achievementOrder
    : (resumeData.achievements || []).map((a) => a.id);
  const hiddenAchIds = new Set(selection.hiddenAchievementIds || []);
  const legacyAchIds = selection.selectedAchievementIds;
  const achievements = achOrder.map((id) => {
    const src = lookup(resumeData.achievements, id);
    if (!src) return null;
    const cloned = cloneAndStamp(src);
    if (hiddenAchIds.has(id)) cloned._hidden = true;
    else if (legacyAchIds && !legacyAchIds.includes(id)) cloned._hidden = true;
    return cloned;
  }).filter(Boolean);

  // Skills
  const aiSkills = selection.skills || {};
  const skills = {
    languages: aiSkills.languages?.length ? aiSkills.languages : (resumeData.skills?.languages || []),
    frameworks: aiSkills.frameworks?.length ? aiSkills.frameworks : (resumeData.skills?.frameworks || []),
    tools: aiSkills.tools?.length ? aiSkills.tools : (resumeData.skills?.tools || []),
    technical: aiSkills.technical?.length ? aiSkills.technical : (resumeData.skills?.technical || []),
  };

  return {
    profile: {
      ...(resumeData.profile || {}),
      summary: selection.summary || resumeData.profile?.summary || "",
    },
    education,
    experience,
    projects,
    achievements,
    skills,
    lastGeneratedAt: new Date().toISOString(),
    isEdited: false,
    targetJobId: job?.id,
  };
}

// --- Main pipeline orchestrator ---

export async function generateJobResume(resumeData, job, onProgress) {
  const notify = (label) => { onProgress?.(label); };

  try {
    // Stage 1: Analyze job
    notify("Analyzing job posting…");
    let jobAnalysis;
    try {
      jobAnalysis = await analyzeJob(job);
    } catch (e) {
      console.warn("[resumeAI] Stage 1 failed:", e.message);
      jobAnalysis = {
        roleType: "other",
        seniorityLevel: "intern",
        mustHaveSkills: job.skills || [],
        niceToHaveSkills: [],
        themes: [],
        oneLiner: job.role || "software engineering role",
      };
    }

    // Stage 2: Score entries
    notify("Scoring entry relevance…");
    let scores;
    try {
      scores = await scoreEntries(resumeData, jobAnalysis);
    } catch (e) {
      console.warn("[resumeAI] Stage 2 failed:", e.message);
      scores = {
        experienceScores: (resumeData.experience || []).map((e) => ({
          id: e.id, score: 5, reason: "fallback", relevanceType: "moderate",
        })),
        projectScores: (resumeData.projects || []).map((p) => ({
          id: p.id, score: 5, reason: "fallback", relevanceType: "moderate", hidden: false,
        })),
        skills: null,
      };
    }

    const expScoreMap = Object.fromEntries((scores.experienceScores || []).map((s) => [s.id, s]));
    const projScoreMap = Object.fromEntries((scores.projectScores || []).map((s) => [s.id, s]));

    const masterExpIds = (resumeData.experience || []).map((e) => e.id);
    const masterProjIds = (resumeData.projects || []).map((p) => p.id);

    const experienceOrder = [...masterExpIds].sort(
      (a, b) => (expScoreMap[b]?.score ?? 5) - (expScoreMap[a]?.score ?? 5)
    );
    const hiddenProjectIds = new Set(
      masterProjIds.filter((id) => projScoreMap[id]?.hidden || projScoreMap[id]?.score === 0)
    );
    const projectOrder = masterProjIds
      .filter((id) => !hiddenProjectIds.has(id))
      .sort((a, b) => (projScoreMap[b]?.score ?? 5) - (projScoreMap[a]?.score ?? 5));

    // Stage 3: Generate bullets sequentially — local Ollama handles one request at a time
    const entriesToWrite = [
      ...(resumeData.experience || []).map((e) => ({
        entry: e, type: "experience", scoreInfo: expScoreMap[e.id],
      })),
      ...(resumeData.projects || [])
        .filter((p) => !hiddenProjectIds.has(p.id))
        .map((p) => ({
          entry: p, type: "project", scoreInfo: projScoreMap[p.id],
        })),
    ];

    const total = entriesToWrite.length;
    const bulletResults = [];
    for (let i = 0; i < entriesToWrite.length; i++) {
      const { entry, type, scoreInfo } = entriesToWrite[i];
      notify(`Writing bullets… (${i + 1}/${total})`);
      const relevanceType = scoreInfo?.relevanceType || "moderate";
      try {
        const bullets = await generateEntryBullets(entry, type, jobAnalysis, relevanceType);
        bulletResults.push({ status: "fulfilled", value: { id: entry.id, bullets } });
      } catch (e) {
        console.warn(`[resumeAI] Stage 3 failed for "${entry.role || entry.name}":`, e.message);
        bulletResults.push({ status: "rejected", reason: e });
      }
    }

    // Stage 4: Summary
    notify("Writing summary…");
    const topExpEntries = experienceOrder
      .slice(0, 3)
      .map((id) => (resumeData.experience || []).find((e) => e.id === id))
      .filter(Boolean);
    let summary;
    try {
      summary = await generateSummary(resumeData.profile || {}, jobAnalysis, topExpEntries);
    } catch (e) {
      console.warn("[resumeAI] Stage 4 failed:", e.message);
      summary = resumeData.profile?.summary || "";
    }

    // Assemble selection object
    const entries = {};

    // Hidden projects
    for (const id of hiddenProjectIds) {
      entries[id] = { hidden: true, bullets: [] };
    }

    // Apply bullet results
    for (const result of bulletResults) {
      if (result.status === "fulfilled") {
        const { id, bullets } = result.value;
        entries[id] = { hidden: false, bullets };
      } else {
        console.warn("[resumeAI] Bullet generation failed for an entry:", result.reason?.message);
      }
    }

    // Fill any IDs not covered (failed generation) — fallback to master bullets capped at 3
    for (const id of [...masterExpIds, ...masterProjIds]) {
      if (!entries[id]) {
        entries[id] = { hidden: false, bullets: [] };
      }
    }

    const selection = {
      summary,
      experienceOrder,
      projectOrder,
      entries,
      achievementOrder: (resumeData.achievements || []).map((a) => a.id),
      hiddenAchievementIds: [],
      skills: scores.skills || null,
    };

    notify("Done!");

    return {
      ...applyAISelection(resumeData, selection, job),
      _aiStatus: "tailored",
      _scores: scores || {},
    };
  } catch (err) {
    console.error("[resumeAI] Pipeline failed — stage or assembly threw unexpectedly. Error:", err?.message || err, "\nStack:", err?.stack);
    try {
      return { ...applyAISelection(resumeData, {}, job), _aiStatus: "fallback" };
    } catch (applyErr) {
      console.error("[resumeAI] applyAISelection also failed:", applyErr?.message);
      return { _aiStatus: "fallback" };
    }
  }
}

// --- Single-entry bullet regeneration (used by ResumeEditor) ---

export async function regenerateItemBullets(item, itemType, job) {
  const itemBlock = itemType === "experience"
    ? `Type: work experience\nRole: ${item.role || ""}\nCompany: ${item.company || ""}\nExisting bullets:\n${(item.bullets || []).map((b) => `- ${b}`).join("\n")}${item.notes ? `\nContext: ${item.notes}` : ""}`
    : `Type: project\nName: ${item.name || ""}\nDescription: ${item.description || ""}\nExisting bullets:\n${(item.bullets || []).map((b) => `- ${b}`).join("\n")}${item.notes ? `\nContext: ${item.notes}` : ""}`;

  const hasBullets = (item.bullets || []).filter(b => b.trim()).length > 0;

  const prompt = `You are selecting and polishing resume bullets for a job application. Output ONLY a JSON object — no prose, no markdown fences.

OUTPUT SCHEMA:
{ "bullets": ["bullet 1", "bullet 2", "bullet 3"] }

RULES — MANDATORY:
- Return 1-3 bullets (as many as the source material supports — never pad with invented content).
- ONLY use facts explicitly stated in the entry data below. Do NOT invent facts, metrics, or outcomes. If a number appears in the original, you may keep it. If no number exists, do not add one.
${hasBullets
  ? "- Select the most relevant existing bullets for this job. Lightly rewrite for clarity and stronger verbs — do NOT change meaning or add claims not in the source."
  : "- No existing bullets are provided. Write bullets strictly from the role title, company, description, and technologies/skills listed. One factual statement per bullet — no invented impact metrics."}
- Start with a strong action verb: Architected, Automated, Built, Deployed, Designed, Engineered, Implemented, Launched, Optimized, Reduced, Refactored, Scaled, Shipped, Streamlined — NO weak verbs.
- Weave in relevant job keywords naturally only where they are truthful given the entry.
- One sentence per bullet, under 25 words. Dense and specific.
- You MUST return at least 1 bullet. Never return an empty array.

ENTRY:
${itemBlock}

TARGET JOB:
${jobBlock(job)}`;

  const raw = await callDigestModelJson(prompt);
  const parsed = tryParseJson(raw);
  if (!Array.isArray(parsed.bullets) || parsed.bullets.length === 0) {
    throw new Error("Model returned no bullets. Check that Ollama is running and the model supports JSON output.");
  }
  return parsed.bullets.slice(0, 3);
}
