import { closedShopNotice } from './closed-shop.js';

// Keep the doors closed while data loads; reveal the real shop only on success.
export function startShopOpening() {
  const layer = document.createElement('div');
  layer.className = 'shop-opening';
  layer.dataset.phase = 'waiting';
  layer.setAttribute('aria-busy', 'true');
  layer.innerHTML = closedShopNotice();
  layer.querySelector('.closed-title').textContent = 'Opening Paper Room…';
  layer.querySelector('.closed-copy').textContent = 'A moment while we get the shelves ready.';
  layer.querySelector('.closed-hanging-sign strong').textContent = 'OPENING';
  layer.querySelector('.closed-hanging-sign > span').textContent = 'Getting ready';
  document.body.append(layer);

  const app = document.querySelector('#app');
  const wasInert = app?.inert || false;
  if (app) app.inert = true;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let finished = false;
  let timer;
  let resolveReveal;

  function dismiss() {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    motion.removeEventListener?.('change', onMotionChange);
    layer.remove();
    if (app) app.inert = wasInert;
    resolveReveal?.();
  }

  function onMotionChange(event) {
    if (event.matches && layer.dataset.phase === 'opening') dismiss();
  }
  motion.addEventListener?.('change', onMotionChange);
  layer.addEventListener('animationend', event => {
    if (event.target === layer && layer.dataset.phase === 'opening') dismiss();
  });

  function reveal() {
    if (finished) return Promise.resolve();
    if (motion.matches) {
      dismiss();
      return Promise.resolve();
    }
    layer.setAttribute('aria-busy', 'false');
    layer.querySelector('.closed-hanging-sign strong').textContent = 'OPEN';
    layer.querySelector('.closed-hanging-sign > span').textContent = 'Welcome in';
    layer.querySelector('.closed-title').textContent = 'Welcome to Paper Room.';
    layer.dataset.phase = 'opening';
    return new Promise(resolve => {
      resolveReveal = resolve;
      // Fallback for disabled animations, background tabs, or interrupted transitions.
      timer = setTimeout(dismiss, 2300);
    });
  }

  return { reveal, dismiss };
}
