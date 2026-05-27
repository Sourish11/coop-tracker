import { useState } from "react";

export default function TagInput({ value = [], onChange, placeholder = "Add tag…", color = "accent" }) {
  const [draft, setDraft] = useState("");

  const commit = () => {
    const t = draft.trim();
    if (!t) return;
    if (value.includes(t)) { setDraft(""); return; }
    onChange([...value, t]);
    setDraft("");
  };

  const remove = (t) => onChange(value.filter((x) => x !== t));

  const handleKey = (e) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      commit();
    } else if (e.key === "Backspace" && !draft && value.length) {
      onChange(value.slice(0, -1));
    }
  };

  const bg = color === "green" ? "var(--green)22" : color === "cyan" ? "var(--cyan)22" : "var(--accent)22";
  const fg = color === "green" ? "var(--green)" : color === "cyan" ? "var(--cyan)" : "var(--accent2)";
  const bd = color === "green" ? "var(--green)44" : color === "cyan" ? "var(--cyan)44" : "var(--accent)44";

  return (
    <div style={{
      display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center",
      background: "var(--bg3)", border: "1px solid var(--border)",
      borderRadius: 8, padding: "8px 10px", minHeight: 42,
    }}>
      {value.map((t) => (
        <span key={t} style={{
          display: "inline-flex", alignItems: "center", gap: 6,
          padding: "3px 10px", borderRadius: 20, fontSize: 12,
          background: bg, color: fg, border: `1px solid ${bd}`,
          fontFamily: "'Space Mono', monospace",
        }}>
          {t}
          <button
            onClick={() => remove(t)}
            type="button"
            style={{
              background: "none", border: "none", color: "inherit",
              cursor: "pointer", padding: 0, fontSize: 14, lineHeight: 1,
              opacity: 0.7,
            }}
            aria-label={`Remove ${t}`}
          >×</button>
        </span>
      ))}
      <input
        type="text"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={handleKey}
        onBlur={commit}
        placeholder={value.length === 0 ? placeholder : ""}
        style={{
          flex: 1, minWidth: 100, background: "transparent",
          border: "none", outline: "none", color: "var(--text)",
          fontFamily: "'Syne', sans-serif", fontSize: 13,
        }}
      />
    </div>
  );
}
