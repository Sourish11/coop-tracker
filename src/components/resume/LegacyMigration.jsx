import { useState } from "react";
import { callOllama } from "../../lib/ollama";
import { normalizeResumeData } from "../../lib/resumeData";

const LEGACY_KEY = "coop_master_resume";

function buildParsePrompt(text) {
  return `You are a resume parser. Convert the resume text below into structured JSON matching this exact schema. Output ONLY valid JSON, no commentary or markdown fences.

Schema:
{
  "profile": { "name": "", "email": "", "phone": "", "location": "", "linkedin": "", "github": "", "portfolio": "", "summary": "" },
  "education": [{ "institution": "", "degree": "", "field": "", "location": "", "startDate": "", "endDate": "", "gpa": "", "courses": [], "honors": "" }],
  "experience": [{ "company": "", "role": "", "location": "", "startDate": "", "endDate": "", "isCurrent": false, "type": "internship", "bullets": [], "tags": [], "skills": [] }],
  "projects": [{ "name": "", "description": "", "bullets": [], "technologies": [], "tags": [], "url": "", "githubUrl": "", "isHighlight": false }],
  "achievements": [{ "title": "", "issuer": "", "date": "", "description": "" }],
  "skills": { "technical": [], "languages": [], "frameworks": [], "tools": [] }
}

Rules:
- For experience.bullets and projects.bullets, preserve each accomplishment as a separate string. Do NOT include the leading "•" or "-".
- Use empty strings for unknown fields, not null.
- For each experience and project, infer 1–4 short tags like "backend", "frontend", "ai", "fullstack", "infra", "data" based on the work described.
- Categorize skills: programming languages → languages; frameworks/libraries → frameworks; tools/platforms/cloud → tools; everything else → technical.

RESUME TEXT:
${text}`;
}

export default function LegacyMigration({ onAccept, onDismiss }) {
  const legacyText = (typeof localStorage !== "undefined" && localStorage.getItem(LEGACY_KEY)) || "";
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState(null);

  if (!legacyText.trim()) return null;

  const handleAIParse = async () => {
    setParsing(true);
    setError(null);
    try {
      const raw = await callOllama(buildParsePrompt(legacyText));
      const cleaned = raw.replace(/^```(?:json)?\s*([\s\S]*?)```\s*$/m, "$1").trim();
      let parsed;
      try {
        parsed = JSON.parse(cleaned);
      } catch (err) {
        // Try to find first {…} block as fallback
        const match = cleaned.match(/\{[\s\S]*\}/);
        if (match) parsed = JSON.parse(match[0]);
        else throw err;
      }
      const normalized = normalizeResumeData(parsed);
      onAccept(normalized);
      localStorage.removeItem(LEGACY_KEY);
    } catch (e) {
      setError(`Could not parse: ${e.message}. Try "Use as summary" instead.`);
    } finally {
      setParsing(false);
    }
  };

  const handleDiscard = () => {
    if (!confirm("Discard your old plain-text resume? You'll start fresh with structured fields.")) return;
    localStorage.removeItem(LEGACY_KEY);
    onDismiss?.();
  };

  return (
    <div style={{
      padding: "16px 20px", borderRadius: 10, marginBottom: 20,
      background: "var(--yellow)11", border: "1px solid var(--yellow)44",
      color: "var(--text)", fontSize: 13, lineHeight: 1.6,
    }}>
      <div style={{ fontWeight: 700, color: "var(--yellow)", marginBottom: 6 }}>
        Existing plain-text resume detected
      </div>
      <div style={{ color: "var(--text2)", marginBottom: 12 }}>
        Your old master resume is still saved. Choose how to convert it to the new structured format:
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button
          className="btn btn-primary btn-sm"
          onClick={handleAIParse}
          disabled={parsing}
        >
          {parsing ? <><span className="spinner" /> Parsing with AI…</> : "⚡ Parse with AI"}
        </button>
        <button className="btn btn-ghost btn-sm" onClick={handleDiscard}>
          Discard old resume
        </button>
      </div>
      {error && (
        <div style={{ marginTop: 10, color: "var(--red)", fontSize: 12 }}>
          {error}
        </div>
      )}
    </div>
  );
}
