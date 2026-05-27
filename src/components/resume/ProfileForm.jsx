export default function ProfileForm({ profile, onChange }) {
  const set = (key) => (e) => onChange({ ...profile, [key]: e.target.value });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{
        padding: "14px 18px", borderRadius: 10,
        background: "var(--accent)11", border: "1px solid var(--accent)33",
        color: "var(--text2)", fontSize: 13, lineHeight: 1.6,
      }}>
        <strong style={{ color: "var(--accent2)" }}>Profile</strong> — these contact details and your headline summary appear at the top of every generated resume.
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
        <div className="form-group">
          <label className="label">Full name</label>
          <input className="input" value={profile.name} onChange={set("name")} placeholder="Jane Doe" />
        </div>
        <div className="form-group">
          <label className="label">Email</label>
          <input className="input" value={profile.email} onChange={set("email")} placeholder="jane@example.com" />
        </div>
        <div className="form-group">
          <label className="label">Phone</label>
          <input className="input" value={profile.phone} onChange={set("phone")} placeholder="+1 (555) 123-4567" />
        </div>
        <div className="form-group">
          <label className="label">Location</label>
          <input className="input" value={profile.location} onChange={set("location")} placeholder="Toronto, ON" />
        </div>
        <div className="form-group">
          <label className="label">LinkedIn</label>
          <input className="input" value={profile.linkedin} onChange={set("linkedin")} placeholder="linkedin.com/in/janedoe" />
        </div>
        <div className="form-group">
          <label className="label">GitHub</label>
          <input className="input" value={profile.github} onChange={set("github")} placeholder="github.com/janedoe" />
        </div>
        <div className="form-group" style={{ gridColumn: "1 / -1" }}>
          <label className="label">Portfolio / Website <span style={{ color: "var(--text3)", fontWeight: 400 }}>(optional)</span></label>
          <input className="input" value={profile.portfolio} onChange={set("portfolio")} placeholder="janedoe.dev" />
        </div>
        <div className="form-group" style={{ gridColumn: "1 / -1" }}>
          <label className="label">Summary / Headline <span style={{ color: "var(--text3)", fontWeight: 400 }}>(optional — AI may rewrite per-job)</span></label>
          <textarea
            className="textarea"
            style={{ minHeight: 100 }}
            value={profile.summary}
            onChange={set("summary")}
            placeholder="2nd-year CS student at the University of Waterloo, interested in distributed systems and developer tools. Comfortable shipping in TypeScript, Go, and Python."
          />
        </div>
      </div>
    </div>
  );
}
