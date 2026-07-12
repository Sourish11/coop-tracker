import express from 'express';
import cors from 'cors';
import { writeFile, readFile, rm, mkdir } from 'fs/promises';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { tmpdir } from 'os';
import { join } from 'path';
import { randomUUID } from 'crypto';
import cron from 'node-cron';
import { router as scoutRouter, runScan } from './routes/scout.js';

const execFileAsync = promisify(execFile);
const app = express();
app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json({ limit: '2mb' }));

// ── LaTeX compile ──────────────────────────────────────────────────────────

app.post('/api/compile', async (req, res) => {
  const { latex } = req.body || {};
  if (!latex || typeof latex !== 'string') {
    return res.status(400).json({ error: 'Missing latex field' });
  }

  const id = randomUUID();
  const dir = join(tmpdir(), `coop-tex-${id}`);
  const texFile = join(dir, 'resume.tex');

  try {
    await mkdir(dir, { recursive: true });
    await writeFile(texFile, latex, 'utf8');

    const args = ['-interaction=nonstopmode', '-output-directory', dir, texFile];
    await execFileAsync('pdflatex', args, { cwd: dir, timeout: 30000 });
    await execFileAsync('pdflatex', args, { cwd: dir, timeout: 30000 });

    const pdfPath = join(dir, 'resume.pdf');
    const pdf = await readFile(pdfPath);

    let pageCount = null;
    try {
      const log = await readFile(join(dir, 'resume.log'), 'utf8');
      const m = log.match(/Output written on[^(]*\((\d+) page/);
      if (m) pageCount = parseInt(m[1], 10);
    } catch { /* page count is optional */ }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', pdf.length);
    if (pageCount !== null) res.setHeader('X-Page-Count', String(pageCount));
    res.send(pdf);
  } catch (err) {
    let texLog = '';
    try { texLog = await readFile(join(dir, 'resume.log'), 'utf8'); } catch { /* best-effort */ }
    const errMsg = (texLog.match(/^!.+$/m)?.[0]) || err.message || 'Compilation failed';
    res.status(422).json({ error: errMsg, log: texLog.slice(-4000) });
  } finally {
    rm(dir, { recursive: true, force: true }).catch(() => {});
  }
});

// ── Scout ──────────────────────────────────────────────────────────────────

app.use('/api/scout', scoutRouter);

// Auto-scan every 6 hours
cron.schedule('0 */6 * * *', async () => {
  console.log('[Scout] Scheduled scan starting…');
  try {
    const r = await runScan();
    console.log(`[Scout] Done — ${r.newJobs} new jobs across ${r.companiesScanned} companies`);
    if (r.errors.length) console.warn('[Scout] Errors:', r.errors.join(', '));
  } catch (err) {
    console.error('[Scout] Scan failed:', err.message);
  }
});

// ── Start ──────────────────────────────────────────────────────────────────

const PORT = 3001;
app.listen(PORT, '127.0.0.1', () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
