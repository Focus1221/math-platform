(async () => {
  if (window.__geminiExportRunning) {
    return;
  }

  const initialTurns = document.querySelectorAll('user-query, model-response');
  if (initialTurns.length === 0) {
    alert('Сообщения чата не найдены на этой странице.');
    return;
  }

  window.__geminiExportRunning = true;

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function findScrollContainer() {
    const scrollers = Array.from(document.querySelectorAll('infinite-scroller'));
    const activeScroller = scrollers.find(
      (el) =>
        el.querySelector('user-query, model-response') &&
        el.scrollHeight > el.clientHeight + 20
    );
    if (activeScroller) return activeScroller;

    let node = document.querySelector('user-query, model-response');
    while (node && node !== document.body && node !== document.documentElement) {
      const style = window.getComputedStyle(node);
      if (/(auto|scroll)/i.test(style.overflowY) && node.scrollHeight > node.clientHeight + 20) {
        return node;
      }
      node = node.parentElement;
    }
    return null;
  }

  function createStatusBanner(onStop) {
    const existing = document.getElementById('gemini-export-status');
    if (existing) existing.remove();

    const box = document.createElement('div');
    box.id = 'gemini-export-status';
    box.style.position = 'fixed';
    box.style.top = '16px';
    box.style.right = '16px';
    box.style.zIndex = '2147483647';
    box.style.background = '#1f1f1f';
    box.style.color = '#ffffff';
    box.style.padding = '10px 14px';
    box.style.borderRadius = '10px';
    box.style.boxShadow = '0 4px 16px rgba(0,0,0,0.3)';
    box.style.fontFamily = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif';
    box.style.fontSize = '13px';
    box.style.display = 'flex';
    box.style.alignItems = 'center';
    box.style.gap = '10px';

    const label = document.createElement('span');
    label.textContent = 'Загружаем историю чата для PDF...';

    const stopBtn = document.createElement('button');
    stopBtn.type = 'button';
    stopBtn.textContent = 'Печатать сейчас';
    stopBtn.style.background = '#0b57d0';
    stopBtn.style.color = '#ffffff';
    stopBtn.style.border = '0';
    stopBtn.style.borderRadius = '6px';
    stopBtn.style.padding = '5px 9px';
    stopBtn.style.fontSize = '12px';
    stopBtn.style.fontWeight = '600';
    stopBtn.style.cursor = 'pointer';
    stopBtn.addEventListener('click', onStop);

    box.appendChild(label);
    box.appendChild(stopBtn);
    document.body.appendChild(box);

    return {
      update(text) {
        label.textContent = text;
      },
      hideStop() {
        stopBtn.style.display = 'none';
      },
      remove() {
        box.remove();
      }
    };
  }

  async function blobToDataUrl(blob) {
    const buf = await blob.arrayBuffer();
    const bytes = new Uint8Array(buf);
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return `data:${blob.type || 'image/png'};base64,${btoa(binary)}`;
  }

  async function fetchImageAsDataUrl(src, liveImg) {
    if (!src) return '';
    if (src.startsWith('data:')) return src;

    if (src.startsWith('blob:')) {
      try {
        const res = await fetch(src);
        if (res.ok) return await blobToDataUrl(await res.blob());
      } catch {}
    }

    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      try {
        const resp = await chrome.runtime.sendMessage({
          type: 'FETCH_IMAGE_DATA_URL',
          url: src
        });
        if (resp && resp.dataUrl) {
          return resp.dataUrl;
        }
      } catch {}
    }

    try {
      if (liveImg && liveImg.complete && liveImg.naturalWidth > 0) {
        const canvas = document.createElement('canvas');
        canvas.width = liveImg.naturalWidth;
        canvas.height = liveImg.naturalHeight;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(liveImg, 0, 0);
          return canvas.toDataURL('image/png');
        }
      }
    } catch {}

    return src;
  }

  let stopRequested = false;
  const banner = createStatusBanner(() => {
    stopRequested = true;
  });

  try {
    const scroller = findScrollContainer();
    if (scroller) {
      let lastCount = document.querySelectorAll('user-query, model-response').length;
      let lastHeight = scroller.scrollHeight;
      let idleRounds = 0;

      for (let round = 0; round < 120 && !stopRequested; round++) {
        banner.update(`Загружаем историю чата... сообщений: ${lastCount}`);
        scroller.scrollTop = 0;
        scroller.dispatchEvent(new Event('scroll', { bubbles: true }));
        await sleep(700);

        const currentCount = document.querySelectorAll('user-query, model-response').length;
        const currentHeight = scroller.scrollHeight;
        const spinner = scroller.querySelector('mat-progress-spinner, chat-loading-animation');
        const hasVisibleSpinner = Boolean(spinner && spinner.offsetParent !== null);

        if (currentCount > lastCount || currentHeight > lastHeight + 10) {
          lastCount = currentCount;
          lastHeight = currentHeight;
          idleRounds = 0;
        } else if (hasVisibleSpinner) {
          idleRounds = 0;
        } else {
          idleRounds++;
          if (idleRounds === 1 || idleRounds === 2) {
            scroller.scrollTop = Math.min(160, scroller.scrollHeight);
            scroller.dispatchEvent(new Event('scroll', { bubbles: true }));
            await sleep(120);
            scroller.scrollTop = 0;
            scroller.dispatchEvent(new Event('scroll', { bubbles: true }));
          }
          if (idleRounds >= 4) break;
        }
      }
    }

    const turns = document.querySelectorAll('user-query, model-response');
    if (turns.length === 0) {
      alert('Сообщения чата не найдены на этой странице.');
      return;
    }

    banner.hideStop();

    const imgUrlToEl = new Map();
    turns.forEach((node) => {
      node.querySelectorAll('img').forEach((img) => {
        if (img.closest('user-profile-picture')) return;
        const src = img.currentSrc || img.getAttribute('src') || img.src || '';
        if (src && !imgUrlToEl.has(src)) {
          imgUrlToEl.set(src, img);
        }
      });
    });

    const imgCache = new Map();
    const entries = Array.from(imgUrlToEl.entries());
    for (let i = 0; i < entries.length; i++) {
      const [src, liveImg] = entries[i];
      banner.update(`Подготавливаем изображения: ${i + 1} / ${entries.length}...`);
      imgCache.set(src, await fetchImageAsDataUrl(src, liveImg));
    }

    banner.update('Открываем окно печати PDF...');

    const REMOVE_SELECTORS = [
      'script',
      'style',
      'iframe',
      '.cdk-visually-hidden',
      '.visually-hidden',
      '.sr-only',
      'message-actions',
      'tts-control-v2',
      'model-response-disclaimers',
      'election-info-disclaimer',
      'finance-info-disclaimer',
      'freemium-rag-disclaimer',
      'hallucination-disclaimer',
      'condensed-tos-disclaimer',
      'follow-up',
      'thinking-overlay',
      'copy-button',
      'regenerate-button',
      'thumb-up-button',
      'thumb-down-button',
      'user-profile-picture',
      'mat-icon',
      'gem-icon',
      'gem-icon-button',
      'gem-button'
    ].join(',');

    const chatTitle = (document.title || 'Gemini Chat').replace(/\s*-\s*Google Gemini$/i, '').trim();
    const exportDate = new Date().toLocaleString('ru-RU');
    const wrapper = document.createElement('div');

    turns.forEach((node, idx) => {
      const isUser = node.tagName === 'USER-QUERY';
      const source = isUser
        ? node.querySelector('user-query-content') || node
        : node.querySelector('model-response-content') ||
          node.querySelector('message-content') ||
          node;

      const clone = source.cloneNode(true);

      clone.querySelectorAll('user-query-file-preview').forEach((preview) => {
        const img = preview.querySelector('img');
        if (img) {
          const key = img.currentSrc || img.getAttribute('src') || img.src || '';
          const cleanImg = document.createElement('img');
          cleanImg.src = imgCache.get(key) || key;
          cleanImg.alt = img.alt || 'Изображение';
          cleanImg.className = 'preserved-image';
          preview.replaceWith(cleanImg);
          return;
        }
        preview.querySelectorAll('mat-icon, gem-icon, svg').forEach((el) => el.remove());
        const fileLabel = (preview.textContent || '').replace(/\s+/g, ' ').trim();
        if (fileLabel && fileLabel !== '<>') {
          const badge = document.createElement('span');
          badge.className = 'preserved-attachment';
          badge.textContent = `Файл: ${fileLabel}`;
          preview.replaceWith(badge);
        } else {
          preview.remove();
        }
      });

      clone.querySelectorAll(REMOVE_SELECTORS).forEach((el) => el.remove());

      clone.querySelectorAll('button').forEach((btn) => {
        const img = btn.querySelector('img');
        if (img) {
          const key = img.currentSrc || img.getAttribute('src') || img.src || '';
          const cleanImg = document.createElement('img');
          cleanImg.src = imgCache.get(key) || key;
          cleanImg.alt = img.alt || '';
          cleanImg.className = 'preserved-image';
          btn.replaceWith(cleanImg);
        } else {
          btn.remove();
        }
      });

      clone.querySelectorAll('img').forEach((img) => {
        const key = img.currentSrc || img.getAttribute('src') || img.src || '';
        if (imgCache.has(key)) {
          img.src = imgCache.get(key);
        }
        img.classList.add('preserved-image');
      });

      if (isUser) {
        clone.querySelectorAll('h1, h2, h3, h4, h5, h6, span, div, p').forEach((el) => {
          if (el.children.length > 0) return;
          const text = (el.textContent || '').trim();
          if (/^(Ваш запрос|Your prompt)\b/i.test(text)) {
            el.remove();
          }
        });
      }

      clone.querySelectorAll('code-block').forEach((cb) => {
        const pre = cb.querySelector('pre');
        const rawCode = (pre ? pre.textContent : cb.textContent) || '';
        const newPre = document.createElement('pre');
        const newCode = document.createElement('code');
        newCode.textContent = rawCode.replace(/\r\n/g, '\n').replace(/\n+$/, '');
        newPre.appendChild(newCode);
        cb.replaceWith(newPre);
      });

      const section = document.createElement('section');
      section.className = isUser ? 'turn turn-user' : 'turn turn-model';

      const roleBar = document.createElement('div');
      roleBar.className = 'turn-role';
      roleBar.textContent = `${isUser ? 'Вы' : 'Gemini'} · #${idx + 1}`;

      const body = document.createElement('div');
      body.className = 'turn-body';
      body.appendChild(clone);

      section.appendChild(roleBar);
      section.appendChild(body);
      wrapper.appendChild(section);
    });

    const printHtml = `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(chatTitle)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      color: #1f2328;
      background: #ffffff;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      font-size: 12.5px;
      line-height: 1.5;
    }
    .doc-header {
      border-bottom: 1.5px solid #d0d7de;
      padding-bottom: 8px;
      margin-bottom: 14px;
    }
    .doc-title { font-size: 16px; font-weight: 700; }
    .doc-meta { font-size: 11px; color: #656d76; margin-top: 2px; }
    .turn {
      margin-bottom: 12px;
      padding: 10px 13px;
      border: 1px solid #d0d7de;
      border-radius: 8px;
    }
    .turn-user {
      background: #f0f6ff;
      border-color: #b6d4fe;
    }
    .turn-role {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      color: #57606a;
      margin-bottom: 6px;
    }
    .preserved-attachment {
      display: inline-block;
      margin: 2px 6px 4px 0;
      padding: 2px 7px;
      border-radius: 4px;
      background: #eaeef2;
      font-size: 11px;
      font-weight: 600;
    }
    .preserved-image {
      display: block;
      max-width: 100%;
      max-height: 460px;
      width: auto;
      height: auto;
      margin: 6px 0;
      border-radius: 6px;
      border: 1px solid #d0d7de;
      break-inside: avoid;
    }
    pre {
      margin: 8px 0;
      padding: 8px 10px;
      background: #f6f8fa;
      border: 1px solid #d0d7de;
      border-radius: 6px;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
      font-family: Consolas, ui-monospace, SFMono-Regular, monospace;
      font-size: 10.5px;
      line-height: 1.4;
    }
    code {
      font-family: Consolas, ui-monospace, SFMono-Regular, monospace;
      font-size: 11px;
    }
    table { width: 100%; border-collapse: collapse; margin: 8px 0; font-size: 11.5px; }
    th, td { border: 1px solid #d0d7de; padding: 5px 7px; text-align: left; }
    th { background: #eaeef2; }
    blockquote {
      margin: 8px 0;
      padding: 3px 10px;
      border-left: 3px solid #0b57d0;
      color: #57606a;
    }
  </style>
</head>
<body>
  <div class="doc-header">
    <div class="doc-title">${escapeHtml(chatTitle)}</div>
    <div class="doc-meta">Сообщений: ${turns.length} · Экспорт: ${escapeHtml(exportDate)}</div>
  </div>
  ${wrapper.innerHTML}
</body>
</html>`;

    const existingFrame = document.getElementById('gemini-pdf-print-frame');
    if (existingFrame) existingFrame.remove();

    const iframe = document.createElement('iframe');
    iframe.id = 'gemini-pdf-print-frame';
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.srcdoc = printHtml;

    await new Promise((resolve) => {
      iframe.onload = () => resolve();
      document.body.appendChild(iframe);
    });

    await sleep(300);
    banner.remove();

    if (iframe.contentWindow) {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    }

    setTimeout(() => iframe.remove(), 60_000);
  } finally {
    banner.remove();
    window.__geminiExportRunning = false;
  }
})();