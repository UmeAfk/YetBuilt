'use strict';

// Shared image viewer. All content is trusted local media or DOM built
// from the supplied plan geometry; no HTML strings are injected.
function openImageView({ src, alt, svg, mobileOnly = false, details, overlay }) {
  let dialog = document.querySelector('#mobile-image-viewer');
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.id = 'mobile-image-viewer';
    dialog.className = 'mobile-image-dialog';
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'mobile-image-close';
    close.setAttribute('aria-label', 'Close image');
    close.textContent = '×';
    close.addEventListener('click', () => dialog.close());
    const content = document.createElement('div');
    content.className = 'mobile-image-content';
    dialog.append(content, close);
    dialog.addEventListener('close', () => {
      document.documentElement.classList.remove('mobile-image-open');
      content.replaceChildren();
      dialog.querySelector('.image-view-overlay')?.remove();
    });
    const layout = matchMedia(mobileLayoutQuery);
    layout.addEventListener('change', () => {
      if (!layout.matches && dialog.open && dialog.dataset.mobileOnly === 'true') dialog.close();
    });
    document.body.append(dialog);
  }
  dialog.dataset.mobileOnly = String(mobileOnly);
  dialog.setAttribute('aria-label', alt);
  const media = svg || new Image();
  if (!svg) { media.src = src; media.alt = alt; }
  else { media.setAttribute('role', 'img'); media.setAttribute('aria-label', alt); }
  const content = dialog.querySelector('.mobile-image-content');
  content.classList.toggle('has-details', Boolean(details));
  content.replaceChildren(media);
  if (details) content.append(details);
  dialog.querySelector('.image-view-overlay')?.remove();
  if (overlay) {
    overlay.classList.add('image-view-overlay');
    dialog.append(overlay);
  }
  document.documentElement.classList.add('mobile-image-open');
  if (!dialog.open) dialog.showModal();
  dialog.querySelector('button').focus();
}

function openMobileImageView(options) {
  if (matchMedia(mobileLayoutQuery).matches) openImageView({ ...options, mobileOnly: true });
}

(() => {
  const root = document.documentElement;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'site-fullscreen glass';
  button.dataset.view = document.querySelector('.stage')?.dataset.view || '';
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  icon.append(path);
  button.append(icon);
  const status = document.createElement('span');
  status.className = 'sr-only';
  status.setAttribute('role', 'status');
  document.body.append(button, status);
  let active = false;
  let nativeSession = false;
  let busy = false;
  const fullscreenElement = () => document.fullscreenElement || document.webkitFullscreenElement;

  function update(value) {
    active = value;
    root.classList.toggle('site-focus-mode', active);
    button.setAttribute('aria-pressed', String(active));
    button.setAttribute('aria-label', active ? 'Exit fullscreen view' : 'Enter fullscreen view');
    button.title = active ? 'Exit fullscreen view' : 'Fullscreen view';
    path.setAttribute('d', active
      ? 'M9 3v6H3m18 0h-6V3M3 15h6v6m6 0v-6h6'
      : 'M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6');
  }

  button.addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    try {
      if (active) {
        const exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (fullscreenElement() && exit) {
          try {
            await exit.call(document);
          } catch {
            status.textContent = 'Use your browser fullscreen control to exit.';
            return;
          }
        }
        nativeSession = false;
        update(false);
        status.textContent = 'Standard view';
      } else {
        update(true);
        const request = root.requestFullscreen || root.webkitRequestFullscreen;
        if (request) {
          nativeSession = true;
          try {
            await request.call(root);
          } catch {
            nativeSession = false;
          }
        }
        status.textContent = nativeSession ? 'Fullscreen view'
          : 'Expanded view. Your browser may keep its address bar visible.';
      }
    } finally {
      busy = false;
    }
  });

  function syncFullscreen() {
    if (fullscreenElement() === root) update(true);
    else if (nativeSession) {
      nativeSession = false;
      update(false);
      status.textContent = 'Standard view';
    }
  }
  document.addEventListener('fullscreenchange', syncFullscreen);
  document.addEventListener('webkitfullscreenchange', syncFullscreen);
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !active || fullscreenElement() || document.querySelector('dialog[open]')) return;
    update(false);
    status.textContent = 'Standard view';
    button.focus();
  });
  window.addEventListener('pageshow', syncFullscreen);
  update(false);
})();
