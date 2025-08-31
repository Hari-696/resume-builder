(() => {
  const form = document.getElementById('resume-form');
  const latexPre = document.getElementById('latex-preview');
  const pdfFrame = document.getElementById('pdf-frame');
  const openPdfBtn = document.getElementById('btn-open-pdf');
  let lastPdfUrl = '';

  // ----- Dynamic lists -----
  const repeatKeys = ['experience', 'projects', 'achievements', 'certifications'];
  for (const key of repeatKeys) {
    const list = document.getElementById(`${key}-list`);
    if (list) list.addEventListener('click', (e) => {
      if (e.target.classList.contains('remove')) {
        e.preventDefault();
        e.target.closest('.repeat-item')?.remove();
        autosave();
        debouncePreview();
      }
    });
  }

  document.querySelectorAll('button.add').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.add;
      const tpl = document.getElementById(`tpl-${key}`).content.cloneNode(true);
      document.getElementById(`${key}-list`).appendChild(tpl);
      autosave();
    });
  });

  // ----- Dropzones -----
  document.querySelectorAll('.drop').forEach((zone) => {
    const input = zone.querySelector('input[type="file"]');
    const img = zone.querySelector('img');

    const onFiles = async (files) => {
      const file = files?.[0];
      if (!file) return;
      const fd = new FormData();
      fd.append('image', file);
      const res = await fetch('/api/upload-image', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        alert(data?.error || 'Upload failed');
        return;
      }
      const filename = data.filename;
      const field = zone.dataset.field;
      // Store on hidden state
      setDeep(formState, ['images', field], filename);
      img.src = URL.createObjectURL(file);
      img.hidden = false;
      autosave();
    };

    zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('drag'); });
    zone.addEventListener('dragleave', () => zone.classList.remove('drag'));
    zone.addEventListener('drop', (e) => {
      e.preventDefault(); zone.classList.remove('drag'); onFiles(e.dataTransfer.files);
    });
    input.addEventListener('change', (e) => onFiles(e.target.files));
  });

  // ----- Form state -----
  let formState = {};
  // Delayed restore until after phone mask init to avoid TDZ

  // Any input change -> autosave + debounce preview
  form.addEventListener('input', () => { autosave(); debouncePreview(); });

  // Array row inputs (SGPA/CGPA)
  document.querySelectorAll('[data-array]').forEach((holder) => {
    holder.addEventListener('input', () => { autosave(); debouncePreview(); });
  });

  // Date mask DD/MM/YYYY (auto-insert slashes)
  const dateInputs = Array.from(document.querySelectorAll('input[placeholder="DD/MM/YYYY"], input[data-mask="date"]'));
  const applyDateMask = (el) => {
    const digits = el.value.replace(/\D/g, '').slice(0, 8);
    let out = '';
    if (digits.length <= 2) out = digits;
    else if (digits.length <= 4) out = digits.slice(0, 2) + '/' + digits.slice(2);
    else out = digits.slice(0, 2) + '/' + digits.slice(2, 4) + '/' + digits.slice(4);
    el.value = out;
  };
  dateInputs.forEach((el) => {
    el.addEventListener('input', () => applyDateMask(el));
    el.addEventListener('blur', () => applyDateMask(el));
  });

  // Phone mask +91-XXX-XXX-XXXX (no country selector)
  const phoneEl = document.querySelector('input[name="personal.phone"][data-mask="phone91"]');
  function applyPhoneMask(el){
    const raw = el.value || '';
    const caret = el.selectionStart ?? raw.length;
    const rawUpToCaret = raw.slice(0, caret);
    const digitsBefore = (rawUpToCaret.match(/\d/g) || []).length;

    let d = raw.replace(/\D/g, '');
    const hasFormattedPrefix = raw.trim().startsWith('+91');

    // Normalize common country-code prefixes and our own formatted prefix
    if (hasFormattedPrefix && d.startsWith('91')) {
      d = d.slice(2);
    } else if (d.startsWith('0091')) {
      d = d.slice(4);
    } else if (d.startsWith('091')) {
      d = d.slice(3);
    } else if (d.length > 10 && d.startsWith('91')) {
      d = d.slice(2);
    }

    // Limit to 10 local digits
    d = d.slice(0, 10);

    // Build formatted output
    let out = '';
    if (d.length > 0 || hasFormattedPrefix) {
      out = '+91-';
      if (d.length <= 3) out += d;
      else if (d.length <= 6) out += d.slice(0,3) + '-' + d.slice(3);
      else out += d.slice(0,3) + '-' + d.slice(3,6) + '-' + d.slice(6);
    }

    // Compute caret position based on number of local digits before caret
    let localDigitsBefore = digitsBefore;
    if (hasFormattedPrefix) {
      localDigitsBefore = Math.max(0, digitsBefore - Math.min(2, digitsBefore));
    } else if (raw.startsWith('0091')) {
      localDigitsBefore = Math.max(0, digitsBefore - Math.min(4, digitsBefore));
    } else if (raw.startsWith('091')) {
      localDigitsBefore = Math.max(0, digitsBefore - Math.min(3, digitsBefore));
    } else if (!hasFormattedPrefix && (raw.replace(/\D/g, '').startsWith('91')) && digitsBefore > 2) {
      localDigitsBefore = Math.max(0, digitsBefore - 2);
    }

    el.value = out;

    function posAfterDigits(str, count){
      if (!str) return 0;
      if (count <= 0) return str.startsWith('+91-') ? 4 : 0;
      let seen = 0;
      let skipped = 0;
      const skipDigits = str.startsWith('+91-') ? 2 : 0; // don't count country code digits
      for (let i = 0; i < str.length; i++){
        if (/\d/.test(str[i])){
          if (skipped < skipDigits){ skipped++; continue; }
          seen++;
          if (seen >= count) return i + 1;
        }
      }
      return str.length;
    }
    const newPos = posAfterDigits(out, localDigitsBefore);
    try { el.setSelectionRange(newPos, newPos); } catch {}
  }
  if (phoneEl){
    // Prevent deleting into the +91- prefix; allow clearing field instead
    phoneEl.addEventListener('keydown', (e) => {
      const start = phoneEl.selectionStart ?? 0;
      const end = phoneEl.selectionEnd ?? start;
      const hasPrefix = phoneEl.value.startsWith('+91-');
      if (hasPrefix && e.key === 'Backspace' && start === end && start <= 4){
        e.preventDefault();
        phoneEl.value = '';
        return;
      }
      if (hasPrefix && e.key === 'Delete' && start < 4 && start === end){
        e.preventDefault();
        return;
      }
    });

    phoneEl.addEventListener('input', () => applyPhoneMask(phoneEl));
    phoneEl.addEventListener('blur', () => applyPhoneMask(phoneEl));
  }
  // Initialize on load
  if (phoneEl) applyPhoneMask(phoneEl);
  // Now that phone is initialised, restore previously saved form
  formState = load() || {};
  restoreToForm(formState);

  // Stepper
  const stepButtons = Array.from(document.querySelectorAll('.steps button[data-step]'));
  const stepPanels = Array.from(document.querySelectorAll('details.step'));
  const autoPdf = document.getElementById('auto-pdf');

  function setStep(i){
    const idx = Math.max(0, Math.min(i, stepPanels.length - 1));
    stepButtons.forEach((b, j) => b.classList.toggle('active', j === idx));
    stepPanels.forEach((p, j) => { p.open = (j === idx); });
    sessionStorage.setItem('currentStep', String(idx));
    // Auto preview on step change
    previewLatex();
    if (autoPdf && autoPdf.checked) previewPdf();
    // Scroll form to top of panel
    const fp = document.querySelector('.form-panel');
    if (fp && fp.scrollTo) fp.scrollTo({ top: 0, behavior: 'smooth' });
  }
  stepButtons.forEach((b) => b.addEventListener('click', () => setStep(Number(b.dataset.step))));
  // Initialize to saved step or 0
  const savedStep = Number(sessionStorage.getItem('currentStep') || '0');
  setStep(Number.isFinite(savedStep) ? savedStep : 0);

  // Buttons
  document.getElementById('btn-preview-latex').addEventListener('click', previewLatex);
  document.getElementById('btn-preview-pdf').addEventListener('click', previewPdf);
  document.getElementById('btn-download-tex').addEventListener('click', downloadTex);
  document.getElementById('btn-download-pdf').addEventListener('click', downloadPdf);
  document.getElementById('btn-reset').addEventListener('click', () => {
    sessionStorage.removeItem('resumeData');
    formState = {};
    if (lastPdfUrl) { URL.revokeObjectURL(lastPdfUrl); lastPdfUrl = ''; }
    pdfFrame.src = '';
    latexPre.textContent = '';
  });

  // Initial preview
  debouncePreview();

  // ----- Helpers -----
  function getFormData() {
    const data = JSON.parse(JSON.stringify(formState));

    // Personal
    setDeep(data, ['personal', 'name'], getVal('personal.name'));
    const branchVal = getVal('personal.branch') || getVal('personal.degree');
    setDeep(data, ['personal', 'branch'], branchVal);
    setDeep(data, ['personal', 'rollNumber'], getVal('personal.rollNumber'));
    setDeep(data, ['personal', 'gender'], getVal('personal.gender'));
    setDeep(data, ['personal', 'dob'], getVal('personal.dob'));
    setDeep(data, ['personal', 'category'], getVal('personal.category'));
    setDeep(data, ['personal', 'email'], getVal('personal.email'));
    setDeep(data, ['personal', 'phone'], getVal('personal.phone'));
    setDeep(data, ['personal', 'address'], getVal('personal.address'));
    setDeep(data, ['personal', 'linkedin'], getVal('personal.linkedin'));
    setDeep(data, ['personal', 'github'], getVal('personal.github'));

    // Education summary
    setDeep(data, ['education', 'degree'], getVal('education.degree'));
    setDeep(data, ['education', 'branch'], getVal('education.branch'));
    setDeep(data, ['education', 'institute'], getVal('education.institute'));
    setDeep(data, ['education', 'timeline'], getVal('education.timeline'));
    // Arrays
    document.querySelectorAll('[data-array]')
      .forEach((holder) => {
        const key = holder.dataset.array; // e.g., education.sgpaBySem
        const arr = Array.from(holder.querySelectorAll('input')).map((i) => {
          let v = i.value.trim();
          if (i.type === 'number' && v !== ''){
            let n = parseFloat(v);
            if (Number.isFinite(n)){
              if (i.max !== '') n = Math.min(n, parseFloat(i.max));
              if (i.min !== '') n = Math.max(n, parseFloat(i.min));
              v = (Math.round(n * 100) / 100).toString();
            }
          }
          return v;
        }).filter((v) => v.length);
        setDeep(data, key.split('.'), arr);
      });
    // HS / SSC
    for (const k of ['higherSecondary', 'secondary']) {
      setDeep(data, ['education', k, 'year'], getVal(`education.${k}.year`));
      setDeep(data, ['education', k, 'exam'], getVal(`education.${k}.exam`));
      setDeep(data, ['education', k, 'board'], getVal(`education.${k}.board`));
      setDeep(data, ['education', k, 'score'], getVal(`education.${k}.score`));
    }

    // Dynamic lists
    setDeep(data, ['experience'], collectList('experience-list', (item) => ({
      title: q(item, '[data-name="title"]').value.trim(),
      org: q(item, '[data-name="org"]').value.trim(),
      orgUrl: q(item, '[data-name="orgUrl"]').value.trim(),
      start: q(item, '[data-name="start"]').value.trim(),
      end: q(item, '[data-name="end"]').value.trim(),
      items: q(item, '[data-name="items"]').value.split('\n').map((s) => s.trim()).filter(Boolean),
    })));

    setDeep(data, ['projects'], collectList('projects-list', (item) => ({
      name: q(item, '[data-name="name"]').value.trim(),
      tech: q(item, '[data-name="tech"]').value.trim(),
      repo: q(item, '[data-name="repo"]').value.trim(),
      items: q(item, '[data-name="items"]').value.split('\n').map((s) => s.trim()).filter(Boolean),
    })));

    setDeep(data, ['achievements'], collectList('achievements-list', (item) => (
      q(item, '[data-name="text"]').value.trim()
    )));

    setDeep(data, ['certifications'], collectList('certifications-list', (item) => (
      q(item, '[data-name="text"]').value.trim()
    )));

    // Certification links
    const linkStr = getVal('certificationLinks');
    setDeep(data, ['certificationLinks'], linkStr ? linkStr.split(',').map((s) => s.trim()).filter(Boolean) : []);

    return data;
  }

  function q(root, sel){ return (root || document).querySelector(sel); }
  function getVal(name){ const el = q(null, `[name="${CSS.escape(name)}"]`); return el ? el.value.trim() : ''; }
  function setDeep(obj, pathArr, value){
    let o = obj;
    for (let i = 0; i < pathArr.length - 1; i++) {
      const k = pathArr[i];
      if (!o[k]) o[k] = {};
      o = o[k];
    }
    o[pathArr[pathArr.length - 1]] = value;
  }
  function collectList(containerId, mapFn){
    return Array.from(document.getElementById(containerId).querySelectorAll('.repeat-item')).map(mapFn).filter((x) => {
      if (typeof x === 'string') return x.length > 0;
      return Object.values(x).some((v) => Array.isArray(v) ? v.length : String(v || '').length);
    });
  }

  function autosave(){
    formState = getFormStateFromDOM(formState);
    sessionStorage.setItem('resumeData', JSON.stringify(formState));
  }

  function getFormStateFromDOM(prev){
    // Keep previously uploaded images
    const base = JSON.parse(JSON.stringify(prev || {}));
    const data = getFormData();
    if (!data.images && base.images) data.images = base.images;
    return data;
  }

  function load(){
    try { return JSON.parse(sessionStorage.getItem('resumeData') || 'null'); } catch { return null; }
  }

  function restoreToForm(state){
    if (!state) return;
    // Personal/simple fields
    for (const el of form.querySelectorAll('input[name]')){
      const path = el.name.split('.');
      const val = path.reduce((o,k)=> (o||{})[k], state);
      if (typeof val === 'string') el.value = val;
    }
    // Arrays (sgpa/cgpa)
    document.querySelectorAll('[data-array]').forEach((holder) => {
      const key = holder.dataset.array;
      const arr = key.split('.').reduce((o,k)=> (o||{})[k], state);
      if (Array.isArray(arr)){
        holder.querySelectorAll('input').forEach((inp, i) => { inp.value = arr[i] ?? ''; });
      }
    });
    // Lists
    const rebuild = (key, tplId) => {
      const list = (state[key] || []);
      list.forEach((item) => {
        const tpl = document.getElementById(tplId).content.cloneNode(true);
        const root = tpl.querySelector('.repeat-item');
        if (key === 'experience'){
          root.querySelector('[data-name="title"]').value = item.title || '';
          root.querySelector('[data-name="org"]').value = item.org || '';
          root.querySelector('[data-name="orgUrl"]').value = item.orgUrl || '';
          root.querySelector('[data-name="start"]').value = item.start || '';
          root.querySelector('[data-name="end"]').value = item.end || '';
          root.querySelector('[data-name="items"]').value = (item.items || []).join('\n');
          document.getElementById('experience-list').appendChild(tpl);
        } else if (key === 'projects'){
          root.querySelector('[data-name="name"]').value = item.name || '';
          root.querySelector('[data-name="tech"]').value = item.tech || '';
          root.querySelector('[data-name="repo"]').value = item.repo || '';
          root.querySelector('[data-name="items"]').value = (item.items || []).join('\n');
          document.getElementById('projects-list').appendChild(tpl);
        } else if (key === 'achievements'){
          root.querySelector('[data-name="text"]').value = item || '';
          document.getElementById('achievements-list').appendChild(tpl);
        } else if (key === 'certifications'){
          root.querySelector('[data-name="text"]').value = item || '';
          document.getElementById('certifications-list').appendChild(tpl);
        }
      });
    };
    rebuild('experience', 'tpl-experience');
    rebuild('projects', 'tpl-projects');
    rebuild('achievements', 'tpl-achievements');
    rebuild('certifications', 'tpl-certifications');

    // Images previews
    if (state.images){
      for (const field of ['logo', 'photo']){
        if (state.images[field]){
          const zone = document.querySelector(`.drop[data-field="${field}"]`);
          const img = zone?.querySelector('img');
          if (img){
            img.src = `/uploads/${encodeURIComponent(state.images[field])}`;
            img.hidden = false;
          }
        }
      }
    }
  }
  
  // Re-apply phone mask after restoring saved values
  const pel = document.querySelector('input[name="personal.phone"][data-mask="phone91"]');
  if (pel) applyPhoneMask(pel);

  async function previewLatex(){
    const payload = getFormData();
    const res = await fetch('/api/preview-latex', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload)});
    const text = await res.text();
    latexPre.textContent = text;
  }

  async function previewPdf(){
    const payload = getFormData();
    const res = await fetch('/api/preview-pdf', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload)});
    if (!res.ok){
      const err = await res.json().catch(()=>({}));
      alert(err.error || 'PDF preview failed.');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    if (lastPdfUrl) URL.revokeObjectURL(lastPdfUrl);
    lastPdfUrl = url;
    pdfFrame.src = url;
    if (openPdfBtn){
      openPdfBtn.onclick = () => { if (lastPdfUrl) window.open(lastPdfUrl, '_blank', 'noopener'); };
    }
  }

  async function downloadTex(){
    const payload = getFormData();
    const res = await fetch('/api/download-latex', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload)});
    const blob = await res.blob();
    triggerDownload(blob, 'resume.tex');
  }

  async function downloadPdf(){
    const payload = getFormData();
    const res = await fetch('/api/download-pdf', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload)});
    if (!res.ok){
      const err = await res.json().catch(()=>({}));
      alert(err.error || 'PDF download failed.');
      return;
    }
    const blob = await res.blob();
    triggerDownload(blob, 'resume.pdf');
  }

  function triggerDownload(blob, filename){
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.click();
    setTimeout(()=> URL.revokeObjectURL(url), 2000);
  }

  // Debounced auto-preview LaTeX
  var t;
  function debouncePreview(){
    clearTimeout(t);
    t = setTimeout(previewLatex, 300);
  }
})();

