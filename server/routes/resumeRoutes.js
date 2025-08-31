import express from 'express';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';
import {
  previewLatex,
  downloadLatex,
  previewPdf,
  downloadPdf,
} from '../controllers/resumeController.js';

const router = express.Router();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadDir = path.resolve(__dirname, '../uploads');

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${uuidv4()}${ext}`);
  },
});

const allowed = new Set(['image/png', 'image/jpeg', 'image/jpg']);
const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (allowed.has(file.mimetype)) cb(null, true);
    else cb(new Error('Only PNG and JPEG images are allowed'));
  },
});

router.post('/upload-image', upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No image uploaded' });
  res.json({ filename: req.file.filename });
});

router.post('/preview-latex', previewLatex);
router.post('/download-latex', downloadLatex);
router.post('/preview-pdf', previewPdf);
router.post('/download-pdf', downloadPdf);

export default router;

