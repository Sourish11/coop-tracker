import { useState } from "react";
import { newExperience } from "../../lib/resumeData";
import TagInput from "./TagInput";
import BulletEditor from "./BulletEditor";

const TYPES = [
  { key: "internship", label: "Internship / Co-op" },
  { key: "work", label: "Full-time" },
  { key: "research", label: "Research" },
  { key: "teaching", label: "Teaching / TA" },
  { key: "volunteer", label: "Volunteer" },
  { key: "other", label: "Other" },
];

export default function ExperienceManager({ items = [], onChange }) {
  const [openId, setOpenId] = useState(null);

  const add = () => {
    const item = newExperience();
    onChange([...items, item]);
    setOpenId(item.id);
  };

  const update = (id, patch) => {
    onChange(items.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  };

  const remove = (id) => {
    if (!confirm("Remove this experience entry?")) return;
    onChange(items.filter((e) => e.id !== id));
  };

  const move = (id, dir) => {
    const i = items.findIndex((e) => e.id === id);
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
        <strong style={{ color: "var(--accent2)" }}>Experience</strong> — list every co-op, internship, research, or teaching role you've had. Add as many bullets as you want; the AI picks the most relevant ones per job. Use <strong>tags</strong> like <code style={{fontFamily: "'Space Mono', monospace"}}>backend</code>, <code style={{fontFamily: "'Space Mono', monospace"}}>ai</code>, <code style={{fontFamily: "'Space Mono', monospace"}}>frontend</code> to help the AI match.
      </div>

      {items.length === 0 ? (
        <div style={{
          border: "1px dashed var(--border)", borderRadius: 10,
          padding: "40px 24px", textAlign: "center", color: "var(--text3)",
        }}>
          No experience yet. Add your first role.
        </div>
      ) : items.map((e, idx) => {
        const isOpen = openId === e.id;
        return (
          <div key={e.id} className="card" style={{ padding: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
              <div style={{ flex: 1, cursor: "pointer" }} onClick={() => setOpenId(isOpen ? null : e.id)}>
                <div style={{ fontWeight: 700, fontSize: 14, color: "var(--text)" }}>
                  {e.role || <span style={{ color: "var(--text3)" }}>(untitled role)</span>}
                  {e.company && <span style={{ color: "var(--text2)", fontWeight: 400 }}> — {e.company}</span>}
                </div>
                <div style={{ fontSize: 12, color: "var(--text3)", marginTop: 4, fontFamily: "'Space Mono', monospace" }}>
                  {[e.startDate, e.isCurrent ? "Present" : e.endDate].filter(Boolean).join(" – ")}
                  {e.location ? ` · ${e.location}` : ""}
                  {" · "}{(e.bullets || []).filter((b) => b.trim()).length} bullets
                </div>
                {e.tags?.length > 0 && (
                  <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 6 }}>
                    {e.tags.map((t) => (
                      <span key={t} style={{
                        padding: "2px 8px", borderRadius: 12, fontSize: 11,
                        background: "var(--accent)22", color: "var(--accent2)",
                        fontFamily: "'Space Mono', monospace",
                      }}>{t}</span>
                    ))}
                  </div>
                )}
              </div>
              <div style={{ display: "flex", gap: 4 }}>
                <button className="btn btn-ghost btn-sm" style={{ padding: "4px 10px", fontSize: 11 }} onClick={() => move(e.id, -1)} disabled={idx === 0}>↑</button>
                <button className="btn btn-ghost btn-sm" style={{ padding: "4px 10px", fontSize: 11 }} onClick={() => move(e.id, 1)} disabled={idx === items.length - 1}>↓</button>
                <button className="btn btn-ghost btn-sm" onClick={() => setOpenId(isOpen ? null : e.id)}>{isOpen ? "Done" : "Edit"}</button>
                <button className="btn btn-ghost btn-sm" style={{ color: "var(--red)" }} onClick={() => remove(e.id)}>Delete</button>
              </div>
            </div>

            {isOpen && (
              <div style={{ marginTop: 16, paddingTop: 16, borderTop: "1px solid var(--border)", display: "flex", flexDirection: "column", gap: 14 }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <div className="form-group">
                    <label className="label">Role / Title</label>
                    <input className="input" value={e.role} onChange={(ev) => update(e.id, { role: ev.target.value })} placeholder="Software Engineering Intern" />
                  </div>
                  <div className="form-group">
                    <label className="label">Company</label>
                    <input className="input" value={e.company} onChange={(ev) => update(e.id, { company: ev.target.value })} placeholder="Acme Corp" />
                  </div>
                  <div className="form-group">
                    <label className="label">Type</label>
                    <select className="select" value={e.type} onChange={(ev) => update(e.id, { type: ev.target.value })}>
                      {TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="label">Location</label>
                    <input className="input" value={e.location} onChange={(ev) => update(e.id, { location: ev.target.value })} placeholder="Remote / Toronto" />
                  </div>
                  <div className="form-group">
                    <label className="label">Start date</label>
                    <input className="input" value={e.startDate} onChange={(ev) => update(e.id, { startDate: ev.target.value })} placeholder="May 2024" />
                  </div>
                  <div className="form-group">
                    <label className="label">End date</label>
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <input
                        className="input"
                        value={e.isCurrent ? "" : e.endDate}
                        onChange={(ev) => update(e.id, { endDate: ev.target.value })}
                        placeholder="Aug 2024"
                        disabled={e.isCurrent}
                      />
                      <label style={{ display: "flex", alignItems: "center", gap: 4, color: "var(--text2)", fontSize: 12, whiteSpace: "nowrap" }}>
                        <input
                          type="checkbox"
                          checked={e.isCurrent}
                          onChange={(ev) => update(e.id, { isCurrent: ev.target.checked })}
                        />
                        Current
                      </label>
                    </div>
                  </div>
                </div>

                <div className="form-group">
                  <label className="label">Accomplishments / Bullets</label>
                  <BulletEditor
                    value={e.bullets}
                    onChange={(bullets) => update(e.id, { bullets })}
                    placeholder="Built and shipped X using Y, resulting in Z…"
                  />
                </div>

                <div className="form-group">
                  <label className="label">
                    AI Context{" "}
                    <span style={{ color: "var(--text3)", fontWeight: 400 }}>— fed to AI only, never shown in resume</span>
                  </label>
                  <textarea
                    className="textarea"
                    style={{ minHeight: 72 }}
                    value={e.notes || ""}
                    onChange={(ev) => update(e.id, { notes: ev.target.value })}
                    placeholder="Metrics, scale, impact, situation — e.g. 'reduced p99 latency by 40% on a 50M-req/day service', 'solo project', 'led a team of 3'"
                  />
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <div className="form-group">
                    <label className="label">Tech / Skills used</label>
                    <TagInput
                      value={e.skills}
                      onChange={(skills) => update(e.id, { skills })}
                      placeholder="React, TypeScript, Postgres…"
                      color="cyan"
                    />
                  </div>
                  <div className="form-group">
                    <label className="label">Tags <span style={{ color: "var(--text3)", fontWeight: 400 }}>(used for AI matching)</span></label>
                    <TagInput
                      value={e.tags}
                      onChange={(tags) => update(e.id, { tags })}
                      placeholder="backend, ai, frontend…"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })}

      <button className="btn btn-ghost" onClick={add} style={{ alignSelf: "flex-start" }}>
        + Add experience
      </button>
    </div>
  );
}
