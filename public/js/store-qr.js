(() => {
  'use strict';

  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));

  function qrImageUrl(url, size = 280) {
    return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=12&data=${encodeURIComponent(url)}`;
  }

  function render(options = {}) {
    const container = document.getElementById(options.containerId || 'storeQrCode');
    if (!container || !options.storeId) return null;

    const stableUrl = `${location.origin}/store/${encodeURIComponent(String(options.storeId))}`;
    const storeName = escapeHtml(options.storeName || 'المكان');
    container.innerHTML = '';
    container.classList.add('store-qr-box');

    const image = document.createElement('img');
    image.className = 'store-qr-image';
    image.width = 240;
    image.height = 240;
    image.alt = `QR ثابت لـ ${storeName}`;
    image.loading = 'eager';
    image.decoding = 'async';
    image.src = qrImageUrl(stableUrl);
    image.addEventListener('error', () => {
      container.innerHTML = '<p class="store-qr-error">تعذر تحميل صورة QR الآن. جرّبي مرة أخرى بعد قليل.</p>';
    }, { once: true });
    container.appendChild(image);

    const link = document.getElementById(options.linkId || 'storeQrLink');
    if (link) {
      link.textContent = stableUrl;
      link.href = stableUrl;
    }

    const copyButton = document.getElementById(options.copyButtonId || 'copyStoreQrLink');
    copyButton?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(stableUrl);
        copyButton.textContent = 'تم نسخ الرابط';
        setTimeout(() => { copyButton.textContent = 'نسخ الرابط'; }, 1800);
      } catch (_) {
        window.prompt('انسخي رابط المكان:', stableUrl);
      }
    }, { once: true });

    const downloadButton = document.getElementById(options.downloadButtonId || 'downloadStoreQr');
    downloadButton?.addEventListener('click', async () => {
      downloadButton.disabled = true;
      try {
        const response = await fetch(image.src, { mode: 'cors' });
        if (!response.ok) throw new Error('QR image request failed');
        const blob = await response.blob();
        const objectUrl = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = objectUrl;
        anchor.download = `${String(options.storeId).replace(/[^a-z0-9_-]/gi, '-')}-qr.png`;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        URL.revokeObjectURL(objectUrl);
      } catch (_) {
        window.open(image.src, '_blank', 'noopener');
      } finally {
        downloadButton.disabled = false;
      }
    }, { once: true });

    return stableUrl;
  }

  window.LovaraStoreQr = { render, urlFor: storeId => `${location.origin}/store/${encodeURIComponent(String(storeId))}` };
})();
