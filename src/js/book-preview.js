import { PageFlip } from 'page-flip';

const reader = document.querySelector('.book-reader');
const host = reader.querySelector('.book-host');
const book = reader.querySelector('.book-flip');
const pages = [...book.querySelectorAll('.book-page')];
const images = pages.map(page => page.querySelector('img'));
const pageSelect = document.querySelector('#book-page');
const pageStatus = document.querySelector('#book-status');
const previous = document.querySelector('#book-previous');
const next = document.querySelector('#book-next');
const zoomOut = document.querySelector('#book-zoom-out');
const zoomIn = document.querySelector('#book-zoom-in');
const zoomReset = document.querySelector('#book-zoom-reset');
const play = document.querySelector('#book-play');
const fullscreen = document.querySelector('#book-fullscreen');
const present = document.querySelector('#book-present');
const exit = document.querySelector('#book-exit');
const theme = document.querySelector('#book-theme');
const zoomLevels = [1, 1.25, 1.5, 2, 2.5];
let zoomIndex = 0;
let timer;

const flip = new PageFlip(book, {
  width: 440, height: 622, size: 'stretch', autoSize: false,
  minWidth: 350, maxWidth: 680, usePortrait: true, showCover: true,
  mobileScrollSupport: true, maxShadowOpacity: 0.3,
  flippingTime: matchMedia('(prefers-reduced-motion: reduce)').matches ? 100 : 650,
});

function syncPages() {
  const first = flip.getCurrentPageIndex();
  const last = flip.getOrientation() === 'landscape' && first > 0
    ? Math.min(first + 1, pages.length - 1) : first;

  for (let index = Math.max(0, first - 2); index <= Math.min(last + 2, pages.length - 1); index++) {
    const image = images[index];
    if (!image.hasAttribute('src')) image.src = image.dataset.src;
  }

  pageSelect.value = String(first);
  pageStatus.value = (last === first ? first + 1 : (first + 1) + '–' + (last + 1)) + ' / ' + pages.length;
  previous.disabled = first === 0;
  next.disabled = last === pages.length - 1;
  if (next.disabled) stopPlaying();
}

function stopPlaying() {
  clearInterval(timer);
  timer = undefined;
  play.textContent = 'Tự lật';
  play.setAttribute('aria-pressed', 'false');
}

function setZoom(index) {
  zoomIndex = Math.max(0, Math.min(index, zoomLevels.length - 1));
  host.style.zoom = zoomLevels[zoomIndex];
  host.classList.toggle('is-zoomed', zoomIndex > 0);
  zoomOut.disabled = zoomIndex === 0;
  zoomIn.disabled = zoomIndex === zoomLevels.length - 1;
  zoomReset.textContent = (zoomLevels[zoomIndex] * 100) + '%';
}

flip.on('flip', syncPages);
flip.loadFromHTML(pages);
flip.on('changeOrientation', syncPages);
syncPages();
new ResizeObserver(() => flip.update()).observe(host);

previous.onclick = () => flip.flipPrev();
next.onclick = () => flip.flipNext();
pageSelect.onchange = () => flip.turnToPage(Number(pageSelect.value));
zoomOut.onclick = () => setZoom(zoomIndex - 1);
zoomIn.onclick = () => setZoom(zoomIndex + 1);
zoomReset.onclick = () => setZoom(0);
setZoom(0);

play.onclick = () => {
  if (timer) return stopPlaying();
  if (next.disabled) flip.turnToPage(0);
  play.textContent = 'Dừng tự lật';
  play.setAttribute('aria-pressed', 'true');
  timer = setInterval(() => {
    if (!document.hidden && flip.getState() === 'read') flip.flipNext();
  }, 3500);
};

function setExpanded(expanded) {
  reader.classList.toggle('is-expanded', expanded);
  document.documentElement.classList.toggle('book-expanded', expanded);
  fullscreen.textContent = expanded || document.fullscreenElement === reader ? 'Thoát toàn màn hình' : 'Toàn màn hình';
}

fullscreen.onclick = async () => {
  if (document.fullscreenElement === reader) {
    await document.exitFullscreen();
  } else if (reader.classList.contains('is-expanded')) {
    setExpanded(false);
  } else {
    try {
      await reader.requestFullscreen();
    } catch {
      setExpanded(true);
    }
  }
};
document.addEventListener('fullscreenchange', () => {
  fullscreen.textContent = document.fullscreenElement === reader ? 'Thoát toàn màn hình' : 'Toàn màn hình';
});

let wasExpanded;
present.onclick = () => {
  wasExpanded = reader.classList.contains('is-expanded');
  setZoom(0);
  setExpanded(true);
  reader.classList.add('is-presenting');
  exit.hidden = false;
  reader.focus({ preventScroll: true });
};
exit.onclick = () => {
  reader.classList.remove('is-presenting');
  exit.hidden = true;
  setExpanded(wasExpanded);
  stopPlaying();
  present.focus();
};
reader.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    if (!exit.hidden) exit.click();
    else if (reader.classList.contains('is-expanded')) setExpanded(false);
  } else if (event.target !== pageSelect && !event.altKey && !event.ctrlKey && !event.metaKey && !event.repeat) {
    if (event.key === 'ArrowLeft' && !previous.disabled) flip.flipPrev();
    else if (event.key === 'ArrowRight' && !next.disabled) flip.flipNext();
    else return;
    event.preventDefault();
  }
});
host.addEventListener('pointerdown', () => reader.focus({ preventScroll: true }));

function syncTheme() {
  theme.textContent = document.documentElement.classList.contains('dark') ? 'Chế độ sáng' : 'Chế độ tối';
}
theme.onclick = () => {
  const dark = document.documentElement.classList.toggle('dark');
  localStorage.setItem('bravemath-theme', dark ? 'dark' : 'light');
  syncTheme();
};
syncTheme();
