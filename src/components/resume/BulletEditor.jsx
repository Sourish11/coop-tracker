// Editable list of bullet points. Adds rows on Enter, removes empty trailing rows on blur.
export default function BulletEditor({ value = [], onChange, placeholder = "Describe an accomplishment…" }) {
  const bullets = value.length ? value : [""];

  const update = (i, text) => {
    const next = [...bullets];
    next[i] = text;
    onChange(next);
  };

  const add = () => onChange([...bullets, ""]);

  const remove = (i) => {
    const next = bullets.filter((_, idx) => idx !== i);
    onChange(next.length ? next : [""]);
  };

  const move = (i, dir) => {
    const j = i + dir;
    if (j < 0 || j >= bullets.length) return;
    const next = [...bullets];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };

  const handleKey = (e) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      add();
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {bullets.map((b, i) => (
        <div key={i} style={{ display: "flex", gap: 6, alignItems: "flex-start" }}>
          <span style={{ color: "var(--accent)", padding: "10px 0", fontSize: 14, lineHeight: 1.4, flexShrink: 0 }}>•</span>
          <textarea
            className="textarea"
            style={{ minHeight: 38, fontSize: 13, lineHeight: 1.5, padding: "8px 12px" }}
            placeholder={placeholder}
            value={b}
            onChange={(e) => update(i, e.target.value)}
            onKeyDown={handleKey}
            rows={Math.max(1, Math.ceil(b.length / 80))}
          />
          <div style={{ display: "flex", flexDirection: "column", gap: 2, flexShrink: 0 }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ padding: "2px 8px", fontSize: 11, minWidth: 0 }}
              onClick={() => move(i, -1)}
              disabled={i === 0}
              title="Move up"
            >↑</button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ padding: "2px 8px", fontSize: 11, minWidth: 0 }}
              onClick={() => move(i, 1)}
              disabled={i === bullets.length - 1}
              title="Move down"
            >↓</button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ padding: "2px 8px", fontSize: 11, minWidth: 0, color: "var(--red)" }}
              onClick={() => remove(i)}
              title="Remove bullet"
            >×</button>
          </div>
        </div>
      ))}
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        onClick={add}
        style={{ alignSelf: "flex-start", marginTop: 4 }}
      >+ Add bullet</button>
    </div>
  );
}
