const KEY = "coop_cl_defaults";

const DEFAULTS = { tone: "confident", focus: "projects" };

export function loadCoverLetterDefaults() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveCoverLetterDefaults(d) {
  localStorage.setItem(KEY, JSON.stringify(d));
}

export const TONES = [
  { key: "confident", label: "Confident" },
  { key: "casual",    label: "Casual" },
  { key: "formal",    label: "Formal" },
];

export const FOCUSES = [
  { key: "skills",   label: "Skills" },
  { key: "projects", label: "Projects" },
  { key: "story",    label: "Story" },
];
