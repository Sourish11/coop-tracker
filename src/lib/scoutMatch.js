// Extract a flat set of skill terms from the user's master resume.
export function extractResumeSkills(resumeData) {
  if (!resumeData) return new Set();
  const terms = new Set();
  const add = (val) => {
    if (typeof val === "string" && val.trim()) terms.add(val.trim().toLowerCase());
  };

  // Skills section
  const { technical = [], languages = [], frameworks = [], tools = [] } = resumeData.skills || {};
  [...technical, ...languages, ...frameworks, ...tools].forEach(add);

  // Experience tags + skills
  (resumeData.experience || []).forEach((e) => {
    (e.tags || []).forEach(add);
    (e.skills || []).forEach(add);
  });

  // Project technologies + tags
  (resumeData.projects || []).forEach((p) => {
    (p.technologies || []).forEach(add);
    (p.tags || []).forEach(add);
  });

  return terms;
}

// Score a scout job against the user's skill set. Returns 0–100.
export function scoreJobMatch(job, resumeSkills) {
  if (!resumeSkills.size) return 0;

  const jobTerms = [];
  if (job.role) jobTerms.push(...job.role.toLowerCase().split(/\W+/));
  if (job.title) jobTerms.push(...job.title.toLowerCase().split(/\W+/));
  (job.skills || []).forEach((s) => jobTerms.push(s.toLowerCase()));
  (job.requirements || []).forEach((r) => jobTerms.push(...r.toLowerCase().split(/\W+/)));

  if (!jobTerms.length) return 0;

  const uniqueJobTerms = [...new Set(jobTerms.filter((t) => t.length > 2))];
  const matched = uniqueJobTerms.filter((t) => resumeSkills.has(t));
  return Math.round((matched.length / Math.min(uniqueJobTerms.length, 20)) * 100);
}

// Auto-suggest keywords from resume skills for Scout keyword seeding.
export function suggestKeywordsFromResume(resumeData, existingKeywords = []) {
  const skills = extractResumeSkills(resumeData);
  const existing = new Set(existingKeywords.map((k) => (k.term || k).toLowerCase()));
  return [...skills]
    .filter((s) => !existing.has(s) && s.length > 2)
    .slice(0, 15);
}
