import { useState } from "react";
import { newProject } from "../../lib/resumeData";
import TagInput from "./TagInput";
import BulletEditor from "./BulletEditor";

export default function ProjectManager({ items = [], onChange }) {
  const [openId, setOpenId] = useState(null);

  const add = () => {
    const item = newProject();
    onChange([...items, item]);
    setOpenId(item.id);
  };

  const update = (id, patch) => {
    onChange(items.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const remove = (id) => {
    if (!confirm("Remove this project?")) return;
    onChange(items.filter((p) => p.id !== id));
  };

  const move = (id, dir) => {
    const i = items.findIndex((p) => p.id === id);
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
        <strong style={{ color: "var(--accent2)" }}>Projects</strong> — personal projects, hackathon builds, class projects worth showing. Mark "highlight" for projects you almost always want included. Tags help AI match relevant projects per job.
      </div>

      {items.length === 0 ? (
        <div style={{
          border: "1px dashed var(--border)", borderRadius: 10,
          padding: "40px 24px", textAlign: "center", color: "var(--text3)",
        }}>
          No projects yet. Add a side project, hackathon build, or class project.
        </div>
      ) : items.map((p, idx) => {
        const isOpen = openId === p.id;
        return (
          <div key={p.id} className="card" style={{ padding: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
              <div style={{ flex: 1, cursor: "pointer" }} onClick={() => setOpenId(isOpen ? null : p.id)}>
                <div style={{ fontWeight: 700, fontSize: 14, color: "var(--text)", display: "flex", alignItems: "center", gap: 8 }}>
                  {p.name || <span style={{ color: "var(--text3)" }}>(unnamed project)</span>}
                  {p.isHighlight && <span style={{
                    padding: "1px 8px", borderRadius: 12, fontSize: 10,
                    background: "var(--yellow)22", color: "var(--yellow)",
                    fontFamily: "'Space Mono', monospace", letterSpacing: 0.5,
                  }}>★ HIGHLIGHT</span>}
                </div>
                {p.description && (
                  <div style={{ fontSize: 13, color: "var(--text2)", marginTop: 4, lineHeight: 1.5 }}>
                    {p.description.slice(0, 140)}{p.description.length > 140 ? "…" : ""}
                  </div>
                )}
                <div style={{ fontSize: 12, color: "var(--text3)", marginTop: 4, fontFamily: "'Space Mono', monospace" }}>
                  {(p.bullets || []).filter((b) => b.trim()).length} bullets
                  {p.technologies?.length ? ` · ${p.technologies.slice(0, 3).join(", ")}${p.technologies.length > 3 ? ` +${p.technologies.length - 3}` : ""}` : ""}
                </div>
                {p.tags?.length > 0 && (
                  <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 6 }}>
                    {p.tags.map((t) => (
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
                <button className="btn btn-ghost btn-sm" style={{ padding: "4px 10px", fontSize: 11 }} onClick={() => move(p.id, -1)} disabled={idx === 0}>↑</button>
                <button className="btn btn-ghost btn-sm" style={{ padding: "4px 10px", fontSize: 11 }} onClick={() => move(p.id, 1)} disabled={idx === items.length - 1}>↓</button>
                <button className="btn btn-ghost btn-sm" onClick={() => setOpenId(isOpen ? null : p.id)}>{isOpen ? "Done" : "Edit"}</button>
                <button className="btn btn-ghost btn-sm" style={{ color: "var(--red)" }} onClick={() => remove(p.id)}>Delete</button>
              </div>
            </div>

            {isOpen && (
              <div style={{ marginTop: 16, paddingTop: 16, borderTop: "1px solid var(--border)", display: "flex", flexDirection: "column", gap: 14 }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 12, alignItems: "end" }}>
                  <div className="form-group">
                    <label className="label">Project name</label>
                    <input className="input" value={p.name} onChange={(ev) => update(p.id, { name: ev.target.value })} placeholder="CoopHunt" />
                  </div>
                  <label style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--text2)", fontSize: 12, paddingBottom: 12 }}>
                    <input
                      type="checkbox"
                      checked={p.isHighlight}
                      onChange={(ev) => update(p.id, { isHighlight: ev.target.checked })}
                    />
                    ★ Highlight (always include)
                  </label>
                </div>

                <div className="form-group">
                  <label className="label">Short description <span style={{ color: "var(--text3)", fontWeight: 400 }}>(1-2 sentences, optional)</span></label>
                  <textarea
                    className="textarea"
                    style={{ minHeight: 60 }}
                    value={p.description}
                    onChange={(ev) => update(p.id, { description: ev.target.value })}
                    placeholder="A local-first job-application tracker with AI-tailored resumes and cover letters."
                  />
                </div>

                <div className="form-group">
                  <label className="label">Bullets / Achievements</label>
                  <BulletEditor
                    value={p.bullets}
                    onChange={(bullets) => update(p.id, { bullets })}
                    placeholder="Built feature X to do Y…"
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
                    value={p.notes || ""}
                    onChange={(ev) => update(p.id, { notes: ev.target.value })}
                    placeholder="Scale, impact, what makes it notable — e.g. '500 stars on GitHub', 'won 1st place at HackThe6ix', 'handles 10k concurrent users'"
                  />
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <div className="form-group">
                    <label className="label">Technologies</label>
                    <TagInput
                      value={p.technologies}
                      onChange={(technologies) => update(p.id, { technologies })}
                      placeholder="React, Vite, Node…"
                      color="cyan"
                    />
                  </div>
                  <div className="form-group">
                    <label className="label">Tags <span style={{ color: "var(--text3)", fontWeight: 400 }}>(for AI matching)</span></label>
                    <TagInput
                      value={p.tags}
                      onChange={(tags) => update(p.id, { tags })}
                      placeholder="frontend, ai, fullstack…"
                    />
                  </div>
                  <div className="form-group">
                    <label className="label">Live URL</label>
                    <input className="input" value={p.url} onChange={(ev) => update(p.id, { url: ev.target.value })} placeholder="https://example.com" />
                  </div>
                  <div className="form-group">
                    <label className="label">GitHub / Source</label>
                    <input className="input" value={p.githubUrl} onChange={(ev) => update(p.id, { githubUrl: ev.target.value })} placeholder="https://github.com/…" />
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })}

      <button className="btn btn-ghost" onClick={add} style={{ alignSelf: "flex-start" }}>
        + Add project
      </button>
    </div>
  );
}
