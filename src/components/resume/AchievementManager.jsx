import { useState } from "react";
import { newAchievement } from "../../lib/resumeData";

export default function AchievementManager({ items = [], onChange }) {
  const [openId, setOpenId] = useState(null);

  const add = () => {
    const item = newAchievement();
    onChange([...items, item]);
    setOpenId(item.id);
  };

  const update = (id, patch) => {
    onChange(items.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  };

  const remove = (id) => {
    if (!confirm("Remove this achievement?")) return;
    onChange(items.filter((a) => a.id !== id));
  };

  const move = (id, dir) => {
    const i = items.findIndex((a) => a.id === id);
    const j = i + dir;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{
        padding: "12px 16px", borderRadius: 10,
        background: "var(--accent)11", border: "1px solid var(--accent)33",
        color: "var(--text2)", fontSize: 13, lineHeight: 1.6,
      }}>
        <strong style={{ color: "var(--accent2)" }}>Achievements</strong> — hackathon wins, scholarships, certifications, publications, awards. Anything that doesn't fit cleanly under experience or projects.
      </div>

      {items.length === 0 ? (
        <div style={{
          border: "1px dashed var(--border)", borderRadius: 10,
          padding: "40px 24px", textAlign: "center", color: "var(--text3)",
        }}>
          No achievements yet. Add hackathon wins, certifications, or scholarships.
        </div>
      ) : items.map((a, idx) => {
        const isOpen = openId === a.id;
        return (
          <div key={a.id} className="card" style={{ padding: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
              <div style={{ flex: 1, cursor: "pointer" }} onClick={() => setOpenId(isOpen ? null : a.id)}>
                <div style={{ fontWeight: 700, fontSize: 14, color: "var(--text)" }}>
                  {a.title || <span style={{ color: "var(--text3)" }}>(unnamed)</span>}
                  {a.issuer && <span style={{ color: "var(--text2)", fontWeight: 400 }}> — {a.issuer}</span>}
                </div>
                {a.date && (
                  <div style={{ fontSize: 12, color: "var(--text3)", marginTop: 4, fontFamily: "'Space Mono', monospace" }}>{a.date}</div>
                )}
              </div>
              <div style={{ display: "flex", gap: 4 }}>
                <button className="btn btn-ghost btn-sm" style={{ padding: "4px 10px", fontSize: 11 }} onClick={() => move(a.id, -1)} disabled={idx === 0}>↑</button>
                <button className="btn btn-ghost btn-sm" style={{ padding: "4px 10px", fontSize: 11 }} onClick={() => move(a.id, 1)} disabled={idx === items.length - 1}>↓</button>
                <button className="btn btn-ghost btn-sm" onClick={() => setOpenId(isOpen ? null : a.id)}>{isOpen ? "Done" : "Edit"}</button>
                <button className="btn btn-ghost btn-sm" style={{ color: "var(--red)" }} onClick={() => remove(a.id)}>Delete</button>
              </div>
            </div>

            {isOpen && (
              <div style={{ marginTop: 16, paddingTop: 16, borderTop: "1px solid var(--border)", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div className="form-group">
                  <label className="label">Title</label>
                  <input className="input" value={a.title} onChange={(ev) => update(a.id, { title: ev.target.value })} placeholder="1st place — University Hackathon" />
                </div>
                <div className="form-group">
                  <label className="label">Issuer / Organization</label>
                  <input className="input" value={a.issuer} onChange={(ev) => update(a.id, { issuer: ev.target.value })} placeholder="MLH" />
                </div>
                <div className="form-group">
                  <label className="label">Date</label>
                  <input className="input" value={a.date} onChange={(ev) => update(a.id, { date: ev.target.value })} placeholder="Mar 2025" />
                </div>
                <div className="form-group" style={{ gridColumn: "1 / -1" }}>
                  <label className="label">Description <span style={{ color: "var(--text3)", fontWeight: 400 }}>(optional)</span></label>
                  <textarea
                    className="textarea"
                    style={{ minHeight: 60 }}
                    value={a.description}
                    onChange={(ev) => update(a.id, { description: ev.target.value })}
                    placeholder="What it was, what you built, why it matters."
                  />
                </div>
              </div>
            )}
          </div>
        );
      })}

      <button className="btn btn-ghost" onClick={add} style={{ alignSelf: "flex-start" }}>
        + Add achievement
      </button>
    </div>
  );
}
