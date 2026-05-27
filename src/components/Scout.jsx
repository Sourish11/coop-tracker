import { useState, useEffect, useCallback, useMemo } from 'react';
import { extractResumeSkills, scoreJobMatch, suggestKeywordsFromResume } from '../lib/scoutMatch';
import {
  getStatus, getJobs, updateJob, triggerScan,
  getCompanies, addCompany, toggleCompany, deleteCompany,
  getKeywords, addKeyword, toggleKeyword, deleteKeyword,
} from '../lib/scoutApi';

const STOPWORDS = new Set([
  'engineer', 'developer', 'designer', 'manager', 'the', 'and', 'or',
  'for', 'at', 'in', 'of', 'a', 'an', 'to', 'with', 'senior', 'junior',
  'lead', 'staff', 'principal', 'associate', 'software', 'product',
]);

function suggestKeywords(applications, existingKeywords) {
  const existing = new Set(existingKeywords.map(k => k.term.toLowerCase()));
  const freq = {};
  for (const app of applications) {
    if (!app.role) continue;
    const words = app.role.toLowerCase().split(/[\s,/\-()]+/);
    for (const w of words) {
      if (w.length < 4 || STOPWORDS.has(w) || existing.has(w)) continue;
      freq[w] = (freq[w] || 0) + 1;
    }
  }
  return Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([term]) => term);
}

function timeAgo(iso) {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function AtsBadge({ type }) {
  const isGh = type === 'greenhouse';
  return (
    <span style={{
      fontSize: '10px',
      fontFamily: 'var(--font-mono)',
      padding: '2px 6px',
      borderRadius: '3px',
      background: isGh ? 'rgba(74,222,128,0.12)' : 'rgba(139,92,246,0.15)',
      color: isGh ? 'var(--green)' : '#a78bfa',
      border: `1px solid ${isGh ? 'rgba(74,222,128,0.25)' : 'rgba(139,92,246,0.3)'}`,
      textTransform: 'uppercase',
      letterSpacing: '0.05em',
    }}>
      {isGh ? 'Greenhouse' : 'Lever'}
    </span>
  );
}

function JobCard({ job, onAdd, onDismiss }) {
  const [acting, setActing] = useState(false);

  const handle = async (fn) => {
    setActing(true);
    try { await fn(); } finally { setActing(false); }
  };

  return (
    <div style={{
      background: 'var(--bg2)',
      border: '1px solid var(--border)',
      borderRadius: '6px',
      padding: '14px 16px',
      display: 'flex',
      flexDirection: 'column',
      gap: '6px',
      opacity: acting ? 0.5 : 1,
      transition: 'opacity 0.15s',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        <AtsBadge type={job.ats_type} />
        <span style={{ fontSize: '12px', color: 'var(--fg2)', fontFamily: 'var(--font-mono)' }}>
          {job.company_name}
        </span>
        <span style={{ marginLeft: 'auto', fontSize: '11px', color: 'var(--fg3)', fontFamily: 'var(--font-mono)' }}>
          {timeAgo(job.discovered_at)}
        </span>
      </div>

      <div style={{ fontWeight: 600, fontSize: '14px', color: 'var(--fg1)' }}>
        {job.title}
      </div>

      {job.location && (
        <div style={{ fontSize: '12px', color: 'var(--fg3)', fontFamily: 'var(--font-mono)' }}>
          {job.location}
        </div>
      )}

      <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
        <button
          onClick={() => handle(onAdd)}
          disabled={acting}
          style={{
            flex: 1,
            padding: '6px 10px',
            background: 'var(--accent)',
            color: '#000',
            border: 'none',
            borderRadius: '4px',
            fontSize: '12px',
            fontFamily: 'var(--font-mono)',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          + Add to Tracker
        </button>
        <button
          onClick={() => handle(onDismiss)}
          disabled={acting}
          style={{
            padding: '6px 12px',
            background: 'transparent',
            color: 'var(--fg3)',
            border: '1px solid var(--border)',
            borderRadius: '4px',
            fontSize: '12px',
            fontFamily: 'var(--font-mono)',
            cursor: 'pointer',
          }}
        >
          Dismiss
        </button>
        <a
          href={job.url}
          target="_blank"
          rel="noreferrer"
          style={{
            padding: '6px 10px',
            background: 'transparent',
            color: 'var(--fg2)',
            border: '1px solid var(--border)',
            borderRadius: '4px',
            fontSize: '12px',
            fontFamily: 'var(--font-mono)',
            textDecoration: 'none',
            display: 'flex',
            alignItems: 'center',
          }}
        >
          ↗
        </a>
      </div>
    </div>
  );
}

function CompanyRow({ company, onToggle, onDelete }) {
  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: '10px',
      padding: '8px 10px',
      background: 'var(--bg2)',
      border: '1px solid var(--border)',
      borderRadius: '5px',
    }}>
      <button
        onClick={() => onToggle(!company.active)}
        style={{
          width: '28px', height: '16px',
          borderRadius: '8px',
          border: 'none',
          background: company.active ? 'var(--accent)' : 'var(--bg3)',
          cursor: 'pointer',
          flexShrink: 0,
          position: 'relative',
          transition: 'background 0.2s',
        }}
        title={company.active ? 'Disable' : 'Enable'}
      >
        <span style={{
          position: 'absolute',
          top: '2px',
          left: company.active ? '14px' : '2px',
          width: '12px', height: '12px',
          borderRadius: '50%',
          background: '#fff',
          transition: 'left 0.2s',
        }} />
      </button>
      <span style={{ flex: 1, fontSize: '13px', color: company.active ? 'var(--fg1)' : 'var(--fg3)' }}>
        {company.name}
      </span>
      <AtsBadge type={company.ats_type} />
      <span style={{ fontSize: '11px', color: 'var(--fg3)', fontFamily: 'var(--font-mono)' }}>
        {company.slug}
      </span>
      <button
        onClick={onDelete}
        style={{
          background: 'transparent', border: 'none',
          color: 'var(--fg3)', cursor: 'pointer', fontSize: '14px',
          padding: '0 4px', lineHeight: 1,
        }}
        title="Remove"
      >
        ×
      </button>
    </div>
  );
}

export default function Scout({ applications, onScoutAdd, resumeData }) {
  const [tab, setTab] = useState('feed');
  const [feedFilter, setFeedFilter] = useState('new');
  const [jobs, setJobs] = useState([]);
  const [status, setStatus] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [serverOnline, setServerOnline] = useState(false);

  // Settings state
  const [companies, setCompanies] = useState([]);
  const [keywords, setKeywords] = useState([]);
  const [newCompany, setNewCompany] = useState({ name: '', slug: '', ats_type: 'greenhouse' });
  const [newKeyword, setNewKeyword] = useState('');
  const [companyError, setCompanyError] = useState('');
  const [keywordError, setKeywordError] = useState('');
  const [suggestions, setSuggestions] = useState([]);

  const resumeSkills = useMemo(() => extractResumeSkills(resumeData), [resumeData]);

  const scoredJobs = useMemo(() => {
    if (!jobs?.length || !resumeSkills.size) return [];
    return [...jobs]
      .map((j) => ({ ...j, _matchScore: scoreJobMatch(j, resumeSkills) }))
      .filter((j) => j._matchScore > 0)
      .sort((a, b) => b._matchScore - a._matchScore)
      .slice(0, 5);
  }, [jobs, resumeSkills]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  const loadStatus = useCallback(async () => {
    try {
      const s = await getStatus();
      setStatus(s);       // eslint-disable-line react-hooks/set-state-in-effect
      setServerOnline(true); // eslint-disable-line react-hooks/set-state-in-effect
    } catch (_e) {
      setServerOnline(false); // eslint-disable-line react-hooks/set-state-in-effect
    }
  }, []);

  const loadJobs = useCallback(async () => {
    try {
      const { jobs: j } = await getJobs(feedFilter);
      setJobs(j); // eslint-disable-line react-hooks/set-state-in-effect
    } catch (_e) { /* network error — silently ignore */ }
  }, [feedFilter]);

  const loadSettings = useCallback(async () => {
    try {
      const [c, kws] = await Promise.all([getCompanies(), getKeywords()]);
      setCompanies(c); // eslint-disable-line react-hooks/set-state-in-effect
      setKeywords(kws);  // eslint-disable-line react-hooks/set-state-in-effect
      setSuggestions(suggestKeywords(applications, kws)); // eslint-disable-line react-hooks/set-state-in-effect
      if (kws.length === 0 && resumeData) {
        const resumeSuggestions = suggestKeywordsFromResume(resumeData, kws);
        for (const term of resumeSuggestions.slice(0, 8)) {
          try {
            const k = await addKeyword(term);
            setKeywords(prev => [...prev, k].sort((a, b) => a.term.localeCompare(b.term))); // eslint-disable-line react-hooks/set-state-in-effect
          } catch (_e) { /* keyword already exists or server offline */ }
        }
      }
    } catch (_e) { /* server offline */ }
  }, [applications, resumeData]);

  useEffect(() => { loadStatus(); loadJobs(); }, [loadStatus, loadJobs]);
  useEffect(() => { if (tab === 'settings') loadSettings(); }, [tab, loadSettings]);
  useEffect(() => { loadJobs(); }, [feedFilter, loadJobs]);

  const handleScan = async () => {
    setScanning(true);
    try {
      await triggerScan();
      await Promise.all([loadStatus(), loadJobs()]);
    } catch (_e) { /* scan failed — server may be offline */ }
    setScanning(false);
  };

  const handleAdd = async (job) => {
    await updateJob(job.id, 'added');
    setJobs(prev => prev.filter(j => j.id !== job.id));
    await loadStatus();
    onScoutAdd({
      role: job.title,
      company: job.company_name,
      location: job.location || '',
      url: job.url || '',
    });
  };

  const handleDismiss = async (job) => {
    await updateJob(job.id, 'dismissed');
    setJobs(prev => prev.filter(j => j.id !== job.id));
    await loadStatus();
  };

  const handleAddCompany = async (e) => {
    e.preventDefault();
    setCompanyError('');
    if (!newCompany.name || !newCompany.slug) {
      setCompanyError('Name and slug are required.');
      return;
    }
    try {
      const c = await addCompany(newCompany);
      setCompanies(prev => [...prev, c].sort((a, b) => a.name.localeCompare(b.name)));
      setNewCompany({ name: '', slug: '', ats_type: 'greenhouse' });
    } catch (err) {
      setCompanyError(err.message);
    }
  };

  const handleToggleCompany = async (company, active) => {
    await toggleCompany(company.id, active);
    setCompanies(prev => prev.map(c => c.id === company.id ? { ...c, active: active ? 1 : 0 } : c));
  };

  const handleDeleteCompany = async (company) => {
    await deleteCompany(company.id);
    setCompanies(prev => prev.filter(c => c.id !== company.id));
  };

  const handleAddKeyword = async (e) => {
    e.preventDefault();
    setKeywordError('');
    if (!newKeyword.trim()) return;
    try {
      const k = await addKeyword(newKeyword);
      setKeywords(prev => [...prev, k].sort((a, b) => a.term.localeCompare(b.term)));
      setSuggestions(prev => prev.filter(s => s !== newKeyword.trim().toLowerCase()));
      setNewKeyword('');
    } catch (err) {
      setKeywordError(err.message);
    }
  };

  const handleAddSuggestion = async (term) => {
    try {
      const k = await addKeyword(term);
      setKeywords(prev => [...prev, k].sort((a, b) => a.term.localeCompare(b.term)));
      setSuggestions(prev => prev.filter(s => s !== term));
    } catch (_e) { /* keyword already exists or server offline */ }
  };

  const handleToggleKeyword = async (kw, active) => {
    await toggleKeyword(kw.id, active);
    setKeywords(prev => prev.map(k => k.id === kw.id ? { ...k, active: active ? 1 : 0 } : k));
  };

  const handleDeleteKeyword = async (kw) => {
    await deleteKeyword(kw.id);
    setKeywords(prev => prev.filter(k => k.id !== kw.id));
  };

  const inputStyle = {
    background: 'var(--bg2)',
    border: '1px solid var(--border)',
    borderRadius: '4px',
    color: 'var(--fg1)',
    fontFamily: 'var(--font-mono)',
    fontSize: '13px',
    padding: '6px 10px',
  };

  const btnStyle = {
    padding: '6px 14px',
    background: 'var(--accent)',
    color: '#000',
    border: 'none',
    borderRadius: '4px',
    fontFamily: 'var(--font-mono)',
    fontSize: '13px',
    fontWeight: 700,
    cursor: 'pointer',
  };

  return (
    <div style={{ padding: '24px 28px', height: '100%', display: 'flex', flexDirection: 'column', gap: '20px' }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '20px', fontFamily: 'var(--font-sans)', letterSpacing: '-0.02em' }}>
            Job Scout
          </h1>
          {status?.lastScan && (
            <div style={{ fontSize: '12px', color: 'var(--fg3)', fontFamily: 'var(--font-mono)', marginTop: '2px' }}>
              Last scan {timeAgo(status.lastScan.finished_at)} · {status.counts.new} new
            </div>
          )}
        </div>

        <div style={{
          display: 'flex', alignItems: 'center', gap: '6px', marginLeft: 'auto',
          fontSize: '12px', fontFamily: 'var(--font-mono)',
          color: serverOnline ? 'var(--green)' : 'var(--red)',
        }}>
          <span style={{
            width: '7px', height: '7px', borderRadius: '50%',
            background: serverOnline ? 'var(--green)' : 'var(--red)',
            display: 'inline-block',
          }} />
          {serverOnline ? 'server online' : 'server offline'}
        </div>

        <button
          onClick={handleScan}
          disabled={scanning || !serverOnline}
          style={{ ...btnStyle, opacity: (scanning || !serverOnline) ? 0.5 : 1 }}
        >
          {scanning ? '⟳ Scanning…' : '⟳ Scan Now'}
        </button>
      </div>

      {/* Top tabs */}
      <div style={{ display: 'flex', gap: '2px', borderBottom: '1px solid var(--border)', paddingBottom: '0' }}>
        {['feed', 'settings'].map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={{
              padding: '8px 18px',
              background: 'transparent',
              border: 'none',
              borderBottom: tab === t ? '2px solid var(--accent)' : '2px solid transparent',
              color: tab === t ? 'var(--fg1)' : 'var(--fg3)',
              fontFamily: 'var(--font-mono)',
              fontSize: '13px',
              cursor: 'pointer',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              marginBottom: '-1px',
            }}
          >
            {t === 'feed' ? `Feed` : 'Settings'}
          </button>
        ))}
      </div>

      {/* Feed */}
      {tab === 'feed' && (
        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Feed filter chips */}
          <div style={{ display: 'flex', gap: '8px' }}>
            {[
              { key: 'new', label: `New${status ? ` (${status.counts.new})` : ''}` },
              { key: 'dismissed', label: `Dismissed${status ? ` (${status.counts.dismissed})` : ''}` },
              { key: 'added', label: `Added${status ? ` (${status.counts.added})` : ''}` },
            ].map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setFeedFilter(key)}
                style={{
                  padding: '4px 12px',
                  borderRadius: '12px',
                  border: '1px solid',
                  borderColor: feedFilter === key ? 'var(--accent)' : 'var(--border)',
                  background: feedFilter === key ? 'rgba(255,214,10,0.1)' : 'transparent',
                  color: feedFilter === key ? 'var(--accent)' : 'var(--fg3)',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '12px',
                  cursor: 'pointer',
                }}
              >
                {label}
              </button>
            ))}
          </div>

          {!serverOnline && (
            <div style={{
              padding: '20px', textAlign: 'center',
              color: 'var(--fg3)', fontFamily: 'var(--font-mono)', fontSize: '13px',
              border: '1px dashed var(--border)', borderRadius: '6px',
            }}>
              Server is offline. Run <code style={{ color: 'var(--accent)' }}>npm run dev</code> to start it.
            </div>
          )}

          {serverOnline && jobs.length === 0 && (
            <div style={{
              padding: '40px 20px', textAlign: 'center',
              color: 'var(--fg3)', fontFamily: 'var(--font-mono)', fontSize: '13px',
              border: '1px dashed var(--border)', borderRadius: '6px',
            }}>
              {feedFilter === 'new'
                ? 'No new jobs found yet. Click "Scan Now" to search.'
                : `No ${feedFilter} jobs.`}
            </div>
          )}

          {scoredJobs.length > 0 && (
            <div style={{ marginBottom: 24 }}>
              <div style={{ fontSize: 11, color: "var(--text3)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 10 }}>
                Suggested for you
              </div>
              {scoredJobs.map((job) => (
                <div key={job.id || job.title} style={{
                  border: "1px solid var(--accent)33", borderRadius: 7, padding: "10px 14px",
                  marginBottom: 6, background: "var(--bg2)", display: "flex", alignItems: "center", gap: 12,
                }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>{job.role || job.title}</div>
                    <div style={{ fontSize: 12, color: "var(--text2)" }}>{job.company || job.company_name}</div>
                  </div>
                  <div style={{
                    fontSize: 11, fontWeight: 700, fontFamily: "var(--font-mono)",
                    color: job._matchScore >= 60 ? "var(--green)" : job._matchScore >= 30 ? "var(--yellow)" : "var(--text3)",
                  }}>
                    {job._matchScore}% match
                  </div>
                  <button
                    onClick={() => onScoutAdd(job)}
                    style={{
                      background: "var(--accent)", color: "#fff", border: "none", borderRadius: 4,
                      padding: "4px 10px", fontSize: 11, fontWeight: 600, cursor: "pointer",
                      fontFamily: "var(--font-sans)",
                    }}
                  >
                    Add
                  </button>
                </div>
              ))}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '10px' }}>
            {jobs.map(job => (
              <JobCard
                key={job.id}
                job={job}
                onAdd={() => handleAdd(job)}
                onDismiss={() => handleDismiss(job)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Settings */}
      {tab === 'settings' && (
        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', gap: '24px', flexWrap: 'wrap', alignItems: 'flex-start' }}>

          {/* Companies panel */}
          <div style={{ flex: '1 1 340px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ fontSize: '13px', fontFamily: 'var(--font-mono)', color: 'var(--fg2)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              Companies ({companies.filter(c => c.active).length} active)
            </div>

            {/* Add company form */}
            <form onSubmit={handleAddCompany} style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '12px', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: '6px' }}>
              <div style={{ fontSize: '12px', color: 'var(--fg3)', fontFamily: 'var(--font-mono)' }}>Add company</div>
              <input
                placeholder="Company name"
                value={newCompany.name}
                onChange={e => setNewCompany(p => ({ ...p, name: e.target.value }))}
                style={{ ...inputStyle, width: '100%', boxSizing: 'border-box' }}
              />
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  placeholder="ATS slug (e.g. stripe)"
                  value={newCompany.slug}
                  onChange={e => setNewCompany(p => ({ ...p, slug: e.target.value.toLowerCase().replace(/\s/g, '') }))}
                  style={{ ...inputStyle, flex: 1 }}
                />
                <select
                  value={newCompany.ats_type}
                  onChange={e => setNewCompany(p => ({ ...p, ats_type: e.target.value }))}
                  style={{ ...inputStyle, background: 'var(--bg2)' }}
                >
                  <option value="greenhouse">Greenhouse</option>
                  <option value="lever">Lever</option>
                </select>
              </div>
              {companyError && <div style={{ fontSize: '12px', color: 'var(--red)', fontFamily: 'var(--font-mono)' }}>{companyError}</div>}
              <button type="submit" style={btnStyle}>Add</button>
            </form>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '400px', overflowY: 'auto' }}>
              {companies.map(c => (
                <CompanyRow
                  key={c.id}
                  company={c}
                  onToggle={(active) => handleToggleCompany(c, active)}
                  onDelete={() => handleDeleteCompany(c)}
                />
              ))}
            </div>
          </div>

          {/* Keywords panel */}
          <div style={{ flex: '1 1 280px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ fontSize: '13px', fontFamily: 'var(--font-mono)', color: 'var(--fg2)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              Keywords
            </div>
            <div style={{ fontSize: '12px', color: 'var(--fg3)', fontFamily: 'var(--font-mono)' }}>
              Jobs matching any active keyword will be surfaced in the feed.
            </div>

            {/* Add keyword form */}
            <form onSubmit={handleAddKeyword} style={{ display: 'flex', gap: '8px' }}>
              <input
                placeholder="e.g. data analyst intern"
                value={newKeyword}
                onChange={e => setNewKeyword(e.target.value)}
                style={{ ...inputStyle, flex: 1 }}
              />
              <button type="submit" style={btnStyle}>Add</button>
            </form>
            {keywordError && <div style={{ fontSize: '12px', color: 'var(--red)', fontFamily: 'var(--font-mono)' }}>{keywordError}</div>}

            {/* Active keywords */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {keywords.map(kw => (
                <div
                  key={kw.id}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '4px',
                    padding: '4px 10px',
                    borderRadius: '12px',
                    background: kw.active ? 'rgba(255,214,10,0.1)' : 'var(--bg2)',
                    border: `1px solid ${kw.active ? 'rgba(255,214,10,0.3)' : 'var(--border)'}`,
                    fontSize: '12px', fontFamily: 'var(--font-mono)',
                    color: kw.active ? 'var(--fg1)' : 'var(--fg3)',
                  }}
                >
                  <button
                    onClick={() => handleToggleKeyword(kw, !kw.active)}
                    style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'inherit', fontSize: '12px', lineHeight: 1 }}
                    title={kw.active ? 'Disable' : 'Enable'}
                  >
                    {kw.term}
                  </button>
                  <button
                    onClick={() => handleDeleteKeyword(kw)}
                    style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'var(--fg3)', fontSize: '13px', lineHeight: 1 }}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>

            {/* Personalized suggestions */}
            {suggestions.length > 0 && (
              <div style={{ marginTop: '8px' }}>
                <div style={{ fontSize: '12px', color: 'var(--fg3)', fontFamily: 'var(--font-mono)', marginBottom: '6px' }}>
                  Suggested from your tracked jobs:
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {suggestions.map(s => (
                    <button
                      key={s}
                      onClick={() => handleAddSuggestion(s)}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '12px',
                        border: '1px dashed var(--border)',
                        background: 'transparent',
                        color: 'var(--fg3)',
                        fontFamily: 'var(--font-mono)',
                        fontSize: '12px',
                        cursor: 'pointer',
                      }}
                    >
                      + {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
