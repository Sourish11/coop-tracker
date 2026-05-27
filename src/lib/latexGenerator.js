// Converts a jobResume object (same shape as resumeData) into a Harshibar-style .tex document.
// Items with _hidden:true are excluded from output.

function escLtx(str) {
  if (!str) return '';
  return String(str)
    .replace(/\\/g, '\\textbackslash{}')
    .replace(/&/g, '\\&')
    .replace(/%/g, '\\%')
    .replace(/\$/g, '\\$')
    .replace(/#/g, '\\#')
    .replace(/_/g, '\\_')
    .replace(/\{/g, '\\{')
    .replace(/\}/g, '\\}')
    .replace(/~/g, '\\textasciitilde{}')
    .replace(/\^/g, '\\textasciicircum{}');
}

// Converts a bullet string to LaTeX-safe text, handling inline markdown.
// Tokenizes on **bold**, *italic*, _italic_, `code` spans so that each segment
// is escaped independently — LaTeX commands are never passed through escLtx.
function processBullet(raw) {
  const s = String(raw).replace(/^\s*[-•*]\s+/, ''); // strip leading list marker
  const tokens = s.split(/(\*\*[^*]+\*\*|\*[^*]+\*|_[^_]+_|`[^`]+`)/g);
  return tokens.map((tok) => {
    if (/^\*\*(.+)\*\*$/.test(tok)) return `\\textbf{${escLtx(tok.slice(2, -2))}}`;
    if (/^\*(.+)\*$/.test(tok))     return `\\textit{${escLtx(tok.slice(1, -1))}}`;
    if (/^_(.+)_$/.test(tok))       return `\\textit{${escLtx(tok.slice(1, -1))}}`;
    if (/^`(.+)`$/.test(tok))       return `\\texttt{${escLtx(tok.slice(1, -1))}}`;
    return escLtx(tok);
  }).join('');
}

// Maps UI font key → LaTeX NFSS family id.
const FAMILY_IDS = {
  default:   'cmr',
  cmr:       'cmr',
  lmodern:   'lmr',
  mathptmx:  'ptm',
  palatino:  'ppl',
  charter:   'bch',
  helvet:    'phv',
  bookman:   'pbk',
  beraserif: 'fve',
};

// Package needed to make each family available for \fontfamily switching.
const FONT_PACKAGE_MAP = {
  lmodern:   '\\usepackage{lmodern}',
  mathptmx:  '\\usepackage{mathptmx}',
  palatino:  '\\usepackage{palatino}',
  charter:   '\\usepackage{charter}',
  helvet:    '\\usepackage{helvet}',
  bookman:   '\\usepackage{bookman}',
  beraserif: '\\usepackage{beraserif}',
};

// Returns \fontsize{n}{leading}\selectfont{} — trailing {} terminates the control
// sequence so it never merges with an adjacent letter.
function fontSizeCmd(pt) {
  const n = parseFloat(pt);
  return `\\fontsize{${n}}{${(n * 1.2).toFixed(1)}}\\selectfont{}`;
}

// Returns \fontfamily{id}\selectfont{} for explicit overrides, empty string for 'default'.
function fontFamilyCmd(family) {
  if (!family || family === 'default') return '';
  const id = FAMILY_IDS[family];
  if (!id) return '';
  return `\\fontfamily{${id}}\\selectfont{}`;
}

function buildPreamble({
  bodyFont       = 'default',
  nameOpts       = { fontSize: '24pt',  fontFamily: 'default' },
  sectionOpts    = { fontSize: '13pt',  fontFamily: 'default' },
  subheadingOpts = { fontSize: '11pt',  fontFamily: 'default' },
  bodyOpts       = { fontSize: '10pt',  fontFamily: 'default' },
} = {}) {
  const docClassSize = parseFloat(bodyOpts.fontSize) >= 12 ? '12pt'
                     : parseFloat(bodyOpts.fontSize) >= 11 ? '11pt'
                     : '10pt';

  // Collect every unique psnfss family referenced anywhere (body + all category overrides).
  // Each package must be loaded so \fontfamily{id}\selectfont{} works in OT1 encoding.
  const allFamilies = new Set(
    [bodyFont, nameOpts.fontFamily, sectionOpts.fontFamily,
     subheadingOpts.fontFamily, bodyOpts.fontFamily]
      .filter(f => f && f !== 'default' && f !== 'cmr')
  );
  const fontPkgLines = [...allFamilies]
    .map(f => FONT_PACKAGE_MAP[f])
    .filter(Boolean)
    .join('\n');

  // After loading all packages (each sets \rmdefault to its own family),
  // explicitly reset \rmdefault to the user-chosen body font.
  const rmDefault = FAMILY_IDS[bodyFont] || 'cmr';
  const fontSetup = fontPkgLines
    ? `${fontPkgLines}\n\\renewcommand{\\rmdefault}{${rmDefault}}`
    : rmDefault !== 'cmr' ? `\\renewcommand{\\rmdefault}{${rmDefault}}` : '';

  const secSizeCmd   = fontSizeCmd(sectionOpts.fontSize    || '13pt');
  const secFamilyCmd = fontFamilyCmd(sectionOpts.fontFamily || 'default');

  const bodyFontSizeCmd   = fontSizeCmd(bodyOpts.fontSize    || '10pt');
  const bodyFontFamilyCmd = fontFamilyCmd(bodyOpts.fontFamily || 'default');

  const subSizeCmd   = fontSizeCmd(subheadingOpts.fontSize    || '11pt');
  const subFamilyCmd = fontFamilyCmd(subheadingOpts.fontFamily || 'default');

  return `\\documentclass[letterpaper,${docClassSize}]{article}

\\usepackage{latexsym}
\\usepackage[empty]{fullpage}
\\usepackage{titlesec}
\\usepackage{marvosym}
\\usepackage[usenames,dvipsnames]{color}
\\usepackage{verbatim}
\\usepackage{enumitem}
\\usepackage[hidelinks]{hyperref}
\\usepackage{fancyhdr}
\\usepackage[english]{babel}
\\usepackage{tabularx}
\\usepackage{fontawesome5}
${fontSetup}
\\input{glyphtounicode}

\\pagestyle{fancy}
\\fancyhf{}
\\fancyfoot{}
\\renewcommand{\\headrulewidth}{0pt}
\\renewcommand{\\footrulewidth}{0pt}

\\addtolength{\\oddsidemargin}{-0.5in}
\\addtolength{\\evensidemargin}{-0.5in}
\\addtolength{\\textwidth}{1in}
\\addtolength{\\topmargin}{-.5in}
\\addtolength{\\textheight}{1.0in}

\\urlstyle{same}
\\raggedbottom
\\raggedright
\\setlength{\\tabcolsep}{0in}

\\titleformat{\\section}{
  \\vspace{-4pt}\\scshape\\raggedright${secSizeCmd}${secFamilyCmd}
}{}{0em}{}[\\color{black}\\titlerule \\vspace{-5pt}]

\\pdfgentounicode=1

\\newcommand{\\resumeItem}[1]{
  \\item{${bodyFontSizeCmd}${bodyFontFamilyCmd}%
    {#1 \\vspace{-2pt}}%
  }
}

\\newcommand{\\resumeSubheading}[4]{
  \\vspace{-2pt}\\item
    \\begin{tabular*}{0.97\\textwidth}[t]{l@{\\extracolsep{\\fill}}r}
      \\textbf{${subSizeCmd}${subFamilyCmd}#1} & #2 \\\\
      \\textit{\\small#3} & \\textit{\\small #4} \\\\
    \\end{tabular*}\\vspace{-7pt}
}

\\newcommand{\\resumeProjectHeading}[2]{
    \\item
    \\begin{tabular*}{0.97\\textwidth}{l@{\\extracolsep{\\fill}}r}
      \\small#1 & #2 \\\\
    \\end{tabular*}\\vspace{-7pt}
}

\\renewcommand\\labelitemii{$\\vcenter{\\hbox{\\tiny$\\bullet$}}$}

\\newcommand{\\resumeSubHeadingListStart}{\\begin{itemize}[leftmargin=0.15in, label={}]}
\\newcommand{\\resumeSubHeadingListEnd}{\\end{itemize}}
\\newcommand{\\resumeItemListStart}{\\begin{itemize}}
\\newcommand{\\resumeItemListEnd}{\\end{itemize}\\vspace{-5pt}}
`;
}

function buildHeader(p, nameOpts = {}) {
  const parts = [];
  if (p.phone) parts.push(`\\small \\faPhone\\ ${escLtx(p.phone)}`);
  if (p.email) parts.push(`\\href{mailto:${escLtx(p.email)}}{\\underline{${escLtx(p.email)}}}`);
  if (p.linkedin) {
    const display = p.linkedin.replace(/^https?:\/\/(www\.)?linkedin\.com\//i, 'linkedin.com/');
    parts.push(`\\href{${escLtx(p.linkedin)}}{\\underline{${escLtx(display)}}}`);
  }
  if (p.github) {
    const display = p.github.replace(/^https?:\/\/(www\.)?github\.com\//i, 'github.com/');
    parts.push(`\\href{${escLtx(p.github)}}{\\underline{${escLtx(display)}}}`);
  }
  if (p.portfolio) {
    parts.push(`\\href{${escLtx(p.portfolio)}}{\\underline{${escLtx(p.portfolio)}}}`);
  }

  const nameSizeCmd   = fontSizeCmd(nameOpts.fontSize || '24pt');
  const nameFamilyCmd = fontFamilyCmd(nameOpts.fontFamily || 'default');
  const shapeCmd      = nameFamilyCmd ? '' : '\\scshape ';
  const nameCmd       = `{${nameSizeCmd}${nameFamilyCmd}${shapeCmd} ${escLtx(p.name || 'Your Name')}}`;

  const contactLine = parts.join(' $|$ \n    ');
  return `\\begin{center}
    ${nameCmd} \\\\ \\vspace{1pt}
    ${contactLine || '\\small ~'}
\\end{center}\n`;
}

function buildEducation(educationItems) {
  const visible = (educationItems || []).filter(e => !e._hidden);
  if (!visible.length) return '';
  const items = visible.map(e => {
    const degree = [e.degree, e.field].filter(Boolean).join(' in ');
    const dates = [e.startDate, e.isCurrent ? 'Present' : e.endDate].filter(Boolean).join(' -- ');
    const gpaLine = e.gpa ? `\n      \\resumeItem{GPA: ${escLtx(e.gpa)}${e.honors ? ' | ' + escLtx(e.honors) : ''}}` : '';
    return `    \\resumeSubheading
      {${escLtx(e.institution)}}{${escLtx(e.location)}}
      {${escLtx(degree || 'Degree')}}{${escLtx(dates)}}${gpaLine ? `\n      \\resumeItemListStart${gpaLine}\n      \\resumeItemListEnd` : ''}`;
  }).join('\n');
  return `\\section{Education}
  \\resumeSubHeadingListStart
${items}
  \\resumeSubHeadingListEnd\n`;
}

function buildExperience(experienceItems) {
  const visible = (experienceItems || []).filter(e => !e._hidden);
  if (!visible.length) return '';
  const items = visible.map(x => {
    const dates = [x.startDate, x.isCurrent ? 'Present' : x.endDate].filter(Boolean).join(' -- ');
    const bullets = (x.bullets || []).filter(b => b && b.trim());
    const bulletLines = bullets.length
      ? `      \\resumeItemListStart\n${bullets.map(b => `        \\resumeItem{${processBullet(b)}}`).join('\n')}\n      \\resumeItemListEnd`
      : '';
    return `    \\resumeSubheading
      {${escLtx(x.role)}}{${escLtx(dates)}}
      {${escLtx(x.company)}${x.location ? ', ' + escLtx(x.location) : ''}}{}
${bulletLines}`;
  }).join('\n');
  return `\\section{Experience}
  \\resumeSubHeadingListStart
${items}
  \\resumeSubHeadingListEnd\n`;
}

function buildProjects(projectItems) {
  const visible = (projectItems || []).filter(p => !p._hidden);
  if (!visible.length) return '';
  const items = visible.map(p => {
    const techs = (p.technologies || []).length
      ? ` $|$ \\emph{${escLtx(p.technologies.join(', '))}}`
      : '';
    const bullets = (p.bullets || []).filter(b => b && b.trim());
    const bulletLines = bullets.length
      ? `      \\resumeItemListStart\n${bullets.map(b => `        \\resumeItem{${processBullet(b)}}`).join('\n')}\n      \\resumeItemListEnd`
      : '';
    return `      \\resumeProjectHeading
          {\\textbf{${escLtx(p.name)}}${techs}}{}
${bulletLines}`;
  }).join('\n');
  return `\\section{Projects}
    \\resumeSubHeadingListStart
${items}
    \\resumeSubHeadingListEnd\n`;
}

function buildSkills(skills) {
  const sk = skills || {};
  const lines = [
    sk.languages?.length && `\\textbf{Languages}{: ${escLtx(sk.languages.join(', '))}} \\\\`,
    sk.frameworks?.length && `\\textbf{Frameworks \\& Libraries}{: ${escLtx(sk.frameworks.join(', '))}} \\\\`,
    sk.tools?.length && `\\textbf{Tools \\& Platforms}{: ${escLtx(sk.tools.join(', '))}} \\\\`,
    sk.technical?.length && `\\textbf{Other}{: ${escLtx(sk.technical.join(', '))}}`,
  ].filter(Boolean);
  if (!lines.length) return '';
  return `\\section{Technical Skills}
 \\begin{itemize}[leftmargin=0.15in, label={}]
    \\small{\\item{
     ${lines.join('\n     ')}
    }}
 \\end{itemize}\n`;
}

export function generateLatex(jobResume, options = {}) {
  if (!jobResume) return '';
  const p = jobResume.profile || {};
  const {
    bodyFont       = 'default',
    name:          nameOpts       = {},
    sectionHeader: sectionOpts    = {},
    subheading:    subheadingOpts = {},
    body:          bodyOpts       = {},
  } = options;

  const sections = [
    buildEducation(jobResume.education),
    buildExperience(jobResume.experience),
    buildProjects(jobResume.projects),
    buildSkills(jobResume.skills),
  ].filter(Boolean).join('\n');

  return `${buildPreamble({ bodyFont, nameOpts, sectionOpts, subheadingOpts, bodyOpts })}
\\begin{document}

${buildHeader(p, nameOpts)}

${sections}

\\end{document}
`;
}
