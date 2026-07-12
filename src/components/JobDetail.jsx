import { useState, useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import ResumeEditor from "./ResumeEditor";
import ResumeDiffEditor from "./ResumeDiffEditor";
import PdfResumePane from "./PdfResumePane";
import { callOllama, callDigestModel } from "../lib/ollama";
import { generateJobResume, regenerateItemBullets } from "../lib/resumeAI";
import { generateCoverLetter, fixCoverLetter } from "../lib/coverLetterAI";
import CoverLetterPdfPane from "./CoverLetterPdfPane";
import { hasResumeData } from "../lib/resumeData";
import { loadCoverLetterDefaults } from "../lib/coverLetterDefaults";

const DIGEST_MODEL_KEY = "coop_digest_model";
const DEFAULT_DIGEST_MODEL = "qwen2.5:latest";

const STATUSES = [
  { key: "saved", label: "Saved" },
  { key: "applied", label: "Applied" },
  { key: "phone_screen", label: "Phone Screen" },
  { key: "interview", label: "Interview" },
  { key: "offer", label: "Offer" },
  { key: "rejected", label: "Rejected" },
  { key: "withdrawn", label: "Withdrawn" },
];

function flatSkills(job) {
  return job.skills?.length
    ? job.skills
    : Object.values(job.skillClusters || {}).flat();
}

function buildCompanyPrompt(job) {
  const effectiveSkills = flatSkills(job);
  const scraped = [
    job.description && `Job description:\n${job.description}`,
    job.requirements?.length && `Requirements:\n${job.requirements.join("\n")}`,
    effectiveSkills.length && `Skills listed: ${effectiveSkills.join(", ")}`,
  ].filter(Boolean).join("\n\n");

  return `You are a research assistant. Based on the scraped job posting below (and your own knowledge), write a concise company brief for "${job.company}" using Markdown formatting with these 4 sections:

## What they build
## Tech stack & engineering culture
## Size & stage
## Why a CS co-op student would want to work here

Use bullet points within each section. Only state what you're confident about — say "unknown" rather than guess. Filter out boilerplate recruiter language; focus on what's genuinely useful.

At the very end, on its own line, output:
Website: https://www.{their-actual-domain}.com

${scraped ? `SCRAPED JOB DATA:\n${scraped}` : `Role: ${job.role} at ${job.company}`}`;
}

function buildDigestPrompt(job) {
  const effectiveSkills = flatSkills(job);
  const content = [
    job.description && `Description:\n${job.description}`,
    job.requirements?.length && `Requirements:\n${job.requirements.join("\n")}`,
    effectiveSkills.length && `Skills: ${effectiveSkills.join(", ")}`,
  ].filter(Boolean).join("\n\n");

  return `You are a blunt job analysis assistant helping a CS co-op student cut through recruiter fluff.

Analyze this job posting and produce two sections:

## What they're actually looking for
Five bullet points — each ≤ 40 words, specific and direct:
- **Core tech**: name the actual languages, frameworks, and tools (e.g. "Python, FastAPI, PostgreSQL, Docker" not "scripting languages")
- **Experience bar**: what background and level is realistically expected for a co-op/intern
- **Day-to-day**: what you'd actually be doing, stripped of aspirational language
- **Differentiators**: what would make one candidate stand out over another
- **Watch out**: red flags, steep requirements, or anything a student should know before applying

## Required skills
A single comma-separated list of every concrete technology, language, framework, and tool mentioned or clearly implied by the posting. Do not include soft skills. Example format:
Python, React, PostgreSQL, Docker, AWS S3, Git, REST APIs

JOB: ${job.role} at ${job.company}
${content || "(no description provided)"}`;
}

async function resolveCompanyLogo(researchText) {
  const match = researchText.match(/Website:\s*(https?:\/\/[^\s]+)/i);
  if (!match) return null;
  try {
    const url = new URL(match[1]);
    const domain = url.hostname.replace(/^www\./, "");
    const clearbit = `https://logo.clearbit.com/${domain}`;
    await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = resolve;
      img.onerror = reject;
      img.src = clearbit;
      setTimeout(reject, 4000);
    });
    return clearbit;
  } catch {
    return null;
  }
}

function buildJobContext(job) {
  const effectiveSkills = flatSkills(job);
  return `Role: ${job.role}
Company: ${job.company}
Location: ${job.location || "N/A"}
Description: ${job.description || "N/A"}
Key Skills: ${effectiveSkills.join(", ") || "N/A"}
Requirements: ${job.requirements?.join("; ") || "N/A"}`.trim();
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function JobDetail({
  job,
  resumeData,
  masterResume,
  jobResume,
  isAutoGenerating = false,
  onSaveJobResume,
  onUpdate,
  onDelete,
  onBack,
  addCorrectionPair,
}) {
  const [activeTab, setActiveTab] = useState("info");
  // generating is a Set of keys currently being generated
  const [generating, setGenerating] = useState(new Set());
  const [notes, setNotes] = useState(job.notes || "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [hiringManagerName, setHiringManagerName] = useState(
    job.hiringManagerName || job.hiringTeam?.[0]?.name || ""
  );
  const [hiringManagerUrl, setHiringManagerUrl] = useState(
    job.hiringManagerUrl || job.hiringTeam?.[0]?.profileUrl || ""
  );
  const [logoDropActive, setLogoDropActive] = useState(false);
  const logoInputRef = useRef(null);
  const [coverLetterProgress, setCoverLetterProgress] = useState(null);
  const [resumeProgress, setResumeProgress] = useState(null);
  const [showCoverLetterPdf, setShowCoverLetterPdf] = useState(false);
  const [regeneratingItemId, setRegeneratingItemId] = useState(null);
  const [resumeView, setResumeView] = useState("diff");

  const startGen = (key) => setGenerating((prev) => new Set([...prev, key]));
  const stopGen = (key) => setGenerating((prev) => { const n = new Set(prev); n.delete(key); return n; });
  const isGenerating = (key) => generating.has(key) || (key === "jobResume" && isAutoGenerating);

  // Auto-generate company research + description digest in parallel on first open
  useEffect(() => {
    if (!job.companyResearch) {
      (async () => {
        startGen("companyResearch");
        try {
          const result = await callOllama(buildCompanyPrompt(job));
          const updates = { companyResearch: result };
          if (!job.logoUrl) {
            const logo = await resolveCompanyLogo(result);
            if (logo) updates.logoUrl = logo;
          }
          onUpdate(updates);
        } catch { /* silent on auto-load */ }
        finally { stopGen("companyResearch"); }
      })();
    }

    if (!job.descriptionDigest && job.description) {
      (async () => {
        startGen("descriptionDigest");
        try {
          const result = await callDigestModel(buildDigestPrompt(job));
          onUpdate({ descriptionDigest: result });
        } catch { /* silent on auto-load */ }
        finally { stopGen("descriptionDigest"); }
      })();
    }
  }, [job.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const generate = async (type, prompt, useDigestModel = false) => {
    startGen(type);
    try {
      const result = await (useDigestModel ? callDigestModel(prompt) : callOllama(prompt));
      onUpdate({ [type]: result });
    } catch (e) {
      alert(`Generation failed: ${e.message}\n\nMake sure Ollama is running. Check Settings to configure the model.`);
    } finally {
      stopGen(type);
    }
  };

  const handleGenerateResume = async () => {
    if (!hasResumeData(resumeData)) {
      alert("Please set up your resume database first (sidebar → My Resume)");
      return;
    }
    startGen("jobResume");
    setResumeProgress("Starting…");
    try {
      const result = await generateJobResume(resumeData, job, (label) => setResumeProgress(label));
      onSaveJobResume(result);
    } catch (e) {
      alert(`Resume generation failed: ${e.message}\n\nMake sure Ollama is running and the model returns valid JSON. Try a stronger model in Settings if this keeps failing.`);
    } finally {
      stopGen("jobResume");
      setResumeProgress(null);
    }
  };

  const handleRegenerateItem = async (section, itemId) => {
    if (!jobResume) return;
    const item = (jobResume[section] || []).find((x) => x.id === itemId);
    if (!item) return;
    // Prefer master bullets as the source of truth — jobResume bullets may be empty or AI-fabricated
    const masterSection = section === "projects" ? "projects" : section;
    const masterItem = (resumeData?.[masterSection] || []).find(
      (x) => x.id === item.sourceId || x.id === itemId
    );
    const itemWithMasterBullets = masterItem
      ? { ...item, bullets: masterItem.bullets || [], notes: masterItem.notes || item.notes || "" }
      : item;
    setRegeneratingItemId(itemId);
    try {
      const bullets = await regenerateItemBullets(itemWithMasterBullets, section, job);
      const updated = {
        ...jobResume,
        [section]: (jobResume[section] || []).map((x) => x.id === itemId ? { ...x, bullets } : x),
        isEdited: true,
      };
      onSaveJobResume(updated);
    } catch (e) {
      alert(`Bullet regeneration failed: ${e.message}`);
    } finally {
      setRegeneratingItemId(null);
    }
  };

  const handleCoverLetter = async () => {
    if (!hasResumeData(resumeData)) {
      alert("Please set up your resume database first (sidebar → My Resume)");
      return;
    }
    startGen("coverLetter");
    setCoverLetterProgress("Starting...");
    try {
      const { letter, score, passes, belowThreshold, critique, scores } = await generateCoverLetter(
        resumeData,
        jobResume || null,
        job,
        (msg) => setCoverLetterProgress(msg),
        loadCoverLetterDefaults()
      );
      onUpdate({ coverLetter: letter, coverLetterScore: score, coverLetterPasses: passes, coverLetterCritique: critique, coverLetterScores: scores });
      setCoverLetterProgress(
        belowThreshold ? `Score ${score}/10 after ${passes} passes — shown anyway` : null
      );
    } catch (e) {
      alert(`Cover letter generation failed: ${e.message}\n\nMake sure Ollama is running.`);
      setCoverLetterProgress(null);
    } finally {
      stopGen("coverLetter");
    }
  };

  const handleFixCoverLetter = async () => {
    if (!job.coverLetter) return;
    startGen("coverLetter");
    setCoverLetterProgress("Targeting weak areas...");
    try {
      const { letter, score, passes, belowThreshold, critique, scores } = await fixCoverLetter(
        job.coverLetter,
        job.coverLetterCritique || "",
        job.coverLetterScores || {},
        resumeData,
        jobResume || null,
        job,
        (msg) => setCoverLetterProgress(msg)
      );
      onUpdate({ coverLetter: letter, coverLetterScore: score, coverLetterPasses: (job.coverLetterPasses || 0) + passes, coverLetterCritique: critique, coverLetterScores: scores });
      setCoverLetterProgress(belowThreshold ? `Score ${score}/10 after fix — shown anyway` : null);
    } catch (e) {
      alert(`Fix failed: ${e.message}\n\nMake sure Ollama is running.`);
      setCoverLetterProgress(null);
    } finally {
      stopGen("coverLetter");
    }
  };

  const handleCompanyResearch = async () => {
    startGen("companyResearch");
    try {
      const result = await callOllama(buildCompanyPrompt(job));
      const updates = { companyResearch: result };
      if (!job.logoUrl) {
        const logo = await resolveCompanyLogo(result);
        if (logo) updates.logoUrl = logo;
      }
      onUpdate(updates);
    } catch (e) {
      alert(`Generation failed: ${e.message}\n\nMake sure Ollama is running. Check Settings to configure the model.`);
    } finally {
      stopGen("companyResearch");
    }
  };

  const handleDigest = () => {
    generate("descriptionDigest", buildDigestPrompt(job), true);
  };

  const handleColdEmail = () => {
    if (!masterResume) {
      alert("Please set up your master resume first (sidebar → My Resume)");
      return;
    }
    const mgr = hiringManagerName.trim();
    generate("coldEmail", `Write a cold email from a CS student to someone at ${job.company}.

ABOUT THE WRITER (use sparingly - don't lead with resume):
${masterResume}

WHO THEY'RE EMAILING: ${mgr || "Someone at the company"}
THE ROLE THEY'RE INTERESTED IN: ${job.role}

The goal: The student saw something cool about ${job.company} and wants to reach out to learn more. They're not asking for a job in the first email - they want a brief chat or advice.

How to write it:

1. Subject line - Keep it simple and natural:
   - "Quick question about ${job.company}"
   - "Your work on [something specific]"
   - "[School] student interested in your team"
   Avoid generic stuff like "Internship Inquiry" or "Opportunity"

2. Opening - Start with what caught your attention about them or the company. Could be:
   - A product they built that you actually used
   - A blog post they wrote
   - A project they shipped recently
   Then briefly say who you are: "I'm [Name], a [year] at [School]"

3. Middle - Explain why that thing resonated with you. Maybe connect it to something you've worked on, but keep it conversational. Like "I tried something similar for a class project and ran into [problem], so seeing your approach was really interesting."

4. The ask - Something simple like:
   - "Would you have 15 minutes for a quick call sometime?"
   - "I'd love to hear about how you got into this - any chance you'd be open to a brief chat?"
   Make it feel like you're asking a real person for advice, not submitting a request.

5. Sign off naturally:
   [Name]
   [School], [Year]
   [LinkedIn or portfolio if you want]

Tone:
- Write like a real person texting/emailing a peer, not a formal business letter
- It's okay to sound a little nervous or uncertain - reaching out to strangers IS awkward
- Avoid: "I am writing to inquire," "passionate about," "leverage my skills," "synergy"
- The email should feel like someone genuinely interested in their work, not someone following a networking playbook
- Keep it relatively short (under 150 words) - nobody reads long cold emails

Format:
Subject: [subject]

[email body]

[Name]
[School] [Year]`);
  };

  const handleLinkedInDM = () => {
    const mgr = hiringManagerName.trim();
    generate("linkedinDM", `Write a LinkedIn connection request note from a CS student to ${mgr ? mgr : "someone at ${job.company}"}.

Context: The student is interested in ${job.role} opportunities at ${job.company} and wants to connect genuinely.

Guidelines:
- Maximum 300 characters (LinkedIn's limit)
- Write like a real person, not a LinkedInfluencer
- Mention something specific that caught your attention - could be their work, a project, or something about the company
- The reason for connecting should feel natural, not transactional

What to avoid:
- "I came across your profile and was impressed by..."
- "I'm passionate about leveraging opportunities..."
- Generic flattery

Good examples of tone:
- "Hi [Name], I'm a CS student at [School] interested in ${job.company}'s approach to [specific thing]. Would love to connect!"
- "Hi [Name], saw your post about [topic] - really resonated with my recent project. [School] CS student here, would love to connect."

Keep it casual and genuine - like you're reaching out because you actually saw something interesting, not because you're hunting for a job.

Output only the message text (no quotation marks, no labels).`);
  };

  // Logo upload handlers
  const applyLogoFile = async (file) => {
    if (!file || !file.type.startsWith("image/")) return;
    try {
      const base64 = await fileToBase64(file);
      onUpdate({ logoUrl: base64 });
    } catch { /* ignore */ }
  };

  const handleLogoInputChange = (e) => applyLogoFile(e.target.files[0]);
  const handleLogoDrop = (e) => {
    e.preventDefault();
    setLogoDropActive(false);
    applyLogoFile(e.dataTransfer.files[0]);
  };
  const handleLogoPaste = (e) => {
    const item = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith("image/"));
    if (item) { e.preventDefault(); applyLogoFile(item.getAsFile()); }
  };

  const copy = (text) => navigator.clipboard.writeText(text);

  const STEPS = [
    { key: "info",     label: "Job Info" },
    { key: "research", label: "Research" },
    { key: "resume",   label: "Resume" },
    { key: "cover",    label: "Cover Letter" },
    { key: "apply",    label: "Apply" },
  ];

  const stepDone = {
    info:     true,
    research: !!(job.companyResearch || job.descriptionDigest),
    resume:   !!jobResume,
    cover:    !!job.coverLetter,
    apply:    ["applied","phone_screen","interview","offer","rejected","withdrawn"].includes(job.status),
  };

  const logoAreaStyle = {
    position: "relative", width: 44, height: 44, borderRadius: 10, flexShrink: 0,
    cursor: "pointer", outline: "none",
    border: logoDropActive ? "2px dashed var(--accent)" : "1px solid var(--border)",
    transition: "border 0.15s",
  };

  return (
    <>
      {/* Breadcrumb — fixed below topnav */}
      <div className="breadcrumb-row">
        <a href="#" onClick={(e) => { e.preventDefault(); onBack(); }}>Applications</a>
        <span>/</span>
        <span className="breadcrumb-current">{job.role || "Job"} · {job.company || ""}</span>
      </div>

      {/* Detail layout — offset for topnav (48px) + breadcrumb (36px) */}
      <div style={{ display: "flex", height: "calc(100vh - 84px)", marginTop: 84 }}>

        {/* Checklist sidebar */}
        <div style={{
          width: 148, flexShrink: 0, background: "#0a0a0d", borderRight: "1px solid var(--border)",
          padding: "20px 10px", display: "flex", flexDirection: "column", gap: 4,
        }}>
          {STEPS.map((s) => {
            const isCurrent = activeTab === s.key;
            const isDone = stepDone[s.key];
            return (
              <button
                key={s.key}
                onClick={() => setActiveTab(s.key)}
                style={{
                  background: isCurrent ? "var(--bg3)" : "transparent",
                  border: isCurrent ? "1px solid var(--border2)" : "1px solid transparent",
                  borderRadius: 6, padding: "7px 10px",
                  cursor: "pointer", textAlign: "left", width: "100%",
                  display: "flex", alignItems: "center", gap: 8,
                  color: isCurrent ? "var(--accent)" : isDone ? "var(--green)" : "var(--text3)",
                  fontSize: 12, fontWeight: isCurrent ? 600 : 400,
                  fontFamily: "var(--font-sans)",
                }}
              >
                <span style={{ fontSize: 10, fontFamily: "var(--font-mono)", flexShrink: 0 }}>
                  {isDone && !isCurrent ? "✓" : isCurrent ? "→" : "○"}
                </span>
                {s.label}
              </button>
            );
          })}
        </div>

        {/* Content pane */}
        <div style={{ flex: 1, overflowY: "auto", padding: "24px 28px" }}>

          {/* Scout review banner */}
          {job.source === "scout" && !job.reviewed && (
            <div style={{
              display: "flex", alignItems: "center", gap: "12px",
              padding: "10px 20px",
              marginBottom: 16,
              background: "rgba(255,214,10,0.08)",
              border: "1px solid rgba(255,214,10,0.2)",
              borderRadius: 8,
              fontFamily: "var(--font-mono)", fontSize: "13px",
            }}>
              <span style={{ color: "var(--accent)" }}>◉ Scouted</span>
              <span style={{ color: "var(--fg2)", flex: 1 }}>
                This job was added by Scout. Review the details, then mark it as ready to track.
              </span>
              <button
                onClick={() => onUpdate({ reviewed: true })}
                style={{
                  padding: "5px 14px",
                  background: "var(--accent)", color: "#000",
                  border: "none", borderRadius: "4px",
                  fontFamily: "var(--font-mono)", fontSize: "12px", fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Mark Reviewed ✓
              </button>
            </div>
          )}

          {/* Header */}
          <div className="page-header" style={{ flexWrap: "wrap", gap: 12, marginBottom: 24 }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 14 }}>

              {/* Logo — click / drag / paste to upload */}
              <div
                style={logoAreaStyle}
                tabIndex={0}
                title="Click, drag, or paste an image to set company icon"
                onClick={() => logoInputRef.current.click()}
                onDragOver={(e) => { e.preventDefault(); setLogoDropActive(true); }}
                onDragLeave={() => setLogoDropActive(false)}
                onDrop={handleLogoDrop}
                onPaste={handleLogoPaste}
              >
                {job.logoUrl ? (
                  <img
                    src={job.logoUrl}
                    alt={job.company}
                    style={{ width: "100%", height: "100%", borderRadius: 10, objectFit: "contain", background: "#fff", display: "block" }}
                    onError={(e) => { e.currentTarget.style.display = "none"; }}
                  />
                ) : (
                  <div style={{
                    width: "100%", height: "100%", borderRadius: 10,
                    background: "var(--bg3)", display: "flex",
                    alignItems: "center", justifyContent: "center", fontSize: 18,
                  }}>
                    {job.company?.[0]?.toUpperCase() || "?"}
                  </div>
                )}
                {/* Upload overlay on hover */}
                <div style={{
                  position: "absolute", inset: 0, borderRadius: 10,
                  background: "rgba(0,0,0,0.55)", display: "flex",
                  alignItems: "center", justifyContent: "center",
                  fontSize: 10, color: "#fff", fontFamily: "'Space Mono', monospace",
                  opacity: 0, transition: "opacity 0.15s",
                }}
                  onMouseEnter={(e) => e.currentTarget.style.opacity = 1}
                  onMouseLeave={(e) => e.currentTarget.style.opacity = 0}
                >
                  upload
                </div>
              </div>
              <input
                ref={logoInputRef}
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={handleLogoInputChange}
              />

              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                  <div className="page-title" style={{ fontSize: 22 }}>{job.role}</div>
                  <span className={`status-badge status-${job.status}`}>
                    {STATUSES.find((s) => s.key === job.status)?.label}
                  </span>
                </div>
                <div className="page-subtitle">{job.company}{job.location ? ` · ${job.location}` : ""}</div>
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              {job.url && (
                <a href={job.url} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">
                  View Posting ↗
                </a>
              )}
              <select
                className="select"
                style={{ width: "auto", paddingRight: 32, fontSize: 13 }}
                value={job.status}
                onChange={(e) => onUpdate({ status: e.target.value })}
              >
                {STATUSES.map((s) => (
                  <option key={s.key} value={s.key}>{s.label}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Job Info Tab (was: Overview) */}
          {activeTab === "info" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>

            {/* Description digest — AI summary */}
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <div className="label">What they're actually looking for</div>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={handleDigest}
                  disabled={isGenerating("descriptionDigest")}
                >
                  {isGenerating("descriptionDigest")
                    ? <><span className="spinner" /> Analyzing…</>
                    : job.descriptionDigest ? "↻ Refresh" : "⚡ Analyze"}
                </button>
              </div>
              {isGenerating("descriptionDigest") && !job.descriptionDigest ? (
                <div style={{ color: "var(--text3)", fontSize: 13, fontStyle: "italic" }}>
                  Analyzing with {localStorage.getItem(DIGEST_MODEL_KEY) || DEFAULT_DIGEST_MODEL}…
                </div>
              ) : job.descriptionDigest ? (
                <div className="md-output"><ReactMarkdown>{job.descriptionDigest}</ReactMarkdown></div>
              ) : (
                <div style={{
                  border: "1px dashed var(--border)", borderRadius: 8, padding: "20px 24px",
                  textAlign: "center", color: "var(--text3)", fontSize: 13,
                }}>
                  {job.description ? 'Click "Analyze" to get a plain-English breakdown of what this role actually requires' : "Add a job description to enable analysis"}
                </div>
              )}
            </div>

            {/* Raw description */}
            {job.description && (
              <div>
                <div className="label" style={{ marginBottom: 8 }}>Full Description</div>
                <div style={{
                  color: "var(--text2)", lineHeight: 1.8, fontSize: 14,
                  whiteSpace: "pre-wrap", wordBreak: "break-word",
                  maxHeight: 320, overflowY: "auto",
                  padding: "12px 14px", borderRadius: 8,
                  border: "1px solid var(--border)", background: "var(--bg2)",
                }}>
                  {job.description}
                </div>
              </div>
            )}

            {/* Job Intelligence — skill clusters, role vibe, tech stack, networking */}
            {(() => {
              const clusterColors = {
                Networking: { bg: "var(--accent)22", border: "var(--accent)44", text: "var(--accent2)" },
                Security:   { bg: "rgba(248,113,113,0.13)", border: "rgba(248,113,113,0.27)", text: "#f87171" },
                Deployment: { bg: "var(--green)22", border: "var(--green)44", text: "var(--green)" },
                Automation: { bg: "var(--yellow)22", border: "var(--yellow)44", text: "var(--yellow)" },
                Other:      { bg: "var(--bg3)", border: "var(--border)", text: "var(--text2)" },
              };
              const hasClusters = job.skillClusters && Object.values(job.skillClusters).some((a) => a.length > 0);
              const hasVibe = job.roleVibe?.length > 0;
              const hasTechStack = job.techStack && Object.values(job.techStack).some((a) => a.length > 0);
              const hasNetworking = job.networking?.recruiters?.length > 0 || job.networking?.alumni?.length > 0;
              const hasLegacySkills = !hasClusters && job.skills?.length > 0;
              if (!hasClusters && !hasVibe && !hasTechStack && !hasNetworking && !hasLegacySkills) return null;
              return (
                <div style={{ border: "1px solid var(--border)", borderRadius: 10, overflow: "hidden" }}>
                  <div style={{
                    padding: "10px 16px", background: "var(--bg2)",
                    borderBottom: "1px solid var(--border)",
                    fontSize: 11, fontWeight: 700, color: "var(--text3)",
                    letterSpacing: "0.08em", textTransform: "uppercase",
                  }}>
                    Job Intelligence
                  </div>
                  <div style={{ padding: "16px", display: "flex", flexDirection: "column", gap: 18 }}>

                    {hasVibe && (
                      <div>
                        <div style={{ fontSize: 10, fontWeight: 700, color: "var(--text3)", marginBottom: 8, letterSpacing: "0.08em", textTransform: "uppercase" }}>Role Vibe</div>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          {job.roleVibe.map((v) => (
                            <span key={v} style={{
                              padding: "4px 12px", borderRadius: 20, fontSize: 12,
                              background: "var(--yellow)22", color: "var(--yellow)",
                              border: "1px solid var(--yellow)44", fontFamily: "'Space Mono', monospace",
                            }}>{v}</span>
                          ))}
                        </div>
                      </div>
                    )}

                    {hasClusters && (
                      <div>
                        <div style={{ fontSize: 10, fontWeight: 700, color: "var(--text3)", marginBottom: 10, letterSpacing: "0.08em", textTransform: "uppercase" }}>Skill Clusters</div>
                        <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
                          {Object.entries(job.skillClusters).map(([cluster, skills]) => {
                            if (!skills?.length) return null;
                            const color = clusterColors[cluster] || clusterColors.Other;
                            return (
                              <div key={cluster} style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
                                <div style={{
                                  fontSize: 10, fontWeight: 700, color: color.text,
                                  fontFamily: "'Space Mono', monospace",
                                  minWidth: 90, paddingTop: 5, flexShrink: 0,
                                }}>{cluster}</div>
                                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                  {skills.map((s) => (
                                    <span key={s} style={{
                                      padding: "3px 10px", borderRadius: 16, fontSize: 12,
                                      background: color.bg, color: color.text,
                                      border: `1px solid ${color.border}`,
                                      fontFamily: "'Space Mono', monospace",
                                    }}>{s}</span>
                                  ))}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {hasLegacySkills && (
                      <div>
                        <div style={{ fontSize: 10, fontWeight: 700, color: "var(--text3)", marginBottom: 8, letterSpacing: "0.08em", textTransform: "uppercase" }}>Skills</div>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          {job.skills.map((s) => (
                            <span key={s} style={{
                              padding: "3px 10px", borderRadius: 16, fontSize: 12,
                              background: "var(--accent)22", color: "var(--accent2)",
                              border: "1px solid var(--accent)44", fontFamily: "'Space Mono', monospace",
                            }}>{s}</span>
                          ))}
                        </div>
                      </div>
                    )}

                    {hasTechStack && (
                      <div>
                        <div style={{ fontSize: 10, fontWeight: 700, color: "var(--text3)", marginBottom: 8, letterSpacing: "0.08em", textTransform: "uppercase" }}>Tech Stack</div>
                        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                          {Object.entries(job.techStack).map(([type, items]) => {
                            if (!items?.length) return null;
                            return (
                              <div key={type} style={{ display: "flex", alignItems: "baseline", gap: 12 }}>
                                <div style={{
                                  fontSize: 10, fontWeight: 700, color: "var(--text3)",
                                  fontFamily: "'Space Mono', monospace",
                                  minWidth: 90, flexShrink: 0, textTransform: "capitalize",
                                }}>{type}</div>
                                <div style={{ fontSize: 13, color: "var(--text2)" }}>{items.join(", ")}</div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {hasNetworking && (
                      <div>
                        <div style={{ fontSize: 10, fontWeight: 700, color: "var(--text3)", marginBottom: 8, letterSpacing: "0.08em", textTransform: "uppercase" }}>Networking (from posting)</div>
                        <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                          {job.networking.recruiters?.map((r, i) => (
                            <div key={i} style={{ fontSize: 13, color: "var(--text2)" }}>
                              <span style={{ color: "var(--text1)", fontWeight: 600 }}>{r.name}</span>
                              {r.title && <span style={{ color: "var(--text3)" }}> — {r.title}</span>}
                            </div>
                          ))}
                          {job.networking.alumni?.map((a, i) => (
                            <div key={i} style={{ fontSize: 13, color: "var(--text2)" }}>
                              <span style={{ color: "var(--text1)", fontWeight: 600 }}>{a.name}</span>
                              {a.role && <span style={{ color: "var(--text3)" }}> — {a.role}</span>}
                              {a.school && <span style={{ color: "var(--text3)", fontStyle: "italic" }}> ({a.school} alumni)</span>}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}
            {job.requirements?.length > 0 && (
              <div>
                <div className="label" style={{ marginBottom: 8 }}>Requirements</div>
                <ul style={{ paddingLeft: 20, display: "flex", flexDirection: "column", gap: 6 }}>
                  {job.requirements.map((r, i) => (
                    <li key={i} style={{ color: "var(--text2)", fontSize: 14, lineHeight: 1.6 }}>{r}</li>
                  ))}
                </ul>
              </div>
            )}
            {job.timeline && (
              <div style={{
                padding: "12px 16px", borderRadius: 8,
                background: "var(--accent)11", border: "1px solid var(--accent)33",
                color: "var(--accent2)", fontFamily: "'Space Mono', monospace", fontSize: 13,
              }}>
                🗓 Work term: {job.timeline}
              </div>
            )}
            {job.deadline && (
              <div style={{
                padding: "12px 16px", borderRadius: 8,
                background: "var(--yellow)11", border: "1px solid var(--yellow)33",
                color: "var(--yellow)", fontFamily: "'Space Mono', monospace", fontSize: 13,
              }}>
                📅 Application deadline: {job.deadline}
              </div>
            )}
          </div>
        )}

        {/* Research Tab (was: Company) */}
        {activeTab === "research" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontWeight: 700, marginBottom: 4 }}>About {job.company}</div>
                <div style={{ color: "var(--text2)", fontSize: 13 }}>
                  What the company does, their stack, and why you'd want to work there
                </div>
              </div>
              <button
                className="btn btn-primary btn-sm"
                onClick={handleCompanyResearch}
                disabled={isGenerating("companyResearch")}
              >
                {isGenerating("companyResearch") ? <><span className="spinner" /> Researching…</> : job.companyResearch ? "↻ Refresh" : "⚡ Research"}
              </button>
            </div>
            {job.companyResearch ? (
              <div className="md-output"><ReactMarkdown>{job.companyResearch}</ReactMarkdown></div>
            ) : (
              <div style={{
                border: "1px dashed var(--border)", borderRadius: 10, padding: "60px 40px",
                textAlign: "center", color: "var(--text3)",
              }}>
                {isGenerating("companyResearch")
                  ? "Researching…"
                  : `Click "Research" to learn about ${job.company} — what they build, their tech stack, and culture`}
              </div>
            )}
          </div>
        )}

        {/* Tailored Resume Tab */}
        {activeTab === "resume" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", gap: 6 }}>
              <button
                className={`btn btn-sm ${resumeView === "diff" ? "btn-primary" : "btn-ghost"}`}
                onClick={() => setResumeView("diff")}
              >
                Diff View
              </button>
              <button
                className={`btn btn-sm ${resumeView === "pdf" ? "btn-primary" : "btn-ghost"}`}
                onClick={() => setResumeView("pdf")}
                disabled={!jobResume}
              >
                PDF Preview
              </button>
            </div>
            {resumeView === "diff" ? (
              <ResumeDiffEditor
                job={job}
                jobResume={jobResume}
                resumeData={resumeData}
                onChange={onSaveJobResume}
                onRegenerate={handleGenerateResume}
                addCorrectionPair={addCorrectionPair}
                isGenerating={isGenerating("jobResume")}
              />
            ) : (
              <PdfResumePane
                job={job}
                jobResume={jobResume}
                resumeData={resumeData}
                onChange={onSaveJobResume}
                onRegenerate={handleGenerateResume}
                isGenerating={isGenerating("jobResume")}
                onRegenerateItem={handleRegenerateItem}
                regeneratingItemId={regeneratingItemId}
              />
            )}
          </div>
        )}

        {/* Cover Letter Tab */}
        {activeTab === "cover" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontWeight: 700, marginBottom: 4 }}>Cover Letter</div>
                {job.coverLetterScore != null && !isGenerating("coverLetter") && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <div style={{
                      display: "inline-flex", alignItems: "center", gap: 6,
                      padding: "3px 10px", borderRadius: 20,
                      background: job.coverLetterScore >= 8 ? "var(--green)22" : "var(--yellow)22",
                      border: `1px solid ${job.coverLetterScore >= 8 ? "var(--green)44" : "var(--yellow)44"}`,
                      color: job.coverLetterScore >= 8 ? "var(--green)" : "var(--yellow)",
                      fontFamily: "'Space Mono', monospace", fontSize: 11,
                    }}>
                      AI Score: {job.coverLetterScore}/10
                      {job.coverLetterPasses != null && ` • ${job.coverLetterPasses} pass${job.coverLetterPasses !== 1 ? "es" : ""}`}
                    </div>
                    {job.coverLetterScores && Object.keys(job.coverLetterScores).length > 0 && (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                        {Object.entries(job.coverLetterScores).map(([k, v]) => {
                          const n = Number(v);
                          const color = n >= 7 ? "var(--green)" : n >= 5 ? "var(--yellow)" : "var(--red)";
                          return (
                            <span key={k} style={{ fontSize: 10, fontFamily: "'Space Mono', monospace", padding: "2px 6px", borderRadius: 3, border: `1px solid ${color}44`, color, background: `${color}11` }}>
                              {k.replace(/_/g, " ")}: {n}
                            </span>
                          );
                        })}
                      </div>
                    )}
                    {job.coverLetterCritique && (
                      <div style={{ fontSize: 12, color: "var(--text3)", lineHeight: 1.5, padding: "6px 10px", background: "var(--bg2)", borderRadius: 6, border: "1px solid var(--border)" }}>
                        {job.coverLetterCritique}
                      </div>
                    )}
                  </div>
                )}
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                {job.coverLetter && job.coverLetterScore != null && job.coverLetterScore < 8 && !isGenerating("coverLetter") && (
                  <button
                    className="btn btn-sm"
                    onClick={handleFixCoverLetter}
                    style={{ border: "1px solid var(--yellow)66", color: "var(--yellow)", background: "var(--yellow)11" }}
                  >
                    ⚡ Fix weak areas
                  </button>
                )}
                <button
                  className="btn btn-primary btn-sm"
                  onClick={handleCoverLetter}
                  disabled={isGenerating("coverLetter")}
                >
                  {isGenerating("coverLetter")
                    ? <><span className="spinner" /> {coverLetterProgress || "Generating…"}</>
                    : job.coverLetter ? "↻ Regenerate" : "⚡ Generate"}
                </button>
              </div>
            </div>
            {coverLetterProgress && !isGenerating("coverLetter") && (
              <div style={{ padding: "10px 14px", borderRadius: 8, background: "var(--yellow)11", border: "1px solid var(--yellow)33", color: "var(--yellow)", fontSize: 12, fontFamily: "'Space Mono', monospace" }}>
                {coverLetterProgress}
              </div>
            )}
            {!hasResumeData(resumeData) && (
              <div style={{ padding: "12px 16px", borderRadius: 8, background: "var(--yellow)11", border: "1px solid var(--yellow)33", color: "var(--yellow)", fontSize: 13 }}>
                ⚠ You haven't set up your resume database yet. Go to "My Resume" in the sidebar first.
              </div>
            )}
            {isGenerating("coverLetter") ? (
              <div style={{ border: "1px dashed var(--border)", borderRadius: 10, padding: "60px 40px", textAlign: "center", color: "var(--text3)" }}>
                <div style={{ marginBottom: 8 }}>{coverLetterProgress || "Working..."}</div>
                <div style={{ fontSize: 12, fontFamily: "'Space Mono', monospace", color: "var(--text3)" }}>
                  3 pre-processing stages + up to 4 drafting passes — takes 90–180s with a local model
                </div>
              </div>
            ) : job.coverLetter ? (
              <>
                <CoverLetterPdfPane
                    key={job.coverLetter}
                    initialText={job.coverLetter}
                    profile={resumeData?.profile}
                    job={job}
                    scores={job.coverLetterScores}
                    critique={job.coverLetterCritique}
                    onTextSave={(text) => onUpdate({ coverLetter: text })}
                  />
              </>
            ) : (
              <div style={{ border: "1px dashed var(--border)", borderRadius: 10, padding: "60px 40px", textAlign: "center", color: "var(--text3)" }}>
                Click "Generate" to write an iterative cover letter for {job.company}
              </div>
            )}
          </div>
        )}

        {/* Apply Tab (merged: Outreach + Notes) */}
        {activeTab === "apply" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>

            {/* Hiring team from Handshake DOM */}
            {job.hiringTeam?.length > 0 && (
              <div>
                <div className="label" style={{ marginBottom: 8 }}>Extracted from Handshake</div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {job.hiringTeam.map((person, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        setHiringManagerName(person.name);
                        setHiringManagerUrl(person.profileUrl || "");
                        onUpdate({ hiringManagerName: person.name, hiringManagerUrl: person.profileUrl || "" });
                      }}
                      style={{
                        padding: "5px 12px", borderRadius: 20, fontSize: 12,
                        background: hiringManagerName === person.name ? "var(--accent)33" : "var(--bg3)",
                        color: hiringManagerName === person.name ? "var(--accent2)" : "var(--text2)",
                        border: `1px solid ${hiringManagerName === person.name ? "var(--accent)66" : "var(--border)"}`,
                        fontFamily: "'Space Mono', monospace", cursor: "pointer",
                      }}
                    >
                      {person.name}{person.profileUrl ? " ↗" : ""}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* AI-extracted contacts from description text */}
            {(job.networking?.recruiters?.length > 0 || job.networking?.alumni?.length > 0) && (
              <div>
                <div className="label" style={{ marginBottom: 8 }}>Extracted from job description</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {job.networking.recruiters?.map((r, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <button
                        onClick={() => {
                          setHiringManagerName(r.name);
                          onUpdate({ hiringManagerName: r.name });
                        }}
                        style={{
                          padding: "4px 12px", borderRadius: 20, fontSize: 12,
                          background: hiringManagerName === r.name ? "var(--accent)33" : "var(--bg3)",
                          color: hiringManagerName === r.name ? "var(--accent2)" : "var(--text2)",
                          border: `1px solid ${hiringManagerName === r.name ? "var(--accent)66" : "var(--border)"}`,
                          fontFamily: "'Space Mono', monospace", cursor: "pointer",
                        }}
                      >
                        {r.name}
                      </button>
                      {r.title && <span style={{ fontSize: 12, color: "var(--text3)" }}>{r.title}</span>}
                    </div>
                  ))}
                  {job.networking.alumni?.map((a, i) => (
                    <div key={i} style={{ fontSize: 12, color: "var(--text2)", paddingLeft: 4 }}>
                      <span style={{ fontWeight: 600 }}>{a.name}</span>
                      {a.role && <span style={{ color: "var(--text3)" }}> — {a.role}</span>}
                      {a.school && <span style={{ color: "var(--text3)", fontStyle: "italic" }}> ({a.school} alumni)</span>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Hiring manager name + URL */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
              <div className="form-group">
                <label className="label">Hiring Manager / Recruiter Name <span style={{ color: "var(--text3)", fontWeight: 400 }}>(optional)</span></label>
                <input
                  className="input"
                  value={hiringManagerName}
                  onChange={(e) => setHiringManagerName(e.target.value)}
                  onBlur={() => onUpdate({ hiringManagerName })}
                  placeholder="Jane Smith"
                />
              </div>
              <div className="form-group">
                <label className="label">LinkedIn / Profile URL <span style={{ color: "var(--text3)", fontWeight: 400 }}>(optional)</span></label>
                <div style={{ display: "flex", gap: 6 }}>
                  <input
                    className="input"
                    value={hiringManagerUrl}
                    onChange={(e) => setHiringManagerUrl(e.target.value)}
                    onBlur={() => onUpdate({ hiringManagerUrl })}
                    placeholder="https://linkedin.com/in/…"
                  />
                  {hiringManagerUrl && (
                    <a href={hiringManagerUrl} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm" style={{ flexShrink: 0 }}>↗</a>
                  )}
                </div>
              </div>
            </div>

            {/* Cold Email */}
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontWeight: 700, marginBottom: 4 }}>Cold Email</div>
                  <div style={{ color: "var(--text2)", fontSize: 13 }}>~150 word outreach email to send directly</div>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  {job.coldEmail && (
                    <>
                      <button className="btn btn-ghost btn-sm" onClick={() => copy(job.coldEmail)}>Copy</button>
                      <a
                        className="btn btn-ghost btn-sm"
                        href={`mailto:?subject=${encodeURIComponent(job.coldEmail.match(/^Subject: (.+)/m)?.[1] || `${job.role} at ${job.company}`)}&body=${encodeURIComponent(job.coldEmail.replace(/^Subject: .+\n\n?/, ""))}`}
                      >
                        Open in Mail ↗
                      </a>
                    </>
                  )}
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={handleColdEmail}
                    disabled={isGenerating("coldEmail")}
                  >
                    {isGenerating("coldEmail") ? <><span className="spinner" /> Drafting…</> : job.coldEmail ? "↻ Redraft" : "⚡ Draft"}
                  </button>
                </div>
              </div>
              {!masterResume && (
                <div style={{ padding: "12px 16px", borderRadius: 8, background: "var(--yellow)11", border: "1px solid var(--yellow)33", color: "var(--yellow)", fontSize: 13 }}>
                  ⚠ Set up your resume first for a more personalized email.
                </div>
              )}
              {job.coldEmail ? (
                <div className="ai-output">{job.coldEmail}</div>
              ) : (
                <div style={{ border: "1px dashed var(--border)", borderRadius: 10, padding: "40px", textAlign: "center", color: "var(--text3)" }}>
                  Draft a cold email to send to {job.company}
                </div>
              )}
            </div>

            {/* LinkedIn DM */}
            <div style={{ display: "flex", flexDirection: "column", gap: 12, paddingTop: 16, borderTop: "1px solid var(--border)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontWeight: 700, marginBottom: 4 }}>LinkedIn DM</div>
                  <div style={{ color: "var(--text2)", fontSize: 13 }}>Connection request note (≤300 chars)</div>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  {job.linkedinDM && (
                    <button className="btn btn-ghost btn-sm" onClick={() => copy(job.linkedinDM)}>Copy</button>
                  )}
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={handleLinkedInDM}
                    disabled={isGenerating("linkedinDM")}
                  >
                    {isGenerating("linkedinDM") ? <><span className="spinner" /> Drafting…</> : job.linkedinDM ? "↻ Redraft" : "⚡ Draft"}
                  </button>
                </div>
              </div>
              {job.linkedinDM ? (
                <>
                  <div className="ai-output">{job.linkedinDM}</div>
                  <div style={{ fontSize: 12, color: "var(--text3)", fontFamily: "'Space Mono', monospace" }}>
                    {job.linkedinDM.length}/300 chars
                  </div>
                </>
              ) : (
                <div style={{ border: "1px dashed var(--border)", borderRadius: 10, padding: "40px", textAlign: "center", color: "var(--text3)" }}>
                  Draft a LinkedIn message to connect with someone at {job.company}
                </div>
              )}
            </div>

            {/* Notes (merged into Apply) */}
            <div style={{ display: "flex", flexDirection: "column", gap: 12, paddingTop: 16, borderTop: "1px solid var(--border)" }}>
              <div style={{ fontWeight: 700 }}>Notes</div>
              <textarea
                className="textarea"
                style={{ minHeight: 200 }}
                placeholder="Recruiter name, interview notes, salary range, things to mention..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                onBlur={() => onUpdate({ notes })}
              />
              <div style={{ fontSize: 12, color: "var(--text3)" }}>Auto-saved on blur</div>

              <div style={{ marginTop: 24, paddingTop: 24, borderTop: "1px solid var(--border)" }}>
                {!confirmDelete ? (
                  <button className="btn btn-danger btn-sm" onClick={() => setConfirmDelete(true)}>
                    Delete application
                  </button>
                ) : (
                  <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                    <span style={{ color: "var(--text2)", fontSize: 13 }}>Are you sure?</span>
                    <button className="btn btn-danger btn-sm" onClick={onDelete}>Yes, delete</button>
                    <button className="btn btn-ghost btn-sm" onClick={() => setConfirmDelete(false)}>Cancel</button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
        </div>
      </div>
    </>
  );
}
