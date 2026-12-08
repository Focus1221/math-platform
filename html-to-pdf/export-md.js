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
      remove() {
        box.remove();
      }
    };
  }

  async function loadFullChat() {
    const scroller = findScrollContainer();
    if (!scroller) return;

    let stopRequested = false;
    const banner = createStatusBanner(() => {
      stopRequested = true;
    });

    try {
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
          if (idleRounds >= 4) {
            break;
          }
        }
      }
    } finally {
      banner.remove();
    }
  }

  try {
    await loadFullChat();

    const turns = document.querySelectorAll('user-query, model-response');
    if (turns.length === 0) {
      alert('Сообщения чата не найдены на этой странице.');
      return;
    }

    const REMOVE_SELECTORS = [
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
      'gem-button',
      'svg'
    ].join(',');

    const codePlaceholders = [];

    function saveCodeBlock(code, lang) {
      const cleanCode = code.replace(/\r\n/g, '\n').replace(/\n+$/, '');
      const backtickRuns = cleanCode.match(/`+/g) || [];
      const maxRun = backtickRuns.reduce((m, s) => Math.max(m, s.length), 0);
      const fence = '`'.repeat(Math.max(3, maxRun + 1));
      const cleanLang = (lang || '').replace(/[^a-zA-Z0-9_+#.-]/g, '');
      const token = `@@CODEBLOCK_${codePlaceholders.length}@@`;
      codePlaceholders.push(`${fence}${cleanLang}\n${cleanCode}\n${fence}`);
      return `\n\n${token}\n\n`;
    }

    function extractLanguageFromCodeBlock(codeBlockEl) {
      const temp = codeBlockEl.cloneNode(true);
      temp.querySelectorAll('pre, button, copy-button, mat-icon, gem-icon, svg').forEach((el) => el.remove());
      const text = (temp.textContent || '').trim();
      if (!text) return '';
      const firstLine = text.split('\n')[0].trim();
      return firstLine.length <= 30 ? firstLine : '';
    }

    function convertTable(tableEl) {
      const rows = Array.from(tableEl.querySelectorAll('tr'));
      if (rows.length === 0) return '';

      const matrix = rows
        .map((tr) =>
          Array.from(tr.children)
            .filter((cell) => cell.tagName === 'TH' || cell.tagName === 'TD')
            .map((cell) =>
              nodeToMarkdown(cell, 0)
                .replace(/\n+/g, ' ')
                .replace(/\|/g, '\\|')
                .trim()
            )
        )
        .filter((row) => row.length > 0);

      if (matrix.length === 0) return '';

      const colCount = Math.max(...matrix.map((r) => r.length));
      const pad = (row) => {
        const copy = row.slice();
        while (copy.length < colCount) copy.push('');
        return `| ${copy.join(' | ')} |`;
      };

      const header = pad(matrix[0]);
      const sep = `| ${Array(colCount).fill('---').join(' | ')} |`;
      const body = matrix.slice(1).map(pad);

      return `\n\n${[header, sep, ...body].join('\n')}\n\n`;
    }

    function nodeToMarkdown(node, listDepth = 0) {
      if (node.nodeType === Node.TEXT_NODE) {
        return (node.nodeValue || '').replace(/[ \t]+/g, ' ');
      }

      if (node.nodeType !== Node.ELEMENT_NODE) {
        return '';
      }

      const tag = node.tagName;

      if (tag === 'CODE-BLOCK') {
        const pre = node.querySelector('pre');
        const code = pre ? pre.textContent || '' : node.textContent || '';
        const lang = extractLanguageFromCodeBlock(node);
        return saveCodeBlock(code, lang);
      }

      if (tag === 'PRE') {
        return saveCodeBlock(node.textContent || '', '');
      }

      if (tag === 'CODE') {
        const txt = (node.textContent || '').replace(/\r\n/g, '\n');
        if (!txt) return '';
        if (txt.includes('`')) {
          return `\`\` ${txt} \`\``;
        }
        return `\`${txt}\``;
      }

      if (tag === 'BR') return '\n';
      if (tag === 'HR') return '\n\n---\n\n';
      if (tag === 'TABLE') return convertTable(node);

      if (tag === 'IMG') {
        const alt = (node.getAttribute('alt') || 'изображение').trim();
        return `\n[Изображение: ${alt}]\n`;
      }

      if (tag === 'UL' || tag === 'OL') {
        const isOrdered = tag === 'OL';
        const items = Array.from(node.children).filter((child) => child.tagName === 'LI');
        const lines = items.map((li, idx) => {
          const prefix = `${'  '.repeat(listDepth)}${isOrdered ? `${idx + 1}. ` : '- '}`;
          const content = Array.from(li.childNodes)
            .map((child) => nodeToMarkdown(child, listDepth + 1))
            .join('')
            .trim()
            .replace(/\n{3,}/g, '\n\n')
            .replace(/\n(?!  )/g, `\n${'  '.repeat(listDepth + 1)}`);
          return `${prefix}${content}`;
        });
        return `\n\n${lines.join('\n')}\n\n`;
      }

      const inner = Array.from(node.childNodes)
        .map((child) => nodeToMarkdown(child, listDepth))
        .join('');

      if (/^H[1-6]$/.test(tag)) {
        const level = Number(tag[1]);
        const text = inner.trim();
        return text ? `\n\n${'#'.repeat(level)} ${text}\n\n` : '';
      }

      if (tag === 'STRONG' || tag === 'B') {
        const text = inner.trim();
        return text ? `**${text}**` : '';
      }

      if (tag === 'EM' || tag === 'I') {
        const text = inner.trim();
        return text ? `*${text}*` : '';
      }

      if (tag === 'A') {
        const text = inner.trim();
        const href = node.getAttribute('href') || '';
        if (!text) return '';
        if (/^(https?:|mailto:)/i.test(href) && href !== text) {
          return `[${text}](${href})`;
        }
        return text;
      }

      if (tag === 'BLOCKQUOTE') {
        const text = inner.trim();
        if (!text) return '';
        const quoted = text
          .split('\n')
          .map((line) => `> ${line}`)
          .join('\n');
        return `\n\n${quoted}\n\n`;
      }

      if (tag === 'P') {
        const text = inner.trim();
        return text ? `\n\n${text}\n\n` : '';
      }

      if (
        tag === 'DIV' ||
        tag === 'SECTION' ||
        tag === 'ARTICLE' ||
        tag === 'RESPONSE-ELEMENT'
      ) {
        return inner.trim() ? `\n${inner}\n` : '';
      }

      return inner;
    }

    const chatTitle = (document.title || 'Gemini Chat').replace(/\s*-\s*Google Gemini$/i, '').trim();
    const sections = [`# ${chatTitle}`];

    turns.forEach((node) => {
      const isUser = node.tagName === 'USER-QUERY';
      const source = isUser
        ? node.querySelector('user-query-content') || node
        : node.querySelector('model-response-content') ||
          node.querySelector('message-content') ||
          node;

      const clone = source.cloneNode(true);
      const attachments = [];

      clone.querySelectorAll('user-query-file-preview').forEach((preview) => {
        const img = preview.querySelector('img');
        if (img) {
          const alt = (img.alt || 'скриншот').trim();
          attachments.push(`[Прикреплённое изображение: ${alt}]`);
          preview.remove();
          return;
        }

        preview.querySelectorAll('mat-icon, gem-icon, svg').forEach((el) => el.remove());
        const label = (preview.textContent || '').replace(/\s+/g, ' ').trim();
        if (label && label !== '<>') {
          attachments.push(`[Прикреплённый файл: ${label}]`);
        }
        preview.remove();
      });

      clone.querySelectorAll(REMOVE_SELECTORS).forEach((el) => el.remove());

      clone.querySelectorAll('button').forEach((btn) => {
        const img = btn.querySelector('img');
        if (img) {
          const marker = document.createTextNode(`\n[Изображение: ${(img.alt || 'скриншот').trim()}]\n`);
          btn.replaceWith(marker);
        } else {
          btn.remove();
        }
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

      let bodyMd = nodeToMarkdown(clone, 0)
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();

      bodyMd = bodyMd.replace(/@@CODEBLOCK_(\d+)@@/g, (_, idx) => codePlaceholders[Number(idx)] || '');

      const parts = [];
      if (attachments.length > 0) {
        parts.push(attachments.join('\n'));
      }
      if (bodyMd) {
        parts.push(bodyMd);
      }

      if (parts.length > 0) {
        sections.push(`## ${isUser ? 'Вы' : 'Gemini'}\n\n${parts.join('\n\n')}`);
      }
    });

    const markdown = sections.join('\n\n---\n\n') + '\n';
    const safeFileName = (chatTitle || 'gemini-chat')
      .replace(/[\\/:*?"<>|]/g, '_')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 120);

    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeFileName}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } finally {
    window.__geminiExportRunning = false;
  }
})();