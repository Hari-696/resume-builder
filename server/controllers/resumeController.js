import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';
import { v4 as uuidv4 } from 'uuid';
import { buildLatex } from '../utils/latex.js';
import { buildPdfBuffer } from '../utils/pdf.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.resolve(__dirname, '../uploads');

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

function copyIfExists(src, dest) {
  if (src && fs.existsSync(src)) {
    fs.copyFileSync(src, dest);
    return true;
  }
  return false;
}

function detectPdfEngine() {
  // Respect env if set
  const pref = (process.env.PDF_ENGINE || 'auto').toLowerCase();
  if (pref !== 'auto') return pref;

  let ok = spawnSync('latexmk', ['-v'], { windowsHide: true });
  if (ok && ok.status === 0) return 'latexmk';
  ok = spawnSync('pdflatex', ['-version'], { windowsHide: true });
  if (ok && ok.status === 0) return 'pdflatex';
  return 'none';
}

function compilePdf(latex, imageBaseNames = []) {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'resume-'));
  const texPath = path.join(tmpRoot, 'main.tex');
  fs.writeFileSync(texPath, latex, 'utf8');

  // Copy images into temp dir so LaTeX can find them by basename
  imageBaseNames.forEach((base) => {
    const src = path.join(uploadsDir, base);
    const dest = path.join(tmpRoot, base);
    copyIfExists(src, dest);
  });

  const engine = detectPdfEngine();
  if (engine === 'none') {
    return { ok: false, code: 501, message: 'No LaTeX engine found (install TeX or download the .tex file).' };
  }

  let result;
  if (engine === 'latexmk') {
    result = spawnSync(
      'latexmk',
      ['-pdf', '-interaction=nonstopmode', '-halt-on-error', 'main.tex'],
      { cwd: tmpRoot, encoding: 'utf8', windowsHide: true }
    );
  } else {
    result = spawnSync(
      'pdflatex',
      ['-interaction=nonstopmode', '-halt-on-error', 'main.tex'],
      { cwd: tmpRoot, encoding: 'utf8', windowsHide: true }
    );
  }

  if (result.status !== 0) {
    const log = fs.existsSync(path.join(tmpRoot, 'main.log'))
      ? fs.readFileSync(path.join(tmpRoot, 'main.log'), 'utf8')
      : result.stderr || result.stdout || 'Unknown LaTeX error';
    // Cleanup
    fs.rmSync(tmpRoot, { recursive: true, force: true });
    return { ok: false, code: 500, message: 'LaTeX compilation failed', log };
  }

  const pdfPath = path.join(tmpRoot, 'main.pdf');
  const buffer = fs.readFileSync(pdfPath);
  // Cleanup temp
  fs.rmSync(tmpRoot, { recursive: true, force: true });
  return { ok: true, buffer };
}

export function previewLatex(req, res) {
  try {
    const data = req.body || {};
    const { latex, assets } = buildLatex(data);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.status(200).send(latex);
  } catch (e) {
    console.error(e);
    res.status(400).json({ error: 'Failed to build LaTeX' });
  }
}

export function downloadLatex(req, res) {
  try {
    const data = req.body || {};
    const { latex } = buildLatex(data);
    res.setHeader('Content-Type', 'application/x-tex');
    res.setHeader('Content-Disposition', 'attachment; filename="NIT_Durgapur_College_Resume.tex"');
    res.status(200).send(latex);
  } catch (e) {
    console.error(e);
    res.status(400).json({ error: 'Failed to build LaTeX' });
  }
}

export async function previewPdf(req, res) {
  try {
    const data = req.body || {};
    // Default: PDFKit builder (no external TeX required)
    const buffer = await buildPdfBuffer(data);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'inline; filename="NIT_Durgapur_College_Resume.pdf"');
    res.status(200).send(buffer);
  } catch (e) {
    console.error(e);
    // Last resort: try LaTeX if available and explicitly allowed
    try {
      if (process.env.FORCE_LATEX === 'true') {
        const { latex, assets } = buildLatex(req.body || {});
        const result = compilePdf(latex, assets);
        if (result.ok) {
          res.setHeader('Content-Type', 'application/pdf');
          res.setHeader('Content-Disposition', 'inline; filename="NIT_Durgapur_College_Resume.pdf"');
          return res.status(200).send(result.buffer);
        }
      }
    } catch {}
    res.status(500).json({ error: 'Failed to render PDF' });
  }
}

export async function downloadPdf(req, res) {
  try {
    const data = req.body || {};
    // Default: PDFKit builder (no external TeX required)
    const buffer = await buildPdfBuffer(data);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="NIT_Durgapur_College_Resume.pdf"');
    res.status(200).send(buffer);
  } catch (e) {
    console.error(e);
    // Last resort: try LaTeX if available and explicitly allowed
    try {
      if (process.env.FORCE_LATEX === 'true') {
        const { latex, assets } = buildLatex(req.body || {});
        const result = compilePdf(latex, assets);
        if (result.ok) {
          res.setHeader('Content-Type', 'application/pdf');
          res.setHeader('Content-Disposition', 'attachment; filename="NIT_Durgapur_College_Resume.pdf"');
          return res.status(200).send(result.buffer);
        }
      }
    } catch {}
    res.status(500).json({ error: 'Failed to render PDF' });
  }
}

