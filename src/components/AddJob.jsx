import { useState, useEffect, useRef } from "react";
import { callDigestModel, stripCodeFence } from "../lib/ollama";

const CLUSTER_COLORS = {
  Networking: { bg: "var(--accent)22", border: "var(--accent)44", text: "var(--accent2)" },
  Security:   { bg: "rgba(248,113,113,0.13)", border: "rgba(248,113,113,0.27)", text: "#f87171" },
  Deployment: { bg: "var(--green)22", border: "var(--green)44", text: "var(--green)" },
  Automation: { bg: "var(--yellow)22", border: "var(--yellow)44", text: "var(--yellow)" },
  Other:      { bg: "var(--bg3)", border: "var(--border)", text: "var(--text2)" },
};

const EMPTY = {
  role: "", company: "", logoUrl: "", location: "", jobType: "",
  deadline: "", timeline: "", description: "", requirements: [],
  skillClusters: { Networking: [], Security: [], Deployment: [], Automation: [], Other: [] },
  roleVibe: [],
  networking: { recruiters: [], alumni: [] },
  techStack: { hardware: [], software: [], languages: [] },
  url: "",
  hiringTeam: [], workAuth: "", compensation: "", gpa: "",
};

export default function AddJob({ onAdd, onCancel, prefilled }) {
  const [data, setData] = useState(prefilled || EMPTY);
  const [fromExtension] = useState(!!prefilled);
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState("");
  const hasParsed = useRef(false);

  const set = (key, val) => setData((p) => ({ ...p, [key]: val }));

  async function runParse(rawDescription, role, company, existingLogoUrl) {
    if (!rawDescription.trim()) return;
    setParsing(true);
    setParseError("");
    try {
      const prompt = `Extract structured job data from the following job description text. Return ONLY valid JSON — no prose, no markdown, no code fences.

Required JSON shape:
{
  "role": "exact job title from the posting",
  "company": "company name",
  "location": "city, state/country or 'Remote' or 'Hybrid'",
  "jobType": "full-time | part-time | co-op | internship | contract",
  "deadline": "YYYY-MM-DD or null if not mentioned",
  "requiredSkills": ["skill1", "skill2"],
  "preferredSkills": ["skill3", "skill4"],
  "requirements": ["requirement sentence 1", "requirement sentence 2"],
  "description": "2-4 sentence summary of what the role involves",
  "skillClusters": {
    "Networking": [],
    "Security": [],
    "Deployment": [],
    "Automation": [],
    "Other": []
  },
  "roleVibe": [],
  "networking": {
    "recruiters": [{"name": "...", "title": "..."}],
    "alumni": [{"name": "...", "school": "...", "role": "..."}]
  },
  "techStack": {
    "hardware": [],
    "software": [],
    "languages": []
  },
  "workAuth": "...",
  "compensation": "...",
  "gpa": "...",
  "timeline": "...",
  "website": "..."
}

Rules:
- "role" must be the exact job title, not paraphrased
- "requiredSkills" are explicitly marked as required or must-have
- "preferredSkills" are marked as preferred, nice-to-have, or bonus
- If a skill is not explicitly categorized, put it in "requiredSkills"
- "deadline" must be in YYYY-MM-DD format or null
- "jobType" must be one of the exact values listed above
- Do not include any text outside the JSON object

requirements: Hard qualifications only — education level, minimum years of experience, required certifications, mandatory degree fields. For skills listed as "preferred", "nice to have", or "a plus", prefix with "Preferred: ". Do NOT include work authorization, GPA, or compensation here.

skillClusters: Categorize REQUIRED/MUST-HAVE technologies and tools into these five buckets:
  Networking: protocols, network hardware, VPN, firewall, LAN/WAN, TCP/IP, DHCP, DNS, switching/routing
  Security: compliance frameworks (CMMC, SOC2, NIST, HIPAA), IAM, SIEM, vulnerability management, endpoint security tools
  Deployment: CI/CD, containers (Docker, Kubernetes), cloud platforms (AWS, Azure, GCP), IaC, configuration management
  Automation: scripting for automation purposes, PowerShell, Bash, Python (when used for scripting/automation), workflow tools, RPA
  Other: everything else that doesn't fit above (end-user tools, hardware, office software, domain-specific software)
  Only include skills the posting explicitly states are required or must-have. Skip preferred/nice-to-have.

roleVibe: Extract 3–6 short phrases (1–4 words each) that describe the role's culture, pace, and expectations. Look for signals like "wear many hats", "fast-paced", "independent", "generalist", "scrappy", "structured", "process-driven", "startup mindset", "high autonomy", "entry-level", "self-starter". Use the exact phrase from the text or a normalized short version.

networking: Extract names of people mentioned DIRECTLY IN the description text only — recruiters ("Questions? Contact [Name], [Title]"), alumni, or named team members. Do NOT include names from generic "Join our team" language or job board metadata. Recruiter format: {"name": "Full Name", "title": "Their Title"}. Alumni format: {"name": "Full Name", "school": "University Name", "role": "Their Current Role"}.

techStack: All explicitly named technologies split by type:
  hardware: physical devices (Raspberry Pi, servers, specific network equipment, printers, named hardware models)
  software: named platforms, applications, SaaS tools (Intune, M365, Jira, Salesforce, Splunk, specific named software)
  languages: programming and scripting languages (Python, Go, JavaScript, Bash, PowerShell, SQL)
  A technology can appear in both techStack AND skillClusters if it is named AND required.

workAuth: work authorization requirements if mentioned (e.g. "Must be authorized to work in the US — OPT/CPT sponsorship not available"). Empty string if not mentioned.
compensation: any pay, salary, hourly rate, stipend, or compensation range mentioned — copy the exact dollar amount or range as written (e.g. "$25–$35/hr", "$20/hour", "$50,000/year"). Empty string if not mentioned.
gpa: GPA requirement if mentioned, e.g. "Minimum 3.0 GPA required". Empty string if not mentioned.
timeline: work term / internship date range if mentioned, e.g. "Jan 2026 – Apr 2026". Empty string if not mentioned.
website: the company's official website URL if inferrable from the company name, otherwise "".

Job description:
${rawDescription}`;

      const raw = await callDigestModel(prompt);
      const cleaned = stripCodeFence(raw).replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
      const match = cleaned.match(/\{[\s\S]*\}/);
      const parsed = JSON.parse(match ? match[0] : cleaned);

      let logoUrl = existingLogoUrl;
      if (!logoUrl && parsed.website) {
        try {
          const domain = new URL(parsed.website).hostname.replace(/^www\./, "");
          const clearbit = `https://logo.clearbit.com/${domain}`;
          await new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = resolve;
            img.onerror = reject;
            img.src = clearbit;
            setTimeout(reject, 4000);
          });
          logoUrl = clearbit;
        } catch { /* logo fetch failed */ }
      }

      // Merge requiredSkills + preferredSkills into the flat skills[] array the app model uses
      const mergedSkills = [
        ...(Array.isArray(parsed.requiredSkills) ? parsed.requiredSkills : []),
        ...(Array.isArray(parsed.preferredSkills) ? parsed.preferredSkills : []),
      ];

      setData((prev) => ({
        ...prev,
        // Basic fields — only overwrite if the AI found a value AND the field is currently empty
        role: prev.role || parsed.role?.trim() || prev.role,
        company: prev.company || parsed.company?.trim() || prev.company,
        location: prev.location || parsed.location?.trim() || prev.location,
        jobType: prev.jobType || parsed.jobType?.trim() || prev.jobType,
        deadline: prev.deadline || parsed.deadline?.trim() || prev.deadline,
        description: prev.description || parsed.description?.trim() || prev.description,
        // Skills flat array (app model field)
        skills: mergedSkills.length ? mergedSkills : (prev.skills || []),
        // Rich intelligence fields
        requirements: parsed.requirements?.length ? parsed.requirements : prev.requirements,
        skillClusters: parsed.skillClusters || prev.skillClusters || EMPTY.skillClusters,
        roleVibe: Array.isArray(parsed.roleVibe) ? parsed.roleVibe : [],
        networking: parsed.networking || { recruiters: [], alumni: [] },
        techStack: parsed.techStack || { hardware: [], software: [], languages: [] },
        workAuth: parsed.workAuth?.trim() || prev.workAuth || "",
        compensation: parsed.compensation?.trim() || prev.compensation || "",
        gpa: parsed.gpa?.trim() || prev.gpa || "",
        timeline: prev.timeline || parsed.timeline || "",
        logoUrl: logoUrl || prev.logoUrl || "",
      }));
    } catch {
      setParseError("Parse failed — check that Ollama is running and a digest model is configured.");
    } finally {
      setParsing(false);
    }
  }

  useEffect(() => {
    if (prefilled?.description && !hasParsed.current) {
      hasParsed.current = true;
      runParse(prefilled.description, prefilled.role, prefilled.company, prefilled.logoUrl);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function parseDescription() {
    return runParse(data.description, data.role, data.company, data.logoUrl);
  }

  const hasIntelligence = (
    data.roleVibe?.length > 0 ||
    Object.values(data.skillClusters || {}).some((arr) => arr.length > 0) ||
    data.networking?.recruiters?.length > 0 ||
    data.networking?.alumni?.length > 0 ||
    Object.values(data.techStack || {}).some((arr) => arr.length > 0)
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Add Job</div>
          <div className="page-subtitle">
            {fromExtension ? "Review the extracted details and save" : "Enter job details manually"}
          </div>
        </div>
        <button className="btn btn-ghost" onClick={onCancel}>Cancel</button>
      </div>

      <div className="section" style={{ maxWidth: 720 }}>
        {fromExtension && (
          <div style={{
            display: "flex", alignItems: "center", justifyContent: "space-between",
            padding: "10px 16px",
            background: parsing ? "var(--accent)11" : "var(--green)11",
            border: `1px solid ${parsing ? "var(--accent)33" : "var(--green)33"}`,
            borderRadius: 8, marginBottom: 20,
          }}>
            <span style={{ color: parsing ? "var(--accent2)" : "var(--green)", fontSize: 13, fontWeight: 700 }}>
              {parsing
                ? <><span className="spinner" style={{ marginRight: 8 }} />Parsing with AI — cleaning description and extracting intelligence…</>
                : "✓ Extracted from Handshake — review and save"}
            </span>
          </div>
        )}

        {!fromExtension && (
          <div style={{
            padding: "14px 16px", background: "var(--bg2)", border: "1px solid var(--border)",
            borderRadius: 8, marginBottom: 20, fontSize: 13, color: "var(--text2)", lineHeight: 1.6,
          }}>
            💡 Use the <strong style={{ color: "var(--text1)" }}>CoopHunt browser extension</strong> on a Handshake job page to auto-fill these fields.
          </div>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", gap: 16, alignItems: "flex-start" }}>
            {/* Company logo box */}
            <div style={{ flexShrink: 0 }}>
              <label className="label">Logo</label>
              <div style={{
                width: 72, height: 72, borderRadius: 12, border: "1px solid var(--border)",
                background: "var(--bg2)", display: "flex", alignItems: "center",
                justifyContent: "center", overflow: "hidden",
              }}>
                {data.logoUrl ? (
                  <img
                    src={data.logoUrl}
                    alt={data.company || "logo"}
                    style={{ width: "100%", height: "100%", objectFit: "contain", background: "#fff" }}
                    onError={(e) => { e.currentTarget.style.display = "none"; }}
                  />
                ) : (
                  <span style={{ fontSize: 28, color: "var(--text3)" }}>
                    {data.company?.[0]?.toUpperCase() || "?"}
                  </span>
                )}
              </div>
            </div>

            {/* Job fields grid */}
            <div style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
              <div className="form-group">
                <label className="label">Role Title</label>
                <input className="input" value={data.role} onChange={(e) => set("role", e.target.value)} placeholder="Software Engineer Co-op" />
              </div>
              <div className="form-group">
                <label className="label">Company</label>
                <input className="input" value={data.company} onChange={(e) => set("company", e.target.value)} placeholder="Acme Corp" />
              </div>
              <div className="form-group">
                <label className="label">Location</label>
                <input className="input" value={data.location} onChange={(e) => set("location", e.target.value)} placeholder="New York, NY or Remote" />
              </div>
              <div className="form-group">
                <label className="label">Job Type</label>
                <input className="input" value={data.jobType} onChange={(e) => set("jobType", e.target.value)} placeholder="Co-op / Full-time / Part-time" />
              </div>
              <div className="form-group">
                <label className="label">Application Deadline</label>
                <input className="input" value={data.deadline} onChange={(e) => set("deadline", e.target.value)} placeholder="e.g. Dec 1, 2025" />
              </div>
              <div className="form-group">
                <label className="label">Work Term Dates</label>
                <input className="input" value={data.timeline} onChange={(e) => set("timeline", e.target.value)} placeholder="e.g. May – Aug 2025" />
              </div>
            </div>
          </div>

          <div className="form-group">
            <label className="label">Job URL</label>
            <input className="input" value={data.url} onChange={(e) => set("url", e.target.value)} placeholder="https://app.joinhandshake.com/jobs/..." />
          </div>

          <div className="form-group">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
              <label className="label" style={{ margin: 0 }}>Description</label>
              <button
                className="btn btn-ghost"
                style={{ fontSize: 11, padding: "3px 10px", opacity: data.description.trim() ? 1 : 0.4 }}
                disabled={!data.description.trim() || parsing}
                onClick={parseDescription}
                type="button"
              >
                {parsing ? "Parsing…" : "⚡ Re-parse"}
              </button>
            </div>
            <textarea
              className="textarea"
              style={{
                maxHeight: hasIntelligence ? 120 : 280,
                overflowY: hasIntelligence ? "hidden" : "auto",
                resize: "vertical",
              }}
              rows={hasIntelligence ? 4 : 10}
              value={data.description}
              onChange={(e) => set("description", e.target.value)}
              placeholder="Paste the full job description here…"
            />
            {parseError && <div style={{ color: "#f87171", fontSize: 12, marginTop: 4 }}>{parseError}</div>}
          </div>

          {/* Intelligence Preview — visible after AI parse */}
          {hasIntelligence && (
            <div style={{ border: "1px solid var(--border)", borderRadius: 10, overflow: "clip" }}>
              <div style={{
                padding: "10px 14px", background: "var(--bg2)",
                borderBottom: "1px solid var(--border)",
                fontSize: 11, fontWeight: 700, color: "var(--text3)",
                letterSpacing: "0.08em", textTransform: "uppercase",
              }}>
                Job Intelligence
              </div>

              <div style={{ padding: "14px", display: "flex", flexDirection: "column", gap: 16 }}>

                {/* Role Vibe */}
                {data.roleVibe?.length > 0 && (
                  <div>
                    <div style={{ fontSize: 10, fontWeight: 700, color: "var(--text3)", marginBottom: 6, letterSpacing: "0.08em", textTransform: "uppercase" }}>Role Vibe</div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {data.roleVibe.map((v) => (
                        <span key={v} style={{
                          padding: "3px 10px", borderRadius: 20, fontSize: 11,
                          background: "var(--yellow)22", color: "var(--yellow)",
                          border: "1px solid var(--yellow)44", fontFamily: "'Space Mono', monospace",
                        }}>{v}</span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Skill Clusters */}
                {Object.values(data.skillClusters || {}).some((arr) => arr.length > 0) && (
                  <div>
                    <div style={{ fontSize: 10, fontWeight: 700, color: "var(--text3)", marginBottom: 8, letterSpacing: "0.08em", textTransform: "uppercase" }}>Skill Clusters</div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                      {Object.entries(data.skillClusters || {}).map(([cluster, skills]) => {
                        if (!skills?.length) return null;
                        const color = CLUSTER_COLORS[cluster] || CLUSTER_COLORS.Other;
                        return (
                          <div key={cluster} style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
                            <div style={{
                              fontSize: 10, fontWeight: 700, color: color.text,
                              fontFamily: "'Space Mono', monospace",
                              minWidth: 80, paddingTop: 4, flexShrink: 0,
                            }}>{cluster}</div>
                            <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                              {skills.map((s) => (
                                <span key={s} style={{
                                  padding: "2px 9px", borderRadius: 16, fontSize: 11,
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

                {/* Tech Stack */}
                {Object.values(data.techStack || {}).some((arr) => arr.length > 0) && (
                  <div>
                    <div style={{ fontSize: 10, fontWeight: 700, color: "var(--text3)", marginBottom: 8, letterSpacing: "0.08em", textTransform: "uppercase" }}>Tech Stack</div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                      {Object.entries(data.techStack || {}).map(([type, items]) => {
                        if (!items?.length) return null;
                        return (
                          <div key={type} style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
                            <div style={{
                              fontSize: 10, fontWeight: 700, color: "var(--text3)",
                              fontFamily: "'Space Mono', monospace",
                              minWidth: 80, flexShrink: 0, textTransform: "capitalize",
                            }}>{type}</div>
                            <div style={{ fontSize: 12, color: "var(--text2)" }}>{items.join(", ")}</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Networking */}
                {(data.networking?.recruiters?.length > 0 || data.networking?.alumni?.length > 0) && (
                  <div>
                    <div style={{ fontSize: 10, fontWeight: 700, color: "var(--text3)", marginBottom: 8, letterSpacing: "0.08em", textTransform: "uppercase" }}>Networking</div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                      {data.networking.recruiters?.map((r, i) => (
                        <div key={i} style={{ fontSize: 12, color: "var(--text2)" }}>
                          <span style={{ color: "var(--text1)", fontWeight: 600 }}>{r.name}</span>
                          {r.title && <span style={{ color: "var(--text3)" }}> — {r.title}</span>}
                        </div>
                      ))}
                      {data.networking.alumni?.map((a, i) => (
                        <div key={i} style={{ fontSize: 12, color: "var(--text2)" }}>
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
          )}

          <div className="form-group">
            <label className="label">Requirements <span style={{ color: "var(--text3)", fontWeight: 400 }}>(one per line)</span></label>
            <textarea
              className="textarea"
              rows={4}
              value={data.requirements?.join("\n")}
              onChange={(e) => set("requirements", e.target.value.split("\n").map((s) => s.trim()).filter(Boolean))}
              placeholder="Bachelor's degree in CS&#10;2+ years Python experience&#10;…"
            />
          </div>

          {/* Pre-application info */}
          <div style={{
            borderTop: "1px solid var(--border)", paddingTop: 16, marginTop: 4,
            display: "flex", flexDirection: "column", gap: 14,
          }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text3)", letterSpacing: "0.08em", textTransform: "uppercase" }}>
              Pre-Application Info
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
              <div className="form-group" style={{ gridColumn: "1 / -1" }}>
                <label className="label">Work Authorization</label>
                <input
                  className="input"
                  value={data.workAuth}
                  onChange={(e) => set("workAuth", e.target.value)}
                  placeholder="e.g. Must be authorized to work in the US — OPT/CPT not sponsored"
                />
              </div>
              <div className="form-group">
                <label className="label">Compensation</label>
                <input
                  className="input"
                  value={data.compensation}
                  onChange={(e) => set("compensation", e.target.value)}
                  placeholder="e.g. $25–$35/hr"
                />
              </div>
              <div className="form-group">
                <label className="label">GPA Requirement</label>
                <input
                  className="input"
                  value={data.gpa}
                  onChange={(e) => set("gpa", e.target.value)}
                  placeholder="e.g. Minimum 3.0 GPA"
                />
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 24 }}>
          <button className="btn btn-ghost" onClick={onCancel}>Cancel</button>
          <button
            className="btn btn-primary"
            onClick={() => onAdd(data)}
            disabled={!data.role.trim() || !data.company.trim()}
          >
            Save & Tailor →
          </button>
        </div>
      </div>
    </div>
  );
}
