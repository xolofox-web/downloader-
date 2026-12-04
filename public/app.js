(() => {
  'use strict';

  /* ---------- ELEMENTS ---------- */
  const themeToggle = document.getElementById('themeToggle');
  const urlForm = document.getElementById('urlForm');
  const urlInput = document.getElementById('urlInput');
  const inputWrap = document.getElementById('inputWrap');
  const pasteBtn = document.getElementById('pasteBtn');
  const submitBtn = document.getElementById('submitBtn');
  const btnText = submitBtn.querySelector('.btn-text');
  const spinner = submitBtn.querySelector('.spinner');
  const statusMessage = document.getElementById('statusMessage');
  const resultSection = document.getElementById('resultSection');
  const resultContainer = document.getElementById('resultContainer');

  /* ---------- ALLOWED PLATFORMS ---------- */
  const ALLOWED_DOMAINS = [
    'tiktok.com', 'instagram.com', 'instagr.am', 'youtube.com', 'youtu.be',
    'spotify.com', 'spotify.link', 'facebook.com', 'fb.watch', 'fb.com',
    'twitter.com', 'x.com', 't.co', 'pinterest.com', 'pin.it'
  ];

  function isAllowedPlatform(urlString) {
    try {
      const url = new URL(urlString);
      const host = url.hostname.toLowerCase().replace(/^www\./, '');
      return ALLOWED_DOMAINS.some(domain => host === domain || host.endsWith('.' + domain));
    } catch {
      return false;
    }
  }

  /* ---------- THEME ---------- */
  const html = document.documentElement;
  const savedTheme = localStorage.getItem('theme') || 'dark';
  html.setAttribute('data-theme', savedTheme);

  themeToggle.addEventListener('click', () => {
    const newTheme = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    html.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
  });

  /* ---------- MESSAGE ---------- */
  function showMessage(text, type = '') {
    statusMessage.textContent = text;
    statusMessage.className = 'message' + (type ? ' ' + type : '');
  }

  /* ---------- LOADING ---------- */
  function setLoading(isLoading) {
    submitBtn.disabled = isLoading;
    pasteBtn.disabled = isLoading;
    btnText.textContent = isLoading ? 'Proses' : 'Unduh';
    spinner.hidden = !isLoading;
  }

  /* ---------- PASTE ---------- */
  pasteBtn.addEventListener('click', async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        urlInput.value = text;
        validateInput();
        showMessage('Tautan ditempel.', 'success');
      } else {
        showMessage('Clipboard kosong.', 'error');
      }
    } catch {
      showMessage('Izin clipboard ditolak.', 'error');
    }
  });

  /* ---------- REAL-TIME VALIDATION ---------- */
  let validateTimer;
  function validateInput() {
    clearTimeout(validateTimer);
    validateTimer = setTimeout(() => {
      const v = urlInput.value.trim();
      inputWrap.classList.remove('valid', 'invalid');
      if (!v) return;

      let parsed;
      try { parsed = new URL(v); } catch { return; }
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return;

      if (isAllowedPlatform(v)) {
        inputWrap.classList.add('valid');
      } else if (parsed.hostname.includes('.')) {
        inputWrap.classList.add('invalid');
      }
    }, 280);
  }
  urlInput.addEventListener('input', validateInput);
  urlInput.addEventListener('blur', validateInput);

  /* ---------- RENDER RESULT ---------- */
  function renderResult(data) {
    if (!data.medias || data.medias.length === 0) {
      resultSection.classList.add('active');
      resultContainer.innerHTML = `
        <div class="empty-state">
          <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="9"/><path d="M12 8v5"/><circle cx="12" cy="16" r="0.6" fill="currentColor"/>
          </svg>
          <p>Tautan tidak dapat diproses saat ini.</p>
        </div>`;
      return;
    }

    const thumbStyle = data.thumbnail
      ? `style="background-image:url('${data.thumbnail}')"`
      : '';
    const thumbContent = data.thumbnail
      ? ''
      : `<svg class="thumb-placeholder" viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/></svg>`;

    const author = data.author || '';
    const platform = data.platform?.label || 'Media';

    const downloadsHTML = data.medias.map(media => {
      const safeTitle = (data.title || 'Zylink_Download').replace(/[^a-zA-Z0-9_\-]/g, '_');
      const ext = media.extension || 'mp4';
      const filename = `${safeTitle}.${ext}`;
      const proxyUrl = `/api/proxy?url=${encodeURIComponent(media.url)}&filename=${encodeURIComponent(filename)}`;

      return `
        <div class="download-item">
          <div class="download-info">
            <span class="dl-label">${media.label}</span>
            <span class="dl-sub">${media.size || 'Kualitas terbaik'}</span>
          </div>
          <button class="download-btn" data-url="${proxyUrl}" data-filename="${filename}" aria-label="Unduh ${media.label}">
            Unduh
          </button>
        </div>`;
    }).join('');

    resultContainer.innerHTML = `
      <div class="result-card">
        <div class="result-media">
          <div class="result-thumb" ${thumbStyle}>${thumbContent}</div>
          <div class="result-meta">
            <span class="result-badge">${platform}</span>
            <h3>${data.title || 'Tanpa Judul'}</h3>
            ${author ? `<p class="result-author">${author}</p>` : ''}
          </div>
        </div>
        <div class="download-list">${downloadsHTML}</div>
      </div>`;

    resultSection.classList.add('active');

    resultContainer.querySelectorAll('.download-btn').forEach(btn => {
      btn.addEventListener('click', handleDownloadClick);
    });
  }

  /* ---------- DOWNLOAD HANDLER ---------- */
  async function handleDownloadClick(e) {
    const btn = e.currentTarget;
    const url = btn.getAttribute('data-url');
    const filename = btn.getAttribute('data-filename');
    const originalText = btn.innerHTML;

    btn.innerHTML = `<span class="spinner" style="width:12px;height:12px;border-width:2px;border-top-color:var(--accent-fg);"></span>`;
    btn.disabled = true;

    showMessage('Mengunduh file… Mohon tunggu.', '');

    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error('Server menolak permintaan unduhan.');

      const blob = await response.blob();
      if (blob.size < 10000) throw new Error('Gagal: File kosong atau terputus.');

      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(downloadUrl);

      showMessage('File berhasil diunduh.', 'success');
    } catch (error) {
      showMessage(error.message, 'error');
    } finally {
      btn.innerHTML = originalText;
      btn.disabled = false;
    }
  }

  /* ---------- FORM SUBMIT ---------- */
  urlForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const url = urlInput.value.trim();

    if (!url) return showMessage('Tempel tautan terlebih dahulu.', 'error');

    if (!isAllowedPlatform(url)) {
      return showMessage(
        'Platform tidak didukung. Gunakan tautan dari TikTok, Instagram, YouTube, Spotify, Facebook, X, atau Pinterest.',
        'error'
      );
    }

    setLoading(true);
    showMessage('');

    resultSection.classList.add('active');
    resultContainer.innerHTML = `
      <div class="loading-state">
        <span class="spinner spinner-light"></span>
        <p>Memproses tautan…</p>
      </div>`;

    try {
      const response = await fetch('/api/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url })
      });

      const json = await response.json();
      if (!response.ok || !json.ok) {
        throw new Error(json.error?.message || 'Gagal memproses tautan.');
      }

      if (json.data.medias && json.data.medias.length > 0) {
        renderResult(json.data);
        showMessage('Siap diunduh.', 'success');
      } else {
        resultSection.classList.remove('active');
        showMessage('API tidak mengembalikan tautan unduhan untuk konten ini. Coba tautan lain.', 'error');
      }
    } catch (error) {
      resultSection.classList.remove('active');
      showMessage(error.message, 'error');
    } finally {
      setLoading(false);
    }
  });

  /* ---------- FAQ ACCORDION ---------- */
  document.querySelectorAll('.faq-item').forEach(item => {
    const question = item.querySelector('.faq-question');
    question.addEventListener('click', () => {
      const isOpen = item.classList.contains('open');

      // Tutup semua item lain (accordion exclusivity)
      document.querySelectorAll('.faq-item').forEach(i => {
        i.classList.remove('open');
        i.querySelector('.faq-question').setAttribute('aria-expanded', 'false');
      });

      if (!isOpen) {
        item.classList.add('open');
        question.setAttribute('aria-expanded', 'true');
      }
    });
  });

})();