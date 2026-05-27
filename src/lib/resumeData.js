// Resume data utilities — shape, defaults, migration, serialization.

export const EMPTY_RESUME = {
  profile: {
    name: "",
    email: "",
    phone: "",
    location: "",
    linkedin: "",
    github: "",
    portfolio: "",
    summary: "",
  },
  education: [],
  experience: [],
  projects: [],
  achievements: [],
  skills: {
    technical: [],
    languages: [],
    frameworks: [],
    tools: [],
  },
};

export function makeId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function newEducation() {
  return {
    id: makeId(),
    institution: "",
    degree: "",
    field: "",
    location: "",
    startDate: "",
    endDate: "",
    gpa: "",
    courses: [],
    honors: "",
  };
}

export function newExperience() {
  return {
    id: makeId(),
    company: "",
    role: "",
    location: "",
    startDate: "",
    endDate: "",
    isCurrent: false,
    type: "internship",
    bullets: [""],
    tags: [],
    skills: [],
    notes: "",
  };
}

export function newProject() {
  return {
    id: makeId(),
    name: "",
    description: "",
    bullets: [""],
    technologies: [],
    tags: [],
    url: "",
    githubUrl: "",
    isHighlight: false,
    notes: "",
  };
}

export function newAchievement() {
  return {
    id: makeId(),
    title: "",
    issuer: "",
    date: "",
    description: "",
  };
}

// Ensure a loaded object matches the current shape — fills missing fields.
export function normalizeResumeData(data) {
  if (!data || typeof data !== "object") return { ...EMPTY_RESUME };
  return {
    profile: { ...EMPTY_RESUME.profile, ...(data.profile || {}) },
    education: Array.isArray(data.education) ? data.education.map(normalizeEducation) : [],
    experience: Array.isArray(data.experience) ? data.experience.map(normalizeExperience) : [],
    projects: Array.isArray(data.projects) ? data.projects.map(normalizeProject) : [],
    achievements: Array.isArray(data.achievements) ? data.achievements.map(normalizeAchievement) : [],
    skills: {
      technical: arr(data.skills?.technical),
      languages: arr(data.skills?.languages),
      frameworks: arr(data.skills?.frameworks),
      tools: arr(data.skills?.tools),
    },
  };
}

function arr(x) { return Array.isArray(x) ? x : []; }

function normalizeEducation(e) {
  return {
    id: e.id || makeId(),
    institution: e.institution || "",
    degree: e.degree || "",
    field: e.field || "",
    location: e.location || "",
    startDate: e.startDate || "",
    endDate: e.endDate || "",
    gpa: e.gpa || "",
    courses: arr(e.courses),
    honors: e.honors || "",
  };
}

function normalizeExperience(e) {
  return {
    id: e.id || makeId(),
    company: e.company || "",
    role: e.role || "",
    location: e.location || "",
    startDate: e.startDate || "",
    endDate: e.endDate || "",
    isCurrent: !!e.isCurrent,
    type: e.type || "internship",
    bullets: Array.isArray(e.bullets) && e.bullets.length ? e.bullets : [""],
    tags: arr(e.tags),
    skills: arr(e.skills),
    notes: e.notes || "",
  };
}

function normalizeProject(p) {
  return {
    id: p.id || makeId(),
    name: p.name || "",
    description: p.description || "",
    bullets: Array.isArray(p.bullets) && p.bullets.length ? p.bullets : [""],
    technologies: arr(p.technologies),
    tags: arr(p.tags),
    url: p.url || "",
    githubUrl: p.githubUrl || "",
    isHighlight: !!p.isHighlight,
    notes: p.notes || "",
  };
}

function normalizeAchievement(a) {
  return {
    id: a.id || makeId(),
    title: a.title || "",
    issuer: a.issuer || "",
    date: a.date || "",
    description: a.description || "",
  };
}

// Convert structured resume data to plain text for use in AI prompts that
// expect a "master resume" string (cover letter, cold email, etc.).
export function resumeDataToText(data) {
  if (!data) return "";
  const out = [];
  const p = data.profile || {};
  if (p.name) out.push(p.name);
  const contact = [p.email, p.phone, p.linkedin, p.github, p.portfolio, p.location].filter(Boolean).join(" | ");
  if (contact) out.push(contact);
  if (p.summary) {
    out.push("");
    out.push("SUMMARY");
    out.push(p.summary);
  }
  if (data.education?.length) {
    out.push("");
    out.push("EDUCATION");
    for (const e of data.education) {
      const head = [
        [e.degree, e.field].filter(Boolean).join(" in "),
        e.institution,
      ].filter(Boolean).join(" — ");
      const dates = [e.startDate, e.endDate || (e.endDate === "" ? "" : "Present")].filter(Boolean).join(" – ");
      out.push([head, dates].filter(Boolean).join(" (") + (dates ? ")" : ""));
      if (e.gpa) out.push(`  GPA: ${e.gpa}`);
      if (e.honors) out.push(`  ${e.honors}`);
      if (e.courses?.length) out.push(`  Relevant courses: ${e.courses.join(", ")}`);
    }
  }
  if (data.experience?.length) {
    out.push("");
    out.push("EXPERIENCE");
    for (const x of data.experience) {
      const dates = `${x.startDate || "?"} – ${x.isCurrent ? "Present" : (x.endDate || "?")}`;
      out.push(`${x.role || "Role"} — ${x.company || "Company"} (${dates})${x.location ? `, ${x.location}` : ""}`);
      for (const b of (x.bullets || [])) {
        if (b.trim()) out.push(`  • ${b}`);
      }
      if (x.skills?.length) out.push(`  Tech: ${x.skills.join(", ")}`);
      if (x.tags?.length) out.push(`  Tags: ${x.tags.join(", ")}`);
    }
  }
  if (data.projects?.length) {
    out.push("");
    out.push("PROJECTS");
    for (const x of data.projects) {
      const techs = x.technologies?.length ? ` (${x.technologies.join(", ")})` : "";
      out.push(`${x.name || "Project"}${techs}`);
      if (x.description) out.push(`  ${x.description}`);
      for (const b of (x.bullets || [])) {
        if (b.trim()) out.push(`  • ${b}`);
      }
      if (x.url) out.push(`  Link: ${x.url}`);
      if (x.githubUrl) out.push(`  Code: ${x.githubUrl}`);
      if (x.tags?.length) out.push(`  Tags: ${x.tags.join(", ")}`);
    }
  }
  if (data.achievements?.length) {
    out.push("");
    out.push("ACHIEVEMENTS");
    for (const a of data.achievements) {
      const head = [a.title, a.issuer].filter(Boolean).join(" — ");
      out.push(`${head}${a.date ? ` (${a.date})` : ""}`);
      if (a.description) out.push(`  ${a.description}`);
    }
  }
  const sk = data.skills || {};
  const skillLines = [
    sk.languages?.length && `Languages: ${sk.languages.join(", ")}`,
    sk.frameworks?.length && `Frameworks: ${sk.frameworks.join(", ")}`,
    sk.tools?.length && `Tools: ${sk.tools.join(", ")}`,
    sk.technical?.length && `Technical: ${sk.technical.join(", ")}`,
  ].filter(Boolean);
  if (skillLines.length) {
    out.push("");
    out.push("SKILLS");
    for (const l of skillLines) out.push(l);
  }
  return out.join("\n");
}

// Render structured resume data as Markdown for export.
export function resumeDataToMarkdown(data) {
  if (!data) return "";
  const out = [];

  const renderSection = (key) => {
    if (key === "profile") {
      const p = data.profile || {};
      if (p.name) out.push(`# ${p.name}`);
      const contactBits = [p.email, p.phone, p.location, p.linkedin, p.github, p.portfolio].filter(Boolean);
      if (contactBits.length) out.push(contactBits.join(" · "));
      if (p.summary) { out.push(""); out.push(p.summary); }
    } else if (key === "education" && data.education?.length) {
      out.push(""); out.push("## Education");
      for (const e of data.education) {
        const dates = [e.startDate, e.endDate || (e.isCurrent ? "Present" : "")].filter(Boolean).join(" – ");
        out.push("");
        out.push(`**${e.institution || "Institution"}** — ${[e.degree, e.field].filter(Boolean).join(" in ") || "Degree"}${dates ? `  \n*${dates}*` : ""}`);
        if (e.gpa) out.push(`GPA: ${e.gpa}`);
        if (e.honors) out.push(e.honors);
        if (e.courses?.length) out.push(`Relevant coursework: ${e.courses.join(", ")}`);
      }
    } else if (key === "experience" && data.experience?.length) {
      out.push(""); out.push("## Experience");
      for (const x of data.experience) {
        const dates = `${x.startDate || ""} – ${x.isCurrent ? "Present" : (x.endDate || "")}`.trim();
        out.push("");
        out.push(`**${x.role || "Role"}** — ${x.company || "Company"}${x.location ? `, ${x.location}` : ""}  \n*${dates}*`);
        for (const b of (x.bullets || [])) if (b.trim()) out.push(`- ${b}`);
      }
    } else if (key === "projects" && data.projects?.length) {
      out.push(""); out.push("## Projects");
      for (const x of data.projects) {
        const techs = x.technologies?.length ? ` _(${x.technologies.join(", ")})_` : "";
        out.push("");
        out.push(`**${x.name || "Project"}**${techs}`);
        if (x.description) out.push(x.description);
        for (const b of (x.bullets || [])) if (b.trim()) out.push(`- ${b}`);
        const links = [x.url && `[Link](${x.url})`, x.githubUrl && `[Code](${x.githubUrl})`].filter(Boolean).join(" · ");
        if (links) out.push(links);
      }
    } else if (key === "achievements" && data.achievements?.length) {
      out.push(""); out.push("## Achievements");
      for (const a of data.achievements) {
        out.push(`- **${a.title || "Achievement"}**${a.issuer ? ` — ${a.issuer}` : ""}${a.date ? ` *(${a.date})*` : ""}${a.description ? `: ${a.description}` : ""}`);
      }
    } else if (key === "skills") {
      const sk = data.skills || {};
      const skillLines = [
        sk.languages?.length && `**Languages:** ${sk.languages.join(", ")}`,
        sk.frameworks?.length && `**Frameworks:** ${sk.frameworks.join(", ")}`,
        sk.tools?.length && `**Tools:** ${sk.tools.join(", ")}`,
        sk.technical?.length && `**Technical:** ${sk.technical.join(", ")}`,
      ].filter(Boolean);
      if (skillLines.length) { out.push(""); out.push("## Skills"); for (const l of skillLines) out.push(l); }
    }
  };

  const order = data.sectionOrder || ["profile", "education", "experience", "projects", "achievements", "skills"];
  for (const key of order) renderSection(key);
  return out.join("\n");
}

// True if the user has put any meaningful data into their resume database.
export function hasResumeData(data) {
  if (!data) return false;
  const p = data.profile || {};
  if (p.name || p.email || p.summary) return true;
  if ((data.education || []).length) return true;
  if ((data.experience || []).length) return true;
  if ((data.projects || []).length) return true;
  if ((data.achievements || []).length) return true;
  const sk = data.skills || {};
  return (sk.technical || []).length + (sk.languages || []).length +
    (sk.frameworks || []).length + (sk.tools || []).length > 0;
}

// Total counts for showing badges.
export function resumeCounts(data) {
  if (!data) return { education: 0, experience: 0, projects: 0, achievements: 0, skills: 0 };
  const sk = data.skills || {};
  return {
    education: data.education?.length || 0,
    experience: data.experience?.length || 0,
    projects: data.projects?.length || 0,
    achievements: data.achievements?.length || 0,
    skills: (sk.technical || []).length + (sk.languages || []).length + (sk.frameworks || []).length + (sk.tools || []).length,
  };
}
