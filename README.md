# Compact Web-Based Resume Builder

A minimal, user-friendly web application to build professional resumes in LaTeX format, precisely matching an institutional template. Users can fill out details, upload a profile photo or logo, dynamically add sections, preview outputs, and download ready-to-use `.tex` and PDF files.  
Built with Node.js (Express) backend and a modern HTML/JS frontend.

---

## Features

- Intuitive Multi-Step Form: Enter personal info, education, experience, projects, skills, achievements, certifications, and more, with dynamic sectional editing.
- Live Preview: Real-time LaTeX code (and optional PDF) preview as you build your resume.
- Download and Preview: Instantly preview and download the filled LaTeX `.tex` file and its rendered PDF resume.
- Image Upload: Drag-and-drop interface for profile photo or institution logo, seamlessly embedded in the LaTeX output.
- Input Validation: Robust validation and inline rules for common data types (dates, CGPA/SGPA, URLs, etc.).
- Mobile First + Accessible: Responsive design and keyboard/screen-reader-friendly controls.
- Autosave and Restore: Automatically preserves form progress (sessionStorage) with easy restoration.
- Minimal, Modular Backend: Node.js (Express) with clear modularity—easy to extend or customize.
- No Bloat: Native Node.js and minimal dependencies; no Python or other backend languages.

Institutional defaults and layout guarantees:
- Profile photo on the right uses a cover fit within a fixed frame (cropped if needed, never overflows).
- The resume defaults to one page; secondary pages are added only when content requires it.
- Footer text (Training and Placement Cell / National Institute of Technology Durgapur) is anchored to the bottom inside the page bounds and does not float onto the next page.
- Default institution logo is provided: `nitdgplogo.png` served from `/assets`. If no uploaded logo is provided, the default is embedded automatically.
- Default filenames for downloads are set to `NIT_Durgapur_College_Resume.pdf` and `NIT_Durgapur_College_Resume.tex`.
- PDF document title metadata is set to `NIT Durgapur College Resume`.

Phone and academic input UX:
- Phone number input enforces Indian format `+91-XXX-XXX-XXXX` with auto-formatting (no country selector). Pattern: `^\+91-\d{3}-\d{3}-\d{4}$`.
- SGPA and CGPA inputs are numeric with min=0, max=10, step=0.01 and are normalized to two decimals.
- Stepper state persists across reloads, and initial previews are debounced for performance.

---

## Project Structure

```plaintext
resume-builder/
├── server/                # Node.js backend
│   ├── app.js             # Express server setup (serves /api, /assets, /uploads, and client)
│   ├── assets/            # Static assets (includes nitdgplogo.png default)
│   ├── controllers/
│   │   └── resumeController.js   # Endpoints for LaTeX/PDF generation and downloads
│   ├── routes/
│   │   └── resumeRoutes.js       # API router and image upload endpoint
│   ├── utils/
│   │   ├── latex.js       # LaTeX builder and sanitization helpers
│   │   └── pdf.js         # PDFKit renderer (default, no external TeX required)
│   └── uploads/           # Uploaded images (PNG/JPEG)
├── client/                # Frontend (HTML/CSS/JS)
│   ├── index.html         # App entrypoint (steps form, preview panels)
│   ├── styles.css         # Main stylesheet
│   └── app.js             # Main JS logic (state, masks, previews, downloads)
├── .env.example           # Example environment variables
├── package.json           # Node.js dependencies/scripts
├── package-lock.json
└── README.md              # This documentation
```

Notes:
- The LaTeX template is assembled programmatically in `server/utils/latex.js` to match the institutional format; no separate `.tex` template file is required.
- The default NIT Durgapur logo is available at `/assets/nitdgplogo.png`.

---

## Getting Started

### Prerequisites

- Node.js (v16 or above) and npm
- Optional: LaTeX installation (TeX Live / MiKTeX) only if you plan to force LaTeX-based PDF rendering

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/your-org/resume-builder.git
   cd resume-builder
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure environment variables (optional):
   - Copy `.env.example` to `.env` and adjust as needed (see Environment Configuration below).

4. Run the development server:
   ```bash
   npm start
   ```

5. Open in browser:
   - http://localhost:3000

For hot reload during development:
```bash
npm run dev
```

---

## Environment Configuration

Create a `.env` file (optional). Defaults are sensible for local use.

- PORT=3000
- UPLOAD_DIR=server/uploads
- PDF_ENGINE=auto   # auto | latexmk | pdflatex (used only if FORCE_LATEX=true fallback is enabled)
- FORCE_LATEX=false # optional: if true, server will attempt LaTeX compilation as a fallback

If PDF preview/download fails with "No LaTeX engine found", either:
- Install a TeX distribution and ensure `latexmk` or `pdflatex` are on PATH, then set `FORCE_LATEX=true` (optional path).
- Or simply use “Download .tex” and compile locally on your machine.

---

## Usage

1. Navigate the wizard step-by-step: Personal → Education → Experience → Projects → Skills → Achievements → Certifications → Images.
2. Add/remove entries dynamically using the + Add buttons.
3. Phone number: enter digits only; the field auto-formats to `+91-XXX-XXX-XXXX` and validates that pattern.
4. Drag-and-drop a profile image or logo (PNG/JPEG). If no logo is uploaded, the default NIT Durgapur logo is embedded automatically.
5. Click “Preview LaTeX” to see the LaTeX source. Optionally enable “Auto PDF preview on step change” to refresh the PDF as you navigate.
6. Download the `.tex` or PDF. Default names:
   - `NIT_Durgapur_College_Resume.tex`
   - `NIT_Durgapur_College_Resume.pdf`

---

## API Endpoints

- POST `/api/upload-image` — Uploads a PNG/JPEG (form field: `image`); returns `{ filename }`.
- POST `/api/preview-latex` — Returns LaTeX code as text for the current form state.
- POST `/api/download-latex` — Sends a `.tex` file (Content-Disposition set to `NIT_Durgapur_College_Resume.tex`).
- POST `/api/preview-pdf` — Returns a PDF (inline; document title metadata is `NIT Durgapur College Resume`).
- POST `/api/download-pdf` — Sends a PDF file (Content-Disposition set to `NIT_Durgapur_College_Resume.pdf`).

---

## Customization & Extensibility

- LaTeX Builder: Adjust formatting, sections, or commands in `server/utils/latex.js`.
- PDF Renderer: Tweak layout and page-flow logic in `server/utils/pdf.js` (header blocks, tables, bullet lists, footer anchoring, image cropping/fit behaviors).
- Form Sections: Update `client/index.html` (fields) and `client/app.js` (state collection, validation) to add new sections.
- Assets: Replace or add institutional logos under `server/assets/`, served at `/assets`.
- Filenames & Metadata: Server-side responses already set default filenames and PDF title metadata.

---

## Validation & Security

- Input Sanitization: LaTeX special characters are escaped in `server/utils/latex.js` to prevent injection.
- File Uploads: Only PNG/JPEG up to 2 MB; stored under `server/uploads/` with randomized filenames.
- Headers: Basic security headers (X-Content-Type-Options, Referrer-Policy, Permissions-Policy) are set by the server.

---

## Testing

Manual checks you can perform:
- Add multiple experiences/projects with bullet points; verify page overflow creates a second page only if needed.
- Upload a large or oddly-proportioned profile photo; verify it crops to frame without overflow.
- Remove the logo and verify the default NIT Durgapur logo appears in the PDF.
- Validate phone format: it should persist as `+91-XXX-XXX-XXXX` and survive reloads.
- Download `.tex` and compile locally if needed; compare to PDF preview.

(Optional) You can add automated tests for endpoint behavior and LaTeX building in a future iteration.

---

## Troubleshooting

- PDF preview fails or returns an error:
  - Ensure you’re not blocking the network requests in the browser (check DevTools → Network).
  - If relying on LaTeX fallback, install TeX and ensure `latexmk` or `pdflatex` is on PATH. Set `FORCE_LATEX=true` in `.env`.
- Images not appearing:
  - Confirm uploads exist under `server/uploads/` and the filename is present in saved form state.
- Phone field feels jumpy:
  - The input is auto-formatted; type digits only. The caret position is preserved during formatting.
- Port already in use:
  - Change `PORT` in `.env` or stop the process using the port.

---

## Credits

- Institutional layout inspired by NIT Durgapur requirements. Default logo: `server/assets/nitdgplogo.png`.
- The LaTeX builder lives in `server/utils/latex.js` and the PDF renderer uses PDFKit (`server/utils/pdf.js`).

References / Sample files provided in the conversation:
- [1] Resume overview (markdown): https://ppl-ai-file-upload.s3.amazonaws.com/web/direct-files/attachments/100190664/26603530-56a3-417b-a1ff-93ef675b8dbf/resume.md
- [2] Sample LaTeX reference: https://ppl-ai-file-upload.s3.amazonaws.com/web/direct-files/attachments/100190664/ccdc6313-5478-447b-ac4a-cea044f0f6d6/main.tex

---

**Start building your professional LaTeX resume with precision and ease!**

