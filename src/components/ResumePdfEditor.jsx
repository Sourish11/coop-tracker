import { useState } from 'react';
import BulletEditor from './resume/BulletEditor.jsx';

// Section header with collapse toggle
function SectionHeader({ title, count, expanded, onToggle }) {
  return (
    <button
      onClick={onToggle}
      style={{
        display: 'flex', alignItems: 'center', gap: 8, width: '100%',
        background: 'none', border: 'none', borderBottom: '1px solid var(--border)',
        padding: '10px 0', cursor: 'pointer', color: 'var(--text)',
        fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 13,
        textAlign: 'left', letterSpacing: '0.5px', textTransform: 'uppercase',
      }}
    >
      <span style={{ color: 'var(--text3)', fontSize: 11, width: 12 }}>{expanded ? '▼' : '▶'}</span>
      {title}
      {count != null && (
        <span style={{
          marginLeft: 'auto', fontSize: 11, background: 'var(--bg3)',
          border: '1px solid var(--border)', borderRadius: 10,
          padding: '1px 8px', color: 'var(--text3)', fontFamily: "'Space Mono', monospace",
        }}>
          {count}
        </span>
      )}
    </button>
  );
}

// Eye toggle button for hiding items from the PDF
function VisibilityToggle({ hidden, onToggle }) {
  return (
    <button
      onClick={onToggle}
      title={hidden ? 'Hidden from PDF — click to show' : 'Included in PDF — click to hide'}
      style={{
        padding: '3px 7px', borderRadius: 6, fontSize: 11, border: '1px solid var(--border)',
        background: hidden ? 'var(--bg3)' : 'var(--accent)22',
        color: hidden ? 'var(--text3)' : 'var(--accent2)',
        cursor: 'pointer', flexShrink: 0, fontFamily: "'Space Mono', monospace",
      }}
    >
      {hidden ? '✕ hidden' : '● visible'}
    </button>
  );
}

// Single expandable item card
function ItemCard({ label, sublabel, hidden, onToggleHidden, onMoveUp, onMoveDown, onRegenerate, isRegenerating, children }) {
  const [open, setOpen] = useState(false);
  const btnStyle = {
    padding: '2px 7px', borderRadius: 4, border: '1px solid var(--border)',
    background: 'var(--bg2)', color: 'var(--text3)', cursor: 'pointer', fontSize: 11, lineHeight: 1,
  };
  return (
    <div style={{
      border: `1px solid ${hidden ? 'var(--border)' : 'var(--border2)'}`,
      borderRadius: 8, overflow: 'hidden',
      opacity: hidden ? 0.45 : 1,
      transition: 'opacity 0.15s',
    }}>
      <div
        style={{
          display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px',
          background: 'var(--bg3)', cursor: 'pointer',
        }}
        onClick={() => setOpen(o => !o)}
      >
        <span style={{ color: 'var(--text3)', fontSize: 10, flexShrink: 0 }}>{open ? '▼' : '▶'}</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {label || '(untitled)'}
          </div>
          {sublabel && (
            <div style={{ fontSize: 11, color: 'var(--text3)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {sublabel}
            </div>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }} onClick={e => e.stopPropagation()}>
          {onRegenerate && (
            <button
              style={{ ...btnStyle, color: isRegenerating ? 'var(--text3)' : 'var(--accent2)' }}
              onClick={onRegenerate}
              disabled={isRegenerating}
              title="Regenerate bullets with AI"
            >
              {isRegenerating ? <span className="spinner" style={{ width: 10, height: 10, display: 'inline-block' }} /> : '↻'}
            </button>
          )}
          {onMoveUp  && <button style={btnStyle} onClick={onMoveUp}>↑</button>}
          {onMoveDown && <button style={btnStyle} onClick={onMoveDown}>↓</button>}
          <VisibilityToggle hidden={hidden} onToggle={onToggleHidden} />
        </div>
      </div>
      {open && (
        <div style={{ padding: '12px 14px', borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {children}
        </div>
      )}
    </div>
  );
}

function Field({ label, value, onChange, placeholder, multiline }) {
  const style = {
    width: '100%', background: 'var(--bg2)', border: '1px solid var(--border)',
    borderRadius: 6, padding: '7px 10px', color: 'var(--text)', fontSize: 13,
    fontFamily: "'Space Mono', monospace", boxSizing: 'border-box',
    resize: multiline ? 'vertical' : 'none',
    minHeight: multiline ? 60 : undefined,
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <label style={{ fontSize: 11, color: 'var(--text3)', fontFamily: "'Space Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.4px' }}>{label}</label>
      {multiline
        ? <textarea style={style} value={value || ''} onChange={e => onChange(e.target.value)} placeholder={placeholder} rows={3} />
        : <input style={style} value={value || ''} onChange={e => onChange(e.target.value)} placeholder={placeholder} />
      }
    </div>
  );
}

function TwoCol({ children }) {
  return <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>{children}</div>;
}

// ─── Section editors ───────────────────────────────────────────────────────

function ProfileEditor({ profile, onChange }) {
  const set = (key, val) => onChange({ ...profile, [key]: val });
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <TwoCol>
        <Field label="Name" value={profile.name} onChange={v => set('name', v)} placeholder="Jane Smith" />
        <Field label="Email" value={profile.email} onChange={v => set('email', v)} placeholder="jane@example.com" />
      </TwoCol>
      <TwoCol>
        <Field label="Phone" value={profile.phone} onChange={v => set('phone', v)} placeholder="647-555-0123" />
        <Field label="Location" value={profile.location} onChange={v => set('location', v)} placeholder="Toronto, ON" />
      </TwoCol>
      <TwoCol>
        <Field label="LinkedIn URL" value={profile.linkedin} onChange={v => set('linkedin', v)} placeholder="https://linkedin.com/in/..." />
        <Field label="GitHub URL" value={profile.github} onChange={v => set('github', v)} placeholder="https://github.com/..." />
      </TwoCol>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, opacity: profile._hideSummary ? 0.45 : 1, transition: 'opacity 0.15s' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <label style={{ fontSize: 11, color: 'var(--text3)', fontFamily: "'Space Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.4px' }}>Summary</label>
          <VisibilityToggle hidden={!!profile._hideSummary} onToggle={() => set('_hideSummary', !profile._hideSummary)} />
        </div>
        <textarea
          style={{
            width: '100%', background: 'var(--bg2)', border: '1px solid var(--border)',
            borderRadius: 6, padding: '7px 10px', color: 'var(--text)', fontSize: 13,
            fontFamily: "'Space Mono', monospace", boxSizing: 'border-box', resize: 'vertical', minHeight: 60,
          }}
          value={profile.summary || ''}
          onChange={e => set('summary', e.target.value)}
          placeholder="Brief professional summary…"
          rows={3}
        />
      </div>
    </div>
  );
}

function EducationEditor({ items, onChange }) {
  const update = (i, patch) => {
    const next = items.map((x, idx) => idx === i ? { ...x, ...patch } : x);
    onChange(next);
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {items.map((e, i) => (
        <ItemCard
          key={e.id}
          label={e.institution || '(institution)'}
          sublabel={[e.degree, e.field].filter(Boolean).join(' in ') || e.location}
          hidden={!!e._hidden}
          onToggleHidden={() => update(i, { _hidden: !e._hidden })}
        >
          <TwoCol>
            <Field label="Institution" value={e.institution} onChange={v => update(i, { institution: v })} placeholder="University of Waterloo" />
            <Field label="Location" value={e.location} onChange={v => update(i, { location: v })} placeholder="Waterloo, ON" />
          </TwoCol>
          <TwoCol>
            <Field label="Degree" value={e.degree} onChange={v => update(i, { degree: v })} placeholder="Bachelor of Computer Science" />
            <Field label="Field" value={e.field} onChange={v => update(i, { field: v })} placeholder="Honours Co-op" />
          </TwoCol>
          <TwoCol>
            <Field label="Start Date" value={e.startDate} onChange={v => update(i, { startDate: v })} placeholder="Sep 2022" />
            <Field label="End Date" value={e.endDate} onChange={v => update(i, { endDate: v })} placeholder="Apr 2027" />
          </TwoCol>
          <Field label="GPA (optional)" value={e.gpa} onChange={v => update(i, { gpa: v })} placeholder="3.9/4.0" />
        </ItemCard>
      ))}
    </div>
  );
}

function move(items, i, dir) {
  const j = i + dir;
  if (j < 0 || j >= items.length) return items;
  const next = [...items];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

function ExperienceEditor({ items, onChange, onRegenerateItem, regeneratingItemId }) {
  const update = (i, patch) => {
    const next = items.map((x, idx) => idx === i ? { ...x, ...patch } : x);
    onChange(next);
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {items.map((x, i) => {
        const dates = [x.startDate, x.isCurrent ? 'Present' : x.endDate].filter(Boolean).join(' – ');
        return (
          <ItemCard
            key={x.id}
            label={`${x.role || '(role)'} @ ${x.company || '(company)'}`}
            sublabel={dates}
            hidden={!!x._hidden}
            onToggleHidden={() => update(i, { _hidden: !x._hidden })}
            onMoveUp={i > 0 ? () => onChange(move(items, i, -1)) : undefined}
            onMoveDown={i < items.length - 1 ? () => onChange(move(items, i, 1)) : undefined}
            onRegenerate={onRegenerateItem ? () => onRegenerateItem('experience', x.id) : undefined}
            isRegenerating={regeneratingItemId === x.id}
          >
            <TwoCol>
              <Field label="Role / Title" value={x.role} onChange={v => update(i, { role: v })} placeholder="Software Engineer Intern" />
              <Field label="Company" value={x.company} onChange={v => update(i, { company: v })} placeholder="Acme Corp" />
            </TwoCol>
            <TwoCol>
              <Field label="Start Date" value={x.startDate} onChange={v => update(i, { startDate: v })} placeholder="Jan 2024" />
              <Field label="End Date" value={x.endDate} onChange={v => update(i, { endDate: v })} placeholder="Apr 2024" />
            </TwoCol>
            <Field label="Location" value={x.location} onChange={v => update(i, { location: v })} placeholder="Toronto, ON (Remote)" />
            <div>
              <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 6, fontFamily: "'Space Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.4px' }}>Bullets</div>
              <BulletEditor
                value={x.bullets}
                onChange={bullets => update(i, { bullets })}
                placeholder="Describe an accomplishment with impact…"
              />
            </div>
          </ItemCard>
        );
      })}
    </div>
  );
}

function ProjectEditor({ items, onChange, onRegenerateItem, regeneratingItemId }) {
  const update = (i, patch) => {
    const next = items.map((x, idx) => idx === i ? { ...x, ...patch } : x);
    onChange(next);
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {items.map((p, i) => (
        <ItemCard
          key={p.id}
          label={p.name || '(project)'}
          sublabel={(p.technologies || []).join(', ')}
          hidden={!!p._hidden}
          onToggleHidden={() => update(i, { _hidden: !p._hidden })}
          onMoveUp={i > 0 ? () => onChange(move(items, i, -1)) : undefined}
          onMoveDown={i < items.length - 1 ? () => onChange(move(items, i, 1)) : undefined}
          onRegenerate={onRegenerateItem ? () => onRegenerateItem('projects', p.id) : undefined}
          isRegenerating={regeneratingItemId === p.id}
        >
          <Field label="Project Name" value={p.name} onChange={v => update(i, { name: v })} placeholder="CoopHunt" />
          <Field
            label="Technologies (comma-separated)"
            value={(p.technologies || []).join(', ')}
            onChange={v => update(i, { technologies: v.split(',').map(t => t.trim()).filter(Boolean) })}
            placeholder="React, Node.js, PostgreSQL"
          />
          <div>
            <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 6, fontFamily: "'Space Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.4px' }}>Bullets</div>
            <BulletEditor
              value={p.bullets}
              onChange={bullets => update(i, { bullets })}
              placeholder="Describe a feature or achievement…"
            />
          </div>
        </ItemCard>
      ))}
    </div>
  );
}

function AchievementsEditor({ items, onChange }) {
  const update = (i, patch) => {
    const next = items.map((x, idx) => idx === i ? { ...x, ...patch } : x);
    onChange(next);
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {items.map((a, i) => (
        <ItemCard
          key={a.id}
          label={a.title || '(achievement)'}
          sublabel={[a.issuer, a.date].filter(Boolean).join(' — ')}
          hidden={!!a._hidden}
          onToggleHidden={() => update(i, { _hidden: !a._hidden })}
          onMoveUp={i > 0 ? () => onChange(move(items, i, -1)) : undefined}
          onMoveDown={i < items.length - 1 ? () => onChange(move(items, i, 1)) : undefined}
        >
          <Field label="Title" value={a.title} onChange={v => update(i, { title: v })} placeholder="Dean's List" />
          <TwoCol>
            <Field label="Issuer" value={a.issuer} onChange={v => update(i, { issuer: v })} placeholder="University of Waterloo" />
            <Field label="Date" value={a.date} onChange={v => update(i, { date: v })} placeholder="Apr 2024" />
          </TwoCol>
          <Field label="Description (optional)" value={a.description} onChange={v => update(i, { description: v })} placeholder="Brief description…" multiline />
        </ItemCard>
      ))}
    </div>
  );
}

function SkillsEditor({ skills, onChange }) {
  const sk = skills || {};
  const set = (key, val) => onChange({ ...sk, [key]: val.split(',').map(s => s.trim()).filter(Boolean) });
  const display = (arr) => (arr || []).join(', ');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <Field label="Languages" value={display(sk.languages)} onChange={v => set('languages', v)} placeholder="Python, JavaScript, TypeScript, Go" />
      <Field label="Frameworks & Libraries" value={display(sk.frameworks)} onChange={v => set('frameworks', v)} placeholder="React, FastAPI, PyTorch" />
      <Field label="Tools & Platforms" value={display(sk.tools)} onChange={v => set('tools', v)} placeholder="Docker, Git, AWS, PostgreSQL" />
      <Field label="Other Technical" value={display(sk.technical)} onChange={v => set('technical', v)} placeholder="System design, REST APIs, CI/CD" />
    </div>
  );
}

// ─── Main export ───────────────────────────────────────────────────────────

export default function ResumePdfEditor({ jobResume, onChange, onRegenerateItem, regeneratingItemId }) {
  const [sections, setSections] = useState({
    profile: true,
    education: true,
    experience: true,
    projects: true,
    achievements: true,
    skills: true,
    availability: true,
  });

  const toggle = (key) => setSections(s => ({ ...s, [key]: !s[key] }));

  const set = (key, val) => onChange({ ...jobResume, [key]: val });

  const visibleCount = (arr) => (arr || []).filter(x => !x._hidden).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>

      {/* Profile */}
      <SectionHeader title="Header" expanded={sections.profile} onToggle={() => toggle('profile')} />
      {sections.profile && (
        <div style={{ padding: '12px 2px 16px' }}>
          <ProfileEditor
            profile={jobResume.profile || {}}
            onChange={p => set('profile', p)}
          />
        </div>
      )}

      {/* Education */}
      <SectionHeader
        title="Education"
        count={`${visibleCount(jobResume.education)}/${(jobResume.education || []).length}`}
        expanded={sections.education}
        onToggle={() => toggle('education')}
      />
      {sections.education && (
        <div style={{ padding: '12px 2px 16px' }}>
          <EducationEditor
            items={jobResume.education || []}
            onChange={items => set('education', items)}
          />
        </div>
      )}

      {/* Experience */}
      <SectionHeader
        title="Experience"
        count={`${visibleCount(jobResume.experience)}/${(jobResume.experience || []).length}`}
        expanded={sections.experience}
        onToggle={() => toggle('experience')}
      />
      {sections.experience && (
        <div style={{ padding: '12px 2px 16px' }}>
          <ExperienceEditor
            items={jobResume.experience || []}
            onChange={items => set('experience', items)}
            onRegenerateItem={onRegenerateItem}
            regeneratingItemId={regeneratingItemId}
          />
        </div>
      )}

      {/* Projects */}
      <SectionHeader
        title="Projects"
        count={`${visibleCount(jobResume.projects)}/${(jobResume.projects || []).length}`}
        expanded={sections.projects}
        onToggle={() => toggle('projects')}
      />
      {sections.projects && (
        <div style={{ padding: '12px 2px 16px' }}>
          <ProjectEditor
            items={jobResume.projects || []}
            onChange={items => set('projects', items)}
            onRegenerateItem={onRegenerateItem}
            regeneratingItemId={regeneratingItemId}
          />
        </div>
      )}

      {/* Achievements */}
      <SectionHeader
        title="Achievements"
        count={`${visibleCount(jobResume.achievements)}/${(jobResume.achievements || []).length}`}
        expanded={sections.achievements}
        onToggle={() => toggle('achievements')}
      />
      {sections.achievements && (
        <div style={{ padding: '12px 2px 16px' }}>
          <AchievementsEditor
            items={jobResume.achievements || []}
            onChange={items => set('achievements', items)}
          />
        </div>
      )}

      {/* Skills */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ flex: 1 }}>
          <SectionHeader title="Technical Skills" expanded={sections.skills} onToggle={() => toggle('skills')} />
        </div>
        <VisibilityToggle
          hidden={!!(jobResume.skills?._hidden)}
          onToggle={() => set('skills', { ...(jobResume.skills || {}), _hidden: !(jobResume.skills?._hidden) })}
        />
      </div>
      {sections.skills && (
        <div style={{ padding: '12px 2px 16px', opacity: jobResume.skills?._hidden ? 0.45 : 1, transition: 'opacity 0.15s' }}>
          <SkillsEditor
            skills={jobResume.skills}
            onChange={sk => set('skills', sk)}
          />
        </div>
      )}

      {/* Availability */}
      <SectionHeader title="Availability" expanded={sections.availability} onToggle={() => toggle('availability')} />
      {sections.availability && (
        <div style={{ padding: '12px 2px 16px' }}>
          <Field
            label="Availability Text"
            value={jobResume.availability || ''}
            onChange={v => set('availability', v)}
            placeholder="Spring 2026"
          />
        </div>
      )}
    </div>
  );
}
