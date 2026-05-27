import { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.mjs',
  import.meta.url
).href;

export default function ResumePdfPreview({ pdfUrl, isCompiling, compileError, onPageCount }) {
  const canvasRef = useRef(null);
  const pdfDocRef = useRef(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [scale, setScale] = useState(1.0);
  const [renderError, setRenderError] = useState(null);

  useEffect(() => {
    if (!pdfUrl) { pdfDocRef.current = null; setNumPages(0); return; }
    let cancelled = false;
    setRenderError(null);

    pdfjsLib.getDocument(pdfUrl).promise.then(pdf => {
      if (cancelled) return;
      pdfDocRef.current = pdf;
      setNumPages(pdf.numPages);
      if (onPageCount) onPageCount(pdf.numPages);
      setCurrentPage(1);
      renderPage(pdf, 1, scale);
    }).catch(e => {
      if (!cancelled) setRenderError(e.message);
    });

    return () => { cancelled = true; };
  }, [pdfUrl]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (pdfDocRef.current) renderPage(pdfDocRef.current, currentPage, scale);
  }, [currentPage, scale]); // eslint-disable-line react-hooks/exhaustive-deps

  async function renderPage(pdf, pageNum, s) {
    try {
      const page = await pdf.getPage(pageNum);
      const viewport = page.getViewport({ scale: s });
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.height = viewport.height;
      canvas.width = viewport.width;
      await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
    } catch (e) {
      setRenderError(e.message);
    }
  }

  const btnStyle = {
    padding: '4px 10px', borderRadius: 6, fontSize: 12,
    background: 'var(--bg3)', border: '1px solid var(--border)',
    color: 'var(--text2)', cursor: 'pointer', fontFamily: "'Space Mono', monospace",
  };

  if (isCompiling) {
    return (
      <div style={centeredStyle}>
        <span className="spinner" style={{ width: 18, height: 18, marginBottom: 10 }} />
        <div style={{ color: 'var(--text2)', fontSize: 13 }}>Compiling PDF…</div>
      </div>
    );
  }

  if (compileError) {
    return (
      <div style={{ padding: 16 }}>
        <div style={{ color: 'var(--red)', fontSize: 13, fontWeight: 700, marginBottom: 8 }}>
          Compile error
        </div>
        <pre style={{
          background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8,
          padding: 12, fontSize: 11, color: 'var(--text2)', whiteSpace: 'pre-wrap',
          overflowY: 'auto', maxHeight: 300, fontFamily: "'Space Mono', monospace",
        }}>
          {compileError}
        </pre>
      </div>
    );
  }

  if (!pdfUrl) {
    return (
      <div style={centeredStyle}>
        <div style={{ color: 'var(--text3)', fontSize: 13, textAlign: 'center', maxWidth: 260 }}>
          Generate a tailored resume first to see the PDF preview here
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
      {/* Controls toolbar */}
      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
        <button style={btnStyle} onClick={() => setScale(s => Math.max(0.5, +(s - 0.15).toFixed(2)))}>−</button>
        <span style={{ fontSize: 12, color: 'var(--text2)', fontFamily: "'Space Mono', monospace", minWidth: 40, textAlign: 'center' }}>
          {Math.round(scale * 100)}%
        </span>
        <button style={btnStyle} onClick={() => setScale(s => Math.min(3, +(s + 0.15).toFixed(2)))}>+</button>
        {numPages > 1 && (
          <>
            <div style={{ width: 1, height: 16, background: 'var(--border)', margin: '0 4px' }} />
            <button style={btnStyle} onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1}>‹</button>
            <span style={{ fontSize: 12, color: 'var(--text2)', fontFamily: "'Space Mono', monospace" }}>
              {currentPage} / {numPages}
            </span>
            <button style={btnStyle} onClick={() => setCurrentPage(p => Math.min(numPages, p + 1))} disabled={currentPage === numPages}>›</button>
          </>
        )}
      </div>

      {renderError && (
        <div style={{ color: 'var(--red)', fontSize: 12 }}>{renderError}</div>
      )}

      <div style={{ overflow: 'auto', maxHeight: 'calc(100vh - 260px)', width: '100%', display: 'flex', justifyContent: 'center' }}>
        <canvas
          ref={canvasRef}
          style={{ display: 'block', flexShrink: 0, boxShadow: '0 4px 28px rgba(0,0,0,0.5)', borderRadius: 2 }}
        />
      </div>
    </div>
  );
}

const centeredStyle = {
  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
  minHeight: 300, gap: 12,
};
