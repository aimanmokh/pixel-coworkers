import './chrome.css';

/**
 * Page chrome that needs a little script (docs/JUDGE-REVIEW.md B4): the side panel collapses and
 * remembers it. The stage resizes itself on the window resize event, so we send one.
 */

const KEY = 'bullpen.side';

function setSide(open: boolean, toggle: HTMLButtonElement): void {
  document.body.classList.toggle('side-hidden', !open);
  toggle.setAttribute('aria-expanded', String(open));
  toggle.textContent = open ? 'Hide panel' : 'Show panel';
  localStorage.setItem(KEY, open ? '1' : '0');
  window.dispatchEvent(new Event('resize'));
}

const toggle = document.getElementById('side-toggle') as HTMLButtonElement | null;
if (toggle) {
  setSide(localStorage.getItem(KEY) !== '0', toggle);
  toggle.addEventListener('click', () => setSide(document.body.classList.contains('side-hidden'), toggle));
}
