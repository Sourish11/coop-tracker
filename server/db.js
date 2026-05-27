import Database from 'better-sqlite3';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { mkdirSync } from 'fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataDir = join(__dirname, 'data');
mkdirSync(dataDir, { recursive: true });

const db = new Database(join(dataDir, 'scout.db'));
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS companies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    ats_type TEXT NOT NULL CHECK (ats_type IN ('greenhouse', 'lever')),
    active INTEGER DEFAULT 1,
    added_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS keywords (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    term TEXT NOT NULL UNIQUE,
    active INTEGER DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS discovered_jobs (
    id TEXT PRIMARY KEY,
    company_id INTEGER REFERENCES companies(id) ON DELETE CASCADE,
    company_name TEXT,
    title TEXT,
    location TEXT,
    url TEXT,
    ats_type TEXT,
    discovered_at TEXT DEFAULT (datetime('now')),
    posted_at TEXT,
    status TEXT DEFAULT 'new',
    raw TEXT
  );

  CREATE TABLE IF NOT EXISTS scan_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    started_at TEXT,
    finished_at TEXT,
    companies_scanned INTEGER DEFAULT 0,
    jobs_found INTEGER DEFAULT 0,
    new_jobs INTEGER DEFAULT 0,
    error TEXT
  );
`);

// Seed default keywords if table is empty
const kwCount = db.prepare('SELECT COUNT(*) as c FROM keywords').get();
if (kwCount.c === 0) {
  const ins = db.prepare('INSERT OR IGNORE INTO keywords (term) VALUES (?)');
  for (const term of [
    'intern', 'internship', 'co-op', 'coop', 'new grad',
    'software engineer intern', 'data engineer intern',
    'ml engineer', 'machine learning intern', 'ai engineer',
    'backend intern', 'fullstack intern', 'full-stack intern',
  ]) ins.run(term);
}

// Seed starter companies if table is empty
const coCount = db.prepare('SELECT COUNT(*) as c FROM companies').get();
if (coCount.c === 0) {
  const ins = db.prepare('INSERT INTO companies (name, slug, ats_type) VALUES (?, ?, ?)');
  const starters = [
    // Greenhouse
    ['Stripe', 'stripe', 'greenhouse'],
    ['Figma', 'figma', 'greenhouse'],
    ['Notion', 'notion', 'greenhouse'],
    ['Brex', 'brex', 'greenhouse'],
    ['Plaid', 'plaid', 'greenhouse'],
    ['Scale AI', 'scaleai', 'greenhouse'],
    ['Anthropic', 'anthropic', 'greenhouse'],
    ['Databricks', 'databricks', 'greenhouse'],
    ['Airtable', 'airtable', 'greenhouse'],
    ['Benchling', 'benchling', 'greenhouse'],
    ['Ramp', 'ramp', 'greenhouse'],
    ['Lattice', 'lattice', 'greenhouse'],
    ['Verkada', 'verkada', 'greenhouse'],
    ['Samsara', 'samsara', 'greenhouse'],
    ['Confluent', 'confluent', 'greenhouse'],
    ['Cockroach Labs', 'cockroachlabs', 'greenhouse'],
    ['Retool', 'retool', 'greenhouse'],
    ['Weights & Biases', 'wandb', 'greenhouse'],
    ['Anduril', 'anduril', 'greenhouse'],
    ['Nuro', 'nuro', 'greenhouse'],
    ['Hex', 'hex', 'greenhouse'],
    ['Modal', 'modal', 'greenhouse'],
    ['Cohere', 'cohere', 'greenhouse'],
    ['Together AI', 'togetherai', 'greenhouse'],
    // Lever
    ['Vercel', 'vercel', 'lever'],
    ['Netlify', 'netlify', 'lever'],
    ['Grafana Labs', 'grafanalabs', 'lever'],
    ['HashiCorp', 'hashicorp', 'lever'],
    ['dbt Labs', 'dbtlabs', 'lever'],
    ['Temporal', 'temporal', 'lever'],
    ['PlanetScale', 'planetscale', 'lever'],
  ];
  for (const [name, slug, ats_type] of starters) ins.run(name, slug, ats_type);
}

export default db;
