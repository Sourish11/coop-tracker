import { useState, useEffect, useRef, useCallback, Fragment } from 'react';
import { pdf } from '@react-pdf/renderer';
import * as pdfjsLib from 'pdfjs-dist';
import ResumePdfEditor from './ResumePdfEditor.jsx';
import ResumePdfPreview from './ResumePdfPreview.jsx';
import ResumeEditor from './ResumeEditor.jsx';
import { ResumeDocument, FONT_OPTIONS, DEFAULT_FONT_OPTIONS } from '../lib/resumePdfDoc.jsx';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.mjs', import.meta.url
).href;

// ─── Style constants ───────────────────────────────────────────────────────

const sel = {
  background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 6,
  color: 'var(--text)', fontFamily: "'Space Mono', monospace", fontSize: 11,
  padding: '3px 6px', cursor: 'pointer',
};
const mono10 = { fontFamily: "'Space Mono', monospace", fontSize: 10 };
const mono11 = { fontFamily: "'Space Mono', monospace", fontSize: 11 };
const label10 = { ...mono10, color: 'var(--text3)' };

// ─── SpinBox — click to focus, ← → to nudge ───────────────────────────────

function SpinBox({ value, onChange, min, max, step = 1, suffix = '' }) {
  const [focused, setFocused] = useState(false);

  const nudge = (dir) => {
    const next = parseFloat((value + dir * step).toFixed(2));
    onChange(Math.min(max, Math.max(min, next)));
  };

  return (
    <div
      tabIndex={0}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onKeyDown={e => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp')   { e.preventDefault(); nudge(+1); }
        if (e.key === 'ArrowLeft'  || e.key === 'ArrowDown')  { e.preventDefault(); nudge(-1); }
      }}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 4,
        background: 'var(--bg3)',
        border: `1px solid ${focused ? 'var(--accent)' : 'var(--border)'}`,
        borderRadius: 6, padding: '3px 6px', cursor: 'default',
        outline: 'none', userSelect: 'none',
        fontFamily: "'Space Mono', monospace", fontSize: 11,
        color: 'var(--text)',
      }}
      title="Click then use ← → arrow keys"
    >
      <span
        style={{ color: 'var(--text3)', fontSize: 9, cursor: 'pointer', padding: '0 2px' }}
        onMouseDown={e => { e.preventDefault(); nudge(-1); }}
      >◀</span>
      <span style={{ minWidth: 32, textAlign: 'center' }}>{value}{suffix}</span>
      <span
        style={{ color: 'var(--text3)', fontSize: 9, cursor: 'pointer', padding: '0 2px' }}
        onMouseDown={e => { e.preventDefault(); nudge(+1); }}
      >▶</span>
    </div>
  );
}

// ─── Collapsible subsection ────────────────────────────────────────────────

function Sub({ title, children, defaultOpen = true }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div>
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          ...mono10, width: '100%', textAlign: 'left', background: 'none', border: 'none',
          borderBottom: '1px solid var(--border)', padding: '4px 0', cursor: 'pointer',
          color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.4px',
          display: 'flex', alignItems: 'center', gap: 6, marginBottom: open ? 8 : 0,
        }}
      >
        <span style={{ fontSize: 9 }}>{open ? '▾' : '▸'}</span>{title}
      </button>
      {open && children}
    </div>
  );
}

// ─── Font select — global or per-category ─────────────────────────────────

function FontSelect({ value, onChange, allowInherit = false }) {
  const serif     = FONT_OPTIONS.filter(f => f.type === 'serif');
  const sansSerif = FONT_OPTIONS.filter(f => f.type === 'sans-serif');
  return (
    <select style={sel} value={value || ''} onChange={e => onChange(e.target.value || null)}>
      {allowInherit && <option value="">— same as global —</option>}
      <optgroup label="Sans-serif">
        {sansSerif.map(f => <option key={f.value} value={f.value}>{f.label}{f.builtin ? ' ★' : ''}</option>)}
      </optgroup>
      <optgroup label="Serif">
        {serif.map(f => <option key={f.value} value={f.value}>{f.label}{f.builtin ? ' ★' : ''}</option>)}
      </optgroup>
    </select>
  );
}

// ─── Helpers ───────────────────────────────────────────────────────────────

async function countPages(jobResume, opts) {
  const blob = await pdf(<ResumeDocument jobResume={jobResume} fontOptions={opts} />).toBlob();
  const ab   = await blob.arrayBuffer();
  const doc  = await pdfjsLib.getDocument({ data: new Uint8Array(ab) }).promise;
  return doc.numPages;
}

function showAll(resume) {
  const unhide = arr => (arr || []).map(x => ({ ...x, _hidden: false }));
  return {
    ...resume,
    education: unhide(resume.education), experience: unhide(resume.experience),
    projects:  unhide(resume.projects),  achievements: unhide(resume.achievements),
  };
}

// ─── Main component ────────────────────────────────────────────────────────

export default function PdfResumePane({
  job, jobResume, resumeData, onChange, onRegenerate, isGenerating,
  onRegenerateItem, regeneratingItemId,
}) {
  const [pdfUrl, setPdfUrl]             = useState(null);
  const [pageCount, setPageCount]       = useState(null);
  const [isCompiling, setIsCompiling]   = useState(false);
  const [compileError, setCompileError] = useState(null);
  const [showFullEditor, setShowFullEditor] = useState(false);
  const [typoOpen, setTypoOpen]         = useState(false);
  const [fontOptions, setFontOptions]   = useState(() => jobResume?._fontOptions ?? DEFAULT_FONT_OPTIONS);
  const [isFitting, setIsFitting]       = useState(false);
  const [savedFlash, setSavedFlash]     = useState(false);
  const savedTimerRef = useRef(null);

  const prevUrlRef  = useRef(null);
  const debounceRef = useRef(null);

  const handleChange = useCallback((next) => {
    onChange(next);
    clearTimeout(savedTimerRef.current);
    setSavedFlash(true);
    savedTimerRef.current = setTimeout(() => setSavedFlash(false), 2000);
  }, [onChange]);

  const compile = useCallback(async (resume, opts) => {
    setIsCompiling(true);
    setCompileError(null);
    try {
      const blob = await pdf(<ResumeDocument jobResume={resume} fontOptions={opts} />).toBlob();
      if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current);
      const url = URL.createObjectURL(blob);
      prevUrlRef.current = url;
      setPdfUrl(url);
    } catch (err) {
      setCompileError(err.message || 'PDF generation failed');
    } finally {
      setIsCompiling(false);
    }
  }, []);

  useEffect(() => {
    if (!jobResume) return;
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => compile(jobResume, fontOptions), 700);
    return () => clearTimeout(debounceRef.current);
  }, [jobResume, fontOptions, compile]);

  useEffect(() => () => {
    if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current);
    clearTimeout(savedTimerRef.current);
  }, []);

  // When switching to a different job, restore that job's saved font options
  useEffect(() => {
    setFontOptions(jobResume?._fontOptions ?? DEFAULT_FONT_OPTIONS);
  }, [job?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const fitToOnePage = useCallback(async () => {
    if (!jobResume) return;
    setIsFitting(true);
    try {
      let opts   = { ...fontOptions };
      let resume = showAll(jobResume);

      const minBody = Math.max(7.5, opts.bodyPt - 2);
      while (opts.bodyPt > minBody && await countPages(resume, opts) > 1) {
        opts = { ...opts, bodyPt: +(opts.bodyPt - 0.5).toFixed(1) };
      }
      const prune = async (key) => {
        const arr = [...(resume[key] || [])];
        for (let i = arr.length - 1; i >= 0; i--) {
          if (await countPages(resume, opts) <= 1) break;
          arr[i] = { ...arr[i], _hidden: true };
          resume  = { ...resume, [key]: arr };
        }
      };
      if (await countPages(resume, opts) > 1) await prune('achievements');
      if (await countPages(resume, opts) > 1) await prune('projects');
      if (await countPages(resume, opts) > 1) await prune('experience');

      setFontOptions(opts);
      handleChange({ ...resume, _fontOptions: opts });
    } finally {
      setIsFitting(false);
    }
  }, [jobResume, fontOptions, handleChange]);

  const handleDownload = () => {
    if (!pdfUrl) return;
    const name = [
      (jobResume?.profile?.name || 'resume').replace(/\s+/g, '_'),
      (job?.company || 'company').replace(/\s+/g, '_'),
    ].join('_') + '.pdf';
    const a = document.createElement('a');
    a.href = pdfUrl; a.download = name; a.click();
  };

  const set = (key, val) => {
    const next = { ...fontOptions, [key]: val };
    setFontOptions(next);
    if (jobResume) handleChange({ ...jobResume, _fontOptions: next });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>

      {/* Action bar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <button className="btn btn-ghost btn-sm" onClick={() => setShowFullEditor(e => !e)}>
          {showFullEditor ? '← PDF Editor' : '⚙ Full Editor'}
        </button>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
          <button className="btn btn-ghost btn-sm" onClick={fitToOnePage} disabled={isFitting || isCompiling || !jobResume}
            title="Shrink font and hide items until everything fits on one page">
            {isFitting ? <><span className="spinner" /> Fitting…</> : '⊡ Fit to 1 page'}
          </button>
          <button className="btn btn-ghost btn-sm" onClick={onRegenerate} disabled={isGenerating}>
            {isGenerating ? <><span className="spinner" /> Regenerating…</> : '↻ Regenerate AI'}
          </button>
          <button className="btn btn-primary btn-sm" onClick={handleDownload} disabled={!pdfUrl || isCompiling}>
            ⬇ Download PDF
          </button>
        </div>
        {savedFlash && (
          <span style={{ fontSize: 11, color: 'var(--green)', fontFamily: "'Space Mono', monospace" }}>✓ saved</span>
        )}
      </div>

      {jobResume?._aiStatus === 'fallback' && (
        <div style={{ background: 'var(--yellow, #f5a623)22', border: '1px solid var(--yellow, #f5a623)', borderRadius: 6, padding: '6px 12px', fontSize: 12, color: 'var(--yellow, #f5a623)' }}>
          AI tailoring failed — showing master resume. Try a stronger model in Settings.
        </div>
      )}
      {jobResume?._aiStatus === 'partial' && (
        <div style={{ background: 'var(--yellow, #f5a623)22', border: '1px solid var(--yellow, #f5a623)', borderRadius: 6, padding: '6px 12px', fontSize: 12, color: 'var(--yellow, #f5a623)' }}>
          AI response was incomplete — some entries may use master bullets. Check console for details.
        </div>
      )}

      {/* Typography panel */}
      {!showFullEditor && (
        <div style={{ borderBottom: '1px solid var(--border)', paddingBottom: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0' }}>
            <span style={{ ...mono10, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Typography</span>
            <button className="btn btn-ghost btn-sm" style={{ marginLeft: 'auto', fontSize: 10, padding: '2px 8px' }}
              onClick={() => setTypoOpen(o => !o)}>
              {typoOpen ? '▾ collapse' : '▸ expand'}
            </button>
          </div>

          {typoOpen && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, paddingBottom: 10 }}>

              {/* ── Fonts ─────────────────────────────────────────────── */}
              <Sub title="Fonts">
                {/* Global */}
                <div style={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', gap: '6px 10px', alignItems: 'center', marginBottom: 10 }}>
                  <span style={label10}>Global</span>
                  <FontSelect value={fontOptions.fontFamily} onChange={v => set('fontFamily', v || 'Roboto')} />
                </div>

                {/* Per-category: font + size */}
                <div style={{ display: 'grid', gridTemplateColumns: 'max-content 1fr max-content', gap: '6px 8px', alignItems: 'center' }}>
                  <div />
                  <span style={{ ...label10, paddingLeft: 4 }}>Font override</span>
                  <span style={{ ...label10, textAlign: 'center' }}>Size</span>

                  {[
                    { label: 'Name',        fontKey: 'nameFontFamily',    sizeKey: 'namePt',    min: 14,  max: 30,  step: 1 },
                    { label: 'Sections',    fontKey: 'sectionFontFamily', sizeKey: 'sectionPt', min: 8,   max: 16,  step: 0.5 },
                    { label: 'Subheadings', fontKey: 'subheadFontFamily', sizeKey: 'subheadPt', min: 7.5, max: 14,  step: 0.5 },
                    { label: 'Body',        fontKey: 'bodyFontFamily',    sizeKey: 'bodyPt',    min: 7,   max: 12,  step: 0.5 },
                  ].map(({ label, fontKey, sizeKey, min, max, step }) => (
                    <Fragment key={label}>
                      <span style={label10}>{label}</span>
                      <FontSelect value={fontOptions[fontKey]} onChange={v => set(fontKey, v)} allowInherit />
                      <SpinBox value={fontOptions[sizeKey]} min={min} max={max} step={step} suffix="pt"
                        onChange={v => set(sizeKey, v)} />
                    </Fragment>
                  ))}
                </div>
                <p style={{ ...mono10, color: 'var(--text3)', margin: '8px 0 0' }}>
                  ★ built-in (no internet). Override = different font for that element only.
                </p>
              </Sub>

              {/* ── Spacing ───────────────────────────────────────────── */}
              <Sub title="Spacing">
                <div style={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', gap: '8px 12px', alignItems: 'center' }}>
                  <span style={label10}>Line height</span>
                  <SpinBox value={fontOptions.lineHeight} min={0.9} max={2.0} step={0.05} onChange={v => set('lineHeight', v)} />

                  <span style={label10}>Name ↕ contact</span>
                  <SpinBox value={fontOptions.nameGap} min={0} max={20} step={1} suffix="pt" onChange={v => set('nameGap', v)} />

                  <span style={label10}>Section gap</span>
                  <SpinBox value={fontOptions.sectionGap} min={2} max={24} step={1} suffix="pt" onChange={v => set('sectionGap', v)} />

                  <span style={label10}>Item gap</span>
                  <SpinBox value={fontOptions.itemGap} min={1} max={16} step={1} suffix="pt" onChange={v => set('itemGap', v)} />

                  <span style={label10}>Bullet gap</span>
                  <SpinBox value={fontOptions.bulletGap} min={0} max={8} step={1} suffix="pt" onChange={v => set('bulletGap', v)} />

                  <span style={label10}>Section rule</span>
                  <SpinBox value={fontOptions.sectionRuleWidth} min={0} max={4} step={0.25} suffix="pt" onChange={v => set('sectionRuleWidth', v)} />
                </div>
                <p style={{ ...mono10, color: 'var(--text3)', margin: '8px 0 0' }}>
                  Click a value then press ← → to adjust.
                </p>
              </Sub>

              {/* ── Margins ───────────────────────────────────────────── */}
              <Sub title="Margins">
                <div style={{ display: 'flex', gap: 6 }}>
                  {['compact', 'normal', 'wide'].map(m => (
                    <button key={m} onClick={() => set('margins', m)} style={{
                      ...mono10, padding: '4px 12px', borderRadius: 6, cursor: 'pointer',
                      border: '1px solid var(--border)',
                      background: fontOptions.margins === m ? 'var(--accent)22' : 'var(--bg3)',
                      color:      fontOptions.margins === m ? 'var(--accent2)'  : 'var(--text3)',
                    }}>{m}</button>
                  ))}
                </div>
              </Sub>

            </div>
          )}
        </div>
      )}

      {showFullEditor ? (
        <ResumeEditor job={job} jobResume={jobResume} resumeData={resumeData}
          onChange={handleChange} onSave={() => {}} onRegenerate={onRegenerate}
          onResetFromMaster={() => handleChange(null)} isGenerating={isGenerating}
          onRegenerateItem={onRegenerateItem} regeneratingItemId={regeneratingItemId} />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, alignItems: 'start' }}>
          <div style={{ maxHeight: 'calc(100vh - 220px)', overflowY: 'auto', paddingRight: 6 }}>
            <ResumePdfEditor jobResume={jobResume} onChange={handleChange}
              onRegenerateItem={onRegenerateItem} regeneratingItemId={regeneratingItemId} />
          </div>

          <div style={{ position: 'sticky', top: 80, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: 16 }}>
            <div style={{ ...mono11, color: 'var(--text3)', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.5px', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span>Live Preview {isCompiling || isFitting ? '— generating…' : ''}</span>
              {!isCompiling && pageCount > 1 && (
                <span style={{ color: 'var(--yellow, #f5a623)', background: 'var(--yellow, #f5a623)22', border: '1px solid var(--yellow, #f5a623)', borderRadius: 4, padding: '1px 7px', fontSize: 10, textTransform: 'none', letterSpacing: 0 }}>
                  {pageCount} pages — use ⊡ Fit to 1 page
                </span>
              )}
            </div>
            <ResumePdfPreview pdfUrl={pdfUrl} isCompiling={isCompiling || isFitting}
              compileError={compileError} onPageCount={setPageCount} />
          </div>
        </div>
      )}
    </div>
  );
}
