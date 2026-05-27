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

export default function Dashboard({ applications, onSelectJob, onAddJob, onDeleteJob }) {
  const byStatus = STATUSES.reduce((acc, s) => {
    acc[s.key] = applications.filter((a) => a.status === s.key);
    return acc;
  }, {});

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Applications</div>
          <div className="page-subtitle">{applications.length} jobs tracked · start adding to get rolling</div>
        </div>
        <button className="btn btn-primary" onClick={onAddJob}>＋ Add Job</button>
      </div>

      {applications.length === 0 ? (
        <div className="section" style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "80px 40px", gap: 16 }}>
          <div style={{ fontSize: 48 }}>🎯</div>
          <div style={{ fontSize: 20, fontWeight: 700 }}>No applications yet</div>
          <div style={{ color: "var(--text2)", textAlign: "center", maxWidth: 360 }}>
            Paste a job URL and the AI will extract the role details, then help you tailor your resume and write a cover letter.
          </div>
          <button className="btn btn-primary" onClick={onAddJob} style={{ marginTop: 8 }}>Add your first job</button>
        </div>
      ) : (
        <>
          {/* Status pipeline */}
          <div className="section" style={{ overflowX: "auto" }}>
            <div style={{ display: "flex", gap: 12, minWidth: "fit-content" }}>
              {STATUSES.slice(0, 5).map((s) => (
                <div key={s.key} style={{
                  background: "var(--bg2)",
                  border: "1px solid var(--border)",
                  borderRadius: 10,
                  padding: "14px 20px",
                  minWidth: 140,
                  flex: 1,
                }}>
                  <div style={{ fontSize: 11, color: "var(--text2)", textTransform: "uppercase", letterSpacing: "0.5px", fontWeight: 700, marginBottom: 8 }}>{s.label}</div>
                  <div style={{ fontSize: 28, fontWeight: 800, color: s.color, fontFamily: "'Space Mono', monospace" }}>{byStatus[s.key].length}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Application list */}
          <div className="section" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {applications.map((app) => (
              <div
                key={app.id}
                className="card"
                style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: 16 }}
                onClick={() => onSelectJob(app.id)}
              >
                {app.logoUrl ? (
                  <img
                    src={app.logoUrl}
                    alt={app.company}
                    style={{ width: 44, height: 44, borderRadius: 10, objectFit: "contain", background: "#fff", border: "1px solid var(--border)", flexShrink: 0 }}
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                      e.currentTarget.parentElement.querySelector("[data-logo-fallback]").style.display = "flex";
                    }}
                  />
                ) : null}
                <div
                  data-logo-fallback=""
                  style={{
                    width: 44, height: 44, borderRadius: 10,
                    background: "var(--bg3)",
                    display: app.logoUrl ? "none" : "flex",
                    alignItems: "center", justifyContent: "center",
                    fontSize: 18, flexShrink: 0, border: "1px solid var(--border)",
                  }}
                >
                  {app.company?.[0]?.toUpperCase() || "?"}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 2 }}>{app.role || "Untitled Role"}</div>
                  <div style={{ color: "var(--text2)", fontSize: 13 }}>{app.company} {app.location ? `· ${app.location}` : ""}</div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 12, flexShrink: 0 }}>
                  {app.deadline && (
                    <div style={{ fontSize: 11, color: "var(--yellow)", fontFamily: "'Space Mono', monospace" }}>
                      Due {app.deadline}
                    </div>
                  )}
                  <span className={`status-badge status-${app.status}`}>
                    {STATUSES.find((s) => s.key === app.status)?.label || app.status}
                  </span>
                  <div style={{ fontSize: 11, color: "var(--text3)", fontFamily: "'Space Mono', monospace" }}>
                    {timeAgo(app.addedAt)}
                  </div>
                  <button
                    title="Delete"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (window.confirm(`Delete "${app.role}" at ${app.company}?`)) onDeleteJob(app.id);
                    }}
                    style={{
                      background: "none", border: "none", cursor: "pointer",
                      color: "var(--text3)", padding: "4px 6px", borderRadius: 6,
                      fontSize: 15, lineHeight: 1, transition: "color 0.15s",
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.color = "var(--red, #ff6b6b)"}
                    onMouseLeave={(e) => e.currentTarget.style.color = "var(--text3)"}
                  >
                    🗑
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
