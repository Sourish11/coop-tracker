import TagInput from "./TagInput";

const CATEGORIES = [
  { key: "languages", label: "Languages", placeholder: "Python, TypeScript, Go…", color: "cyan" },
  { key: "frameworks", label: "Frameworks & Libraries", placeholder: "React, Next.js, FastAPI…", color: "accent" },
  { key: "tools", label: "Tools & Platforms", placeholder: "Git, Docker, AWS, Postgres…", color: "green" },
  { key: "technical", label: "Other Technical", placeholder: "Distributed systems, ML, networking…", color: "accent" },
];

export default function SkillsManager({ skills = {}, onChange }) {
  const set = (key) => (v) => onChange({ ...skills, [key]: v });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{
        padding: "12px 16px", borderRadius: 10,
        background: "var(--accent)11", border: "1px solid var(--accent)33",
        color: "var(--text2)", fontSize: 13, lineHeight: 1.6,
      }}>
        <strong style={{ color: "var(--accent2)" }}>Skills</strong> — categorized so the AI can pick a relevant subset per job. Type a skill and press Enter or comma.
      </div>

      {CATEGORIES.map((cat) => (
        <div key={cat.key} className="form-group">
          <label className="label">{cat.label}</label>
          <TagInput
            value={skills[cat.key] || []}
            onChange={set(cat.key)}
            placeholder={cat.placeholder}
            color={cat.color}
          />
        </div>
      ))}
    </div>
  );
}
