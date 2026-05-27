import { useState } from "react";
import { newEducation } from "../../lib/resumeData";
import TagInput from "./TagInput";

export default function EducationManager({ items = [], onChange }) {
  const [openId, setOpenId] = useState(null);

  const add = () => {
    const item = newEducation();
    onChange([...items, item]);
    setOpenId(item.id);
  };

  const update = (id, patch) => {
    onChange(items.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  };

  const remove = (id) => {
    if (!confirm("Remove this education entry?")) return;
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
        <strong style={{ color: "var(--accent2)" }}>Education</strong> — degrees, schools, GPA, relevant courses. The AI will pick which entries to feature per job.
      </div>

      {items.length === 0 ? (
        <div style={{
          border: "1px dashed var(--border)", borderRadius: 10,
          padding: "40px 24px", textAlign: "center", color: "var(--text3)",
        }}>
          No education entries yet. Add your university or high school to get started.
        </div>
      ) : items.map((e, idx) => {
        const isOpen = openId === e.id;
        return (
          <div key={e.id} className="card" style={{ padding: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
              <div style={{ flex: 1, cursor: "pointer" }} onClick={() => setOpenId(isOpen ? null : e.id)}>
                <div style={{ fontWeight: 700, fontSize: 14, color: "var(--text)" }}>
                  {e.institution || <span style={{ color: "var(--text3)" }}>(unnamed institution)</span>}
                </div>
                <div style={{ fontSize: 13, color: "var(--text2)", marginTop: 2 }}>
                  {[e.degree, e.field].filter(Boolean).join(" in ")}
                  {e.startDate || e.endDate ? <span style={{ color: "var(--text3)", marginLeft: 8, fontFamily: "'Space Mono', monospace", fontSize: 12 }}>
                    {[e.startDate, e.endDate].filter(Boolean).join(" – ")}
                  </span> : null}
                </div>
              </div>
              <div style={{ display: "flex", gap: 4 }}>
                <button className="btn btn-ghost btn-sm" style={{ padding: "4px 10px", fontSize: 11 }} onClick={() => move(e.id, -1)} disabled={idx === 0}>↑</button>
                <button className="btn btn-ghost btn-sm" style={{ padding: "4px 10px", fontSize: 11 }} onClick={() => move(e.id, 1)} disabled={idx === items.length - 1}>↓</button>
                <button className="btn btn-ghost btn-sm" onClick={() => setOpenId(isOpen ? null : e.id)}>{isOpen ? "Done" : "Edit"}</button>
                <button className="btn btn-ghost btn-sm" style={{ color: "var(--red)" }} onClick={() => remove(e.id)}>Delete</button>
              </div>
            </div>

            {isOpen && (
              <div style={{ marginTop: 16, paddingTop: 16, borderTop: "1px solid var(--border)", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div className="form-group" style={{ gridColumn: "1 / -1" }}>
                  <label className="label">Institution</label>
                  <input className="input" value={e.institution} onChange={(ev) => update(e.id, { institution: ev.target.value })} placeholder="University of Waterloo" />
                </div>
                <div className="form-group">
                  <label className="label">Degree</label>
                  <input className="input" value={e.degree} onChange={(ev) => update(e.id, { degree: ev.target.value })} placeholder="B.S." />
                </div>
                <div className="form-group">
                  <label className="label">Field of study</label>
                  <input className="input" value={e.field} onChange={(ev) => update(e.id, { field: ev.target.value })} placeholder="Computer Science" />
                </div>
                <div className="form-group">
                  <label className="label">Start</label>
                  <input className="input" value={e.startDate} onChange={(ev) => update(e.id, { startDate: ev.target.value })} placeholder="Sep 2023" />
                </div>
                <div className="form-group">
                  <label className="label">End <span style={{ color: "var(--text3)", fontWeight: 400 }}>(or expected)</span></label>
                  <input className="input" value={e.endDate} onChange={(ev) => update(e.id, { endDate: ev.target.value })} placeholder="May 2027" />
                </div>
                <div className="form-group">
                  <label className="label">Location</label>
                  <input className="input" value={e.location} onChange={(ev) => update(e.id, { location: ev.target.value })} placeholder="Waterloo, ON" />
                </div>
                <div className="form-group">
                  <label className="label">GPA <span style={{ color: "var(--text3)", fontWeight: 400 }}>(optional)</span></label>
                  <input className="input" value={e.gpa} onChange={(ev) => update(e.id, { gpa: ev.target.value })} placeholder="3.9 / 4.0" />
                </div>
                <div className="form-group" style={{ gridColumn: "1 / -1" }}>
                  <label className="label">Honors / Awards <span style={{ color: "var(--text3)", fontWeight: 400 }}>(optional)</span></label>
                  <input className="input" value={e.honors} onChange={(ev) => update(e.id, { honors: ev.target.value })} placeholder="Dean's List, President's Scholarship" />
                </div>
                <div className="form-group" style={{ gridColumn: "1 / -1" }}>
                  <label className="label">Relevant courses</label>
                  <TagInput
                    value={e.courses}
                    onChange={(courses) => update(e.id, { courses })}
                    placeholder="Type a course and press Enter…"
                  />
                </div>
              </div>
            )}
          </div>
        );
      })}

      <button className="btn btn-ghost" onClick={add} style={{ alignSelf: "flex-start" }}>
        + Add education
      </button>
    </div>
  );
}
