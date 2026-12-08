chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || msg.type !== 'FETCH_IMAGE_DATA_URL' || !msg.url) {
    return;
  }

  (async () => {
    try {
      const res = await fetch(msg.url, { credentials: 'include' });
      if (!res.ok) {
        sendResponse({ dataUrl: '' });
        return;
      }
      const blob = await res.blob();
      const buf = await blob.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let binary = '';
      const chunkSize = 0x8000;
      for (let i = 0; i < bytes.length; i += chunkSize) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
      }
      const mime = blob.type || 'image/png';
      sendResponse({ dataUrl: `data:${mime};base64,${btoa(binary)}` });
    } catch {
      sendResponse({ dataUrl: '' });
    }
  })();

  return true;
});