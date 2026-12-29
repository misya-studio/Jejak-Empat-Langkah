import {
  getFirebase,
  testConnection,
  doc,
  getDoc,
  getDocs,
  collection,
  query,
  where,
  limit,
  safeImageUrl,
  safeExternalUrl,
  shouldCropEdge,
  applyCoverFraming,
  parseExtraPhotos,
  OperationType,
  handleFirestoreError,
} from './firebase.js';
import { DATA } from './data.js';

const DYNAMIC_CONTOUR_PATH =
  'M-46 -22L-24 -36 -6 -28 16 -40 38 -20 48 -4 36 22 18 32 -8 28 -30 34 -44 14 -38 -6Z';
const DYNAMIC_CONTOUR_SCALES = [1.2, 1.0, 0.78, 0.56, 0.34];
const DEFAULT_MAP_POSITIONS = [
  [60, 48],
  [36, 76],
  [76, 22],
  [48, 20],
  [22, 66],
  [84, 58],
];
const DYNAMIC_TICKET_ICON =
  'M10 46H56M16 46L26 24L38 38L46 28L54 46M20 18a5 5 0 1 0 10 0a5 5 0 1 0 -10 0';

const BUILTIN_ISLAND_IDS = new Set([
  'ujung-kulon',
  'karimunjawa',
  'banyuwangi',
  'dieng',
  'bandung',
  'yogyakarta',
  'bali-utara',
  'labuan-bajo',
]);

function parseHiddenBuiltinIds(raw) {
  return new Set(
    String(raw || '')
      .split(',')
      .map((s) => s.trim())
      .filter((s) => BUILTIN_ISLAND_IDS.has(s))
  );
}

function hideBuiltinById(id) {
  const fileHref = `${id}.html`;
  document.querySelectorAll(`.chart-pin[data-pin="${id}"]`).forEach((el) => {
    el.hidden = true;
    el.style.display = 'none';
  });
  document.querySelectorAll(`.chart-island[data-chart-island="${id}"]`).forEach((el) => {
    el.style.display = 'none';
  });
  document.querySelectorAll(`.tickets a.stub[href="${fileHref}"]`).forEach((el) => {
    el.hidden = true;
    el.style.display = 'none';
  });
  document.querySelectorAll(`a.ticket[href="${fileHref}"]`).forEach((el) => {
    el.hidden = true;
    el.style.display = 'none';
  });
  document.querySelectorAll(`.gallery-archive-link[href="${fileHref}"]`).forEach((el) => {
    const card = el.closest('.gallery-archive-card');
    if (card) {
      card.hidden = true;
      card.style.display = 'none';
    }
  });
  document.querySelectorAll(`button[data-letter-btn="${id}"]`).forEach((el) => {
    el.hidden = true;
    el.style.display = 'none';
  });
}

function applyHiddenBuiltinStories(hiddenSet) {
  if (!hiddenSet || !hiddenSet.size) return;

  for (const id of hiddenSet) {
    hideBuiltinById(id);
  }

  // If current page is a hidden built-in island page, show a friendly notice
  const pageName = document.body.dataset.page || '';
  const currentId = pageName.endsWith('.html') ? pageName.slice(0, -5) : '';
  if (BUILTIN_ISLAND_IDS.has(currentId) && hiddenSet.has(currentId)) {
    const article = document.querySelector(`[data-island-page="${currentId}"]`);
    if (article && !document.querySelector('[data-hidden-builtin-notice]')) {
      article.hidden = true;
      const notice = createEl('section', 'dyn-empty');
      notice.setAttribute('data-hidden-builtin-notice', '');
      notice.appendChild(createEl('h1', 'dyn-empty-title', 'Cerita sedang disembunyikan'));
      notice.appendChild(
        createEl('p', 'dyn-empty-text', 'Cerita ini sedang disimpan sebagai draf atau sudah dihapus oleh admin.')
      );
      const back = createEl('a', 'btn btn-primary under', 'Kembali ke peta perjalanan');
      back.setAttribute('href', 'peta-perjalanan.html');
      notice.appendChild(back);
      article.parentNode?.insertBefore(notice, article);
    }
  }

  // If the selected pin on atlas is hidden, select the first visible pin
  const atlas = document.querySelector('[data-atlas]');
  if (atlas) {
    const selectedPin = atlas.querySelector('.chart-pin.is-selected');
    if (selectedPin && selectedPin.hidden) {
      const firstVisible = Array.from(atlas.querySelectorAll('.chart-pin')).find((p) => !p.hidden);
      if (firstVisible) firstVisible.click();
    }
  }

  // If the active envelope is hidden, switch to the first visible envelope
  const rack = document.querySelector('[data-letter-rack]');
  if (rack) {
    const activeEnv = rack.querySelector('.envelope.is-open');
    if (activeEnv && activeEnv.hidden) {
      const firstVisibleEnv = Array.from(rack.querySelectorAll('.envelope')).find((b) => !b.hidden);
      if (firstVisibleEnv) firstVisibleEnv.click();
    }
  }
}

function updateGalleryArchiveCard(story) {
  const fileHref = `${story.id}.html`;
  const url = getStoryUrl(story.id);
  document.querySelectorAll(`.gallery-archive-link[href="${fileHref}"], .gallery-archive-link[href="${url}"]`).forEach((link) => {
    link.setAttribute('href', url);
    const card = link.closest('.gallery-archive-card');
    if (card) {
      card.hidden = false;
      card.style.display = '';
    }
    const imgUrl = safeImageUrl(story.coverImage);
    const img = link.querySelector('img');
    if (img && imgUrl) {
      img.referrerPolicy = 'no-referrer';
      img.src = imgUrl;
      img.alt = story.imageAlt || story.title;
      img.classList.toggle('img-crop-edge', shouldCropEdge(imgUrl));
      applyCoverFraming(img, story);
    }
    const meta = link.querySelector('.gallery-archive-meta');
    if (meta) {
      const daysNum = clampCoord(story.defaultDays, 1, 7, 2);
      meta.textContent = `${story.region || story.location || 'Perjalanan'} · ${daysNum} hari`;
    }
    const titleEl = link.querySelector('.gallery-archive-title');
    if (titleEl) titleEl.textContent = story.location || story.title;
    const blurbEl = link.querySelector('.gallery-archive-blurb');
    if (blurbEl) blurbEl.textContent = story.excerpt || story.standfirst || '';
  });
}

function toMillis(ts) {
  if (!ts) return 0;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (typeof ts.seconds === 'number') return ts.seconds * 1000;
  return 0;
}

function createEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (typeof text === 'string') el.textContent = text;
  return el;
}

function createSvgEl(tag, attrs = {}) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

function getStoryUrl(storyId, hash = '') {
  return `destinasi.html?id=${encodeURIComponent(storyId)}${hash}`;
}

function clampCoord(val, minVal, maxVal, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(minVal, Math.min(maxVal, Math.round(n)));
}

function splitParagraphs(text) {
  return String(text || '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

function applySiteSettings(data) {
  if (!data) return;

  if (data.coverCaption) {
    document.querySelectorAll('[data-site-cover-caption]').forEach((el) => {
      el.textContent = data.coverCaption;
    });
  }
  if (data.openingCopy) {
    document.querySelectorAll('[data-site-opening-copy]').forEach((el) => {
      el.textContent = data.openingCopy;
    });
  }
  if (data.noticeLine1) {
    document.querySelectorAll('[data-site-notice-1]').forEach((el) => {
      el.textContent = data.noticeLine1;
    });
  }
  if (data.noticeLine2) {
    document.querySelectorAll('[data-site-notice-2]').forEach((el) => {
      el.textContent = data.noticeLine2;
    });
  }

  const ytUrl = safeExternalUrl(data.youtubeUrl);
  if (ytUrl) {
    document.querySelectorAll('[data-social-yt-link]').forEach((el) => {
      el.setAttribute('href', ytUrl);
    });
  }
  if (data.youtubeHandle) {
    document.querySelectorAll('[data-social-yt-handle]').forEach((el) => {
      el.textContent = data.youtubeHandle;
    });
  }

  const igUrl = safeExternalUrl(data.instagramUrl);
  if (igUrl) {
    document.querySelectorAll('[data-social-ig-link]').forEach((el) => {
      el.setAttribute('href', igUrl);
    });
  }
  if (data.instagramHandle) {
    document.querySelectorAll('[data-social-ig-handle]').forEach((el) => {
      el.textContent = data.instagramHandle;
    });
  }
}

function openPhotoLightbox(photo) {
  const existing = document.querySelector('[data-editorial-modal]');
  if (existing) existing.remove();

  const overlay = createEl('div', 'editorial-modal editorial-lightbox');
  overlay.setAttribute('data-editorial-modal', '');
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', photo.title);

  const panel = createEl('figure', 'editorial-lightbox-panel');
  const closeBtn = createEl('button', 'editorial-modal-close', 'Tutup ×');
  closeBtn.type = 'button';

  const imgUrl = safeImageUrl(photo.imageUrl);
  if (imgUrl) {
    const img = createEl('img', shouldCropEdge(imgUrl) ? 'img-crop-edge' : '');
    img.src = imgUrl;
    img.alt = photo.altText || photo.title;
    img.referrerPolicy = 'no-referrer';
    panel.appendChild(img);
  }

  const cap = createEl('figcaption', 'editorial-lightbox-cap');
  const metaParts = [photo.location, `foto oleh ${photo.author}`].filter(Boolean);
  cap.appendChild(createEl('p', 'editorial-modal-meta', metaParts.join(' · ')));
  cap.appendChild(createEl('h3', 'editorial-lightbox-title', photo.title));
  if (photo.caption) {
    cap.appendChild(createEl('p', 'editorial-lightbox-text', photo.caption));
  }

  panel.appendChild(closeBtn);
  panel.appendChild(cap);
  overlay.appendChild(panel);
  document.body.appendChild(overlay);
  document.body.classList.add('modal-open');

  const close = () => {
    overlay.remove();
    document.body.classList.remove('modal-open');
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (ev) => {
    if (ev.key === 'Escape') close();
  };
  closeBtn.addEventListener('click', close);
  overlay.addEventListener('click', (ev) => {
    if (ev.target === overlay) close();
  });
  document.addEventListener('keydown', onKey);
  closeBtn.focus();
}

function renderLiveStories(stories) {
  const section = document.querySelector('[data-live-stories-section]');
  const grid = document.querySelector('[data-live-stories]');
  if (!section || !grid) return;

  const customStories = stories.filter((s) => !BUILTIN_ISLAND_IDS.has(s.id));
  if (!customStories.length) {
    section.hidden = true;
    return;
  }

  grid.replaceChildren();
  for (const story of customStories) {
    const card = createEl('article', 'live-story-card');
    const url = getStoryUrl(story.id);
    const imgUrl = safeImageUrl(story.coverImage);

    if (imgUrl) {
      const linkImg = createEl('a', 'img-frame live-story-media');
      linkImg.setAttribute('href', url);
      linkImg.setAttribute('aria-label', `Baca kisah ${story.title}`);
      const img = createEl('img', shouldCropEdge(imgUrl) ? 'img-crop-edge' : '');
      img.src = imgUrl;
      img.alt = story.imageAlt || story.title;
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      applyCoverFraming(img, story);
      linkImg.appendChild(img);
      card.appendChild(linkImg);
    }

    const body = createEl('div', 'live-story-body');
    const daysNum = Number(story.defaultDays);
    const meta = [
      story.location,
      daysNum >= 1 ? `${daysNum} hari` : null,
      story.dateLabel,
      story.author,
    ]
      .filter(Boolean)
      .join(' · ');
    body.appendChild(createEl('p', 'live-story-meta', meta));
    body.appendChild(createEl('h3', 'live-story-title', story.title));
    body.appendChild(createEl('p', 'live-story-excerpt', story.excerpt));

    const link = createEl('a', 'btn under', 'Baca selengkapnya');
    link.setAttribute('href', url);
    body.appendChild(link);

    card.appendChild(body);
    grid.appendChild(card);
  }
  section.hidden = false;
}

function renderLivePhotos(photos) {
  const section = document.querySelector('[data-live-photos-section]');
  const grid = document.querySelector('[data-live-photos]');
  if (!section || !grid) return;

  if (!photos.length) {
    section.hidden = true;
    return;
  }

  grid.replaceChildren();
  for (const photo of photos) {
    const imgUrl = safeImageUrl(photo.imageUrl);
    if (!imgUrl) continue;

    const btn = createEl('button', `live-photo-card${photo.featured ? ' is-featured' : ''}`);
    btn.type = 'button';
    btn.setAttribute('aria-label', `Perbesar foto ${photo.title}`);

    const frame = createEl('span', 'img-frame live-photo-frame');
    const img = createEl('img', shouldCropEdge(imgUrl) ? 'img-crop-edge' : '');
    img.src = imgUrl;
    img.alt = photo.altText || photo.title;
    img.loading = 'lazy';
    img.referrerPolicy = 'no-referrer';
    frame.appendChild(img);

    const meta = createEl('span', 'live-photo-caption');
    meta.appendChild(createEl('span', 'live-photo-title', photo.title));
    meta.appendChild(createEl('span', 'live-photo-meta', `${photo.location} · ${photo.author}`));

    btn.appendChild(frame);
    btn.appendChild(meta);
    btn.addEventListener('click', () => openPhotoLightbox(photo));
    grid.appendChild(btn);
  }
  section.hidden = false;
}

function selectDynamicStoryOnAtlas(atlas, story, pinBtn) {
  atlas.querySelectorAll('.chart-pin').forEach((p) => {
    p.classList.remove('is-selected');
    p.setAttribute('aria-pressed', 'false');
  });
  pinBtn.classList.add('is-selected');
  pinBtn.setAttribute('aria-pressed', 'true');

  const url = getStoryUrl(story.id);
  const letterUrl = getStoryUrl(story.id, '#catatan');
  const inner = atlas.querySelector('[data-postcard-inner]');
  const photoLink = atlas.querySelector('[data-card-photo-link]');
  const img = atlas.querySelector('[data-card-img]');
  const meta = atlas.querySelector('[data-card-meta]');
  const title = atlas.querySelector('[data-card-title]');
  const blurb = atlas.querySelector('[data-card-blurb]');
  const sailing = atlas.querySelector('[data-card-sailing]');
  const explore = atlas.querySelector('[data-card-explore]');
  const letterLink = atlas.querySelector('[data-card-letter]');

  const imgUrl = safeImageUrl(story.coverImage);
  if (photoLink) {
    photoLink.setAttribute('href', url);
    photoLink.setAttribute('aria-label', `Buka kisah ${story.title}`);
  }
  if (img && imgUrl) {
    img.referrerPolicy = 'no-referrer';
    img.src = imgUrl;
    img.alt = story.imageAlt || story.title;
    img.classList.toggle('img-crop-edge', shouldCropEdge(imgUrl));
    applyCoverFraming(img, story);
  }
  const regionLabel = story.region || story.location || 'Perjalanan keluarga';
  const daysNum = clampCoord(story.defaultDays, 1, 7, 2);
  if (meta) meta.textContent = `${regionLabel} · ${daysNum} hari`;
  if (title) title.textContent = story.location || story.title;
  if (blurb) blurb.textContent = story.excerpt || story.standfirst || '';
  const sailingParts = [
    'Dari Rumah',
    story.travelTime || null,
    story.travelCost || null,
  ].filter(Boolean);
  if (sailing) {
    sailing.textContent = sailingParts.length > 1 ? sailingParts.join(' · ') : `Kisah oleh ${story.author}`;
  }
  if (explore) explore.setAttribute('href', url);
  if (letterLink) letterLink.setAttribute('href', letterUrl);

  if (inner) {
    inner.classList.remove('is-swapping');
    void inner.offsetWidth;
    inner.classList.add('is-swapping');
  }
}

function hydrateAtlasWithDynamicStories(stories, hiddenSet = new Set()) {
  const atlas = document.querySelector('[data-atlas]');
  if (!atlas) return;
  const seaChart = atlas.querySelector('.sea-chart');
  const islandGroup = atlas.querySelector('.chart-islands');
  if (!seaChart || !islandGroup) return;

  // Clean up previously injected dynamic pins/shapes on re-hydration
  seaChart.querySelectorAll('[data-dynamic-pin]').forEach((el) => el.remove());
  islandGroup.querySelectorAll('[data-dynamic-island]').forEach((el) => el.remove());
  const ticketsWrap = document.querySelector('.tickets');
  if (ticketsWrap) {
    ticketsWrap.querySelectorAll('[data-dynamic-stub]').forEach((el) => el.remove());
  }

  const editedBuiltinHiddenFromMap = stories.filter(
    (s) => BUILTIN_ISLAND_IDS.has(s.id) && s.showOnMap === false && !hiddenSet.has(s.id)
  );
  editedBuiltinHiddenFromMap.forEach((story) => {
    hideBuiltinById(story.id);
    updateGalleryArchiveCard(story);
  });

  const mapStories = stories.filter((s) => s.showOnMap !== false && !hiddenSet.has(s.id));
  mapStories.forEach((story, idx) => {
    if (BUILTIN_ISLAND_IDS.has(story.id)) {
      // Hide original static pin/contour/stub so the edited version replaces it cleanly
      hideBuiltinById(story.id);
      updateGalleryArchiveCard(story);
    }
    const fallbackPos = DEFAULT_MAP_POSITIONS[idx % DEFAULT_MAP_POSITIONS.length];
    const ax = clampCoord(story.mapX, 8, 92, fallbackPos[0]);
    const ay = clampCoord(story.mapY, 10, 90, fallbackPos[1]);
    const cx = +(ax * 8).toFixed(2);
    const cy = +(ay * 5.8).toFixed(2);

    const g = createSvgEl('g', {
      class: 'chart-island',
      'data-dynamic-island': story.id,
      transform: `translate(${cx} ${cy}) rotate(${(idx * 17 - 10) % 360}) scale(0.75)`,
    });
    for (const s of DYNAMIC_CONTOUR_SCALES) {
      if (s === 1) {
        g.appendChild(
          createSvgEl('path', {
            d: DYNAMIC_CONTOUR_PATH,
            fill: '#a9c3cc',
            stroke: '#133961',
            'stroke-width': '1.8',
            'stroke-opacity': '0.95',
            'vector-effect': 'non-scaling-stroke',
          })
        );
      } else {
        g.appendChild(
          createSvgEl('path', {
            d: DYNAMIC_CONTOUR_PATH,
            transform: `scale(${s})`,
            fill: 'none',
            stroke: '#133961',
            'stroke-width': '1',
            'stroke-opacity': s > 1 ? '0.22' : '0.35',
            'vector-effect': 'non-scaling-stroke',
          })
        );
      }
    }
    islandGroup.appendChild(g);

    const pin = createEl('button', 'chart-pin');
    pin.type = 'button';
    pin.setAttribute('data-dynamic-pin', story.id);
    pin.setAttribute('aria-pressed', 'false');
    pin.style.left = `${ax}%`;
    pin.style.top = `${ay}%`;

    const disc = createEl('span', 'pin-disc', '★');
    disc.setAttribute('aria-hidden', 'true');
    const label = createEl('span', 'pin-label', story.location || story.title);
    pin.append(disc, label);
    pin.addEventListener('click', () => selectDynamicStoryOnAtlas(atlas, story, pin));
    seaChart.appendChild(pin);

    if (ticketsWrap) {
      const stub = createEl('a', 'stub');
      stub.setAttribute('data-dynamic-stub', story.id);
      stub.setAttribute('href', getStoryUrl(story.id));

      const iconWrap = createEl('span', 'stub-icon');
      const svg = createSvgEl('svg', {
        class: 'stub-svg',
        viewBox: '0 0 64 56',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': '2',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        'aria-hidden': 'true',
      });
      svg.appendChild(createSvgEl('path', { d: DYNAMIC_TICKET_ICON }));
      iconWrap.appendChild(svg);

      const mainSpan = createEl('span', 'stub-main');
      mainSpan.appendChild(createEl('span', 'stub-name', story.location || story.title));
      mainSpan.appendChild(createEl('span', 'stub-topic', story.topic || story.category || 'Cerita keluarga'));

      const tear = createEl('span', 'stub-tear');
      tear.setAttribute('aria-hidden', 'true');

      const fareSpan = createEl('span', 'stub-fare');
      fareSpan.appendChild(createEl('span', 'stub-time', story.travelTime || `${clampCoord(story.defaultDays, 1, 7, 2)} hari`));
      fareSpan.appendChild(createEl('span', 'stub-price', story.travelCost || 'Kisah baru'));

      stub.append(iconWrap, mainSpan, tear, fareSpan);
      ticketsWrap.appendChild(stub);
    }
  });
}

async function hydrateDynamicDestinationPage(db) {
  const loadingEl = document.querySelector('[data-dyn-loading]');
  const emptyEl = document.querySelector('[data-dyn-empty]');
  const articleEl = document.querySelector('[data-dyn-article]');
  if (!articleEl) return;

  const params = new URLSearchParams(window.location.search);
  const storyId = (params.get('id') || '').trim();
  if (!storyId || !/^[a-zA-Z0-9_-]{1,128}$/.test(storyId)) {
    if (loadingEl) loadingEl.hidden = true;
    if (emptyEl) emptyEl.hidden = false;
    return;
  }

  let story = null;
  try {
    const snap = await getDoc(doc(db, 'stories', storyId));
    if (snap.exists() && snap.data().published === true) {
      story = { id: snap.id, ...snap.data() };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `stories/${storyId}`);
  }

  if (!story) {
    if (loadingEl) loadingEl.hidden = true;
    if (emptyEl) emptyEl.hidden = false;
    return;
  }

  document.title = `${story.title} — Jejak Empat Langkah`;
  const daysNum = clampCoord(story.defaultDays, 1, 7, 2);
  const regionLabel = story.region || story.location || 'Indonesia';
  const topicLabel = story.topic || story.category || 'Perjalanan keluarga';

  articleEl.querySelector('[data-dyn-coordinates]').textContent = `Perjalanan baru / ${regionLabel}`;
  articleEl.querySelector('[data-dyn-title]').textContent = story.location || story.title;
  articleEl.querySelector('[data-dyn-meta]').textContent = `${topicLabel} · ${daysNum} hari · ${story.dateLabel}`;

  const coverUrl = safeImageUrl(story.coverImage);
  const coverImg = articleEl.querySelector('[data-dyn-cover-img]');
  if (coverImg && coverUrl) {
    coverImg.referrerPolicy = 'no-referrer';
    coverImg.src = coverUrl;
    coverImg.alt = story.imageAlt || story.title;
    coverImg.classList.toggle('img-crop-edge', shouldCropEdge(coverUrl));
    applyCoverFraming(coverImg, story);
  }

  // Reading section (kata awal + cerita lengkap)
  articleEl.querySelector('[data-dyn-headline]').textContent = story.headline || story.title;
  articleEl.querySelector('[data-dyn-standfirst]').textContent = story.standfirst || story.excerpt || '';
  const bodyWrap = articleEl.querySelector('[data-dyn-story-body]');
  bodyWrap.replaceChildren();
  for (const p of splitParagraphs(story.body)) {
    bodyWrap.appendChild(createEl('p', '', p));
  }

  // Second / detail photo
  const detailSec = articleEl.querySelector('[data-dyn-detail-section]');
  const detailUrl = safeImageUrl(story.detailImage);
  if (detailUrl) {
    const detailImg = articleEl.querySelector('[data-dyn-detail-img]');
    detailImg.referrerPolicy = 'no-referrer';
    detailImg.src = detailUrl;
    detailImg.alt = story.detailAlt || story.title;
    detailImg.classList.toggle('img-crop-edge', shouldCropEdge(detailUrl));
    articleEl.querySelector('[data-dyn-detail-caption]').textContent = story.detailCaption || '';
    detailSec.hidden = false;
  } else {
    detailSec.hidden = true;
  }

  // Ramble / aktivitas ("ngapain aja") & makan siang
  const rambleSec = articleEl.querySelector('[data-dyn-ramble-section]');
  const stepLines = String(story.walkStepsText || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const hasLunch = Boolean(story.lunchTitle || story.lunchBody);
  if (story.walkTitle || stepLines.length || hasLunch) {
    articleEl.querySelector('[data-dyn-walk-title]').textContent = story.walkTitle || 'Aktivitas seru kami';
    articleEl.querySelector('[data-dyn-walk-meta]').textContent = story.walkMeta || '';
    const stepsOl = articleEl.querySelector('[data-dyn-walk-steps]');
    stepsOl.replaceChildren();
    stepLines.forEach((line, idx) => {
      const [sTitle, ...rest] = line.split('|');
      const sBody = rest.join('|').trim();
      const li = createEl('li', 'ramble-step');
      const num = createEl('span', 'step-num', String(idx + 1));
      num.setAttribute('aria-hidden', 'true');
      const copy = createEl('div', 'step-copy');
      copy.appendChild(createEl('h3', '', (sTitle || '').trim()));
      if (sBody) copy.appendChild(createEl('p', '', sBody));
      li.append(num, copy);
      stepsOl.appendChild(li);
    });
    const lunchSec = articleEl.querySelector('[data-dyn-lunch-section]');
    if (hasLunch) {
      articleEl.querySelector('[data-dyn-lunch-title]').textContent = story.lunchTitle || 'Bekal & makan siang';
      articleEl.querySelector('[data-dyn-lunch-body]').textContent = story.lunchBody || '';
      lunchSec.hidden = false;
    } else {
      lunchSec.hidden = true;
    }
    rambleSec.hidden = false;
  } else {
    rambleSec.hidden = true;
  }

  // Keepsake & embedded family note (#catatan)
  const keepsakeSec = articleEl.querySelector('[data-dyn-keepsake-section]');
  const catatanBtn = articleEl.querySelector('[data-dyn-catatan-btn]');
  const letterParas = splitParagraphs(story.letterBody);
  if (story.keepsakeTitle || story.keepsakeBody || letterParas.length) {
    articleEl.querySelector('[data-dyn-keepsake-title]').textContent = story.keepsakeTitle || 'Catatan keluarga';
    articleEl.querySelector('[data-dyn-keepsake-body]').textContent = story.keepsakeBody || '';
    const letterCard = articleEl.querySelector('[data-dyn-letter-card]');
    if (letterParas.length) {
      articleEl.querySelector('[data-dyn-letter-meta]').textContent = `${story.author} · ${story.location} · ${story.dateLabel}`;
      const letterBody = articleEl.querySelector('[data-dyn-letter-body]');
      letterBody.replaceChildren();
      for (const lp of letterParas) {
        letterBody.appendChild(createEl('p', '', lp));
      }
      letterCard.hidden = false;
    } else {
      letterCard.hidden = true;
    }
    keepsakeSec.hidden = false;
    if (catatanBtn) catatanBtn.hidden = false;
  } else {
    keepsakeSec.hidden = true;
    if (catatanBtn) catatanBtn.hidden = true;
  }

  // Practical info
  const practicalSec = articleEl.querySelector('[data-dyn-practical-section]');
  const hasPractical = Boolean(
    story.practicalTitle ||
      story.practicalIntro ||
      story.stayBody ||
      story.rainBody ||
      story.travelTime ||
      story.travelCost ||
      story.practicalRates
  );
  if (hasPractical) {
    articleEl.querySelector('[data-dyn-practical-title]').textContent = story.practicalTitle || 'Catatan praktis keluarga';
    articleEl.querySelector('[data-dyn-practical-intro]').textContent = story.practicalIntro || '';

    const stayWrap = articleEl.querySelector('[data-dyn-stay-wrap]');
    if (story.stayBody) {
      articleEl.querySelector('[data-dyn-stay-body]').textContent = story.stayBody;
      stayWrap.hidden = false;
    } else {
      stayWrap.hidden = true;
    }

    const rainWrap = articleEl.querySelector('[data-dyn-rain-wrap]');
    if (story.rainBody) {
      articleEl.querySelector('[data-dyn-rain-body]').textContent = story.rainBody;
      rainWrap.hidden = false;
    } else {
      rainWrap.hidden = true;
    }

    const factsWrap = articleEl.querySelector('[data-dyn-facts-wrap]');
    const factsLine = [story.travelTime ? `Waktu tempuh: ${story.travelTime}` : null, story.travelCost ? `Perjalanan: ${story.travelCost}` : null]
      .filter(Boolean)
      .join(' · ');
    if (factsLine || story.practicalRates) {
      articleEl.querySelector('[data-dyn-facts-line]').textContent = factsLine;
      articleEl.querySelector('[data-dyn-rates-line]').textContent = story.practicalRates || '';
      factsWrap.hidden = false;
    } else {
      factsWrap.hidden = true;
    }
    practicalSec.hidden = false;
  } else {
    practicalSec.hidden = true;
  }

  // Daily schedule ("2 hari ngapain aja")
  const schedSec = articleEl.querySelector('[data-dyn-schedule-section]');
  const dayLines = String(story.daysText || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (dayLines.length) {
    articleEl.querySelector('[data-dyn-schedule-heading]').textContent =
      story.scheduleHeading || `${dayLines.length} hari santai di ${story.location || 'sini'}`;
    const listWrap = articleEl.querySelector('[data-dyn-schedule-list]');
    listWrap.replaceChildren();
    dayLines.forEach((text, i) => {
      const row = createEl('div', 'schedule-row');
      row.appendChild(createEl('span', 'schedule-day', `Hari 0${i + 1}`));
      row.appendChild(createEl('p', '', text));
      listWrap.appendChild(row);
    });
    schedSec.hidden = false;
  } else {
    schedSec.hidden = true;
  }

  // Extra photos gallery (up to 5 photos + captions)
  const extraSec = articleEl.querySelector('[data-dyn-extra-gallery-section]');
  const extraGrid = articleEl.querySelector('[data-dyn-extra-gallery-grid]');
  const lightbox = articleEl.querySelector('[data-story-lightbox]');
  const lightboxImg = articleEl.querySelector('[data-story-lightbox-img]');
  const lightboxCap = articleEl.querySelector('[data-story-lightbox-caption]');
  const lightboxClose = articleEl.querySelector('[data-story-lightbox-close]');
  const extraPhotos = parseExtraPhotos(story.extraPhotosJson);

  if (extraSec && extraGrid) {
    extraGrid.replaceChildren();
    if (extraPhotos.length) {
      const closeLightbox = () => {
        if (lightbox) lightbox.hidden = true;
      };
      if (lightbox && !lightbox.dataset.bound) {
        lightbox.dataset.bound = '1';
        lightboxClose?.addEventListener('click', closeLightbox);
        lightbox.addEventListener('click', (ev) => {
          if (ev.target === lightbox) closeLightbox();
        });
        document.addEventListener('keydown', (ev) => {
          if (ev.key === 'Escape' && !lightbox.hidden) closeLightbox();
        });
      }

      extraPhotos.forEach((photo, idx) => {
        const card = createEl('button', 'story-extra-card');
        card.type = 'button';
        card.setAttribute('aria-label', photo.caption ? `Perbesar foto: ${photo.caption}` : `Perbesar foto perjalanan ${idx + 1}`);

        const frame = createEl('span', 'story-extra-frame');
        const img = createEl('img', shouldCropEdge(photo.url) ? 'img-crop-edge' : '');
        img.referrerPolicy = 'no-referrer';
        img.src = photo.url;
        img.alt = photo.caption || `${story.location || story.title} — foto ${idx + 1}`;
        img.loading = 'lazy';
        frame.appendChild(img);
        card.appendChild(frame);

        if (photo.caption) {
          card.appendChild(createEl('span', 'story-extra-caption', photo.caption));
        }

        card.addEventListener('click', () => {
          if (!lightbox || !lightboxImg || !lightboxCap) return;
          lightboxImg.referrerPolicy = 'no-referrer';
          lightboxImg.src = photo.url;
          lightboxImg.alt = photo.caption || `${story.location || story.title} — foto ${idx + 1}`;
          lightboxCap.textContent = photo.caption || '';
          lightboxCap.hidden = !photo.caption;
          lightbox.hidden = false;
          lightboxClose?.focus();
        });

        extraGrid.appendChild(card);
      });
      extraSec.hidden = false;
    } else {
      extraSec.hidden = true;
    }
  }

  if (loadingEl) loadingEl.hidden = true;
  articleEl.hidden = false;

  if (window.location.hash === '#catatan' && !keepsakeSec.hidden) {
    keepsakeSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

/* ---------- Yearly Winding Journey Path (Jalur per Tahun & Beranda) ---------- */

const MAX_HOME_FEATURED = 8;
const SAFE_FEATURED_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
let trailCachedFeaturedIds = [];

function parseFeaturedIds(raw) {
  const out = [];
  const seen = new Set();
  for (const part of String(raw || '').split(',')) {
    const id = part.trim();
    if (!id || seen.has(id) || !SAFE_FEATURED_ID_RE.test(id)) continue;
    seen.add(id);
    out.push(id);
    if (out.length >= MAX_HOME_FEATURED) break;
  }
  return out;
}

const MONTH_NAME_MAP = {
  januari: 1, jan: 1,
  februari: 2, feb: 2, pebruari: 2,
  maret: 3, mar: 3,
  april: 4, apr: 4,
  mei: 5, may: 5,
  juni: 6, jun: 6,
  juli: 7, jul: 7,
  agustus: 8, ags: 8, agu: 8, agt: 8, aug: 8,
  september: 9, sep: 9, sept: 9,
  oktober: 10, okt: 10, oct: 10,
  november: 11, nov: 11, nop: 11,
  desember: 12, des: 12, dec: 12,
};

let trailSelectedYear = 'all';
let trailCachedStories = [];
let trailCachedHidden = new Set();
let trailResizeObserver = null;
let trailResizeListenerBound = false;
let trailDrawRaf = 0;

function parseStoryDateInfo(story) {
  const label = String(story?.dateLabel || '').toLowerCase();
  const fallbackMs = toMillis(story?.updatedAt || story?.createdAt);
  const fallbackDate = fallbackMs ? new Date(fallbackMs) : null;

  const yearMatch = label.match(/\b((?:19|20)\d{2})\b/);
  const year = yearMatch
    ? Number(yearMatch[1])
    : fallbackDate
      ? fallbackDate.getFullYear()
      : 2026;

  let month = 0;
  let day = 0;
  const monthNames = Object.keys(MONTH_NAME_MAP).join('|');
  const dayBeforeRe = new RegExp(`\\b(\\d{1,2})\\s+(${monthNames})\\b`);
  const dayAfterRe = new RegExp(`\\b(${monthNames})\\s+(\\d{1,2})\\b`);
  const onlyMonthRe = new RegExp(`\\b(${monthNames})\\b`);

  const mBefore = label.match(dayBeforeRe);
  if (mBefore) {
    day = Math.max(1, Math.min(31, Number(mBefore[1]) || 0));
    month = MONTH_NAME_MAP[mBefore[2]] || 0;
  } else {
    const mAfter = label.match(dayAfterRe);
    if (mAfter) {
      month = MONTH_NAME_MAP[mAfter[1]] || 0;
      day = Math.max(1, Math.min(31, Number(mAfter[2]) || 0));
    } else {
      const mOnly = label.match(onlyMonthRe);
      if (mOnly) {
        month = MONTH_NAME_MAP[mOnly[1]] || 0;
      }
    }
  }

  if (!month && fallbackDate) {
    month = fallbackDate.getMonth() + 1;
    if (!day) day = fallbackDate.getDate();
  }

  return {
    year,
    month,
    day,
    ms: fallbackMs,
  };
}

function mergeStoriesForTrail(firestoreStories, hiddenSet = new Set()) {
  const islands = Array.isArray(DATA?.islands) ? DATA.islands : [];
  const letters = Array.isArray(DATA?.letters) ? DATA.letters : [];
  const letterById = Object.fromEntries(letters.map((l) => [l.id, l]));

  const firestoreById = new Map();
  for (const s of firestoreStories || []) {
    if (s && s.id) firestoreById.set(s.id, s);
  }

  const merged = [];
  islands.forEach((isl, idx) => {
    if (hiddenSet.has(isl.id)) return;
    if (firestoreById.has(isl.id)) {
      merged.push({
        ...firestoreById.get(isl.id),
        _isBuiltin: true,
        _sourceOrder: idx,
      });
      firestoreById.delete(isl.id);
      return;
    }
    const letter = letterById[isl.id];
    merged.push({
      id: isl.id,
      title: isl.guide?.headline || isl.name,
      location: isl.name,
      region: isl.region || '',
      defaultDays: isl.defaultDays || 2,
      dateLabel: letter?.date ? `${letter.date} 2026` : '2026',
      excerpt: isl.postcard || isl.guide?.standfirst || '',
      coverImage: isl.image || '',
      coverPosX: 50,
      coverPosY: 12,
      coverZoom: 100,
      imageAlt: isl.imageAlt || isl.name,
      _isBuiltin: true,
      _file: isl.file,
      _sourceOrder: idx,
    });
  });

  let extraIdx = islands.length;
  for (const custom of firestoreById.values()) {
    merged.push({
      ...custom,
      _isBuiltin: false,
      _sourceOrder: extraIdx++,
    });
  }

  return merged
    .map((story) => ({ story, dateInfo: parseStoryDateInfo(story) }))
    .sort((a, b) => {
      if (b.dateInfo.year !== a.dateInfo.year) return b.dateInfo.year - a.dateInfo.year;
      if (b.dateInfo.month !== a.dateInfo.month) return b.dateInfo.month - a.dateInfo.month;
      if (b.dateInfo.day !== a.dateInfo.day) return b.dateInfo.day - a.dateInfo.day;
      if (b.dateInfo.ms !== a.dateInfo.ms) return b.dateInfo.ms - a.dateInfo.ms;
      return (b.story._sourceOrder || 0) - (a.story._sourceOrder || 0);
    });
}

function drawTrailCurves() {
  const panels = document.querySelectorAll('[data-year-trail-panel], [data-home-trail-panel]');
  panels.forEach((panel) => {
    if (panel.hidden) return;

    panel.querySelectorAll('[data-trail-chapter-body]').forEach((body) => {
      const svg = body.querySelector('[data-trail-svg]');
      if (!svg) return;
      const bodyRect = body.getBoundingClientRect();
      if (!bodyRect.width || !bodyRect.height) return;

      const discs = Array.from(body.querySelectorAll('[data-trail-disc]'));
      svg.setAttribute('viewBox', `0 0 ${bodyRect.width.toFixed(1)} ${bodyRect.height.toFixed(1)}`);
      svg.replaceChildren();
      if (discs.length < 2) return;

      const pts = discs.map((disc) => {
        const r = disc.getBoundingClientRect();
        return {
          x: +(r.left - bodyRect.left + r.width / 2).toFixed(1),
          y: +(r.top - bodyRect.top + r.height / 2).toFixed(1),
        };
      });

      let d = `M ${pts[0].x} ${pts[0].y}`;
      for (let i = 1; i < pts.length; i++) {
        const prev = pts[i - 1];
        const curr = pts[i];
        const midY = +((prev.y + curr.y) / 2).toFixed(1);
        d += ` C ${prev.x} ${midY}, ${curr.x} ${midY}, ${curr.x} ${curr.y}`;
      }

      svg.appendChild(
        createSvgEl('path', {
          d,
          fill: 'none',
          stroke: '#a9c3cc',
          'stroke-width': '14',
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
          'stroke-opacity': '0.45',
        })
      );
      svg.appendChild(
        createSvgEl('path', {
          d,
          fill: 'none',
          stroke: '#a33221',
          'stroke-width': '3',
          'stroke-dasharray': '8 10',
          'stroke-linecap': 'round',
        })
      );
    });
  });
}

function scheduleDrawTrailCurves() {
  if (trailDrawRaf) cancelAnimationFrame(trailDrawRaf);
  trailDrawRaf = requestAnimationFrame(() => {
    trailDrawRaf = 0;
    drawTrailCurves();
  });
}

function ensureTrailResizeObservation() {
  if (trailResizeObserver) {
    trailResizeObserver.disconnect();
  }
  const panels = document.querySelectorAll('[data-year-trail-panel], [data-home-trail-panel]');
  if (!panels.length) return;

  if (typeof ResizeObserver === 'function') {
    trailResizeObserver = new ResizeObserver(scheduleDrawTrailCurves);
    panels.forEach((p) => trailResizeObserver.observe(p));
  } else if (!trailResizeListenerBound) {
    trailResizeListenerBound = true;
    window.addEventListener('resize', scheduleDrawTrailCurves);
  }
}

function buildTrailRow(story, idx, fallbackYearLabel, { showLatestBadge = false } = {}) {
  const side = idx % 2 === 0 ? 'left' : 'right';
  const row = createEl('div', `trail-row is-side-${side}`);
  const href =
    story._isBuiltin && story._file && !story.ownerId
      ? story._file
      : getStoryUrl(story.id);
  const displayName = story.location || story.title;
  const imgUrl = safeImageUrl(story.coverImage);

  const nodeLink = createEl('a', 'trail-row-node');
  nodeLink.setAttribute('href', href);
  nodeLink.setAttribute('aria-label', `Baca kisah ${displayName}`);

  const disc = createEl('span', 'trail-node-disc');
  disc.setAttribute('data-trail-disc', '');
  if (imgUrl) {
    const img = createEl('img', shouldCropEdge(imgUrl) ? 'img-crop-edge' : '');
    img.referrerPolicy = 'no-referrer';
    img.src = imgUrl;
    img.alt = story.imageAlt || displayName;
    img.loading = idx < 4 ? 'eager' : 'lazy';
    applyCoverFraming(img, story);
    img.addEventListener('load', scheduleDrawTrailCurves, { once: true });
    disc.appendChild(img);
  }
  nodeLink.appendChild(disc);

  if (showLatestBadge) {
    const badge = createEl('span', 'trail-node-badge', 'Terbaru');
    badge.setAttribute('aria-hidden', 'true');
    nodeLink.appendChild(badge);
  }

  const cardLink = createEl('a', 'trail-card');
  cardLink.setAttribute('href', href);

  const daysNum = clampCoord(story.defaultDays, 1, 7, 2);
  const metaText = [story.dateLabel || fallbackYearLabel, `${daysNum} hari`]
    .filter(Boolean)
    .join(' · ');
  cardLink.appendChild(createEl('p', 'trail-card-meta', metaText));
  cardLink.appendChild(createEl('h3', 'trail-card-title', displayName));
  if (story.excerpt || story.standfirst) {
    cardLink.appendChild(
      createEl('p', 'trail-card-excerpt', story.excerpt || story.standfirst)
    );
  }
  cardLink.appendChild(createEl('span', 'trail-card-cta', 'Baca ceritanya →'));

  row.append(nodeLink, cardLink);
  return row;
}

function renderHomeTrail(firestoreStories, hiddenSet = new Set(), featuredIds = []) {
  const panel = document.querySelector('[data-home-trail-panel]');
  const body = document.querySelector('[data-home-trail-body]');
  if (!panel || !body) return;

  trailCachedStories = Array.isArray(firestoreStories) ? firestoreStories : [];
  trailCachedHidden = hiddenSet instanceof Set ? hiddenSet : new Set();
  trailCachedFeaturedIds = Array.isArray(featuredIds) ? featuredIds : [];

  const entries = mergeStoriesForTrail(trailCachedStories, trailCachedHidden);
  const entryById = new Map(entries.map((entry) => [entry.story.id, entry]));

  const picked = [];
  const usedIds = new Set();
  for (const id of trailCachedFeaturedIds) {
    const match = entryById.get(id);
    if (match && !usedIds.has(id)) {
      picked.push(match);
      usedIds.add(id);
    }
    if (picked.length >= MAX_HOME_FEATURED) break;
  }
  for (const entry of entries) {
    if (picked.length >= MAX_HOME_FEATURED) break;
    if (!usedIds.has(entry.story.id)) {
      picked.push(entry);
      usedIds.add(entry.story.id);
    }
  }

  body.replaceChildren();
  const svgLayer = createSvgEl('svg', {
    class: 'trail-svg-layer',
    'data-trail-svg': '',
    'aria-hidden': 'true',
    focusable: 'false',
  });
  body.appendChild(svgLayer);

  if (!picked.length) {
    body.appendChild(createEl('p', 'trail-empty', 'Belum ada perjalanan yang ditayangkan.'));
    return;
  }

  picked.forEach(({ story, dateInfo }, idx) => {
    body.appendChild(buildTrailRow(story, idx, String(dateInfo.year || '')));
  });

  ensureTrailResizeObservation();
  scheduleDrawTrailCurves();
  document.fonts?.ready?.then(scheduleDrawTrailCurves);
}

function renderYearTrail(firestoreStories, hiddenSet = new Set()) {
  const panel = document.querySelector('[data-year-trail-panel]');
  const filterBar = document.querySelector('[data-trail-year-filters]');
  const chaptersWrap = document.querySelector('[data-trail-chapters]');
  if (!panel || !filterBar || !chaptersWrap) return;

  trailCachedStories = Array.isArray(firestoreStories) ? firestoreStories : [];
  trailCachedHidden = hiddenSet instanceof Set ? hiddenSet : new Set();

  const entries = mergeStoriesForTrail(trailCachedStories, trailCachedHidden);
  const byYear = new Map();
  for (const entry of entries) {
    const y = entry.dateInfo.year;
    if (!byYear.has(y)) byYear.set(y, []);
    byYear.get(y).push(entry);
  }
  const yearsDesc = Array.from(byYear.keys()).sort((a, b) => b - a);

  if (trailSelectedYear !== 'all' && !byYear.has(Number(trailSelectedYear))) {
    trailSelectedYear = 'all';
  }

  filterBar.replaceChildren();
  if (yearsDesc.length >= 1) {
    const makeChip = (value, label) => {
      const btn = createEl('button', 'trail-year-chip', label);
      btn.type = 'button';
      const isActive = String(trailSelectedYear) === String(value);
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      btn.addEventListener('click', () => {
        trailSelectedYear = value;
        renderYearTrail(trailCachedStories, trailCachedHidden);
      });
      return btn;
    };
    filterBar.appendChild(makeChip('all', `Semua (${entries.length})`));
    for (const yr of yearsDesc) {
      filterBar.appendChild(makeChip(String(yr), `${yr} (${byYear.get(yr).length})`));
    }
    filterBar.hidden = false;
  } else {
    filterBar.hidden = true;
  }

  chaptersWrap.replaceChildren();
  const visibleYears =
    trailSelectedYear === 'all' ? yearsDesc : [Number(trailSelectedYear)];

  if (!visibleYears.length || !entries.length) {
    chaptersWrap.appendChild(
      createEl('p', 'trail-empty', 'Belum ada perjalanan yang ditayangkan.')
    );
    return;
  }

  let globalIndex = 0;
  for (const yr of visibleYears) {
    const list = byYear.get(yr) || [];
    if (!list.length) continue;

    const chapter = createEl('article', 'trail-chapter');
    chapter.setAttribute('data-trail-year', String(yr));

    const head = createEl('header', 'trail-chapter-head');
    head.appendChild(createEl('h2', 'trail-year-title', String(yr)));
    head.appendChild(createEl('span', 'trail-year-count', `${list.length} perjalanan`));
    chapter.appendChild(head);

    const body = createEl('div', 'trail-chapter-body');
    body.setAttribute('data-trail-chapter-body', '');

    const svgLayer = createSvgEl('svg', {
      class: 'trail-svg-layer',
      'data-trail-svg': '',
      'aria-hidden': 'true',
      focusable: 'false',
    });
    body.appendChild(svgLayer);

    list.forEach(({ story }, idx) => {
      body.appendChild(
        buildTrailRow(story, idx, String(yr), { showLatestBadge: globalIndex === 0 })
      );
      globalIndex++;
    });

    chapter.appendChild(body);
    chaptersWrap.appendChild(chapter);
  }

  ensureTrailResizeObservation();
  scheduleDrawTrailCurves();
  document.fonts?.ready?.then(scheduleDrawTrailCurves);
}

async function hydratePublicContent() {
  if (document.body.dataset.page === 'admin.html') return;

  if (document.querySelector('[data-year-trail-panel]')) {
    renderYearTrail(trailCachedStories, trailCachedHidden);
  }
  if (document.querySelector('[data-home-trail-panel]')) {
    renderHomeTrail(trailCachedStories, trailCachedHidden, trailCachedFeaturedIds);
  }

  try {
    const { db } = await getFirebase();
    testConnection(db).catch(() => {});

    let hiddenSet = new Set();
    let featuredIds = [];
    try {
      const settingsSnap = await getDoc(doc(db, 'site_settings', 'main'));
      if (settingsSnap.exists()) {
        const sData = settingsSnap.data();
        applySiteSettings(sData);
        hiddenSet = parseHiddenBuiltinIds(sData.hiddenBuiltinIds);
        featuredIds = parseFeaturedIds(sData.homeFeaturedIds);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, 'site_settings/main');
    }

    if (hiddenSet.size) {
      applyHiddenBuiltinStories(hiddenSet);
    }

    const pageName = document.body.dataset.page || '';
    if (pageName === 'destinasi.html') {
      await hydrateDynamicDestinationPage(db);
      return;
    }

    // If visitor opened a built-in island page that has been edited in Firestore, load the edited version
    const currentBuiltinId = pageName.endsWith('.html') ? pageName.slice(0, -5) : '';
    if (BUILTIN_ISLAND_IDS.has(currentBuiltinId) && !hiddenSet.has(currentBuiltinId)) {
      try {
        const editedSnap = await getDoc(doc(db, 'stories', currentBuiltinId));
        if (editedSnap.exists() && editedSnap.data().published === true) {
          window.location.replace(getStoryUrl(currentBuiltinId));
          return;
        }
      } catch {
        // Ignore if not edited yet or offline
      }
    }

    const needsStories = Boolean(
      document.querySelector('[data-live-stories]') ||
        document.querySelector('[data-atlas]') ||
        document.querySelector('[data-year-trail-panel]') ||
        document.querySelector('[data-home-trail-panel]') ||
        document.querySelector('.gallery-archive-grid')
    );
    if (needsStories) {
      try {
        const qStories = query(
          collection(db, 'stories'),
          where('published', '==', true),
          limit(50)
        );
        const snap = await getDocs(qStories);
        const stories = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => toMillis(b.updatedAt || b.createdAt) - toMillis(a.updatedAt || a.createdAt));

        for (const story of stories) {
          if (BUILTIN_ISLAND_IDS.has(story.id) && !hiddenSet.has(story.id)) {
            updateGalleryArchiveCard(story);
            const stampLink = document.querySelector(`a.ticket[href="${story.id}.html"]`);
            if (stampLink) stampLink.setAttribute('href', getStoryUrl(story.id));
          }
        }
        renderLiveStories(stories);
        hydrateAtlasWithDynamicStories(stories, hiddenSet);
        renderYearTrail(stories, hiddenSet);
        renderHomeTrail(stories, hiddenSet, featuredIds);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'stories');
      }
    }

    const photosContainer = document.querySelector('[data-live-photos]');
    if (photosContainer) {
      try {
        const qPhotos = query(
          collection(db, 'photos'),
          where('published', '==', true),
          limit(30)
        );
        const snap = await getDocs(qPhotos);
        const photos = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => {
            if (Boolean(b.featured) !== Boolean(a.featured)) return b.featured ? 1 : -1;
            return toMillis(b.createdAt) - toMillis(a.createdAt);
          });
        renderLivePhotos(photos);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'photos');
      }
    }
  } catch (err) {
    console.warn('Konten dinamis belum dimuat:', err instanceof Error ? err.message : String(err));
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', hydratePublicContent);
} else {
  hydratePublicContent();
}

window.addEventListener('jejak:navigated', () => {
  hydratePublicContent();
});
