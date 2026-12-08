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
    label.textContent = 'Загружаем историю чата...';

    const stopBtn = document.createElement('button');
    stopBtn.type = 'button';
    stopBtn.textContent = 'Сохранить сейчас';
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

  function extractLanguage(codeBlockEl) {
    const temp = codeBlockEl.cloneNode(true);
    temp.querySelectorAll('pre, button, copy-button, mat-icon, gem-icon, svg').forEach((el) => el.remove());
    const text = (temp.textContent || '').trim();
    if (!text) return 'Code';
    const firstLine = text.split('\n')[0].trim();
    return firstLine.length <= 30 ? firstLine : 'Code';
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
      banner.update(`Встраиваем скриншоты: ${i + 1} / ${entries.length}...`);
      const dataUrl = await fetchImageAsDataUrl(src, liveImg);
      imgCache.set(src, dataUrl);
    }

    banner.update('Собираем HTML-файл...');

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
          cleanImg.alt = img.alt || 'Прикреплённое изображение';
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
        const cleanCode = rawCode.replace(/\r\n/g, '\n').replace(/\n+$/, '');
        const lang = extractLanguage(cb);
        const lineCount = cleanCode ? cleanCode.split('\n').length : 0;

        const card = document.createElement('div');
        card.className = 'code-card';
        card.setAttribute('data-lang', lang);

        const header = document.createElement('div');
        header.className = 'code-header';

        const metaSpan = document.createElement('span');
        metaSpan.className = 'code-meta';
        metaSpan.textContent = `${lang} · ${lineCount} стр.`;

        const actions = document.createElement('div');
        actions.className = 'code-actions';

        if (lineCount > 20) {
          const toggleBtn = document.createElement('button');
          toggleBtn.type = 'button';
          toggleBtn.className = 'code-btn js-toggle-code';
          toggleBtn.textContent = 'Свернуть';
          actions.appendChild(toggleBtn);
        }

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'code-btn js-copy-code';
        copyBtn.textContent = 'Копировать';
        actions.appendChild(copyBtn);

        header.appendChild(metaSpan);
        header.appendChild(actions);

        const newPre = document.createElement('pre');
        const newCode = document.createElement('code');
        newCode.textContent = cleanCode;
        newPre.appendChild(newCode);

        card.appendChild(header);
        card.appendChild(newPre);
        cb.replaceWith(card);
      });

      const section = document.createElement('section');
      section.className = isUser ? 'turn turn-user' : 'turn turn-model';
      section.setAttribute('data-role', isUser ? 'Вы' : 'Gemini');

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

    const htmlDocument = `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(chatTitle)}</title>
  <style>
    :root {
      --bg: #f6f8fa;
      --surface: #ffffff;
      --user-bg: #eef4ff;
      --user-border: #c7dbff;
      --border: #dfe3e8;
      --text: #1f2328;
      --muted: #656d76;
      --code-bg: #f6f8fa;
      --code-header: #eaeef2;
      --accent: #0b57d0;
    }
    [data-theme="dark"] {
      --bg: #0d1117;
      --surface: #161b22;
      --user-bg: #17253d;
      --user-border: #264373;
      --border: #30363d;
      --text: #e6edf3;
      --muted: #8b949e;
      --code-bg: #0d1117;
      --code-header: #21262d;
      --accent: #58a6ff;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: var(--bg);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      font-size: 14.5px;
      line-height: 1.55;
    }
    .topbar {
      position: sticky;
      top: 0;
      z-index: 100;
      background: var(--surface);
      border-bottom: 1px solid var(--border);
      padding: 10px 16px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .topbar-title { font-weight: 700; font-size: 15px; }
    .topbar-sub { font-size: 12px; color: var(--muted); }
    .controls { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
    .controls input {
      padding: 6px 10px;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: var(--bg);
      color: var(--text);
      font-size: 13px;
      width: 200px;
    }
    .btn {
      padding: 6px 10px;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: var(--bg);
      color: var(--text);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn:hover { border-color: var(--accent); color: var(--accent); }
    .btn-primary {
      background: var(--accent);
      border-color: var(--accent);
      color: #ffffff;
    }
    .btn-primary:hover { opacity: 0.9; color: #ffffff; }
    main { max-width: 960px; margin: 20px auto; padding: 0 16px 40px; }
    .turn {
      margin-bottom: 16px;
      padding: 14px 18px;
      border-radius: 12px;
      border: 1px solid var(--border);
      background: var(--surface);
    }
    .turn-user { background: var(--user-bg); border-color: var(--user-border); }
    .turn.is-hidden { display: none; }
    .turn-role {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--muted);
      margin-bottom: 8px;
    }
    .preserved-attachment {
      display: inline-block;
      margin: 2px 6px 6px 0;
      padding: 3px 9px;
      border-radius: 6px;
      background: var(--code-header);
      border: 1px solid var(--border);
      font-size: 12px;
      font-weight: 600;
    }
    .preserved-image {
      display: block;
      max-width: 100%;
      max-height: 540px;
      width: auto;
      height: auto;
      margin: 8px 0;
      border-radius: 8px;
      border: 1px solid var(--border);
    }
    .code-card {
      margin: 10px 0;
      border: 1px solid var(--border);
      border-radius: 8px;
      overflow: hidden;
      background: var(--code-bg);
    }
    .code-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 6px 10px;
      background: var(--code-header);
      border-bottom: 1px solid var(--border);
      font-size: 12px;
      font-weight: 600;
      color: var(--muted);
    }
    .code-actions { display: flex; gap: 6px; }
    .code-btn {
      padding: 3px 8px;
      border-radius: 6px;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--text);
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
    }
    .code-btn:hover { border-color: var(--accent); color: var(--accent); }
    .code-card.collapsed pre { display: none; }
    pre {
      margin: 0;
      padding: 12px;
      overflow-x: auto;
      font-family: Consolas, ui-monospace, SFMono-Regular, monospace;
      font-size: 12.5px;
      line-height: 1.45;
    }
    code {
      font-family: Consolas, ui-monospace, SFMono-Regular, monospace;
      font-size: 12.5px;
    }
    table { width: 100%; border-collapse: collapse; margin: 10px 0; font-size: 13px; }
    th, td { border: 1px solid var(--border); padding: 6px 8px; text-align: left; }
    th { background: var(--code-header); }
    blockquote {
      margin: 10px 0;
      padding: 4px 12px;
      border-left: 3px solid var(--accent);
      color: var(--muted);
    }
    a { color: var(--accent); word-break: break-word; }
    @media print {
      .topbar, .code-actions { display: none !important; }
      .code-card.collapsed pre { display: block !important; }
      main { max-width: none; margin: 0; padding: 0; }
      pre {
        white-space: pre-wrap;
        overflow-wrap: anywhere;
        overflow: visible;
        font-size: 10.5px;
      }
      .preserved-image { break-inside: avoid; }
    }
  </style>
</head>
<body>
  <header class="topbar">
    <div>
      <div class="topbar-title">${escapeHtml(chatTitle)}</div>
      <div class="topbar-sub">Сообщений: <span id="msg-count">${turns.length}</span> · Экспорт: ${escapeHtml(exportDate)}</div>
    </div>
    <div class="controls">
      <input id="search-input" type="search" placeholder="Поиск по чату...">
      <button id="btn-toggle-all" class="btn" type="button">Свернуть весь код</button>
      <button id="btn-copy-ai" class="btn btn-primary" type="button">Скопировать для ИИ</button>
      <button id="btn-dl-md" class="btn" type="button">Скачать .md</button>
      <button id="btn-theme" class="btn" type="button">Тёмная тема</button>
    </div>
  </header>

  <main id="chat-root">
    ${wrapper.innerHTML}
  </main>

  <script>
    (function () {
      const turns = Array.from(document.querySelectorAll('.turn'));
      const countEl = document.getElementById('msg-count');
      const searchInput = document.getElementById('search-input');
      const btnToggleAll = document.getElementById('btn-toggle-all');
      const btnCopyAi = document.getElementById('btn-copy-ai');
      const btnDlMd = document.getElementById('btn-dl-md');
      const btnTheme = document.getElementById('btn-theme');

      searchInput.addEventListener('input', () => {
        const q = searchInput.value.trim().toLowerCase();
        let visible = 0;
        turns.forEach((turn) => {
          const match = !q || turn.textContent.toLowerCase().includes(q);
          turn.classList.toggle('is-hidden', !match);
          if (match) visible++;
        });
        countEl.textContent = q ? visible + ' из ' + turns.length : String(turns.length);
      });

      document.addEventListener('click', async (e) => {
        const target = e.target;
        if (!(target instanceof HTMLElement)) return;

        if (target.classList.contains('js-toggle-code')) {
          const card = target.closest('.code-card');
          if (!card) return;
          const collapsed = card.classList.toggle('collapsed');
          target.textContent = collapsed ? 'Развернуть' : 'Свернуть';
        }

        if (target.classList.contains('js-copy-code')) {
          const card = target.closest('.code-card');
          const code = card?.querySelector('pre code')?.textContent || '';
          try {
            await navigator.clipboard.writeText(code);
            const old = target.textContent;
            target.textContent = 'Скопировано!';
            setTimeout(() => { target.textContent = old; }, 1200);
          } catch {}
        }
      });

      let allCollapsed = false;
      btnToggleAll.addEventListener('click', () => {
        allCollapsed = !allCollapsed;
        document.querySelectorAll('.code-card').forEach((card) => {
          card.classList.toggle('collapsed', allCollapsed);
          const btn = card.querySelector('.js-toggle-code');
          if (btn) btn.textContent = allCollapsed ? 'Развернуть' : 'Свернуть';
        });
        btnToggleAll.textContent = allCollapsed ? 'Развернуть весь код' : 'Свернуть весь код';
      });

      function buildMarkdown() {
        const parts = ['# ' + document.title];
        turns.forEach((turn) => {
          const role = turn.getAttribute('data-role') || 'Сообщение';
          const clone = turn.querySelector('.turn-body').cloneNode(true);
          clone.querySelectorAll('.code-card').forEach((card) => {
            const lang = card.getAttribute('data-lang') || '';
            const code = card.querySelector('pre code')?.textContent || '';
            const fence = code.includes('\`\`\`') ? '\`\`\`\`' : '\`\`\`';
            const preText = document.createTextNode('\\n\\n' + fence + lang + '\\n' + code + '\\n' + fence + '\\n\\n');
            card.replaceWith(preText);
          });
          clone.querySelectorAll('img').forEach((img) => {
            img.replaceWith(document.createTextNode('\\n[Изображение: ' + (img.alt || 'скриншот') + ']\\n'));
          });
          const text = (clone.textContent || '').replace(/\\n{3,}/g, '\\n\\n').trim();
          if (text) parts.push('## ' + role + '\\n\\n' + text);
        });
        return parts.join('\\n\\n---\\n\\n') + '\\n';
      }

      btnCopyAi.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(buildMarkdown());
          btnCopyAi.textContent = 'Скопировано!';
          setTimeout(() => { btnCopyAi.textContent = 'Скопировать для ИИ'; }, 1500);
        } catch {
          alert('Не удалось скопировать в буфер — используйте кнопку «Скачать .md».');
        }
      });

      btnDlMd.addEventListener('click', () => {
        const md = buildMarkdown();
        const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = (document.title || 'gemini-chat') + '.md';
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      });

      btnTheme.addEventListener('click', () => {
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        document.documentElement.setAttribute('data-theme', isDark ? 'light' : 'dark');
        btnTheme.textContent = isDark ? 'Тёмная тема' : 'Светлая тема';
      });
    })();
  </script>
</body>
</html>`;

    const safeFileName = (chatTitle || 'gemini-chat')
      .replace(/[\\/:*?"<>|]/g, '_')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 120);

    const blob = new Blob([htmlDocument], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeFileName}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } finally {
    banner.remove();
    window.__geminiExportRunning = false;
  }
})();