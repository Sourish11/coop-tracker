const STATUSES = [
  { key: "saved", label: "Saved", color: "#9090a8" },
  { key: "applied", label: "Applied", color: "#7c6bff" },
  { key: "phone_screen", label: "Phone Screen", color: "#ffd166" },
  { key: "interview", label: "Interview", color: "#48cae4" },
  { key: "offer", label: "Offer", color: "#3ddc84" },
  { key: "rejected", label: "Rejected", color: "#ff6b6b" },
];

function timeAgo(iso) {
  const diff = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  return `${days}d ago`;
}

export default function Dashboard({ applications, jobResumes, onSelectJob, onDeleteJob }) {
  const byStatus = STATUSES.reduce((acc, s) => {
    acc[s.key] = applications.filter((a) => a.status === s.key);
    return acc;
  }, {});

  return (
    <div style={{ padding: "24px" }}>
      <div className="page-header">
        <div>
          <div className="page-title">Applications</div>
          <div className="page-subtitle">{applications.length} jobs tracked · start adding to get rolling</div>
        </div>
      </div>

      {applications.length === 0 ? (
        <div className="section" style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "80px 40px", gap: 16 }}>
          <div style={{ fontSize: 48 }}>🎯</div>
          <div style={{ fontSize: 20, fontWeight: 700 }}>No applications yet</div>
          <div style={{ color: "var(--text2)", textAlign: "center", maxWidth: 360 }}>
            Paste a job URL and the AI will extract the role details, then help you tailor your resume and write a cover letter.
          </div>
        </div>
      ) : (
        <>
          {/* Stats row */}
          <div style={{ display: "flex", gap: 8, marginBottom: 20, flexWrap: "wrap" }}>
            {STATUSES.slice(0, 5).map((s) => (
              <div key={s.key} style={{
                background: "var(--bg2)", border: "1px solid var(--border)", borderRadius: 6,
                padding: "6px 14px", display: "flex", alignItems: "center", gap: 8,
              }}>
                <span style={{ fontSize: 11, color: "var(--text3)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px" }}>{s.label}</span>
                <span style={{ fontSize: 14, fontWeight: 700, color: s.color, fontFamily: "var(--font-mono)" }}>{byStatus[s.key].length}</span>
              </div>
            ))}
          </div>

          {/* Application list */}
          <div>
            {applications.map((app) => {
              const resumeDone = !!(jobResumes && jobResumes[app.id]);
              const coverDone = !!app.coverLetter;
              const appliedDone = ["applied", "phone_screen", "interview", "offer", "rejected", "withdrawn"].includes(app.status);
              const isUrgent = app.deadline && (() => {
                const daysLeft = Math.ceil((new Date(app.deadline) - Date.now()) / 86400000);
                return daysLeft >= 0 && daysLeft <= 3;
              })();
              const status = STATUSES.find((s) => s.key === app.status);

              return (
                <div
                  key={app.id}
                  onClick={() => onSelectJob(app.id)}
                  style={{
                    background: "var(--bg2)",
                    border: `1px solid ${isUrgent ? "var(--yellow)" : "var(--border)"}`,
                    borderRadius: 8,
                    padding: "12px 16px",
                    cursor: "pointer",
                    marginBottom: 6,
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                  }}
                >
                  {/* Top row */}
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    {/* Logo */}
                    <div style={{
                      width: 36, height: 36, borderRadius: 8, flexShrink: 0,
                      background: "var(--bg3)", border: "1px solid var(--border)",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: 14, fontWeight: 700, color: "var(--text2)",
                      overflow: "hidden",
                    }}>
                      {app.logoUrl
                        ? <img src={app.logoUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "contain" }} onError={(e) => { e.currentTarget.style.display = "none"; }} />
                        : (app.company?.[0]?.toUpperCase() || "?")}
                    </div>

                    {/* Role + company */}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 1, color: "var(--text)" }}>{app.role || "Untitled Role"}</div>
                      <div style={{ fontSize: 12, color: "var(--text2)" }}>
                        {app.company}{app.location ? ` · ${app.location}` : ""}
                      </div>
                    </div>

                    {/* Right side: deadline, status, time */}
                    <div style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
                      {app.deadline && (
                        <span style={{ fontSize: 11, color: isUrgent ? "var(--yellow)" : "var(--text3)", fontFamily: "var(--font-mono)" }}>
                          {isUrgent ? "⚠ " : ""}Due {app.deadline}
                        </span>
                      )}
                      <span style={{
                        fontSize: 11, fontWeight: 600, padding: "2px 8px", borderRadius: 4,
                        ...(appliedDone && app.status !== "rejected" && app.status !== "withdrawn"
                          ? { background: "var(--gradient)", color: "#fff" }
                          : { border: "1px solid var(--border2)", color: status?.color || "var(--text2)" }
                        ),
                      }}>
                        {status?.label || app.status}
                      </span>
                      <span style={{ fontSize: 11, color: "var(--text3)", fontFamily: "var(--font-mono)" }}>{timeAgo(app.addedAt)}</span>
                      <button
                        title="Delete"
                        onClick={(e) => { e.stopPropagation(); if (window.confirm(`Delete "${app.role}" at ${app.company}?`)) onDeleteJob(app.id); }}
                        style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text3)", padding: "4px 6px", borderRadius: 6, fontSize: 14 }}
                      >✕</button>
                    </div>
                  </div>

                  {/* Prep progress strip */}
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <div className="prep-strip" style={{ flex: 1 }}>
                      <div className={`prep-segment${resumeDone ? " done" : ""}`} title="Resume" />
                      <div className={`prep-segment${coverDone ? " done" : ""}`} title="Cover Letter" />
                      <div className={`prep-segment${appliedDone ? " done" : ""}`} title="Applied" />
                    </div>
                    <div style={{ fontSize: 10, color: "var(--text3)", fontFamily: "var(--font-mono)", flexShrink: 0 }}>
                      {[resumeDone, coverDone, appliedDone].filter(Boolean).length}/3
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
