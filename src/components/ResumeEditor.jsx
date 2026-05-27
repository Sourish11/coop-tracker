import { useState, useMemo } from "react";
import BulletEditor from "./resume/BulletEditor";
import TagInput from "./resume/TagInput";
import { resumeDataToMarkdown } from "../lib/resumeData";

// Utility — given a master list and current selections, return master items not in selections.
function unselected(master, selected) {
  const ids = new Set((selected || []).map((s) => s.sourceId || s.id));
  return (master || []).filter((m) => !ids.has(m.id));
}

export default function ResumeEditor({
  job,
  jobResume,
  resumeData,
  onChange,              // (next) => void — updates jobResume in App
  onSave,                // () => void — confirms saved state (visual only)
  onRegenerate,          // () => void — re-runs AI selection
  onResetFromMaster,     // () => void — wipes job resume
  onRegenerateItem,      // (section, itemId) => void — regenerates bullets for one item
  isGenerating = false,
  regeneratingItemId = null, // id of item currently being regenerated
}) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);

  const DEFAULT_SECTION_ORDER = ["profile", "education", "experience", "projects", "achievements", "skills"];
  const sectionOrder = jobResume?.sectionOrder || DEFAULT_SECTION_ORDER;

  const moveSection = (key, dir) => {
    const order = [...sectionOrder];
    const i = order.indexOf(key);
    const j = i + dir;
    if (j < 0 || j >= order.length) return;
    [order[i], order[j]] = [order[j], order[i]];
    onChange({ ...jobResume, sectionOrder: order, isEdited: true });
  };

  // Available items from master not already in this resume
  const availableEducation = useMemo(() => unselected(resumeData?.education, jobResume?.education), [resumeData, jobResume]);
  const availableExperience = useMemo(() => unselected(resumeData?.experience, jobResume?.experience), [resumeData, jobResume]);
  const availableProjects = useMemo(() => unselected(resumeData?.projects, jobResume?.projects), [resumeData, jobResume]);
  const availableAchievements = useMemo(() => unselected(resumeData?.achievements, jobResume?.achievements), [resumeData, jobResume]);

  if (!jobResume) return null;

  const updateField = (key, value) => onChange({ ...jobResume, [key]: value, isEdited: true });

  const updateProfile = (profile) => updateField("profile", profile);
  const updateSkills = (skills) => updateField("skills", skills);

  // List item helpers
  const updateItem = (key, id, patch) => {
    updateField(key, (jobResume[key] || []).map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };
  const removeItem = (key, id) => {
    updateField(key, (jobResume[key] || []).filter((it) => it.id !== id));
  };
  const moveItem = (key, id, dir) => {
    const list = jobResume[key] || [];
    const i = list.findIndex((it) => it.id === id);
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    updateField(key, next);
  };
  const addFromMaster = (key, item) => {
    const cloned = JSON.parse(JSON.stringify(item));
    cloned.sourceId = item.id;
    cloned.id = item.id + "_" + Math.random().toString(36).slice(2, 6);
    updateField(key, [...(jobResume[key] || []), cloned]);
  };

  const handleSave = () => {
    onSave?.();
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1800);
  };

  const handleCopyMarkdown = () => {
    navigator.clipboard.writeText(resumeDataToMarkdown(jobResume));
  };

  const handleDownloadMarkdown = () => {
    const md = resumeDataToMarkdown(jobResume);
    const safeName = `${(jobResume.profile?.name || "resume").replace(/\s+/g, "_")}_${(job.company || "company").replace(/\s+/g, "_")}.md`;
    const blob = new Blob([md], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = safeName;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Action bar */}
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 14 }}>Tailored Resume for {job.company}</div>
          <div style={{ color: "var(--text3)", fontSize: 12, fontFamily: "'Space Mono', monospace", marginTop: 2 }}>
            {jobResume.lastGeneratedAt && `Generated ${new Date(jobResume.lastGeneratedAt).toLocaleString()} · `}
            {jobResume.isEdited ? "Edited" : "Unedited"}
          </div>
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <button className="btn btn-ghost btn-sm" onClick={() => setPreviewOpen((v) => !v)}>
            {previewOpen ? "Hide preview" : "Preview"}
          </button>
          <button className="btn btn-ghost btn-sm" onClick={handleCopyMarkdown}>Copy MD</button>
          <button className="btn btn-ghost btn-sm" onClick={handleDownloadMarkdown}>Download .md</button>
          <button className="btn btn-ghost btn-sm" onClick={onRegenerate} disabled={isGenerating}>
            {isGenerating ? <><span className="spinner" /> Regenerating…</> : "↻ Regenerate"}
          </button>
          <button className={`btn ${savedFlash ? "btn-green" : "btn-primary"} btn-sm`} onClick={handleSave}>
            {savedFlash ? "✓ Saved" : "Save"}
          </button>
        </div>
      </div>

      {previewOpen && (
        <div className="md-output" style={{ maxHeight: 600 }}>
          <pre style={{ whiteSpace: "pre-wrap", fontFamily: "'Space Mono', monospace", fontSize: 12, lineHeight: 1.7, margin: 0 }}>
            {resumeDataToMarkdown(jobResume)}
          </pre>
        </div>
      )}

      {sectionOrder.map((sectionKey, sectionIdx) => {
        const sectionProps = {
          idx: sectionIdx,
          total: sectionOrder.length,
          onMoveUp: () => moveSection(sectionKey, -1),
          onMoveDown: () => moveSection(sectionKey, 1),
        };

        if (sectionKey === "profile") return (
          <Section key="profile" title="Profile" {...sectionProps}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <Field label="Name">
                <input className="input" value={jobResume.profile?.name || ""} onChange={(e) => updateProfile({ ...jobResume.profile, name: e.target.value })} />
              </Field>
              <Field label="Email">
                <input className="input" value={jobResume.profile?.email || ""} onChange={(e) => updateProfile({ ...jobResume.profile, email: e.target.value })} />
              </Field>
              <Field label="Phone">
                <input className="input" value={jobResume.profile?.phone || ""} onChange={(e) => updateProfile({ ...jobResume.profile, phone: e.target.value })} />
              </Field>
              <Field label="Location">
                <input className="input" value={jobResume.profile?.location || ""} onChange={(e) => updateProfile({ ...jobResume.profile, location: e.target.value })} />
              </Field>
              <Field label="LinkedIn">
                <input className="input" value={jobResume.profile?.linkedin || ""} onChange={(e) => updateProfile({ ...jobResume.profile, linkedin: e.target.value })} />
              </Field>
              <Field label="GitHub">
                <input className="input" value={jobResume.profile?.github || ""} onChange={(e) => updateProfile({ ...jobResume.profile, github: e.target.value })} />
              </Field>
              <Field label="Summary (tailored to this job)" full>
                <textarea
                  className="textarea"
                  style={{ minHeight: 90 }}
                  value={jobResume.profile?.summary || ""}
                  onChange={(e) => updateProfile({ ...jobResume.profile, summary: e.target.value })}
                />
              </Field>
            </div>
          </Section>
        );

        if (sectionKey === "education") return (
          <Section key="education" title="Education" count={jobResume.education?.length} {...sectionProps}>
            {(jobResume.education || []).map((e, idx) => (
              <ItemCard
                key={e.id}
                idx={idx}
                total={(jobResume.education || []).length}
                onUp={() => moveItem("education", e.id, -1)}
                onDown={() => moveItem("education", e.id, 1)}
                onRemove={() => removeItem("education", e.id)}
                title={e.institution || "(unnamed institution)"}
                subtitle={[[e.degree, e.field].filter(Boolean).join(" in "), [e.startDate, e.endDate].filter(Boolean).join(" – ")].filter(Boolean).join(" · ")}
              >
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <Field label="Institution"><input className="input" value={e.institution || ""} onChange={(ev) => updateItem("education", e.id, { institution: ev.target.value })} /></Field>
                  <Field label="Degree"><input className="input" value={e.degree || ""} onChange={(ev) => updateItem("education", e.id, { degree: ev.target.value })} /></Field>
                  <Field label="Field"><input className="input" value={e.field || ""} onChange={(ev) => updateItem("education", e.id, { field: ev.target.value })} /></Field>
                  <Field label="GPA"><input className="input" value={e.gpa || ""} onChange={(ev) => updateItem("education", e.id, { gpa: ev.target.value })} /></Field>
                  <Field label="Start"><input className="input" value={e.startDate || ""} onChange={(ev) => updateItem("education", e.id, { startDate: ev.target.value })} /></Field>
                  <Field label="End"><input className="input" value={e.endDate || ""} onChange={(ev) => updateItem("education", e.id, { endDate: ev.target.value })} /></Field>
                  <Field label="Honors / Awards" full><input className="input" value={e.honors || ""} onChange={(ev) => updateItem("education", e.id, { honors: ev.target.value })} /></Field>
                  <Field label="Relevant courses" full>
                    <TagInput value={e.courses || []} onChange={(courses) => updateItem("education", e.id, { courses })} placeholder="Add course…" />
                  </Field>
                </div>
              </ItemCard>
            ))}
            {availableEducation.length > 0 && (
              <AddFromMaster
                label="Add education from master"
                items={availableEducation.map((e) => ({ id: e.id, label: e.institution || "Unnamed", sub: [e.degree, e.field].filter(Boolean).join(" in "), raw: e }))}
                onAdd={(item) => addFromMaster("education", item.raw)}
              />
            )}
          </Section>
        );

        if (sectionKey === "experience") return (
          <Section key="experience" title="Experience" count={jobResume.experience?.length} {...sectionProps}>
            {(jobResume.experience || []).map((e, idx) => (
              <ItemCard
                key={e.id}
                idx={idx}
                total={(jobResume.experience || []).length}
                onUp={() => moveItem("experience", e.id, -1)}
                onDown={() => moveItem("experience", e.id, 1)}
                onRemove={() => removeItem("experience", e.id)}
                onRegenerateBullets={onRegenerateItem ? () => onRegenerateItem("experience", e.id) : undefined}
                isRegenerating={regeneratingItemId === e.id}
                title={e.role || "(untitled role)"}
                subtitle={`${e.company || ""} · ${[e.startDate, e.isCurrent ? "Present" : e.endDate].filter(Boolean).join(" – ")}`}
              >
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
                  <Field label="Role"><input className="input" value={e.role || ""} onChange={(ev) => updateItem("experience", e.id, { role: ev.target.value })} /></Field>
                  <Field label="Company"><input className="input" value={e.company || ""} onChange={(ev) => updateItem("experience", e.id, { company: ev.target.value })} /></Field>
                  <Field label="Location"><input className="input" value={e.location || ""} onChange={(ev) => updateItem("experience", e.id, { location: ev.target.value })} /></Field>
                  <Field label="Dates">
                    <div style={{ display: "flex", gap: 6 }}>
                      <input className="input" value={e.startDate || ""} onChange={(ev) => updateItem("experience", e.id, { startDate: ev.target.value })} placeholder="Start" />
                      <input className="input" value={e.isCurrent ? "Present" : (e.endDate || "")} onChange={(ev) => updateItem("experience", e.id, { endDate: ev.target.value, isCurrent: false })} placeholder="End" />
                    </div>
                  </Field>
                </div>
                <Field label="Bullets (tailored)">
                  <BulletEditor value={e.bullets || []} onChange={(bullets) => updateItem("experience", e.id, { bullets })} />
                </Field>
              </ItemCard>
            ))}
            {availableExperience.length > 0 && (
              <AddFromMaster
                label="Add experience from master"
                items={availableExperience.map((e) => ({ id: e.id, label: e.role || "Untitled", sub: e.company, raw: e }))}
                onAdd={(item) => addFromMaster("experience", item.raw)}
              />
            )}
          </Section>
        );

        if (sectionKey === "projects") return (
          <Section key="projects" title="Projects" count={jobResume.projects?.length} {...sectionProps}>
            {(jobResume.projects || []).map((p, idx) => (
              <ItemCard
                key={p.id}
                idx={idx}
                total={(jobResume.projects || []).length}
                onUp={() => moveItem("projects", p.id, -1)}
                onDown={() => moveItem("projects", p.id, 1)}
                onRemove={() => removeItem("projects", p.id)}
                onRegenerateBullets={onRegenerateItem ? () => onRegenerateItem("projects", p.id) : undefined}
                isRegenerating={regeneratingItemId === p.id}
                title={p.name || "(unnamed project)"}
                subtitle={p.technologies?.slice(0, 4).join(", ")}
              >
                <Field label="Name"><input className="input" value={p.name || ""} onChange={(ev) => updateItem("projects", p.id, { name: ev.target.value })} /></Field>
                <Field label="Description (1-2 sentences)" full>
                  <textarea className="textarea" style={{ minHeight: 60 }} value={p.description || ""} onChange={(ev) => updateItem("projects", p.id, { description: ev.target.value })} />
                </Field>
                <Field label="Bullets (tailored)" full>
                  <BulletEditor value={p.bullets || []} onChange={(bullets) => updateItem("projects", p.id, { bullets })} />
                </Field>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <Field label="Technologies">
                    <TagInput value={p.technologies || []} onChange={(technologies) => updateItem("projects", p.id, { technologies })} placeholder="React, Node…" color="cyan" />
                  </Field>
                  <Field label="Live URL">
                    <input className="input" value={p.url || ""} onChange={(ev) => updateItem("projects", p.id, { url: ev.target.value })} />
                  </Field>
                </div>
              </ItemCard>
            ))}
            {availableProjects.length > 0 && (
              <AddFromMaster
                label="Add project from master"
                items={availableProjects.map((p) => ({ id: p.id, label: p.name || "Unnamed", sub: p.technologies?.slice(0, 3).join(", "), raw: p }))}
                onAdd={(item) => addFromMaster("projects", item.raw)}
              />
            )}
          </Section>
        );

        if (sectionKey === "achievements" && (jobResume.achievements?.length || availableAchievements.length > 0)) return (
          <Section key="achievements" title="Achievements" count={jobResume.achievements?.length} {...sectionProps}>
            {(jobResume.achievements || []).map((a, idx) => (
              <ItemCard
                key={a.id}
                idx={idx}
                total={(jobResume.achievements || []).length}
                onUp={() => moveItem("achievements", a.id, -1)}
                onDown={() => moveItem("achievements", a.id, 1)}
                onRemove={() => removeItem("achievements", a.id)}
                title={a.title || "(unnamed)"}
                subtitle={[a.issuer, a.date].filter(Boolean).join(" · ")}
              >
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
                  <Field label="Title"><input className="input" value={a.title || ""} onChange={(ev) => updateItem("achievements", a.id, { title: ev.target.value })} /></Field>
                  <Field label="Issuer"><input className="input" value={a.issuer || ""} onChange={(ev) => updateItem("achievements", a.id, { issuer: ev.target.value })} /></Field>
                  <Field label="Date"><input className="input" value={a.date || ""} onChange={(ev) => updateItem("achievements", a.id, { date: ev.target.value })} /></Field>
                </div>
                <Field label="Description" full>
                  <textarea className="textarea" style={{ minHeight: 50 }} value={a.description || ""} onChange={(ev) => updateItem("achievements", a.id, { description: ev.target.value })} />
                </Field>
              </ItemCard>
            ))}
            {availableAchievements.length > 0 && (
              <AddFromMaster
                label="Add achievement from master"
                items={availableAchievements.map((a) => ({ id: a.id, label: a.title || "Untitled", sub: a.issuer, raw: a }))}
                onAdd={(item) => addFromMaster("achievements", item.raw)}
              />
            )}
          </Section>
        );

        if (sectionKey === "skills") return (
          <Section key="skills" title="Skills" {...sectionProps}>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <Field label="Languages"><TagInput value={jobResume.skills?.languages || []} onChange={(v) => updateSkills({ ...jobResume.skills, languages: v })} color="cyan" placeholder="Python, TS…" /></Field>
              <Field label="Frameworks & Libraries"><TagInput value={jobResume.skills?.frameworks || []} onChange={(v) => updateSkills({ ...jobResume.skills, frameworks: v })} placeholder="React, FastAPI…" /></Field>
              <Field label="Tools & Platforms"><TagInput value={jobResume.skills?.tools || []} onChange={(v) => updateSkills({ ...jobResume.skills, tools: v })} color="green" placeholder="Docker, AWS…" /></Field>
              <Field label="Other Technical"><TagInput value={jobResume.skills?.technical || []} onChange={(v) => updateSkills({ ...jobResume.skills, technical: v })} placeholder="Distributed systems…" /></Field>
            </div>
          </Section>
        );

        return null;
      })}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: 16, borderTop: "1px solid var(--border)" }}>
        <button className="btn btn-ghost btn-sm" style={{ color: "var(--red)" }} onClick={() => {
          if (confirm("Reset this job's resume? AI will regenerate from your master next time.")) {
            onResetFromMaster?.();
          }
        }}>
          Reset this resume
        </button>
        <button className={`btn ${savedFlash ? "btn-green" : "btn-primary"}`} onClick={handleSave}>
          {savedFlash ? "✓ Saved" : "Save resume"}
        </button>
      </div>
    </div>
  );
}

function Section({ title, count, idx, total, onMoveUp, onMoveDown, children }) {
  return (
    <div style={{
      border: "1px solid var(--border)", borderRadius: 12,
      background: "var(--bg2)", padding: 18,
    }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 800, fontSize: 14, letterSpacing: 0.4, textTransform: "uppercase", color: "var(--accent2)" }}>
            {title}
          </div>
          {count != null && count > 0 && (
            <span style={{
              padding: "1px 8px", borderRadius: 12,
              background: "var(--bg3)", color: "var(--text3)",
              fontSize: 11, fontFamily: "'Space Mono', monospace",
            }}>{count}</span>
          )}
        </div>
        <div style={{ display: "flex", gap: 4 }}>
          <button className="btn btn-ghost btn-sm" style={{ padding: "2px 7px", fontSize: 11 }} onClick={onMoveUp} disabled={idx === 0} title="Move section up">↑</button>
          <button className="btn btn-ghost btn-sm" style={{ padding: "2px 7px", fontSize: 11 }} onClick={onMoveDown} disabled={idx === total - 1} title="Move section down">↓</button>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {children}
      </div>
    </div>
  );
}

function Field({ label, children, full }) {
  return (
    <div className="form-group" style={full ? { gridColumn: "1 / -1" } : undefined}>
      <label className="label">{label}</label>
      {children}
    </div>
  );
}

function ItemCard({ title, subtitle, idx, total, onUp, onDown, onRemove, onRegenerateBullets, isRegenerating, children }) {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <div style={{
      border: "1px solid var(--border)", borderRadius: 10,
      background: "var(--bg3)", padding: 14,
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
        <div style={{ flex: 1, cursor: "pointer" }} onClick={() => setCollapsed((v) => !v)}>
          <div style={{ fontWeight: 700, fontSize: 13, color: "var(--text)" }}>
            {collapsed ? "▸" : "▾"} {title}
          </div>
          {subtitle && (
            <div style={{ fontSize: 12, color: "var(--text3)", marginTop: 2, fontFamily: "'Space Mono', monospace" }}>{subtitle}</div>
          )}
        </div>
        <div style={{ display: "flex", gap: 4 }}>
          {onRegenerateBullets && (
            <button
              className="btn btn-ghost btn-sm"
              style={{ padding: "3px 8px", fontSize: 11 }}
              onClick={onRegenerateBullets}
              disabled={isRegenerating}
              title="Regenerate bullets with AI"
            >
              {isRegenerating ? <><span className="spinner" style={{ width: 10, height: 10 }} /></> : "↻"}
            </button>
          )}
          <button className="btn btn-ghost btn-sm" style={{ padding: "3px 8px", fontSize: 11 }} onClick={onUp} disabled={idx === 0}>↑</button>
          <button className="btn btn-ghost btn-sm" style={{ padding: "3px 8px", fontSize: 11 }} onClick={onDown} disabled={idx === total - 1}>↓</button>
          <button className="btn btn-ghost btn-sm" style={{ padding: "3px 8px", fontSize: 11, color: "var(--red)" }} onClick={onRemove}>✕</button>
        </div>
      </div>
      {!collapsed && (
        <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--border)", display: "flex", flexDirection: "column", gap: 12 }}>
          {children}
        </div>
      )}
    </div>
  );
}

function AddFromMaster({ label, items, onAdd }) {
  const [open, setOpen] = useState(false);
  if (!items.length) return null;
  return (
    <div style={{ borderTop: "1px dashed var(--border)", paddingTop: 12 }}>
      <button className="btn btn-ghost btn-sm" onClick={() => setOpen((v) => !v)}>
        {open ? "− Hide" : "+ "}{label} ({items.length})
      </button>
      {open && (
        <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 6 }}>
          {items.map((item) => (
            <button
              key={item.id}
              onClick={() => { onAdd(item); setOpen(false); }}
              style={{
                textAlign: "left", padding: "8px 12px", borderRadius: 6,
                background: "var(--bg3)", border: "1px solid var(--border)",
                cursor: "pointer", color: "var(--text)",
                fontFamily: "'Syne', sans-serif", fontSize: 13,
              }}
            >
              <div style={{ fontWeight: 700 }}>{item.label}</div>
              {item.sub && <div style={{ fontSize: 12, color: "var(--text3)", marginTop: 2 }}>{item.sub}</div>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
