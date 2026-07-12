import { useState, useEffect } from "react";
import ResumeEditor from "./ResumeEditor";

function getScore(scores, id, type) {
  const list = type === "experience"
    ? scores?.experienceScores
    : scores?.projectScores;
  return (list || []).find((s) => s.id === id);
}

function BulletDiff({ original, ai, onAccept, onRevert, onEdit }) {
  const [editing, setEditing] = useState(false);
  const [editVal, setEditVal] = useState(ai);
  useEffect(() => { setEditVal(ai); }, [ai]);

  if (editing) {
    return (
      <div style={{ marginTop: 6 }}>
        <textarea
          value={editVal}
          onChange={(e) => setEditVal(e.target.value)}
          style={{
            width: "100%", background: "var(--bg)", border: "1px solid var(--accent)",
            borderRadius: 4, color: "var(--text)", padding: "6px 8px",
            fontSize: 13, fontFamily: "var(--font-sans)", resize: "vertical", minHeight: 60,
            boxSizing: "border-box",
          }}
        />
        <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
          <button onClick={() => { onEdit(editVal); setEditing(false); }} style={btnStyle("#3ddc8422", "#3ddc84")}>Save</button>
          <button onClick={() => setEditing(false)} style={btnStyle("var(--bg3)", "var(--text2)")}>Cancel</button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ marginTop: 6 }}>
      <div style={{ fontSize: 12, color: "var(--red)", textDecoration: "line-through", marginBottom: 3, opacity: 0.7 }}>
        {original}
      </div>
      <div style={{ fontSize: 12, color: "var(--green)", marginBottom: 6 }}>
        {ai}
      </div>
      <div style={{ display: "flex", gap: 6 }}>
        <button onClick={onAccept} style={btnStyle("#3ddc8422", "#3ddc84")}>Accept</button>
        <button onClick={onRevert} style={btnStyle("#ff6b6b22", "var(--red)")}>Revert to original</button>
        <button onClick={() => setEditing(true)} style={btnStyle("var(--bg3)", "var(--text2)")}>Edit</button>
      </div>
    </div>
  );
}

function btnStyle(bg, color) {
  return {
    background: bg, color, border: `1px solid ${color}44`, borderRadius: 4,
    padding: "3px 10px", fontSize: 11, fontWeight: 600, cursor: "pointer",
    fontFamily: "var(--font-sans)",
  };
}

export default function ResumeDiffEditor({
  job,
  jobResume,
  resumeData,
  onChange,
  onRegenerate,
  addCorrectionPair,
  isGenerating,
}) {
  const [showFullEditor, setShowFullEditor] = useState(false);

  if (!jobResume) {
    return (
      <div style={{ color: "var(--text2)", padding: 24 }}>
        No tailored resume yet.{" "}
        <button onClick={onRegenerate} style={{ ...btnStyle("var(--accent)", "#fff"), border: "none" }}>
          Generate with AI
        </button>
      </div>
    );
  }

  const scores = jobResume._scores || {};

  const includedExp = jobResume.experience || [];
  const includedProj = jobResume.projects || [];

  const includedExpIds = new Set(includedExp.map((e) => e.sourceId || e.id));
  const includedProjIds = new Set(includedProj.map((p) => p.sourceId || p.id));
  const excludedExp = (resumeData?.experience || []).filter((e) => !includedExpIds.has(e.id));
  const excludedProj = (resumeData?.projects || []).filter((p) => !includedProjIds.has(p.id));

  const updateItemBullets = (section, itemId, bullets) => {
    const updated = (jobResume[section] || []).map((item) =>
      (item.id === itemId || item.sourceId === itemId) ? { ...item, bullets, isEdited: true } : item
    );
    onChange({ ...jobResume, [section]: updated, isEdited: true });
  };

  const acceptBullet = (section, item, bulletIdx) => {
    const accepted = new Set(item._acceptedBulletIndices || []);
    accepted.add(bulletIdx);
    const updated = (jobResume[section] || []).map((x) =>
      x.id === item.id ? { ...x, _acceptedBulletIndices: [...accepted] } : x
    );
    onChange({ ...jobResume, [section]: updated, isEdited: true });
    const master = (resumeData?.[section] || []).find((m) => m.id === (item.sourceId || item.id));
    addCorrectionPair?.({
      type: "bullet_accept",
      itemId: item.sourceId || item.id,
      itemType: section === "experience" ? "experience" : "project",
      jobId: job.id,
      bulletIdx,
      aiBullet: item.bullets[bulletIdx],
      originalBullet: master?.bullets?.[bulletIdx] || "",
    });
  };

  const recordBulletEdit = (item, originalBullets, userBullets, itemType) => {
    addCorrectionPair?.({
      type: "bullet_edit",
      itemId: item.sourceId || item.id,
      itemType,
      jobId: job.id,
      originalBullets,
      aiBullets: item.bullets,
      userBullets,
    });
  };

  const recordInclusionOverride = (masterItem, type) => {
    addCorrectionPair?.({
      type: "inclusion_override",
      itemId: masterItem.id,
      itemType: type,
      jobId: job.id,
      originalBullets: masterItem.bullets,
      aiBullets: null,
      userBullets: null,
    });
  };

  const overrideInclude = (masterItem, section, type) => {
    recordInclusionOverride(masterItem, type);
    const cloned = JSON.parse(JSON.stringify(masterItem));
    cloned.sourceId = masterItem.id;
    cloned.id = `${masterItem.id}_override_${Date.now()}`;
    onChange({ ...jobResume, [section]: [...(jobResume[section] || []), cloned], isEdited: true });
  };

  const renderIncluded = (items, section, type) =>
    items.map((item) => {
      const master = (resumeData?.[section] || []).find((m) => m.id === (item.sourceId || item.id));
      const label = type === "experience"
        ? `${item.role || ""} — ${item.company || ""}`
        : item.name || "Project";
      const acceptedIndices = new Set(item._acceptedBulletIndices || []);

      return (
        <div key={item.id} style={{
          border: "1px solid var(--border)", borderRadius: 8, marginBottom: 10, overflow: "hidden",
        }}>
          <div style={{ padding: "8px 12px", background: "var(--bg2)", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text)" }}>{label}</span>
            <span style={{ fontSize: 11, color: "var(--green)", fontWeight: 600 }}>Included ✓</span>
          </div>
          <div style={{ padding: "10px 12px" }}>
            {(item.bullets || []).map((aiBullet, i) => {
              const origBullet = master?.bullets?.[i] || master?.bullets?.[0] || "";
              const changed = aiBullet !== origBullet;
              if (!changed || acceptedIndices.has(i)) return (
                <div key={i} style={{ fontSize: 12, color: acceptedIndices.has(i) ? "var(--green)" : "var(--text2)", padding: "3px 0" }}>
                  {acceptedIndices.has(i) ? "✓" : "•"} {aiBullet}
                </div>
              );
              return (
                <BulletDiff
                  key={i}
                  original={origBullet}
                  ai={aiBullet}
                  onAccept={() => acceptBullet(section, item, i)}
                  onRevert={() => {
                    const newBullets = [...item.bullets];
                    newBullets[i] = origBullet;
                    updateItemBullets(section, item.id, newBullets);
                  }}
                  onEdit={(val) => {
                    const newBullets = [...item.bullets];
                    newBullets[i] = val;
                    updateItemBullets(section, item.id, newBullets);
                    recordBulletEdit(item, master?.bullets || [], newBullets, type);
                  }}
                />
              );
            })}
          </div>
        </div>
      );
    });

  const renderExcluded = (items, section, type) => {
    if (!items.length) return null;
    return items.map((item) => {
      const score = getScore(scores, item.id, type);
      const label = type === "experience"
        ? `${item.role || ""} — ${item.company || ""}`
        : item.name || "Project";
      return (
        <div key={item.id} style={{
          border: "1px solid var(--border)", borderRadius: 8, marginBottom: 8, overflow: "hidden", opacity: 0.7,
        }}>
          <div style={{ padding: "8px 12px", background: "var(--bg)", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 13, fontWeight: 500, color: "var(--text2)" }}>{label}</span>
            <span style={{ fontSize: 11, color: "var(--red)" }}>Excluded ✗</span>
          </div>
          <div style={{ padding: "8px 12px", display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
            <span style={{ fontSize: 11, color: "var(--text3)", fontStyle: "italic", flex: 1 }}>
              {score?.reason || "AI determined this was less relevant to this role."}
            </span>
            <button
              onClick={() => overrideInclude(item, section, type)}
              style={btnStyle("var(--bg3)", "var(--text2)")}
            >
              Include anyway
            </button>
          </div>
        </div>
      );
    });
  };

  if (showFullEditor) {
    return (
      <div>
        <button onClick={() => setShowFullEditor(false)} style={{ ...btnStyle("var(--bg3)", "var(--text2)"), marginBottom: 16 }}>
          ← Back to diff view
        </button>
        <ResumeEditor job={job} jobResume={jobResume} resumeData={resumeData} onChange={onChange} onRegenerate={onRegenerate} isGenerating={isGenerating} />
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <div style={{ fontSize: 16, fontWeight: 700 }}>Tailored Resume</div>
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={onRegenerate} disabled={isGenerating} style={btnStyle("var(--bg3)", "var(--accent)")}>
            {isGenerating ? "Generating…" : "⟳ Regenerate"}
          </button>
          <button onClick={() => setShowFullEditor(true)} style={btnStyle("var(--bg3)", "var(--text2)")}>
            Full editor
          </button>
        </div>
      </div>

      {(includedExp.length > 0 || includedProj.length > 0) && (
        <>
          <div style={{ fontSize: 11, color: "var(--text3)", letterSpacing: "0.5px", fontWeight: 600, textTransform: "uppercase", marginBottom: 10 }}>
            Included
          </div>
          {renderIncluded(includedExp, "experience", "experience")}
          {renderIncluded(includedProj, "projects", "project")}
        </>
      )}

      {(excludedExp.length > 0 || excludedProj.length > 0) && (
        <>
          <div style={{ fontSize: 11, color: "var(--text3)", letterSpacing: "0.5px", fontWeight: 600, textTransform: "uppercase", margin: "16px 0 10px" }}>
            Excluded by AI
          </div>
          {renderExcluded(excludedExp, "experience", "experience")}
          {renderExcluded(excludedProj, "projects", "project")}
        </>
      )}
    </div>
  );
}
