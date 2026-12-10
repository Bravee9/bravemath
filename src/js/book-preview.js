import { PageFlip } from 'page-flip';
import { loadDocuments } from './api.js';

const theme = document.querySelector('#book-theme');

const reader = document.querySelector('.book-reader');
function initReader() {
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

    if (pages.length > 30) {
      for (let index = 0; index < images.length; index++) {
        if (index < first - 8 || index > last + 8) images[index].removeAttribute('src');
      }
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
  play.disabled = pages.length === 1;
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
}

function syncTheme() {
  theme.textContent = document.documentElement.classList.contains('dark') ? 'Chế độ sáng' : 'Chế độ tối';
}
theme.onclick = () => {
  const dark = document.documentElement.classList.toggle('dark');
  localStorage.setItem('bravemath-theme', dark ? 'dark' : 'light');
  syncTheme();
};
syncTheme();

async function populateCatalogReader() {
  const info = document.querySelector('.book-intro p');
  try {
    const id = new URLSearchParams(window.location.search).get('id');
    const { documents } = await loadDocuments();
    const doc = documents.find(item => item.id === id && item.previewPath === 'hoc-lieu/doc/?id=' + id);
    if (!doc) {
      info.textContent = 'Không tìm thấy tài liệu đọc trực tuyến.';
      return;
    }

    document.title = doc.title + ' · Bravemath';
    document.querySelector('.book-intro h1').textContent = doc.title;
    info.textContent = doc.author + ' · ' + doc.pages + ' trang';
    reader.setAttribute('aria-label', 'Trình đọc ' + doc.title);

    const book = reader.querySelector('.book-flip');
    const select = reader.querySelector('#book-page');
    for (let index = 1; index <= doc.pages; index++) {
      const page = document.createElement('div');
      page.className = 'book-page';
      const image = page.appendChild(document.createElement('img'));
      image.alt = 'Trang ' + index + ' · ' + doc.title;
      image.draggable = false;
      image.decoding = 'async';
      image.dataset.src = import.meta.env.BASE_URL + 'book-previews/' + id + '/page-' + index + '.webp';
      book.append(page);
      select.add(new Option(String(index), String(index - 1)));
    }

    reader.hidden = false;
    initReader();
  } catch (error) {
    info.textContent = 'Chưa mở được tài liệu. Vui lòng thử lại.';
    console.error(error);
  }
}

if (reader.hasAttribute('data-catalog-reader')) void populateCatalogReader();
else initReader();
