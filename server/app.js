import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import fs from 'fs';
import resumeRoutes from './routes/resumeRoutes.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

const PORT = process.env.PORT || 3000;
const UPLOAD_DIR = process.env.UPLOAD_DIR
  ? path.resolve(process.cwd(), process.env.UPLOAD_DIR)
  : path.resolve(__dirname, './uploads');

// Ensure upload directory exists
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

app.use(express.json({ limit: '2mb' }));

// Lightweight security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'interest-cohort=()');
  next();
});

// Serve uploaded images for client previews
app.use('/uploads', express.static(UPLOAD_DIR));

// API routes
app.use('/api', resumeRoutes);

// Serve assets and client
const assetsDir = path.resolve(__dirname, './assets');
fs.mkdirSync(assetsDir, { recursive: true });
// Ensure a default nitdgplogo.png exists (placeholder)
const defaultLogoPath = path.join(assetsDir, 'nitdgplogo.png');
if (!fs.existsSync(defaultLogoPath)) {
  const base64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMB/6rXJ+gAAAAASUVORK5CYII='; // 1x1 png placeholder
  fs.writeFileSync(defaultLogoPath, Buffer.from(base64, 'base64'));
}
app.use('/assets', express.static(assetsDir));
const clientDir = path.resolve(__dirname, '../client');
app.use(express.static(clientDir, { extensions: ['html'] }));

// Fallback SPA route
app.get('*', (req, res) => {
  res.sendFile(path.join(clientDir, 'index.html'));
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err);
  const code = err.statusCode || 500;
  res.status(code).json({ error: err.message || 'Internal Server Error' });
});

app.listen(PORT, () => {
  console.log(`Resume Builder listening on http://localhost:${PORT}`);
});

