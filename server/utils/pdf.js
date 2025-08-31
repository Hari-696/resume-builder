import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';
import imageSize from 'image-size';
import { fileURLToPath } from 'url';

const pt = 72; // 1 inch = 72 pt
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function pageBottom(doc) {
  return doc.page.height - doc.page.margins.bottom;
}

function ensureSpace(doc, curY, needed) {
  if (curY + needed > pageBottom(doc)) {
    doc.addPage();
    return doc.page.margins.top;
  }
  return curY;
}

function textLine(doc, txt, x, y, opts = {}) {
  doc.text(txt, x, y, opts);
  return doc.heightOfString(txt, { width: opts.width || 400 });
}

function drawRule(doc, x1, y, x2, color = '#555', w = 0.5) {
  doc.save().lineWidth(w).strokeColor(color).moveTo(x1, y).lineTo(x2, y).stroke().restore();
}

function drawSectionTitleFlow(doc, title, x, curY, width) {
  const needed = doc.heightOfString(title, { width }) + 10;
  curY = ensureSpace(doc, curY, needed);
  doc.font('Helvetica-Bold').fontSize(13).fillColor('#000');
  const h = textLine(doc, title, x, curY, { width });
  drawRule(doc, x, curY + h + 3, x + width, '#333', 0.7);
  return curY + h + 8;
}

function drawBulletsFlow(doc, bullets, x, curY, width) {
  doc.font('Helvetica').fontSize(10).fillColor('#000');
  const lineGap = 3;
  bullets.forEach((b) => {
    const bullet = '• ' + b;
    const h = doc.heightOfString(bullet, { width });
    curY = ensureSpace(doc, curY, h + lineGap + 2);
    doc.text(bullet, x, curY, { width });
    curY += h + lineGap;
  });
  return curY;
}

function centerText(doc, txt, x, y, width) {
  doc.text(txt, x, y, { width, align: 'center' });
}

function drawGridTable(doc, x, y, colCount, rowCount, colWidths, rowHeights) {
  doc.save().lineWidth(0.5).strokeColor('#333');
  // Horizontal lines
  let yy = y;
  for (let r = 0; r <= rowCount; r++) {
    doc.moveTo(x, yy).lineTo(x + colWidths.reduce((a, b) => a + b, 0), yy).stroke();
    yy += rowHeights[r] || 0;
  }
  // Vertical lines
  let xx = x;
  const totalHeight = rowHeights.reduce((a, b) => a + b, 0);
  for (let c = 0; c <= colCount; c++) {
    doc.moveTo(xx, y).lineTo(xx, y + totalHeight).stroke();
    xx += colWidths[c] || 0;
  }
  doc.restore();
}

function drawFooter(doc, text) {
  const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const x = doc.page.margins.left;
  const h = doc.heightOfString(text, { width: pageWidth });
  const y = pageBottom(doc) - h - 4; // ensure inside page, not spilling to next page
  doc.font('Helvetica').fontSize(9).fillColor('#666');
  centerText(doc, text, x, y, pageWidth);
}

function drawImageCover(doc, imgPath, x, y, w, h) {
  try {
    const size = imageSize(imgPath);
    if (!size || !size.width || !size.height) throw new Error('no size');
    const scale = Math.max(w / size.width, h / size.height);
    const drawW = size.width * scale;
    const drawH = size.height * scale;
    const dx = x + (w - drawW) / 2;
    const dy = y + (h - drawH) / 2;
    doc.save();
    doc.rect(x, y, w, h).clip();
    doc.image(imgPath, dx, dy, { width: drawW, height: drawH });
    doc.restore();
  } catch (e) {
    // Fallback to contain fit
    doc.rect(x, y, w, h).stroke('#888');
    try { doc.image(imgPath, x, y, { fit: [w, h] }); } catch {}
  }
}

export async function buildPdfBuffer(data = {}) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 0.2 * pt, bottom: 0.7 * pt, left: 0.3 * pt, right: 0.3 * pt },
      info: { Title: 'NIT Durgapur College Resume' },
    });

    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageX = doc.page.margins.left;
    const pageY = doc.page.margins.top;
    const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;

    // Header layout proportions (approx): 0.15 | 0.6 | 0.25
    const leftW = pageWidth * 0.15;
    const midW = pageWidth * 0.60;
    const rightW = pageWidth * 0.25;

    const personal = data.personal || {};
    const images = data.images || {};
    const edu = data.education || {};
    const exps = data.experience || [];
    const projects = data.projects || [];
    const skills = data.skills || {};
    const achievements = (data.achievements || []).filter(Boolean);
    const certifications = (data.certifications || []).filter(Boolean);
    const certLinks = (data.certificationLinks || []).filter(Boolean);

    const uploadsDir = path.resolve(process.cwd(), process.env.UPLOAD_DIR || 'server/uploads');
    const assetsDir = path.resolve(__dirname, '../assets');

    // Header
    let headerTop = pageY;
    let logoBottom = headerTop;
    let photoBottom = headerTop;

    // Equal frames for logo and photo
    const frameH = 110;
    const frameW = Math.min(leftW, rightW * 0.9);

    // Left image (logo) - contain fit (no overflow)
    const tryDrawLogo = (imgPathAbs) => {
      try {
        doc.rect(pageX, headerTop, frameW, frameH).stroke('#ddd');
        doc.image(imgPathAbs, pageX, headerTop, { fit: [frameW, frameH], align: 'left', valign: 'top' });
        logoBottom = Math.max(logoBottom, headerTop + frameH);
        return true;
      } catch {
        return false;
      }
    };
    let drewLogo = false;
    if (images.logo) {
      const p = path.join(uploadsDir, images.logo);
      if (fs.existsSync(p)) {
        drewLogo = tryDrawLogo(p);
      }
    }
    if (!drewLogo) {
      const defaultLogo = path.join(assetsDir, 'nitdgplogo.png');
      if (fs.existsSync(defaultLogo)) {
        tryDrawLogo(defaultLogo);
      }
    }

    // Right image (photo) - cover fit with cropping into same-size frame as logo
    if (images.photo) {
      const p = path.join(uploadsDir, images.photo);
      if (fs.existsSync(p)) {
        try {
          const x = pageX + leftW + midW + (rightW - frameW) / 2;
          const y = headerTop;
          doc.rect(x - 2, y - 2, frameW + 4, frameH + 4).stroke('#888'); // frame to mimic fbox
          drawImageCover(doc, p, x, y, frameW, frameH);
          photoBottom = Math.max(photoBottom, y + frameH);
        } catch {}
      }
    }

    // Middle text block
    let midX = pageX + leftW + 8;
    let midY = headerTop;
    doc.font('Helvetica-Bold').fontSize(20).fillColor('#000');
    if (personal.name) {
      midY += textLine(doc, String(personal.name), midX, midY, { width: midW - 16 });
    }

    doc.font('Helvetica').fontSize(10).fillColor('#000');
    const addLine = (label, value) => {
      if (!value) return;
      const txt = label ? `${label}: ${value}` : value;
      midY += textLine(doc, txt, midX, midY + 2, { width: midW - 16 });
    };

    const degreeLine = personal.branch ? `BTech - ${personal.branch}` : (personal.degree || '');
    if (degreeLine) addLine('', degreeLine);
    addLine('Roll Number', personal.rollNumber);
    addLine('Gender', personal.gender);
    addLine('Date of Birth', personal.dob);
    addLine('Category', personal.category);
    addLine('Email', personal.email);
    addLine('Phone', personal.phone);
    addLine('Address', personal.address);

    const linkParts = [];
    if (personal.linkedin) linkParts.push('LinkedIn');
    if (personal.github) linkParts.push('Github');
    if (linkParts.length) {
      midY += textLine(doc, linkParts.join(' • '), midX, midY + 2, { width: midW - 16 });
    }

    const headerBottom = Math.max(midY, logoBottom, photoBottom);
    // If header would run into bottom, push to next page before rule
    let curY = headerBottom + 14;
    curY = ensureSpace(doc, curY, 20);
    drawRule(doc, pageX, headerBottom + 8, pageX + pageWidth, '#888', 0.6);

    // Section: Educational Qualification
    curY = drawSectionTitleFlow(doc, 'Educational Qualification', pageX, curY, pageWidth);

    // Graduation subtitle
    const gradParts = [];
    if (edu.degree) gradParts.push(edu.degree);
    if (edu.branch) gradParts.push(edu.branch);
    if (edu.institute) gradParts.push(edu.institute);
    if (edu.timeline) gradParts.push(edu.timeline);

    doc.font('Helvetica-Bold').fontSize(10);
    const gradText = `Graduation (${gradParts.join(', ')})`;
    curY += textLine(doc, gradText, pageX, curY, { width: pageWidth });
    curY += 4;

    // SGPA/CGPA table (9 columns)
    const columns = 9;
    const cellW = pageWidth / columns;
    const headerRowH = 18;
    const rowH = 18;

    const sg = Array.isArray(edu.sgpaBySem) ? edu.sgpaBySem : [];
    const cg = Array.isArray(edu.cgpaBySem) ? edu.cgpaBySem : [];
    const sems = ['SEM', '1', '2', '3', '4', '5', '6', '7', '8'];
    const srow = ['SGPA', ...Array.from({ length: 8 }, (_, i) => sg[i] ?? '-')];
    const crow = ['CGPA', ...Array.from({ length: 8 }, (_, i) => cg[i] ?? '-')];

    const colWidths = Array.from({ length: columns }, () => cellW);
    const rowHeights = [headerRowH, rowH, rowH];
    // Ensure space for the whole table
    const tableHeightPre = headerRowH + rowH + rowH;
    curY = ensureSpace(doc, curY, tableHeightPre + 8);
    drawGridTable(doc, pageX, curY, columns, 3, colWidths, rowHeights);

    // Put text centered in cells
    doc.font('Helvetica-Bold').fontSize(9);
    for (let c = 0; c < columns; c++) {
      centerText(doc, sems[c], pageX + c * cellW, curY + 4, cellW);
    }
    doc.font('Helvetica').fontSize(9);
    for (let c = 0; c < columns; c++) {
      centerText(doc, String(srow[c]), pageX + c * cellW, curY + headerRowH + 3, cellW);
      centerText(doc, String(crow[c]), pageX + c * cellW, curY + headerRowH + rowH + 3, cellW);
    }
    curY += headerRowH + rowH + rowH + 8;

    // Higher Secondary & Secondary table (4 columns)
    doc.font('Helvetica-Bold').fontSize(10);
    // Ensure room for title line
    curY = ensureSpace(doc, curY, 18);
    curY += textLine(doc, 'Higher Secondary & Secondary', pageX, curY, { width: pageWidth });

    const hs = edu.higherSecondary || {};
    const ss = edu.secondary || {};
    const fourCols = 4;
    const fourW = [pageWidth * 0.12, pageWidth * 0.22, pageWidth * 0.46, pageWidth * 0.20];
    const headH = 18, bodyH = 18;

    const headerCells = ['Year', 'Degree/Examination', 'Institution/Board', 'CGPA/Percentage'];
    const rows = [];
    if (hs.year || hs.exam || hs.board || hs.score) {
      rows.push([hs.year || '', hs.exam || 'Class XII', hs.board || '', hs.score || '']);
    }
    if (ss.year || ss.exam || ss.board || ss.score) {
      rows.push([ss.year || '', ss.exam || 'Class X', ss.board || '', ss.score || '']);
    }

    const tableHeight = headH + rows.length * bodyH;
    curY = ensureSpace(doc, curY, tableHeight + 8);
    drawGridTable(doc, pageX, curY, fourCols, rows.length + 1, fourW, [headH, ...Array.from({ length: rows.length }, () => bodyH)]);

    doc.font('Helvetica-Bold').fontSize(9);
    let cx = pageX;
    for (let i = 0; i < fourCols; i++) {
      centerText(doc, headerCells[i], cx, curY + 4, fourW[i]);
      cx += fourW[i];
    }
    doc.font('Helvetica').fontSize(9);
    let rowStartY = curY + headH;
    rows.forEach((r) => {
      let cxx = pageX;
      for (let i = 0; i < fourCols; i++) {
        centerText(doc, String(r[i] || ''), cxx, rowStartY + 3, fourW[i]);
        cxx += fourW[i];
      }
      rowStartY += bodyH;
    });
    curY += tableHeight + 12;

    // Work Experience
    if ((exps || []).length) {
      curY = drawSectionTitleFlow(doc, 'Work Experience', pageX, curY, pageWidth);
      exps.forEach((e) => {
        const left = [e.title || '', e.org || ''].filter(Boolean).join(', ');
        const right = [e.start || '', e.end || ''].filter(Boolean).join(' -- ');
        doc.font('Helvetica-Bold').fontSize(10);
        const leftH = doc.heightOfString(left, { width: pageWidth * 0.7 });
        // Estimate bullets height
        const bulletsEst = (e.items || []).reduce((acc, b) => acc + doc.heightOfString('• ' + b, { width: pageWidth - 10 }) + 3, 0);
        curY = ensureSpace(doc, curY, Math.max(leftH, 12) + 2 + bulletsEst + 6);
        doc.text(left, pageX, curY, { width: pageWidth * 0.7 });
        doc.font('Helvetica').fontSize(9).fillColor('#666').text(right, pageX + pageWidth * 0.72, curY, { width: pageWidth * 0.28, align: 'right' });
        curY += Math.max(leftH, 12) + 2;
        doc.font('Helvetica').fontSize(10).fillColor('#000');
        curY = drawBulletsFlow(doc, e.items || [], pageX + 10, curY, pageWidth - 10);
        curY += 6;
      });
    }

    // Projects
    if ((projects || []).length) {
      curY = drawSectionTitleFlow(doc, 'Projects', pageX, curY, pageWidth);
      projects.forEach((p) => {
        const left = [p.name || '', p.tech ? `| ${p.tech}` : ''].filter(Boolean).join(' ');
        const right = p.repo ? 'Source Code' : '';
        doc.font('Helvetica-Bold').fontSize(10);
        const leftH = doc.heightOfString(left, { width: pageWidth * 0.7 });
        const bulletsEst = (p.items || []).reduce((acc, b) => acc + doc.heightOfString('• ' + b, { width: pageWidth - 10 }) + 3, 0);
        curY = ensureSpace(doc, curY, Math.max(leftH, 12) + 2 + bulletsEst + 6);
        doc.text(left, pageX, curY, { width: pageWidth * 0.7 });
        if (right) doc.font('Helvetica').fontSize(9).fillColor('#1f4b8e').text(right, pageX + pageWidth * 0.72, curY, { width: pageWidth * 0.28, align: 'right', link: p.repo });
        curY += Math.max(leftH, 12) + 2;
        doc.font('Helvetica').fontSize(10).fillColor('#000');
        curY = drawBulletsFlow(doc, p.items || [], pageX + 10, curY, pageWidth - 10);
        curY += 6;
      });
    }

    // Skills Summary
    const skillLines = [];
    if ((skills.programming || []).length) skillLines.push(`Programming Languages: ${skills.programming.join(', ')}`);
    if ((skills.competencies || []).length) skillLines.push(`Core Competencies: ${skills.competencies.join(', ')}`);
    if ((skills.aiPlatforms || []).length) skillLines.push(`AI & Platform Technologies: ${skills.aiPlatforms.join(', ')}`);
    if ((skills.frameworks || []).length) skillLines.push(`Frameworks: ${skills.frameworks.join(', ')}`);
    if ((skills.tools || []).length) skillLines.push(`Tools & Platforms: ${skills.tools.join(', ')}`);
    if ((skills.soft || []).length) skillLines.push(`Analytical & Interpersonal: ${skills.soft.join(', ')}`);
    if ((skills.languages || []).length) skillLines.push(`Languages: ${skills.languages.join(', ')}`);
    if (skillLines.length) {
      curY = drawSectionTitleFlow(doc, 'Skills Summary', pageX, curY, pageWidth);
      curY = drawBulletsFlow(doc, skillLines, pageX, curY, pageWidth) + 6;
    }

    // Academic Achievements
    if (achievements.length) {
      curY = drawSectionTitleFlow(doc, 'Academic Achievements', pageX, curY, pageWidth);
      curY = drawBulletsFlow(doc, achievements, pageX, curY, pageWidth) + 6;
    }

    // Certifications
    if (certifications.length || certLinks.length) {
      curY = drawSectionTitleFlow(doc, 'Certifications', pageX, curY, pageWidth);
      curY = drawBulletsFlow(doc, certifications, pageX, curY, pageWidth);
      if (certLinks.length) {
        const label = 'Certification Links: ' + certLinks.join(', ');
        curY = ensureSpace(doc, curY, doc.heightOfString(label, { width: pageWidth }) + 6);
        doc.font('Helvetica').fontSize(10).fillColor('#000');
        curY += textLine(doc, label, pageX, curY + 4, { width: pageWidth });
      }
    }

    // Footer (per page)
    drawFooter(doc, 'Training and Placement Cell\nNational Institute of Technology Durgapur');
    doc.on('pageAdded', () => {
      drawFooter(doc, 'Training and Placement Cell\nNational Institute of Technology Durgapur');
    });

    doc.end();
  });
}

