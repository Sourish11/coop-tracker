import { useState } from "react";
import {
  loadPdfTypography, savePdfTypography,
  PDF_FONTS, PDF_FONT_SIZES, PDF_LINE_SPACINGS, PDF_MARGINS
} from "../lib/pdfTypography";

const MODEL_KEY = "coop_ollama_model";
const DIGEST_MODEL_KEY = "coop_digest_model";
const BASE_KEY = "coop_ollama_base";
const DEFAULT_MODEL = "deepseek-r1:latest";
const DEFAULT_DIGEST_MODEL = "qwen2.5:latest";
const DEFAULT_BASE = "http://localhost:11434";

export default function Settings() {
  const [model, setModel] = useState(() => localStorage.getItem(MODEL_KEY) || DEFAULT_MODEL);
  const [digestModel, setDigestModel] = useState(() => localStorage.getItem(DIGEST_MODEL_KEY) || DEFAULT_DIGEST_MODEL);
  const [base, setBase] = useState(() => localStorage.getItem(BASE_KEY) || DEFAULT_BASE);
  const [status, setStatus] = useState(null); // null | "testing" | "ok" | "fail"
  const [availableModels, setAvailableModels] = useState([]);
  const [saved, setSaved] = useState(false);
  const [pdfTypo, setPdfTypo] = useState(loadPdfTypography);

  const updateTypo = (key, val) => {
    const next = { ...pdfTypo, [key]: val };
    setPdfTypo(next);
    savePdfTypography(next);
  };

  const handleSave = () => {
    localStorage.setItem(MODEL_KEY, model.trim());
    localStorage.setItem(DIGEST_MODEL_KEY, digestModel.trim());
    localStorage.setItem(BASE_KEY, base.trim());
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleTest = async () => {
    setStatus("testing");
    setAvailableModels([]);
    try {
      const res = await fetch(`${base.trim()}/api/tags`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const models = data.models?.map((m) => m.name) || [];
      setAvailableModels(models);
      setStatus("ok");
    } catch {
      setStatus("fail");
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Settings</div>
          <div className="page-subtitle">Configure your local AI model</div>
        </div>
      </div>

      <div className="section" style={{ maxWidth: 600 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>

          <div className="form-group">
            <label className="label">Ollama Base URL</label>
            <input
              className="input"
              value={base}
              onChange={(e) => setBase(e.target.value)}
              placeholder="http://localhost:11434"
            />
            <div style={{ fontSize: 12, color: "var(--text3)", marginTop: 6 }}>
              Default is localhost:11434. Change if you run Ollama on a different port or remote host.
            </div>
          </div>

          <div className="form-group">
            <label className="label">Main Model <span style={{ color: "var(--text3)", fontWeight: 400 }}>(resume bullets, cover letter, company research, cold email)</span></label>
            <input
              className="input"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="deepseek-r1:latest"
            />
            <div style={{ fontSize: 12, color: "var(--text3)", marginTop: 6 }}>
              e.g. <code style={{ fontFamily: "'Space Mono', monospace" }}>ollama pull deepseek-r1</code>
            </div>
          </div>

          <div className="form-group">
            <label className="label">Digest Model <span style={{ color: "var(--text3)", fontWeight: 400 }}>(job description analysis — runs in parallel)</span></label>
            <input
              className="input"
              value={digestModel}
              onChange={(e) => setDigestModel(e.target.value)}
              placeholder="qwen2.5:latest"
            />
            <div style={{ fontSize: 12, color: "var(--text3)", marginTop: 6 }}>
              e.g. <code style={{ fontFamily: "'Space Mono', monospace" }}>ollama pull qwen2.5</code>
            </div>
          </div>

          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <button className="btn btn-ghost" onClick={handleTest} disabled={status === "testing"}>
              {status === "testing" ? <><span className="spinner" /> Testing…</> : "Test Connection"}
            </button>
            <button
              className={`btn ${saved ? "btn-green" : "btn-primary"}`}
              onClick={handleSave}
            >
              {saved ? "✓ Saved!" : "Save"}
            </button>
          </div>

          {status === "ok" && (
            <div style={{
              padding: "12px 16px", borderRadius: 8,
              background: "var(--green)11", border: "1px solid var(--green)33",
              color: "var(--green)", fontSize: 13,
            }}>
              ✓ Ollama is running
              {availableModels.length > 0 && (
                <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 8 }}>
                  {[
                    { label: "Main", value: model, setter: setModel },
                    { label: "Digest", value: digestModel, setter: setDigestModel },
                  ].map(({ label, value, setter }) => (
                    <div key={label}>
                      <div style={{ fontSize: 11, color: "var(--text3)", marginBottom: 4, fontFamily: "'Space Mono', monospace" }}>{label}:</div>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {availableModels.map((m) => (
                          <button
                            key={m}
                            onClick={() => setter(m)}
                            style={{
                              padding: "2px 10px", borderRadius: 20, fontSize: 11,
                              background: m === value ? "var(--green)33" : "var(--bg3)",
                              color: m === value ? "var(--green)" : "var(--text2)",
                              border: `1px solid ${m === value ? "var(--green)66" : "var(--border)"}`,
                              fontFamily: "'Space Mono', monospace", cursor: "pointer",
                            }}
                          >
                            {m === value ? "✓ " : ""}{m}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {availableModels.length === 0 && (
                <div style={{ marginTop: 4, color: "var(--text2)" }}>No models found — run <code style={{ fontFamily: "'Space Mono', monospace" }}>ollama pull {model}</code></div>
              )}
            </div>
          )}

          {status === "fail" && (
            <div style={{
              padding: "12px 16px", borderRadius: 8,
              background: "var(--red, #ff6b6b)11", border: "1px solid var(--red, #ff6b6b)33",
              color: "var(--red, #ff6b6b)", fontSize: 13,
            }}>
              ✗ Could not connect to Ollama at {base}. Make sure Ollama is running (<code style={{ fontFamily: "'Space Mono', monospace" }}>ollama serve</code>).
            </div>
          )}
        </div>
      </div>

      <div className="section" style={{ maxWidth: 600, marginTop: 24 }}>
        {/* Resume Export section */}
        <div style={{ marginBottom: 32 }}>
          <div style={{ fontWeight: 700, marginBottom: 16 }}>Resume Export</div>

          {/* Font family */}
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 12, color: "var(--text2)", marginBottom: 8 }}>Font</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {PDF_FONTS.map((f) => (
                <button
                  key={f.key}
                  onClick={() => updateTypo("font", f.key)}
                  style={{
                    padding: "5px 14px", borderRadius: 5, fontSize: 13, cursor: "pointer",
                    fontFamily: "var(--font-sans)",
                    background: pdfTypo.font === f.key ? "var(--bg3)" : "transparent",
                    border: `1px solid ${pdfTypo.font === f.key ? "var(--accent)" : "var(--border)"}`,
                    color: pdfTypo.font === f.key ? "var(--accent)" : "var(--text2)",
                  }}
                >{f.label}</button>
              ))}
            </div>
          </div>

          {/* Font size */}
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 12, color: "var(--text2)", marginBottom: 8 }}>Font size</div>
            <div style={{ display: "flex", gap: 8 }}>
              {PDF_FONT_SIZES.map((s) => (
                <button
                  key={s.key}
                  onClick={() => updateTypo("fontSize", s.key)}
                  style={{
                    padding: "5px 14px", borderRadius: 5, fontSize: 13, cursor: "pointer",
                    fontFamily: "var(--font-sans)",
                    background: pdfTypo.fontSize === s.key ? "var(--bg3)" : "transparent",
                    border: `1px solid ${pdfTypo.fontSize === s.key ? "var(--accent)" : "var(--border)"}`,
                    color: pdfTypo.fontSize === s.key ? "var(--accent)" : "var(--text2)",
                  }}
                >{s.label}</button>
              ))}
            </div>
          </div>

          {/* Line spacing */}
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 12, color: "var(--text2)", marginBottom: 8 }}>Line spacing</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {PDF_LINE_SPACINGS.map((l) => (
                <button
                  key={l.key}
                  onClick={() => updateTypo("lineSpacing", l.key)}
                  style={{
                    padding: "5px 14px", borderRadius: 5, fontSize: 13, cursor: "pointer",
                    fontFamily: "var(--font-sans)",
                    background: pdfTypo.lineSpacing === l.key ? "var(--bg3)" : "transparent",
                    border: `1px solid ${pdfTypo.lineSpacing === l.key ? "var(--accent)" : "var(--border)"}`,
                    color: pdfTypo.lineSpacing === l.key ? "var(--accent)" : "var(--text2)",
                  }}
                >{l.label}</button>
              ))}
            </div>
          </div>

          {/* Margins */}
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 12, color: "var(--text2)", marginBottom: 8 }}>Margins</div>
            <div style={{ display: "flex", gap: 8 }}>
              {PDF_MARGINS.map((m) => (
                <button
                  key={m.key}
                  onClick={() => updateTypo("margins", m.key)}
                  style={{
                    padding: "5px 14px", borderRadius: 5, fontSize: 13, cursor: "pointer",
                    fontFamily: "var(--font-sans)",
                    background: pdfTypo.margins === m.key ? "var(--bg3)" : "transparent",
                    border: `1px solid ${pdfTypo.margins === m.key ? "var(--accent)" : "var(--border)"}`,
                    color: pdfTypo.margins === m.key ? "var(--accent)" : "var(--text2)",
                  }}
                >{m.label}</button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
