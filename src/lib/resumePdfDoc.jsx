import React from 'react';
import { Document, Page, Text, View, StyleSheet, Font, Link } from '@react-pdf/renderer';

// ─── Font registration ─────────────────────────────────────────────────────

// Built-in PDF fonts — always available, no download
Font.register({
  family: 'Helvetica',
  fonts: [
    { src: 'Helvetica' },
    { src: 'Helvetica-Bold',        fontWeight: 700 },
    { src: 'Helvetica-Oblique',     fontStyle: 'italic' },
    { src: 'Helvetica-BoldOblique', fontWeight: 700, fontStyle: 'italic' },
  ],
});
Font.register({
  family: 'Times New Roman',
  fonts: [
    { src: 'Times-Roman' },
    { src: 'Times-Bold',       fontWeight: 700 },
    { src: 'Times-Italic',     fontStyle: 'italic' },
    { src: 'Times-BoldItalic', fontWeight: 700, fontStyle: 'italic' },
  ],
});

// Web fonts via fontsource v4 WOFF (not WOFF2 — fontkit handles WOFF more reliably)
const CDN4 = 'https://cdn.jsdelivr.net/npm/@fontsource';
const WEB_FONTS = [
  { family: 'Roboto',            slug: 'roboto',            v: 4 },
  { family: 'Open Sans',         slug: 'open-sans',         v: 4 },
  { family: 'Lato',              slug: 'lato',              v: 4 },
  { family: 'Raleway',           slug: 'raleway',           v: 4 },
  { family: 'Merriweather',      slug: 'merriweather',      v: 4 },
  { family: 'Playfair Display',  slug: 'playfair-display',  v: 4 },
  { family: 'EB Garamond',       slug: 'eb-garamond',       v: 4 },
  { family: 'Libre Baskerville', slug: 'libre-baskerville', v: 4 },
];

WEB_FONTS.forEach(({ family, slug, v }) => {
  const base = `${CDN4}/${slug}@${v}/files/${slug}-latin`;
  Font.register({
    family,
    fonts: [
      { src: `${base}-400-normal.woff`, fontWeight: 400 },
      { src: `${base}-700-normal.woff`, fontWeight: 700 },
      { src: `${base}-400-italic.woff`, fontWeight: 400, fontStyle: 'italic' },
    ],
  });
});

// FontAwesome 6 — TTF (most reliable format with fontkit)
const FA_CDN = 'https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6/webfonts';
Font.register({ family: 'FA-Solid',  src: `${FA_CDN}/fa-solid-900.ttf` });
Font.register({ family: 'FA-Brands', src: `${FA_CDN}/fa-brands-400.ttf` });

// FA Unicode codepoints (explicit escapes — not raw glyphs)
const FA = {
  phone:    { char: '', font: 'FA-Solid' },
  envelope: { char: '', font: 'FA-Solid' },
  linkedin: { char: '', font: 'FA-Brands' },
  github:   { char: '', font: 'FA-Brands' },
  link:     { char: '', font: 'FA-Solid' },
};

// ─── Public constants ──────────────────────────────────────────────────────

export const FONT_OPTIONS = [
  { value: 'Helvetica',         label: 'Helvetica',         type: 'sans-serif', builtin: true },
  { value: 'Times New Roman',   label: 'Times New Roman',   type: 'serif',      builtin: true },
  { value: 'Roboto',            label: 'Roboto',            type: 'sans-serif' },
  { value: 'Open Sans',         label: 'Open Sans',         type: 'sans-serif' },
  { value: 'Lato',              label: 'Lato',              type: 'sans-serif' },
  { value: 'Raleway',           label: 'Raleway',           type: 'sans-serif' },
  { value: 'Merriweather',      label: 'Merriweather',      type: 'serif' },
  { value: 'Playfair Display',  label: 'Playfair Display',  type: 'serif' },
  { value: 'EB Garamond',       label: 'EB Garamond',       type: 'serif' },
  { value: 'Libre Baskerville', label: 'Libre Baskerville', type: 'serif' },
];

export const DEFAULT_FONT_OPTIONS = {
  fontFamily:        'Times New Roman',
  nameFontFamily:    null,   // null → inherit global
  sectionFontFamily: null,
  subheadFontFamily: null,
  bodyFontFamily:    null,

  namePt:    16,
  sectionPt: 10,
  subheadPt: 9.5,
  bodyPt:    9.5,

  lineHeight:       1.15,
  nameGap:          9,    // space between name and contact row
  sectionGap:       6,    // space above each section
  itemGap:          3,    // space between items within a section
  bulletGap:        0.5,  // space between bullet lines
  sectionRuleWidth: 0.85, // thickness of the horizontal rule under section headers

  margins: 'compact',
};

// ─── Margin presets ────────────────────────────────────────────────────────

const MARGINS = {
  compact: { top: 24, bottom: 24, sides: 30 },
  normal:  { top: 36, bottom: 36, sides: 44 },
  wide:    { top: 48, bottom: 48, sides: 58 },
};

// ─── Dynamic styles (fresh object each call, no caching issue) ─────────────

function makeStyles(opts) {
  const {
    fontFamily,
    nameFontFamily, sectionFontFamily, subheadFontFamily, bodyFontFamily,
    namePt, sectionPt, subheadPt, bodyPt,
    lineHeight, nameGap, sectionGap, itemGap, bulletGap, sectionRuleWidth,
    margins,
  } = { ...DEFAULT_FONT_OPTIONS, ...opts };

  const m  = MARGINS[margins] || MARGINS.normal;
  const rf = (f) => f || fontFamily;

  return StyleSheet.create({
    page: {
      fontFamily, fontSize: bodyPt, color: '#111111',
      paddingTop: m.top, paddingBottom: m.bottom, paddingHorizontal: m.sides,
      lineHeight,
    },
    // Header
    header:      { textAlign: 'center', marginBottom: 0 },
    name:        { fontFamily: rf(nameFontFamily), fontSize: namePt, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, marginBottom: nameGap },
    contactRow:  { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', alignItems: 'center' },
    contactItem: { flexDirection: 'row', alignItems: 'center' },
    contactIcon: { fontSize: bodyPt - 0.5 },
    contactGap:  { width: 3 },
    contactText: { fontFamily: rf(bodyFontFamily), fontSize: bodyPt, color: '#111111' },
    contactLink: { fontFamily: rf(bodyFontFamily), fontSize: bodyPt, color: '#111111', textDecoration: 'none' },
    contactSep:  { fontFamily: rf(bodyFontFamily), fontSize: bodyPt, color: '#999999', marginHorizontal: 5 },
    // Summary
    summarySection: { marginTop: 5, marginBottom: 0, paddingTop: 5, paddingBottom: 6, borderTopWidth: 0.5, borderTopColor: '#bbbbbb', borderBottomWidth: 0.5, borderBottomColor: '#bbbbbb' },
    summaryText: { fontFamily: rf(bodyFontFamily), fontSize: bodyPt, color: '#222222', lineHeight: lineHeight + 0.1 },
    // Section title — border on View so it reliably updates when font changes
    section:          { marginTop: sectionGap },
    sectionLine:      { borderBottomWidth: sectionRuleWidth, borderBottomColor: '#111111', marginBottom: 5 },
    sectionTitleText: { fontFamily: rf(sectionFontFamily), fontSize: sectionPt, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1.2, paddingBottom: 2 },
    // Items
    itemBlock:     { marginBottom: itemGap },
    subheadRow:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
    subheadTitle:  { fontFamily: rf(subheadFontFamily), fontSize: subheadPt, fontWeight: 700, flex: 1 },
    subheadRight:  { fontFamily: rf(bodyFontFamily), fontSize: bodyPt, color: '#333333', flexShrink: 0, paddingLeft: 6 },
    subheadSubRow: { flexDirection: 'row', justifyContent: 'space-between' },
    subheadSub:    { fontFamily: rf(bodyFontFamily), fontSize: bodyPt, fontStyle: 'italic', color: '#444444', marginBottom: 2 },
    // Bullets
    bulletRow:  { flexDirection: 'row', marginTop: bulletGap, flexWrap: 'nowrap', paddingLeft: 10 },
    bulletDot:  { fontFamily: rf(bodyFontFamily), width: 12, fontSize: bodyPt, color: '#111111', flexShrink: 0 },
    bulletText: { fontFamily: rf(bodyFontFamily), flex: 1, fontSize: bodyPt },
    // Project links
    projectLinkRow: { flexDirection: 'row', gap: 8, flexShrink: 0, paddingLeft: 6, alignItems: 'center' },
    projectLink:    { fontFamily: rf(bodyFontFamily), fontSize: bodyPt - 0.5, color: '#333333', textDecoration: 'none' },
    projectLinkSep: { fontFamily: rf(bodyFontFamily), fontSize: bodyPt - 0.5, color: '#aaaaaa' },
    // Achievements
    achieveBlock: { marginBottom: itemGap },
    achieveRow:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
    achieveTitle: { fontFamily: rf(subheadFontFamily), fontSize: subheadPt, fontWeight: 700 },
    achieveRight: { fontFamily: rf(bodyFontFamily), fontSize: bodyPt, color: '#333333' },
    achieveDesc:  { fontFamily: rf(bodyFontFamily), fontSize: bodyPt, color: '#444444', marginTop: 1 },
    // Skills — 2-column bullet layout
    skillRow:         { flexDirection: 'row', marginTop: bulletGap + 1 },
    skillLabel:       { fontFamily: rf(bodyFontFamily), fontWeight: 700, fontSize: bodyPt, minWidth: 90, marginRight: 4 },
    skillValue:       { fontFamily: rf(bodyFontFamily), flex: 1, fontSize: bodyPt },
    skillsGrid:       { flexDirection: 'row', gap: 12 },
    skillsCol:        { flex: 1 },
    skillBulletRow:   { flexDirection: 'row', marginTop: bulletGap, flexWrap: 'nowrap' },
    skillInlineLabel: { fontFamily: rf(bodyFontFamily), fontWeight: 700, fontSize: bodyPt },
    // Availability footer
    availabilitySection: { marginTop: sectionGap, paddingTop: 8, borderTopWidth: sectionRuleWidth, borderTopColor: '#111111' },
    availabilityText:    { fontFamily: rf(sectionFontFamily), fontSize: sectionPt, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1.2, textAlign: 'center' },
  });
}

// ─── Helpers ───────────────────────────────────────────────────────────────

// Expand multi-line "category header + sub-items" bullets into flat bullet strings.
// Strips lines that are short category headers (e.g. "Technical Impact:", "AI/ML Focus").
function expandBullets(bullets) {
  const result = [];
  for (const b of bullets) {
    if (!b?.trim()) continue;
    if (!b.includes('\n')) {
      result.push(b);
      continue;
    }
    for (const line of b.split('\n')) {
      const isSubItem = /^\s*[-•*]\s+/.test(line);
      const stripped = line.replace(/^\s*[-•*]\s*/, '').trim();
      if (!stripped) continue;
      // Skip category header lines: not a sub-item, short, no period
      if (!isSubItem && stripped.length < 50 && !stripped.includes('.')) continue;
      result.push(stripped);
    }
  }
  return result;
}

function SectionTitle({ label, s }) {
  return (
    <View style={s.sectionLine}>
      <Text style={s.sectionTitleText}>{label}</Text>
    </View>
  );
}

function Bullet({ text, s }) {
  if (!text?.trim()) return null;
  return (
    <View style={s.bulletRow} wrap={false}>
      <Text style={s.bulletDot}>•</Text>
      <Text style={s.bulletText}>{text.replace(/^\s*[-•*]\s+/, '')}</Text>
    </View>
  );
}

// ─── Header ───────────────────────────────────────────────────────────────

function Header({ profile: p = {}, s }) {
  const contacts = [
    p.location  && { icon: null,       text: p.location,  href: null },
    p.phone     && { icon: 'phone',    text: p.phone,     href: null },
    p.email     && { icon: 'envelope', text: p.email,     href: `mailto:${p.email}` },
    p.linkedin  && { icon: 'linkedin', text: p.linkedin.replace(/^https?:\/\/(www\.)?linkedin\.com\//i, 'linkedin.com/'), href: p.linkedin },
    p.github    && { icon: 'github',   text: p.github.replace(/^https?:\/\/(www\.)?github\.com\//i, 'github.com/'),   href: p.github },
    p.portfolio && { icon: 'link',     text: p.portfolio, href: p.portfolio },
  ].filter(Boolean);

  return (
    <View style={s.header}>
      <Text style={s.name}>{p.name || 'Your Name'}</Text>
      <View style={s.contactRow}>
        {contacts.map((c, i) => {
          const fa = FA[c.icon];
          return (
            <React.Fragment key={i}>
              {i > 0 && <Text style={s.contactSep}>|</Text>}
              <View style={s.contactItem}>
                {fa && (
                  <Text style={{ ...s.contactIcon, fontFamily: fa.font }}>
                    {fa.char}
                  </Text>
                )}
                <Text style={s.contactGap}> </Text>
                {c.href
                  ? <Link src={c.href} style={s.contactLink}>{c.text}</Link>
                  : <Text style={s.contactText}>{c.text}</Text>}
              </View>
            </React.Fragment>
          );
        })}
      </View>
    </View>
  );
}

// ─── Summary ──────────────────────────────────────────────────────────────

function SummarySection({ profile, s }) {
  if (profile?._hideSummary) return null;
  const summary = profile?.summary;
  if (!summary?.trim()) return null;
  return (
    <View style={s.summarySection}>
      <Text style={s.summaryText}>{summary.trim()}</Text>
    </View>
  );
}

// ─── Sections ─────────────────────────────────────────────────────────────

function EducationSection({ items = [], s }) {
  const visible = items.filter(e => !e._hidden);
  if (!visible.length) return null;
  return (
    <View style={s.section}>
      <SectionTitle label="Education" s={s} />
      {visible.map((e, i) => {
        const degree = [e.degree, e.field].filter(Boolean).join(' in ');
        const dates  = [e.startDate, e.isCurrent ? 'Present' : e.endDate].filter(Boolean).join(' – ');
        return (
          <View key={e.id || i} style={s.itemBlock}>
            <View style={s.subheadRow}>
              <Text style={s.subheadTitle}>{e.institution || 'Institution'}</Text>
              <Text style={s.subheadRight}>{e.location || ''}</Text>
            </View>
            <View style={s.subheadSubRow}>
              <Text style={s.subheadSub}>
                {[
                  degree || 'Degree',
                  e.gpa && `GPA: ${e.gpa}`,
                  e.honors,
                  e.courses?.length > 0 && `Relevant: ${e.courses.join(', ')}`,
                ].filter(Boolean).join('  ·  ')}
              </Text>
              <Text style={s.subheadSub}>{dates}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

function ExperienceSection({ items = [], s }) {
  const visible = items.filter(e => !e._hidden);
  if (!visible.length) return null;
  return (
    <View style={s.section}>
      <SectionTitle label="Experience" s={s} />
      {visible.map((x, i) => {
        const dates   = [x.startDate, x.isCurrent ? 'Present' : x.endDate].filter(Boolean).join(' – ');
        const bullets = expandBullets(x.bullets || []);
        return (
          <View key={x.id || i} style={s.itemBlock}>
            <View style={s.subheadRow}>
              <Text style={s.subheadTitle}>{x.role || 'Role'}</Text>
              <Text style={s.subheadRight}>{dates}</Text>
            </View>
            <Text style={s.subheadSub}>{[x.company, x.location].filter(Boolean).join(', ')}</Text>
            {bullets.map((b, j) => <Bullet key={j} text={b} s={s} />)}
          </View>
        );
      })}
    </View>
  );
}

function ProjectsSection({ items = [], s }) {
  const visible = items.filter(p => !p._hidden);
  if (!visible.length) return null;
  return (
    <View style={s.section}>
      <SectionTitle label="Projects" s={s} />
      {visible.map((p, i) => {
        const techs   = (p.technologies || []).join(', ');
        const bullets = expandBullets(p.bullets || []);
        const githubShort = p.githubUrl?.replace(/^https?:\/\/(www\.)?/i, '');
        const urlShort    = p.url?.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
        return (
          <View key={p.id || i} style={s.itemBlock} wrap={false}>
            <View style={s.subheadRow}>
              <Text style={s.subheadTitle}>
                {p.name || 'Project'}
                {techs ? <Text style={{ fontWeight: 400, fontStyle: 'italic', color: '#666666' }}>{`  ·  ${techs}`}</Text> : ''}
              </Text>
              <View style={s.projectLinkRow}>
                {githubShort && <Link src={p.githubUrl} style={s.projectLink}>{githubShort}</Link>}
                {githubShort && urlShort && <Text style={s.projectLinkSep}>·</Text>}
                {urlShort && <Link src={p.url} style={s.projectLink}>{urlShort}</Link>}
              </View>
            </View>
            {bullets.map((b, j) => <Bullet key={j} text={b} s={s} />)}
          </View>
        );
      })}
    </View>
  );
}

function AchievementsSection({ items = [], s }) {
  const visible = items.filter(a => !a._hidden);
  if (!visible.length) return null;
  return (
    <View style={s.section}>
      <SectionTitle label="Achievements" s={s} />
      {visible.map((a, i) => {
        const shortDesc = a.description?.trim().length > 0 ? a.description.trim() : null;
        return (
          <View key={a.id || i} style={s.achieveBlock} wrap={false}>
            <View style={s.achieveRow}>
              <Text style={s.achieveTitle}>{a.title || 'Achievement'}</Text>
              <Text style={s.achieveRight}>{[a.issuer, a.date].filter(Boolean).join(' — ')}</Text>
            </View>
            {shortDesc && <Text style={s.achieveDesc}>{shortDesc}</Text>}
          </View>
        );
      })}
    </View>
  );
}

function SkillsSection({ skills, s }) {
  const sk = skills || {};
  if (sk._hidden) return null;
  const rows = [
    sk.languages?.length  && { label: 'Languages:',  value: sk.languages.join(', ') },
    sk.frameworks?.length && { label: 'Frameworks:', value: sk.frameworks.join(', ') },
    sk.tools?.length      && { label: 'Tools:',      value: sk.tools.join(', ') },
    sk.technical?.length  && { label: 'Technical:',  value: sk.technical.join(', ') },
  ].filter(Boolean);
  if (!rows.length) return null;

  const half = Math.ceil(rows.length / 2);
  const leftRows  = rows.slice(0, half);
  const rightRows = rows.slice(half);

  const renderRow = (r, i) => (
    <View key={i} style={s.skillBulletRow} wrap={false}>
      <Text style={s.bulletDot}>•</Text>
      <Text style={s.skillValue}>
        <Text style={s.skillInlineLabel}>{r.label}</Text>
        {' '}{r.value}
      </Text>
    </View>
  );

  return (
    <View style={s.section}>
      <SectionTitle label="Skills" s={s} />
      <View style={s.skillsGrid}>
        <View style={s.skillsCol}>{leftRows.map(renderRow)}</View>
        {rightRows.length > 0 && <View style={s.skillsCol}>{rightRows.map(renderRow)}</View>}
      </View>
    </View>
  );
}

function AvailabilitySection({ availability, s }) {
  if (!availability?.trim()) return null;
  return (
    <View style={s.availabilitySection}>
      <Text style={s.availabilityText}>Availability: {availability.trim()}</Text>
    </View>
  );
}

// ─── Main document ─────────────────────────────────────────────────────────

const DEFAULT_SECTION_ORDER = ["education", "experience", "projects", "achievements", "skills", "availability"];

export function ResumeDocument({ jobResume, fontOptions = DEFAULT_FONT_OPTIONS }) {
  const s = makeStyles(fontOptions);
  const order = (jobResume?.sectionOrder || DEFAULT_SECTION_ORDER).filter(k => k !== "profile");
  return (
    <Document>
      <Page size="LETTER" style={s.page}>
        <Header         profile={jobResume?.profile} s={s} />
        <SummarySection profile={jobResume?.profile} s={s} />
        {order.map(key => {
          if (key === "education")    return <EducationSection    key={key} items={jobResume?.education}    s={s} />;
          if (key === "experience")   return <ExperienceSection   key={key} items={jobResume?.experience}   s={s} />;
          if (key === "projects")     return <ProjectsSection     key={key} items={jobResume?.projects}     s={s} />;
          if (key === "achievements") return <AchievementsSection key={key} items={jobResume?.achievements} s={s} />;
          if (key === "skills")        return <SkillsSection        key={key} skills={jobResume?.skills}           s={s} />;
          if (key === "availability")  return <AvailabilitySection  key={key} availability={jobResume?.availability} s={s} />;
          return null;
        })}
      </Page>
    </Document>
  );
}
