import { useState } from "react";
import { pdf } from "@react-pdf/renderer";
import ProfileForm from "./resume/ProfileForm";
import EducationManager from "./resume/EducationManager";
import ExperienceManager from "./resume/ExperienceManager";
import ProjectManager from "./resume/ProjectManager";
import AchievementManager from "./resume/AchievementManager";
import SkillsManager from "./resume/SkillsManager";
import LegacyMigration from "./resume/LegacyMigration";
import { resumeCounts } from "../lib/resumeData";
import { ResumeDocument, DEFAULT_FONT_OPTIONS } from "../lib/resumePdfDoc.jsx";

function masterToJobResume(resumeData) {
  const unhide = (arr) => (arr || []).map(x => ({ ...x, _hidden: false }));
  return {
    profile: { ...(resumeData.profile || {}) },
    education: unhide(resumeData.education),
    experience: unhide(resumeData.experience),
    projects: unhide(resumeData.projects),
    achievements: unhide(resumeData.achievements),
    skills: { ...(resumeData.skills || {}) },
  };
}

const SECTIONS = [
  { key: "profile", label: "Profile" },
  { key: "education", label: "Education" },
  { key: "experience", label: "Experience" },
  { key: "projects", label: "Projects" },
  { key: "achievements", label: "Achievements" },
  { key: "skills", label: "Skills" },
];

export default function ResumeSetup({ resumeData, onChange }) {
  const [section, setSection] = useState("profile");
  const [isExporting, setIsExporting] = useState(false);
  const counts = resumeCounts(resumeData);

  const handleDownloadFull = async () => {
    setIsExporting(true);
    try {
      const jobResume = masterToJobResume(resumeData);
      const blob = await pdf(
        <ResumeDocument jobResume={jobResume} fontOptions={DEFAULT_FONT_OPTIONS} />
      ).toBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${(resumeData.profile?.name || "resume").replace(/\s+/g, "_")}_full.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error("Full resume export failed:", e);
      alert("PDF export failed: " + e.message);
    } finally {
      setIsExporting(false);
    }
  };

  const update = (key) => (value) => onChange({ ...resumeData, [key]: value });

  const sectionCount = (key) => {
    if (key === "profile") {
      const p = resumeData.profile || {};
      return [p.name, p.email, p.phone, p.linkedin, p.github, p.summary].filter(Boolean).length;
    }
    return counts[key] || 0;
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">My Resume</div>
          <div className="page-subtitle">Build your experience database — the AI selects relevant items per job</div>
        </div>
        <button
          className="btn btn-primary btn-sm"
          onClick={handleDownloadFull}
          disabled={isExporting}
          title="Download a complete PDF with every entry and all bullets — no page limit"
        >
          {isExporting ? <><span className="spinner" /> Generating…</> : "⬇ Download Full Resume PDF"}
        </button>
      </div>

      <div className="section" style={{ maxWidth: 900 }}>
        <LegacyMigration onAccept={onChange} onDismiss={() => { /* no-op, just rerender */ }} />

        {/* Section tabs */}
        <div style={{
          display: "flex", gap: 0, borderBottom: "1px solid var(--border)",
          marginBottom: 24, overflowX: "auto",
        }}>
          {SECTIONS.map((s) => {
            const count = sectionCount(s.key);
            const isActive = section === s.key;
            return (
              <button
                key={s.key}
                onClick={() => setSection(s.key)}
                style={{
                  padding: "12px 18px", background: "none", border: "none",
                  borderBottom: isActive ? "2px solid var(--accent)" : "2px solid transparent",
                  color: isActive ? "var(--text)" : "var(--text2)",
                  fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 13,
                  cursor: "pointer", letterSpacing: "0.3px",
                  transition: "color 0.15s", whiteSpace: "nowrap",
                  display: "flex", alignItems: "center", gap: 8,
                }}
              >
                {s.label}
                {count > 0 && (
                  <span style={{
                    padding: "1px 8px", borderRadius: 12,
                    background: isActive ? "var(--accent)33" : "var(--bg3)",
                    color: isActive ? "var(--accent2)" : "var(--text3)",
                    fontSize: 11, fontFamily: "'Space Mono', monospace",
                    fontWeight: 700,
                  }}>{count}</span>
                )}
              </button>
            );
          })}
        </div>

        {section === "profile" && (
          <ProfileForm profile={resumeData.profile} onChange={update("profile")} />
        )}
        {section === "education" && (
          <EducationManager items={resumeData.education} onChange={update("education")} />
        )}
        {section === "experience" && (
          <ExperienceManager items={resumeData.experience} onChange={update("experience")} />
        )}
        {section === "projects" && (
          <ProjectManager items={resumeData.projects} onChange={update("projects")} />
        )}
        {section === "achievements" && (
          <AchievementManager items={resumeData.achievements} onChange={update("achievements")} />
        )}
        {section === "skills" && (
          <SkillsManager skills={resumeData.skills} onChange={update("skills")} />
        )}

        <div style={{
          marginTop: 32, padding: "12px 16px", borderRadius: 8,
          background: "var(--green)11", border: "1px solid var(--green)33",
          color: "var(--green)", fontSize: 13, fontFamily: "'Space Mono', monospace",
        }}>
          ✓ Auto-saved locally — AI uses this database to tailor every resume and cover letter
        </div>
      </div>
    </div>
  );
}
