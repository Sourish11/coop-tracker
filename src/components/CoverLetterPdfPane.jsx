import { useState, useEffect, useRef, useCallback } from "react";
import { pdf } from "@react-pdf/renderer";
import * as pdfjsLib from "pdfjs-dist";
import CoverLetterDocument from "../lib/coverLetterPdfDoc";
import { loadCoverLetterDefaults, saveCoverLetterDefaults, TONES, FOCUSES } from "../lib/coverLetterDefaults";

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.mjs",
  import.meta.url
).href;

function buildFullText(body, profile, job) {
  const { name = "", email = "", phone = "", location = "", linkedin = "" } = profile || {};
  const contactParts = [email, phone, linkedin, location].filter(Boolean).join(" | ");
  const today = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  const re = [job?.role, job?.company].filter(Boolean).join(" — ");

  // Strip placeholder name and any trailing sincerely/name the AI added
  let cleanBody = (body || "")
    .replace(/\[Your Name\]/gi, name)
    .replace(/\n+(sincerely,?\s*\n+.*)$/i, "")
    .trim();

  const parts = [];
  if (name || contactParts) parts.push([name, contactParts].filter(Boolean).join("\n"));
  parts.push(today);
  if (re) parts.push(`Re: ${re}`);
  parts.push(cleanBody);
  parts.push(`Sincerely,\n\n${name || "[Your Name]"}`);

  return parts.join("\n\n");
}

function parseParagraphs(text) {
  if (!text) return [];
  return text
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((para, i) => {
      const labels = ["Opening", "Body", "Body", "Closing"];
      return { id: i, label: labels[Math.min(i, labels.length - 1)], text: para };
    });
}

const PARA_SCORE_KEYS = [
  ["hook_strength", "mission_authenticity"],            // Opening (para 0)
  ["specificity", "narrative_coherence", "ats_alignment"],  // Body 1 (para 1)
  ["dual_match", "factual_grounding"],                  // Body 2 / Alignment (para 2)
  ["closing_strength", "word_economy", "tone_voice"],   // Closing (para 3+)
];

function paraScore(paraIndex, scores) {
  if (!scores || Object.keys(scores).length === 0) return null;
  const keys = PARA_SCORE_KEYS[Math.min(paraIndex, PARA_SCORE_KEYS.length - 1)];
  const vals = keys.map((k) => Number(scores[k])).filter((n) => !isNaN(n) && n > 0);
  if (!vals.length) return null;
  return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
}

function detectWeakness(text, paraIndex, scores) {
  const aiScore = paraScore(paraIndex, scores);
  if (aiScore !== null) return aiScore < 6;
  const vague = ["various", "many", "several", "experience with", "enjoy working", "passionate about", "I am a", "I look forward", "thank you for", "I would love to discuss", "thrilled", "excited about the opportunity"];
  return vague.some((phrase) => text.toLowerCase().includes(phrase.toLowerCase()));
}

const tabBtnStyle = (active) => ({
  padding: "5px 12px", borderRadius: 5, fontSize: 12, fontWeight: 500, cursor: "pointer",
  fontFamily: "var(--font-sans)",
  background: active ? "var(--bg3)" : "transparent",
  border: `1px solid ${active ? "var(--accent)" : "var(--border)"}`,
  color: active ? "var(--accent)" : "var(--text3)",
});

export default function CoverLetterPdfPane({ initialText, profile, job, scores, critique, onTextSave }) {
  const [text, setText] = useState(() => buildFullText(initialText, profile, job));
  const [pdfUrl, setPdfUrl] = useState(null);
  const [compiling, setCompiling] = useState(false);
  const [error, setError] = useState(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [splitPct, setSplitPct] = useState(28);
  const [clDefaults, setClDefaults] = useState(loadCoverLetterDefaults);
  const [paragraphReview, setParagraphReview] = useState(false);
  const [rewritingParaId, setRewritingParaId] = useState(null);

  const debounceRef = useRef(null);
  const prevUrlRef = useRef(null);
  const pdfDocRef = useRef(null);
  const canvasRef = useRef(null);
  const previewRef = useRef(null);
  const splitContainerRef = useRef(null);
  const dragging = useRef(false);

  const updateDefault = (key, val) => {
    const next = { ...clDefaults, [key]: val };
    setClDefaults(next);
    saveCoverLetterDefaults(next);
  };

  const rewriteParagraph = async (para) => {
    setRewritingParaId(para.id);

    const paraGuidance = {
      Opening: `This is the Mission Hook — the opening paragraph. It must be about the COMPANY first, not the candidate.
- Start with a specific, non-obvious observation about what ${job.company} is building or the problem they're solving — not generic admiration
- NEVER start with "I", the candidate's name, "I am applying", or "I am excited/thrilled"
- Make it company-specific enough that it could not appear in any other cover letter
- 3–5 sentences, ending with a bridge to why this problem space matters to you personally`,
      Body: `This is the Proof of Work paragraph — the core of the letter.
- Use SOAR structure: Situation (specific context) → Obstacle (concrete technical challenge) → Action (what you built/decided) → Result (outcome with metric if available)
- Name the specific project, technology, and company/lab — no abstract claims
- Do NOT restate resume bullets verbatim — tell the story behind them
- Naturally weave in 2–3 key skills from the job description as part of describing actual work
- Do NOT list skills — integrate them into narrative prose`,
      Closing: `This is the Close — it must feel earned, not generic.
- Sentence 1: A callback that references something specific from the opening hook or the proof-of-work story, tying the letter into a complete thought
- Sentence 2: A concrete next step with the candidate's email — e.g. "I'll follow up in the next week or two — or reach me at [email]"
- NEVER use: "I look forward to hearing from you", "thank you for your time and consideration", "I would love to discuss how I can contribute", "please feel free to contact me"`,
    };

    const weaknessContext = critique
      ? `\n\nCRITIC'S NOTE ON THIS PARAGRAPH TYPE:\nThe overall critique was: "${critique}"\nAddress any weaknesses specific to the ${para.label} paragraph.`
      : "";

    const prompt = `Rewrite only this single paragraph of a cover letter. Return ONLY the rewritten paragraph — no preamble, no explanation, no quotes, no meta-commentary.

JOB: ${job.role} at ${job.company}
TONE: ${clDefaults.tone === "confident" ? "assertive and direct — no hedging" : clDefaults.tone === "casual" ? "conversational and warm" : "professional and structured"}
FOCUS: ${clDefaults.focus === "projects" ? "personal projects over work experience where relevant" : clDefaults.focus === "skills" ? "specific technical skills matching the job" : "career journey and motivation"}

PARAGRAPH TYPE: ${para.label}
GUIDANCE FOR THIS TYPE:
${paraGuidance[para.label] || paraGuidance["Body"]}${weaknessContext}

ABSOLUTE RULES — any violation disqualifies the output:
- NEVER use: "leverage", "passionate", "synergy", "thrilled", "excited about the opportunity", "strong communication skills", "I am a quick learner", "dynamic environment", "results-oriented", "team player"
- NEVER use: "I look forward to hearing from you", "thank you for your time and consideration", "I would love to discuss"
- Every claim must be grounded in real experience — do not invent facts
- No sentence that could appear in any other cover letter — be specific to this candidate and ${job.company}
- Write entirely in English

CURRENT PARAGRAPH TO REWRITE:
${para.text}`;
    try {
      const { callOllama } = await import("../lib/ollama");
      const base = localStorage.getItem("coop_ollama_base") || "http://localhost:11434";
      const model = localStorage.getItem("coop_ollama_model") || "deepseek-r1:latest";
      const result = await callOllama(base, model, prompt);
      const rewritten = result.trim();
      setText((prev) => {
        const paras = parseParagraphs(prev || job.coverLetter);
        paras[para.id] = { ...paras[para.id], text: rewritten };
        return paras.map((p) => p.text).join("\n\n");
      });
    } catch (e) {
      console.error("Paragraph rewrite failed:", e);
    } finally {
      setRewritingParaId(null);
    }
  };

  // --- Drag-to-resize divider ---
  const onDividerMouseDown = useCallback((e) => {
    e.preventDefault();
    dragging.current = true;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    const onMove = (ev) => {
      if (!dragging.current || !splitContainerRef.current) return;
      const rect = splitContainerRef.current.getBoundingClientRect();
      const pct = ((ev.clientX - rect.left) / rect.width) * 100;
      setSplitPct(Math.min(65, Math.max(20, pct)));
    };

    const onUp = () => {
      dragging.current = false;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
    };

    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
  }, []);

  // --- PDF rendering ---
  const renderFit = useCallback(async (pdfDoc, pageNum) => {
    if (!pdfDoc || !canvasRef.current || !previewRef.current) return;
    const page = await pdfDoc.getPage(pageNum || 1);
    const containerWidth = previewRef.current.clientWidth - 48;
    const nativeVp = page.getViewport({ scale: 1 });
    const scale = Math.max(0.5, containerWidth / nativeVp.width);
    const viewport = page.getViewport({ scale });
    const canvas = canvasRef.current;
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
  }, []);

  async function compile(t) {
    setCompiling(true);
    setError(null);
    try {
      const blob = await pdf(<CoverLetterDocument letterText={t} />).toBlob();
      if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current);
      const url = URL.createObjectURL(blob);
      prevUrlRef.current = url;
      setPdfUrl(url);
      const pdfDoc = await pdfjsLib.getDocument(url).promise;
      pdfDocRef.current = pdfDoc;
      setNumPages(pdfDoc.numPages);
      setCurrentPage(1);
      await renderFit(pdfDoc, 1);
    } catch (e) {
      setError(e.message);
    } finally {
      setCompiling(false);
    }
  }

  // Re-render when page changes
  useEffect(() => {
    if (pdfDocRef.current) renderFit(pdfDocRef.current, currentPage);
  }, [currentPage, renderFit]);

  // Re-render on container resize (handles window resize and divider drag)
  useEffect(() => {
    const el = previewRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      if (pdfDocRef.current) renderFit(pdfDocRef.current, currentPage);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [renderFit, currentPage]);

  useEffect(() => { compile(text); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (initialText) {
      setText(buildFullText(initialText, profile, job));
      setParagraphReview(false);
    }
  }, [initialText]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => compile(text), 900);
    return () => clearTimeout(debounceRef.current);
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => { if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current); }, []);

  function handleDownload() {
    if (!pdfUrl) return;
    const slug = (job?.company || "company").replace(/\s+/g, "-").toLowerCase();
    const a = document.createElement("a");
    a.href = pdfUrl;
    a.download = `cover-letter-${slug}.pdf`;
    a.click();
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", border: "1px solid var(--border)", borderRadius: 10, overflow: "hidden", marginTop: 4 }}>
      {/* Toolbar */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "9px 14px", borderBottom: "1px solid var(--border)", background: "var(--bg2)", flexShrink: 0 }}>
        <span style={{
          flex: 1, fontSize: 11, fontFamily: "'Space Mono', monospace",
          color: compiling ? "var(--yellow)" : error ? "var(--red)" : pdfUrl ? "var(--green)" : "var(--text3)",
        }}>
          {compiling ? "Rendering…" : error ? "Render error" : pdfUrl ? "PDF ready" : ""}
        </span>
        <button className="btn btn-ghost btn-sm" onClick={() => onTextSave?.(text)} style={{ fontSize: 12 }}>
          Save edits
        </button>
        <button className="btn btn-primary btn-sm" onClick={handleDownload} disabled={!pdfUrl} style={{ fontSize: 12 }}>
          Download PDF
        </button>
      </div>

      {/* Intent pickers */}
      <div style={{ padding: "14px 16px 0", background: "var(--bg2)", borderBottom: "1px solid var(--border)" }}>
        {/* Tone row */}
        <div style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 11, color: "var(--text3)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 6 }}>Tone</div>
          <div style={{ display: "flex", gap: 6 }}>
            {TONES.map((t) => (
              <button
                key={t.key}
                onClick={() => updateDefault("tone", t.key)}
                style={{
                  padding: "5px 12px", borderRadius: 5, fontSize: 12, fontWeight: 500, cursor: "pointer",
                  fontFamily: "var(--font-sans)",
                  background: clDefaults.tone === t.key ? "var(--bg3)" : "transparent",
                  border: `1px solid ${clDefaults.tone === t.key ? "var(--accent)" : "var(--border)"}`,
                  color: clDefaults.tone === t.key ? "var(--accent)" : "var(--text3)",
                }}
              >{t.label}</button>
            ))}
          </div>
        </div>
        {/* Focus row */}
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 11, color: "var(--text3)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 6 }}>Focus</div>
          <div style={{ display: "flex", gap: 6 }}>
            {FOCUSES.map((f) => (
              <button
                key={f.key}
                onClick={() => updateDefault("focus", f.key)}
                style={{
                  padding: "5px 12px", borderRadius: 5, fontSize: 12, fontWeight: 500, cursor: "pointer",
                  fontFamily: "var(--font-sans)",
                  background: clDefaults.focus === f.key ? "var(--bg3)" : "transparent",
                  border: `1px solid ${clDefaults.focus === f.key ? "var(--accent)" : "var(--border)"}`,
                  color: clDefaults.focus === f.key ? "var(--accent)" : "var(--text3)",
                }}
              >{f.label}</button>
            ))}
          </div>
        </div>
      </div>

      {/* Split pane */}
      <div
        ref={splitContainerRef}
        style={{ display: "flex", height: "calc(100vh - 320px)", minHeight: 540 }}
      >
        {/* Left: editor panel */}
        <div style={{ width: `${splitPct}%`, display: "flex", flexDirection: "column", flexShrink: 0, overflow: "hidden" }}>
          {/* Tab toggle */}
          {job.coverLetter && (
            <div style={{ padding: "10px 12px 8px", borderBottom: "1px solid var(--border)", background: "var(--bg2)", display: "flex", gap: 8, flexShrink: 0 }}>
              <button
                onClick={() => setParagraphReview(false)}
                style={tabBtnStyle(!paragraphReview)}
              >Full Editor</button>
              <button
                onClick={() => setParagraphReview(true)}
                style={tabBtnStyle(paragraphReview)}
              >Paragraph Review</button>
            </div>
          )}

          {paragraphReview ? (
            <div style={{ flex: 1, overflowY: "auto", padding: "12px" }}>
              {parseParagraphs(text || job.coverLetter).map((para) => {
                const weak = detectWeakness(para.text, para.id, scores);
                const pScore = paraScore(para.id, scores);
                const isRewriting = rewritingParaId === para.id;
                return (
                  <div key={para.id} style={{
                    border: `1px solid ${weak ? "var(--yellow)" : "var(--green)"}33`,
                    borderRadius: 7, overflow: "hidden", marginBottom: 10,
                    background: weak ? "#2e2a1a" : "#1a2e1a",
                  }}>
                    <div style={{ padding: "7px 12px", borderBottom: `1px solid ${weak ? "var(--yellow)" : "var(--green)"}33`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: 11, fontWeight: 600, color: weak ? "var(--yellow)" : "var(--green)", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                        {para.label} {weak ? "⚠" : "✓"}
                        {pScore !== null && <span style={{ marginLeft: 6, fontWeight: 400, opacity: 0.8 }}>{pScore}/10</span>}
                      </span>
                      <button
                        onClick={() => rewriteParagraph(para)}
                        disabled={isRewriting}
                        style={{
                          background: "var(--bg)", color: "var(--accent)",
                          border: "1px solid var(--accent)44", borderRadius: 4,
                          padding: "3px 10px", fontSize: 11, fontWeight: 600, cursor: "pointer",
                          fontFamily: "var(--font-sans)",
                        }}
                      >
                        {isRewriting ? "Rewriting…" : "⟳ Rewrite"}
                      </button>
                    </div>
                    <div style={{ padding: "10px 12px", fontSize: 13, color: "var(--text2)", lineHeight: 1.6 }}>
                      {para.text}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              spellCheck={false}
              style={{
                flex: 1,
                width: "100%",
                resize: "none",
                border: "none",
                padding: "20px",
                background: "var(--bg1)",
                color: "var(--text)",
                fontFamily: "'Space Mono', monospace",
                fontSize: 13,
                lineHeight: 1.8,
                outline: "none",
              }}
            />
          )}
        </div>

        {/* Draggable divider */}
        <div
          onMouseDown={onDividerMouseDown}
          style={{
            width: 5,
            flexShrink: 0,
            background: "var(--border)",
            cursor: "col-resize",
            transition: "background 0.15s",
          }}
          onMouseEnter={(e) => (e.currentTarget.style.background = "var(--accent)")}
          onMouseLeave={(e) => (e.currentTarget.style.background = "var(--border)")}
        />

        {/* Right: fit-to-width canvas preview */}
        <div
          ref={previewRef}
          style={{ flex: 1, background: "var(--bg3)", overflowY: "auto", display: "flex", flexDirection: "column", alignItems: "center", padding: "16px 0 24px" }}
        >
          {/* Page navigation */}
          {numPages > 1 && (
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
              <button
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                style={{ padding: "3px 10px", borderRadius: 6, fontSize: 12, background: "var(--bg2)", border: "1px solid var(--border)", color: "var(--text2)", cursor: "pointer", fontFamily: "'Space Mono', monospace" }}
              >‹</button>
              <span style={{ fontSize: 11, fontFamily: "'Space Mono', monospace", color: "var(--text2)" }}>
                {currentPage} / {numPages}
              </span>
              <button
                onClick={() => setCurrentPage(p => Math.min(numPages, p + 1))}
                disabled={currentPage === numPages}
                style={{ padding: "3px 10px", borderRadius: 6, fontSize: 12, background: "var(--bg2)", border: "1px solid var(--border)", color: "var(--text2)", cursor: "pointer", fontFamily: "'Space Mono', monospace" }}
              >›</button>
            </div>
          )}

          {error ? (
            <div style={{ padding: 20, color: "var(--red)", fontSize: 12, fontFamily: "'Space Mono', monospace", whiteSpace: "pre-wrap" }}>
              {error}
            </div>
          ) : compiling && !pdfUrl ? (
            <div style={{ color: "var(--text3)", fontSize: 13, marginTop: 40 }}>Rendering PDF…</div>
          ) : null}
          <canvas
            ref={canvasRef}
            style={{
              display: pdfUrl && !error ? "block" : "none",
              boxShadow: "0 4px 28px rgba(0,0,0,0.45)",
              borderRadius: 2,
            }}
          />
        </div>
      </div>
    </div>
  );
}
