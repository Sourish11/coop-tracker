import { generateLatex } from './latexGenerator.js';

export async function compileResumePdf(jobResume, options = {}) {
  const latex = generateLatex(jobResume, options);
  const res = await fetch('/api/compile', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ latex }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: 'Compile failed', log: '' }));
    const err = new Error(body.error || 'Compile failed');
    err.log = body.log || '';
    throw err;
  }
  const pageCount = parseInt(res.headers.get('X-Page-Count') || '1', 10);
  const blob = await res.blob();
  return { url: URL.createObjectURL(blob), pageCount };
}
