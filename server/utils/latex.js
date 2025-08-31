// Utilities for LaTeX sanitization and document building

function escapeLatex(input = '') {
  const s = String(input ?? '');
  return s
    .replace(/\\/g, '\\textbackslash{}')
    .replace(/([{}$%#&_])/g, '\\$1')
    .replace(/~/g, '\\textasciitilde{}')
    .replace(/\^/g, '\\textasciicircum{}');
}

function href(url = '', label = '') {
  const safeUrl = String(url || '').trim();
  const safeLabel = escapeLatex(label || url || 'Link');
  if (!safeUrl) return safeLabel;
  return `\\href{${safeUrl}}{${safeLabel}}`;
}

function bulletList(items = []) {
  const clean = (items || []).map((x) => x).filter(Boolean);
  if (!clean.length) return '';
  return [
    '\\resumeItemListStart',
    ...clean.map((t) => `  \\resumeItem{${escapeLatex(t)}}`),
    '\\resumeItemListEnd',
  ].join('\n');
}

function joinComma(arr = []) {
  return (arr || []).map((x) => escapeLatex(String(x))).filter(Boolean).join(', ');
}

function buildSgCgTables(edu = {}) {
  const sg = Array.isArray(edu.sgpaBySem) ? edu.sgpaBySem : [];
  const cg = Array.isArray(edu.cgpaBySem) ? edu.cgpaBySem : [];
  const cells = (arr) => Array.from({ length: 8 }, (_, i) => (arr[i] ?? '-'));
  const sgCells = cells(sg).map((x) => escapeLatex(x)).join(' & ');
  const cgCells = cells(cg).map((x) => escapeLatex(x)).join(' & ');

  const higher = [];
  if (edu.higherSecondary) {
    const hs = edu.higherSecondary;
    higher.push(
      `${escapeLatex(hs.year || '')} & ${escapeLatex(hs.exam || 'Class XII')} & ${escapeLatex(hs.board || '')} & ${escapeLatex(hs.score || '')} \\`
    );
  }
  if (edu.secondary) {
    const ssc = edu.secondary;
    higher.push(
      `${escapeLatex(ssc.year || '')} & ${escapeLatex(ssc.exam || 'Class X')} & ${escapeLatex(ssc.board || '')} & ${escapeLatex(ssc.score || '')} \\`
    );
  }

  return `
  \\textbf{Graduation} (${escapeLatex(edu.gradLine || '')})

  \\\vspace{0.5em}
  \\begin{center}
  \\begin{tabularx}{\\textwidth}{|c|X|X|X|X|X|X|X|X|}
      \\hline
      SEM & 1 & 2 & 3 & 4 & 5 & 6 & 7 & 8 \\\\
      \\hline
      SGPA & ${sgCells} \\\\
      \\hline
      CGPA & ${cgCells} \\\\
      \\hline
  \\end{tabularx}
  \\end{center}

  \\\vspace{0.5em}
  \\textbf{Higher Secondary \\& Secondary}

  \\begin{center}
  \\begin{tabularx}{\\textwidth}{|c|c|X|c|}
      \\hline
      Year & Degree/Examination & Institution/Board & CGPA/Percentage \\\\
      \\hline
      ${higher.join('\n      \\hline\n      ')}
      \\hline
  \\end{tabularx}
  \\end{center}
  `;
}

function buildExperience(exps = []) {
  const list = (exps || []).filter(Boolean);
  if (!list.length) return '';
  const blocks = list.map((e) => {
    const title = [e.title, e.org ? href(e.orgUrl || '', e.org) : null]
      .filter(Boolean)
      .join(', ');
    const when = [e.start, e.end].filter(Boolean).join(' -- ');
    return [
      '  \\resumeProjectHeading',
      `  {${escapeLatex(title)}}{${escapeLatex(when)}}`,
      bulletList(e.items || []),
    ].join('\n');
  });
  return [
    '\\section*{Work Experience}',
    '\\vspace{0.1em}',
    '\\resumeSubHeadingListStart',
    ...blocks,
    '\\resumeSubHeadingListEnd',
  ].join('\n');
}

function buildProjects(projects = []) {
  const list = (projects || []).filter(Boolean);
  if (!list.length) return '';
  const blocks = list.map((p) => {
    const left = `\\textbf{${escapeLatex(p.name || '')}}${p.tech ? ` | ${escapeLatex(p.tech)}` : ''}`;
    const right = p.repo ? href(p.repo, 'Source Code') : '';
    return [
      '  \\resumeProjectHeading',
      `  {${left}}{${right}}`,
      bulletList(p.items || []),
    ].join('\n');
  });
  return [
    '\\section*{Projects}',
    '\\vspace{0.1em}',
    '\\resumeSubHeadingListStart',
    ...blocks,
    '\\resumeSubHeadingListEnd',
  ].join('\n');
}

function buildSkills(sk = {}) {
  const lines = [];
  if (sk.programming?.length) lines.push(`\\textbf{Programming Languages:} ${joinComma(sk.programming)}`);
  if (sk.competencies?.length) lines.push(`\\textbf{Core Competencies:} ${joinComma(sk.competencies)}`);
  if (sk.aiPlatforms?.length) lines.push(`\\textbf{AI \\& Platform Technologies:} ${joinComma(sk.aiPlatforms)}`);
  if (sk.frameworks?.length) lines.push(`\\textbf{Frameworks:} ${joinComma(sk.frameworks)}`);
  if (sk.tools?.length) lines.push(`\\textbf{Tools \\& Platforms:} ${joinComma(sk.tools)}`);
  if (sk.soft?.length) lines.push(`\\textbf{Analytical \\& Interpersonal:} ${joinComma(sk.soft)}`);
  if (sk.languages?.length) lines.push(`\\textbf{Languages:} ${joinComma(sk.languages)}`);
  if (!lines.length) return '';
  return [
    '\\section*{Skills Summary}',
    '\\vspace{0.1em}',
    '\\resumeItemListStart',
    ...lines.map((l) => `  \\resumeItem{${l}}`),
    '\\resumeItemListEnd',
  ].join('\n');
}

function buildBulletsSection(title, items = []) {
  const list = (items || []).map((x) => x).filter(Boolean);
  if (!list.length) return '';
  return [
    `\\section*{${escapeLatex(title)}}`,
    '\\vspace{0.1em}',
    bulletList(list),
  ].join('\n');
}

function header(personal = {}, images = {}) {
  const name = personal.name ? `\\Large{\\textbf{${escapeLatex(personal.name)}}} \\\\` : '';
  const lines = [];
  const degLine = personal.branch ? `BTech - ${personal.branch}` : personal.degree;
  if (degLine) lines.push(`\\textbf{${escapeLatex(degLine)}} \\\\`);
  if (personal.rollNumber) lines.push(`\\textbf{Roll Number:} ${escapeLatex(personal.rollNumber)} \\\\`);
  if (personal.gender) lines.push(`\\textbf{Gender:} ${escapeLatex(personal.gender)} \\\\`);
  if (personal.dob) lines.push(`\\textbf{Date of Birth:} ${escapeLatex(personal.dob)} \\\\`);
  if (personal.category) lines.push(`\\textbf{Category:} ${escapeLatex(personal.category)} \\\\`);
  if (personal.email) lines.push(`\\textbf{Email:} ${escapeLatex(personal.email)} \\\\`);
  if (personal.phone) lines.push(`\\textbf{Phone:} ${escapeLatex(personal.phone)} \\\\`);
  if (personal.address) lines.push(`\\textbf{Address:} ${escapeLatex(personal.address)} \\\\`);
  const links = [];
  if (personal.linkedin) links.push(href(personal.linkedin, 'LinkedIn'));
  if (personal.github) links.push(href(personal.github, 'Github'));
  if (links.length) lines.push(`\\textbf{${links.join(' \\textbf{\\textperiodcentered} ')}}\\\\`);

  const leftImg = images.logo ? `\\includegraphics[width=3.2cm,height=\\textheight,keepaspectratio]{${images.logo}}` : '';
  const rightImg = images.photo ? `\\fbox{\\includegraphics[width=3cm,height=3.8cm]{${images.photo}}}` : '';

  return `
\\begin{table}[h]
\\begin{tabular}{@{}p{0.15\\textwidth} p{0.55\\textwidth} p{0.25\\textwidth}@{}}
    
    \\begin{minipage}[c]{\\linewidth}
        \\raggedright
        ${leftImg}
    \\end{minipage} &
    \\begin{minipage}[c]{\\linewidth}
    \\begin{tabular}{@{}l@{}}
        ${name}
        ${lines.join('\n        ')}
    \\end{tabular}
    \\end{minipage} &
    \\begin{minipage}[c]{\\linewidth}
        \\raggedleft
        ${rightImg}
    \\end{minipage} \\\\
\\end{tabular}
\\end{table}

\\vspace{-2em}
\\fullwidthrule
\\vspace{-0.9em}
`;
}

export function buildLatex(data = {}) {
  const personal = data.personal || {};
  const images = data.images || {};
  const edu = data.education || {};
  const exps = data.experience || [];
  const projects = data.projects || [];
  const skills = data.skills || {};
  const achievements = data.achievements || [];
  const certifications = data.certifications || [];
  const certLinks = (data.certificationLinks || []).map((u) => href(u, 'Certificate'));

  const assets = [];
  if (images.logo) assets.push(images.logo);
  if (images.photo) assets.push(images.photo);

  // Build graduation line for table subtitle
  const gradParts = [];
  if (edu.degree) gradParts.push(edu.degree);
  if (edu.branch) gradParts.push(edu.branch);
  if (edu.institute) gradParts.push(edu.institute);
  if (edu.timeline) gradParts.push(edu.timeline);
  edu.gradLine = gradParts.filter(Boolean).join(', ');

  const preamble = `
\\documentclass[a4paper,11.97pt]{article}
\\usepackage[a4paper,top=0.2in,bottom=0.7in,left=0.3in,right=0.3in]{geometry}
\\usepackage{graphicx}
\\usepackage{adjustbox}
\\usepackage{enumitem}
\\usepackage{array}
\\usepackage{xcolor}
\\usepackage{titlesec}
\\titlespacing{\\section}{0pt}{10pt}{4pt}
\\titlespacing{\\subsection}{0pt}{4pt}{2pt}
\\usepackage{parskip}
\\usepackage{fancyhdr}
\\usepackage{multirow}
\\usepackage{setspace}
\\usepackage{color}
\\usepackage{tabularx}
\\usepackage[scaled]{helvet}
\\renewcommand{\\familydefault}{\\sfdefault}
\\definecolor{darkblue}{rgb}{0.0, 0.0, 0.5}
\\usepackage[colorlinks=true,linkcolor=darkblue,urlcolor=darkblue,citecolor=darkblue]{hyperref}

\\pagestyle{fancy}
\\fancyhf{}
\\renewcommand{\\headrulewidth}{0pt}
\\fancyfoot[C]{\\textcolor{gray}{\\small Training and Placement Cell\\\\National Institute of Technology Durgapur}}

\\titleformat{\\section}{\\normalfont\\large\\bfseries}{}{0pt}{}[\\titlerule]
\\titleformat{\\subsection}{\\normalfont\\large\\bfseries}{}{0pt}{}

% Custom Commands
\\newcommand{\\resumeItem}[1]{\\item \\textnormal{#1 \\vspace{-1pt}}}
\\newcommand{\\resumeSubheading}[5]{\\vspace{-1pt}\\item\\begin{tabular*}{\\textwidth}[t]{l@{\\extracolsep{\\fill}}r} \\textbf{#1} & {\\color{gray} #2} \\\\ \\textnormal{#3} & {\\color{gray} #4} \\\\ \\ifx&#5&\\else \\textnormal{#5} \\\\ \\fi \\end{tabular*}\\vspace{-5pt}}
\\newcommand{\\resumeSubSubheading}[2]{\\item\\begin{tabular*}{\\textwidth}{l@{\\extracolsep{\\fill}}r} \\textit{\\small#1} & \\textit{\\small #2} \\\\ \\end{tabular*}\\vspace{-7pt}}
\\newcommand{\\resumeProjectHeading}[2]{\\item\\begin{tabular*}{\\textwidth}{l@{\\extracolsep{\\fill}}r} \\textbf{#1} & {\\color{gray} #2}\\\\ \\end{tabular*}}
\\newcommand{\\resumeSubItem}[1]{\\resumeItem{#1}\\vspace{-4pt}}
\\renewcommand\\labelitemii{$\\vcenter{\\hbox{\\tiny$\\bullet$}}$}
\\newcommand{\\resumeSubHeadingListStart}{\\begin{itemize}[leftmargin=0in, label={}]} 
\\newcommand{\\resumeSubHeadingListEnd}{\\end{itemize}}
\\newcommand{\\resumeItemListStart}{\\begin{itemize}}
\\newcommand{\\resumeItemListEnd}{\\end{itemize}\\vspace{0pt}}
\\newcommand{\\fullwidthrule}{\\noindent \\hspace*{-\\dimexpr\\oddsidemargin+1in\\relax}\\rule{\\paperwidth}{0.4pt}}
\\definecolor{gray}{rgb}{0.5, 0.5, 0.5}

\\begin{document}
`;

  const headerBlock = header(personal, images);
  const eduBlock = [
    '\\section*{Educational Qualification}',
    '\\vspace{0.1em}',
    buildSgCgTables(edu),
  ].join('\n');

  const expBlock = buildExperience(exps);
  const projBlock = buildProjects(projects);
  const skillsBlock = buildSkills(skills);
  const achBlock = buildBulletsSection('Academic Achievements', achievements);
  const certBlock = buildBulletsSection('Certifications', [
    ...(certifications || []),
    ...(certLinks.length ? [`\\textbf{Certification Links: } ${certLinks.join(', ')}`] : []),
  ]);

  const ending = '\\end{document}\n';

  const latex = [
    preamble,
    headerBlock,
    eduBlock,
    expBlock,
    projBlock,
    skillsBlock,
    achBlock,
    certBlock,
    ending,
  ]
    .filter(Boolean)
    .join('\n\n');

  return { latex, assets };
}

export { escapeLatex };

