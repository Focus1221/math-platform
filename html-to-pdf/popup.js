async function runExporter(file) {
  const statusEl = document.getElementById('status');
  statusEl.textContent = '';

  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (!tab || !tab.id) {
    statusEl.textContent = 'Не удалось определить активную вкладку.';
    return;
  }

  if (tab.url && !/^https:\/\/([a-z0-9-]+\.)?gemini\.google\.com\//i.test(tab.url)) {
    let host = tab.url;
    try {
      host = new URL(tab.url).hostname || tab.url;
    } catch {}
    statusEl.textContent = `Сейчас открыт ${host}. Перейдите на вкладку gemini.google.com.`;
    return;
  }

  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: [file]
    });
    window.close();
  } catch {
    statusEl.textContent = 'Откройте вкладку с чатом gemini.google.com и обновите её (F5).';
  }
}

document.getElementById('btn-html').addEventListener('click', () => runExporter('export-html.js'));
document.getElementById('btn-md').addEventListener('click', () => runExporter('export-md.js'));
document.getElementById('btn-pdf').addEventListener('click', () => runExporter('export-pdf.js'));