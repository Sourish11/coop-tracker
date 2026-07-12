import { Router } from 'express';
import db from '../db.js';
import { scrapeGreenhouse } from '../scrapers/greenhouse.js';
import { scrapeLever } from '../scrapers/lever.js';

const router = Router();

// ── Companies ──────────────────────────────────────────────────────────────

router.get('/companies', (_req, res) => {
  res.json(db.prepare('SELECT * FROM companies ORDER BY name COLLATE NOCASE').all());
});

router.post('/companies', (req, res) => {
  const { name, slug, ats_type } = req.body || {};
  if (!name || !slug || !ats_type) return res.status(400).json({ error: 'name, slug, ats_type required' });
  if (!['greenhouse', 'lever'].includes(ats_type)) return res.status(400).json({ error: 'ats_type must be greenhouse or lever' });
  if (!/^[a-z0-9-]+$/.test(slug.toLowerCase().trim())) return res.status(400).json({ error: 'slug must contain only letters, numbers, and hyphens' });
  try {
    const result = db.prepare('INSERT INTO companies (name, slug, ats_type) VALUES (?, ?, ?)').run(name.trim(), slug.toLowerCase().trim(), ats_type);
    res.json({ id: result.lastInsertRowid, name: name.trim(), slug: slug.toLowerCase().trim(), ats_type, active: 1 });
  } catch {
    res.status(409).json({ error: 'Company with that slug already exists' });
  }
});

router.patch('/companies/:id', (req, res) => {
  const { active } = req.body || {};
  db.prepare('UPDATE companies SET active = ? WHERE id = ?').run(active ? 1 : 0, req.params.id);
  res.json({ ok: true });
});

router.delete('/companies/:id', (req, res) => {
  db.prepare('DELETE FROM companies WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ── Keywords ───────────────────────────────────────────────────────────────

router.get('/keywords', (_req, res) => {
  res.json(db.prepare('SELECT * FROM keywords ORDER BY term COLLATE NOCASE').all());
});

router.post('/keywords', (req, res) => {
  const { term } = req.body || {};
  if (!term) return res.status(400).json({ error: 'term required' });
  try {
    const result = db.prepare('INSERT INTO keywords (term) VALUES (?)').run(term.toLowerCase().trim());
    res.json({ id: result.lastInsertRowid, term: term.toLowerCase().trim(), active: 1 });
  } catch {
    res.status(409).json({ error: 'Keyword already exists' });
  }
});

router.patch('/keywords/:id', (req, res) => {
  const { active } = req.body || {};
  db.prepare('UPDATE keywords SET active = ? WHERE id = ?').run(active ? 1 : 0, req.params.id);
  res.json({ ok: true });
});

router.delete('/keywords/:id', (req, res) => {
  db.prepare('DELETE FROM keywords WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ── Jobs ───────────────────────────────────────────────────────────────────

router.get('/jobs', (req, res) => {
  const { status = 'new', limit = 100, offset = 0 } = req.query;
  const jobs = db.prepare(`
    SELECT * FROM discovered_jobs
    WHERE status = ?
    ORDER BY discovered_at DESC
    LIMIT ? OFFSET ?
  `).all(status, parseInt(limit), parseInt(offset));
  const { c: total } = db.prepare('SELECT COUNT(*) as c FROM discovered_jobs WHERE status = ?').get(status);
  res.json({ jobs, total });
});

router.patch('/jobs/:id', (req, res) => {
  const { status } = req.body || {};
  if (!['new', 'dismissed', 'added'].includes(status)) return res.status(400).json({ error: 'Invalid status' });
  // use decodeURIComponent so IDs like "greenhouse:stripe:12345" survive the URL
  const id = decodeURIComponent(req.params.id);
  db.prepare('UPDATE discovered_jobs SET status = ? WHERE id = ?').run(status, id);
  res.json({ ok: true });
});

// ── Scan ───────────────────────────────────────────────────────────────────

export async function runScan() {
  const started_at = new Date().toISOString();
  const companies = db.prepare('SELECT * FROM companies WHERE active = 1').all();
  const keywords = db.prepare('SELECT term FROM keywords WHERE active = 1').all().map(k => k.term.toLowerCase());

  let companiesScanned = 0, jobsFound = 0, newJobs = 0;
  const errors = [];

  const insertJob = db.prepare(`
    INSERT OR IGNORE INTO discovered_jobs
      (id, company_id, company_name, title, location, url, ats_type, posted_at, raw)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const company of companies) {
    try {
      const raw = company.ats_type === 'greenhouse'
        ? await scrapeGreenhouse(company.slug)
        : await scrapeLever(company.slug);

      companiesScanned++;

      const matched = raw.filter(j =>
        keywords.some(kw => j.title.toLowerCase().includes(kw))
      );

      jobsFound += matched.length;

      for (const job of matched) {
        const r = insertJob.run(job.id, company.id, company.name, job.title, job.location, job.url, company.ats_type, job.posted_at, job.raw);
        if (r.changes > 0) newJobs++;
      }
    } catch (err) {
      errors.push(`${company.name}: ${err.message}`);
    }
  }

  const finished_at = new Date().toISOString();
  db.prepare(`
    INSERT INTO scan_log (started_at, finished_at, companies_scanned, jobs_found, new_jobs, error)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(started_at, finished_at, companiesScanned, jobsFound, newJobs, errors.length ? errors.join('; ') : null);

  return { companiesScanned, jobsFound, newJobs, errors };
}

router.post('/scan', async (_req, res) => {
  try {
    const result = await runScan();
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/status', (_req, res) => {
  const lastScan = db.prepare('SELECT * FROM scan_log ORDER BY id DESC LIMIT 1').get() || null;
  const counts = {
    new: db.prepare("SELECT COUNT(*) as c FROM discovered_jobs WHERE status = 'new'").get().c,
    dismissed: db.prepare("SELECT COUNT(*) as c FROM discovered_jobs WHERE status = 'dismissed'").get().c,
    added: db.prepare("SELECT COUNT(*) as c FROM discovered_jobs WHERE status = 'added'").get().c,
  };
  res.json({ lastScan, counts });
});

export { router };
