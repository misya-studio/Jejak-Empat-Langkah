import { DATA } from './data.js';
import {
  getFirebase,
  testConnection,
  onAuthStateChanged,
  signInWithGoogle,
  logOut,
  isAuthorizedAdmin,
  ADMIN_EMAILS,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  collection,
  query,
  limit,
  serverTimestamp,
  safeImageUrl,
  extractGoogleDriveFileId,
  safeExternalUrl,
  shouldCropEdge,
  normalizeCoverFraming,
  applyCoverFraming,
  MAX_EXTRA_PHOTOS,
  parseExtraPhotos,
  serializeExtraPhotos,
  BUILTIN_IMAGES,
  AUTHORS,
  CATEGORIES,
  OperationType,
} from './firebase.js';

const DEFAULT_SETTINGS = {
  coverCaption: 'Ayah, Bunda, Zain & Maryam',
  openingCopy:
    'Catatan perjalanan saya, istri saya, Zain, dan Maryam — juga hadir di YouTube & Instagram “Jejak Empat Langkah”.',
  noticeLine1: 'Catatan perjalanan keluarga kecil kami berempat.',
  noticeLine2: 'Ikuti kisah lengkapnya di YouTube & Instagram “Jejak Empat Langkah”.',
  youtubeHandle: '@jejakempatlangkah',
  youtubeUrl: 'https://www.youtube.com/@jejakempatlangkah',
  instagramHandle: '@jejakempatlangkah',
  instagramUrl: 'https://www.instagram.com/jejakempatlangkah',
  hiddenBuiltinIds: '',
  homeFeaturedIds: '',
};

// Synchronized verbatim with firestore.rules / firebase-blueprint.json
const STORY_LIMITS = {
  title: 140,
  location: 100,
  region: 100,
  topic: 120,
  dateLabel: 60,
  travelTime: 80,
  travelCost: 120,
  headline: 140,
  standfirst: 420,
  excerpt: 320,
  body: 12000,
  coverImage: 2048,
  imageAlt: 200,
  detailImage: 2048,
  detailAlt: 200,
  detailCaption: 360,
  walkTitle: 140,
  walkMeta: 160,
  walkStepsText: 3000,
  lunchTitle: 140,
  lunchBody: 600,
  keepsakeTitle: 140,
  keepsakeBody: 600,
  letterBody: 4000,
  practicalTitle: 140,
  practicalRates: 220,
  practicalIntro: 700,
  stayBody: 700,
  rainBody: 700,
  scheduleHeading: 140,
  daysText: 3000,
};

const BUILTIN_ISLANDS = Array.isArray(DATA.islands) ? DATA.islands : [];
const BUILTIN_LETTERS = Array.isArray(DATA.letters) ? DATA.letters : [];
const BUILTIN_SAILINGS = DATA.sailings || {};
const BUILTIN_BY_ID = Object.fromEntries(BUILTIN_ISLANDS.map((isl) => [isl.id, isl]));
const BUILTIN_LETTER_BY_ID = Object.fromEntries(BUILTIN_LETTERS.map((l) => [l.id, l]));
const BUILTIN_ID_SET = new Set(BUILTIN_ISLANDS.map((isl) => isl.id));

const SESSION_HINT_KEY = 'jejak-admin-session-hint';

const state = {
  db: null,
  auth: null,
  user: null,
  isAdmin: false,
  tab: 'stories',
  firestoreStories: [],
  stories: [],
  photos: [],
  subscribers: [],
  settings: { ...DEFAULT_SETTINGS },
  settingsExists: false,
  hiddenBuiltinIds: [],
  featuredIds: [],
  extraPhotos: [],
  editingStoryId: null,
  editingStoryInFirestore: false,
  editingStoryIsBuiltin: false,
  editingPhotoId: null,
  confirmAction: null,
};

let toastTimer = null;

function announce(message) {
  const el = document.querySelector('[data-live-region]');
  if (!el) return;
  el.textContent = message;
  el.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-visible'), 3400);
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

function setFeedback(el, message, isError = false) {
  if (!el) return;
  el.textContent = message;
  el.hidden = !message;
  el.classList.toggle('is-error', isError);
  el.classList.toggle('is-ok', !isError && Boolean(message));
}

function logFirestoreIssue(error, operationType, path) {
  const user = state.auth?.currentUser || null;
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    code: error && typeof error === 'object' && 'code' in error ? String(error.code) : '',
    authInfo: {
      userId: user?.uid || null,
      emailVerified: Boolean(user?.emailVerified),
      isAdminEmail: ADMIN_EMAILS.includes(String(user?.email || '').toLowerCase()),
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
}

function formatSaveError(err, fallbackMsg, stepLabel = '') {
  const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
  const msg = err instanceof Error ? err.message : String(err || '');
  const lower = msg.toLowerCase();
  const suffixParts = [];
  if (stepLabel) suffixParts.push(`Bagian: ${stepLabel}`);
  if (code) suffixParts.push(`Kode: ${code}`);
  const suffix = suffixParts.length ? ` [${suffixParts.join(' · ')}]` : '';

  if (code === 'permission-denied' || lower.includes('permission')) {
    return `Gagal menyimpan: akses ditolak atau ada isian yang tidak sesuai aturan database (periksa panjang teks dan pastikan URL foto diawali https:// tanpa spasi).${suffix}`;
  }
  if (code === 'unauthenticated' || lower.includes('unauthenticated')) {
    return `Sesi login Anda sudah habis. Silakan keluar lalu masuk kembali dengan Google.${suffix}`;
  }
  if (code === 'invalid-argument') {
    return `Ada format data yang tidak valid. Periksa kembali isian formulir lalu coba simpan lagi.${suffix}`;
  }
  if (code === 'resource-exhausted' || lower.includes('quota')) {
    return `Batas penggunaan harian database tercapai. Silakan coba lagi besok.${suffix}`;
  }
  if (code === 'unavailable' || lower.includes('offline') || lower.includes('network')) {
    return `Koneksi internet atau database sedang terputus. Periksa jaringan lalu coba lagi.${suffix}`;
  }
  if (code === 'not-found') {
    return `Data yang ingin diubah tidak ditemukan. Muat ulang halaman lalu coba kembali.${suffix}`;
  }
  return `${fallbackMsg}${suffix}`;
}

// ---------- Field Validation Helpers ----------

function clearFieldError(inputEl) {
  if (!inputEl) return;
  inputEl.removeAttribute('aria-invalid');
  const wrap = inputEl.closest('.admin-field');
  if (!wrap) return;
  wrap.classList.remove('is-invalid');
  wrap.querySelector('.admin-field-error')?.remove();
}

function clearFormErrors(form) {
  if (!form) return;
  form.querySelectorAll('.admin-field.is-invalid').forEach((wrap) => {
    wrap.classList.remove('is-invalid');
    wrap.querySelector('.admin-field-error')?.remove();
  });
  form.querySelectorAll('[aria-invalid="true"]').forEach((el) => {
    el.removeAttribute('aria-invalid');
  });
}

function setFieldError(inputEl, message) {
  if (!inputEl) return;
  inputEl.setAttribute('aria-invalid', 'true');
  const wrap = inputEl.closest('.admin-field');
  if (!wrap) return;
  wrap.classList.add('is-invalid');
  let errSpan = wrap.querySelector('.admin-field-error');
  if (!errSpan) {
    errSpan = createEl('span', 'admin-field-error');
    errSpan.setAttribute('role', 'alert');
    wrap.appendChild(errSpan);
  }
  errSpan.textContent = message;
}

function finalizeFormErrors(form, feedbackEl, invalidFields) {
  if (!invalidFields.length) return true;
  const count = invalidFields.length;
  const firstMsg = invalidFields[0].msg;
  const summary =
    count === 1
      ? `Ada 1 kolom yang perlu diperbaiki (ditandai merah): ${firstMsg}`
      : `Ada ${count} kolom yang perlu diperbaiki (ditandai merah). Silakan lengkapi atau perbaiki area berwarna merah di atas.`;
  setFeedback(feedbackEl, summary, true);
  const firstEl = invalidFields[0].el;
  if (firstEl && typeof firstEl.scrollIntoView === 'function') {
    firstEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => {
      try {
        firstEl.focus({ preventScroll: true });
      } catch {
        firstEl.focus();
      }
    }, 180);
  }
  return false;
}

function attachLiveErrorClear(form) {
  if (!form) return;
  const handler = (ev) => {
    const target = ev.target;
    if (target && (target.matches('input, select, textarea'))) {
      clearFieldError(target);
    }
  };
  form.addEventListener('input', handler);
  form.addEventListener('change', handler);
}

// ---------- Built-in Story Helpers ----------

function parseHiddenIds(raw) {
  return String(raw || '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => BUILTIN_ID_SET.has(s));
}

function serializeHiddenIds(ids) {
  const unique = [...new Set(ids.filter((s) => BUILTIN_ID_SET.has(s)))];
  return unique.join(',').slice(0, 300);
}

const MAX_HOME_FEATURED = 8;
const SAFE_FEATURED_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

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

function serializeFeaturedIds(ids) {
  return parseFeaturedIds((ids || []).join(',')).join(',').slice(0, 1050);
}

function mapLetterAuthor(signature) {
  const sig = String(signature || '').toLowerCase();
  if (sig.includes('ayah') && sig.includes('bunda')) return 'Keluarga';
  if (sig.includes('maryam')) return 'Maryam';
  if (sig.includes('zain')) return 'Zain';
  if (sig.includes('bunda')) return 'Bunda';
  if (sig.includes('ayah')) return 'Ayah';
  return 'Keluarga';
}

function formatMinutesId(totalMinutes) {
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (!totalMinutes) return '';
  if (hrs === 0) return `${mins} mnt`;
  if (mins === 0) return `${hrs} jam`;
  return `${hrs} jam ${mins} mnt`;
}

function formatRupiahId(amount) {
  const num = Math.round(Number(amount) || 0);
  return num > 0 ? `Rp ${num.toLocaleString('id-ID')}/orang` : '';
}

function clampText(str, maxLen) {
  return String(str || '').trim().slice(0, maxLen);
}

function buildBuiltinStory(isl) {
  const g = isl.guide || {};
  const letter = BUILTIN_LETTER_BY_ID[isl.id] || null;
  const leg = BUILTIN_SAILINGS[`rumah::${isl.id}`] || { minutes: 0, fare: 0 };
  const walkStepsText = Array.isArray(g.walkSteps)
    ? g.walkSteps.map((s) => `${s.title} | ${s.body}`).join('\n')
    : '';
  const bodyText = Array.isArray(g.story) ? g.story.join('\n\n') : isl.postcard || '';
  const letterBody =
    letter && Array.isArray(letter.paragraphs) ? letter.paragraphs.join('\n\n') : '';
  const daysText = Array.isArray(isl.days) ? isl.days.join('\n') : '';
  const anchorX = Array.isArray(isl.anchor) ? Math.max(8, Math.min(92, Math.round(isl.anchor[0]))) : 50;
  const anchorY = Array.isArray(isl.anchor) ? Math.max(10, Math.min(90, Math.round(isl.anchor[1]))) : 50;

  return {
    id: isl.id,
    title: clampText(g.headline || isl.name, STORY_LIMITS.title),
    location: clampText(isl.name, STORY_LIMITS.location),
    region: clampText(isl.region, STORY_LIMITS.region),
    topic: clampText(isl.topic, STORY_LIMITS.topic),
    defaultDays: Math.max(1, Math.min(7, Math.round(Number(isl.defaultDays) || 2))),
    author: letter ? mapLetterAuthor(letter.signature) : 'Keluarga',
    category: 'Destinasi',
    dateLabel: clampText(letter ? `${letter.date} 2026` : 'Arsip keluarga', STORY_LIMITS.dateLabel),
    travelTime: clampText(formatMinutesId(leg.minutes), STORY_LIMITS.travelTime),
    travelCost: clampText(formatRupiahId(leg.fare), STORY_LIMITS.travelCost),
    showOnMap: true,
    mapX: anchorX,
    mapY: anchorY,
    headline: clampText(g.headline, STORY_LIMITS.headline),
    standfirst: clampText(g.standfirst, STORY_LIMITS.standfirst),
    excerpt: clampText(isl.postcard || g.standfirst, STORY_LIMITS.excerpt),
    body: clampText(bodyText, STORY_LIMITS.body),
    coverImage: isl.image || BUILTIN_IMAGES[0].src,
    coverPosX: 50,
    coverPosY: 12,
    coverZoom: 100,
    imageAlt: clampText(isl.imageAlt || isl.name, STORY_LIMITS.imageAlt),
    detailImage: isl.detailImage || '',
    detailAlt: clampText(isl.detailAlt || '', STORY_LIMITS.detailAlt),
    detailCaption: clampText(g.detailCaption || '', STORY_LIMITS.detailCaption),
    extraPhotosJson: '',
    walkTitle: clampText(g.walkTitle || '', STORY_LIMITS.walkTitle),
    walkMeta: clampText(g.walkMeta || '', STORY_LIMITS.walkMeta),
    walkStepsText: clampText(walkStepsText, STORY_LIMITS.walkStepsText),
    lunchTitle: clampText(g.lunchTitle || '', STORY_LIMITS.lunchTitle),
    lunchBody: clampText(g.lunchBody || '', STORY_LIMITS.lunchBody),
    keepsakeTitle: clampText(g.keepsakeTitle || '', STORY_LIMITS.keepsakeTitle),
    keepsakeBody: clampText(g.keepsakeBody || '', STORY_LIMITS.keepsakeBody),
    letterBody: clampText(letterBody, STORY_LIMITS.letterBody),
    practicalTitle: clampText(g.practicalTitle || '', STORY_LIMITS.practicalTitle),
    practicalRates: clampText(g.practicalRates || '', STORY_LIMITS.practicalRates),
    practicalIntro: clampText(g.practicalIntro || '', STORY_LIMITS.practicalIntro),
    stayBody: clampText(g.stayBody || '', STORY_LIMITS.stayBody),
    rainBody: clampText(g.rainBody || '', STORY_LIMITS.rainBody),
    scheduleHeading: clampText(g.scheduleHeading || '', STORY_LIMITS.scheduleHeading),
    daysText: clampText(daysText, STORY_LIMITS.daysText),
    published: true,
    _isBuiltin: true,
    _inFirestore: false,
    _sourceFile: isl.file,
  };
}

function toFirestoreStoryPayload(story) {
  return {
    title: story.title,
    location: story.location,
    region: story.region || '',
    topic: story.topic || '',
    defaultDays: Math.max(1, Math.min(7, Math.round(Number(story.defaultDays) || 2))),
    author: AUTHORS.includes(story.author) ? story.author : 'Keluarga',
    category: CATEGORIES.includes(story.category) ? story.category : 'Destinasi',
    dateLabel: story.dateLabel,
    travelTime: story.travelTime || '',
    travelCost: story.travelCost || '',
    showOnMap: story.showOnMap !== false,
    mapX: Math.max(8, Math.min(92, Math.round(Number(story.mapX) || 60))),
    mapY: Math.max(10, Math.min(90, Math.round(Number(story.mapY) || 50))),
    headline: story.headline || '',
    standfirst: story.standfirst || '',
    excerpt: story.excerpt,
    body: story.body,
    coverImage: story.coverImage,
    coverPosX: normalizeCoverFraming(story).x,
    coverPosY: normalizeCoverFraming(story).y,
    coverZoom: normalizeCoverFraming(story).zoom,
    imageAlt: story.imageAlt,
    detailImage: story.detailImage || '',
    detailAlt: story.detailAlt || '',
    detailCaption: story.detailCaption || '',
    extraPhotosJson: serializeExtraPhotos(story.extraPhotosJson),
    walkTitle: story.walkTitle || '',
    walkMeta: story.walkMeta || '',
    walkStepsText: story.walkStepsText || '',
    lunchTitle: story.lunchTitle || '',
    lunchBody: story.lunchBody || '',
    keepsakeTitle: story.keepsakeTitle || '',
    keepsakeBody: story.keepsakeBody || '',
    letterBody: story.letterBody || '',
    practicalTitle: story.practicalTitle || '',
    practicalRates: story.practicalRates || '',
    practicalIntro: story.practicalIntro || '',
    stayBody: story.stayBody || '',
    rainBody: story.rainBody || '',
    scheduleHeading: story.scheduleHeading || '',
    daysText: story.daysText || '',
    published: Boolean(story.published),
  };
}

async function docExistsOnServer(ref) {
  try {
    const snap = await getDocFromServer(ref);
    return snap.exists();
  } catch (err) {
    const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
    if (code === 'permission-denied' || code === 'unauthenticated') {
      throw err;
    }
    const cachedSnap = await getDoc(ref);
    return cachedSnap.exists();
  }
}

async function saveHiddenBuiltinIds(nextIds) {
  const serialized = serializeHiddenIds(nextIds);
  const ref = doc(state.db, 'site_settings', 'main');
  const exists = await docExistsOnServer(ref);
  if (exists) {
    state.settingsExists = true;
    await updateDoc(ref, {
      hiddenBuiltinIds: serialized,
      updatedAt: serverTimestamp(),
    });
  } else {
    const cleanCreate = {
      coverCaption: String(state.settings.coverCaption || DEFAULT_SETTINGS.coverCaption).trim().slice(0, 140) || DEFAULT_SETTINGS.coverCaption,
      openingCopy: String(state.settings.openingCopy || DEFAULT_SETTINGS.openingCopy).trim().slice(0, 320) || DEFAULT_SETTINGS.openingCopy,
      noticeLine1: String(state.settings.noticeLine1 || DEFAULT_SETTINGS.noticeLine1).trim().slice(0, 180) || DEFAULT_SETTINGS.noticeLine1,
      noticeLine2: String(state.settings.noticeLine2 || DEFAULT_SETTINGS.noticeLine2).trim().slice(0, 180) || DEFAULT_SETTINGS.noticeLine2,
      youtubeHandle: String(state.settings.youtubeHandle || DEFAULT_SETTINGS.youtubeHandle).trim().slice(0, 80) || DEFAULT_SETTINGS.youtubeHandle,
      youtubeUrl: safeExternalUrl(state.settings.youtubeUrl) || DEFAULT_SETTINGS.youtubeUrl,
      instagramHandle: String(state.settings.instagramHandle || DEFAULT_SETTINGS.instagramHandle).trim().slice(0, 80) || DEFAULT_SETTINGS.instagramHandle,
      instagramUrl: safeExternalUrl(state.settings.instagramUrl) || DEFAULT_SETTINGS.instagramUrl,
      hiddenBuiltinIds: serialized,
      homeFeaturedIds: serializeFeaturedIds(state.featuredIds),
      ownerId: state.user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, cleanCreate);
    state.settingsExists = true;
  }
  state.settings.hiddenBuiltinIds = serialized;
  state.hiddenBuiltinIds = parseHiddenIds(serialized);
}

// ---------- UI Helpers ----------

function showView(viewName) {
  document.querySelectorAll('[data-admin-view]').forEach((el) => {
    el.hidden = el.getAttribute('data-admin-view') !== viewName;
  });
}

function switchTab(tabName) {
  state.tab = tabName;
  document.querySelectorAll('[data-admin-tab]').forEach((btn) => {
    const active = btn.getAttribute('data-admin-tab') === tabName;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  document.querySelectorAll('[data-admin-panel]').forEach((panel) => {
    panel.hidden = panel.getAttribute('data-admin-panel') !== tabName;
  });
}

function openConfirmDialog(title, message, onConfirm) {
  const dialog = document.querySelector('[data-confirm-dialog]');
  if (!dialog) return;
  dialog.querySelector('[data-confirm-title]').textContent = title;
  dialog.querySelector('[data-confirm-message]').textContent = message;
  state.confirmAction = onConfirm;
  dialog.hidden = false;
  dialog.querySelector('[data-confirm-cancel]').focus();
}

function closeConfirmDialog() {
  const dialog = document.querySelector('[data-confirm-dialog]');
  if (!dialog) return;
  dialog.hidden = true;
  state.confirmAction = null;
}

function buildQuickPickers(container, inputId, altInputId, previewImg) {
  if (!container) return;
  container.replaceChildren();
  const input = document.getElementById(inputId);
  const altInput = document.getElementById(altInputId);

  for (const item of BUILTIN_IMAGES) {
    const btn = createEl('button', 'admin-pick-btn');
    btn.type = 'button';
    btn.title = item.label;
    const frame = createEl('span', 'img-frame admin-pick-thumb');
    const img = createEl('img', item.cropEdge ? 'img-crop-edge' : '');
    img.src = item.src;
    img.alt = item.label;
    frame.appendChild(img);
    btn.appendChild(frame);
    btn.appendChild(createEl('span', 'admin-pick-label', item.label));

    btn.addEventListener('click', () => {
      if (input) {
        input.value = item.src;
        clearFieldError(input);
      }
      if (altInput && !altInput.value.trim()) {
        altInput.value = item.alt;
        clearFieldError(altInput);
      }
      updatePreview(previewImg, item.src);
    });
    container.appendChild(btn);
  }
}

function getPreviewStatusEl(wrap) {
  if (!wrap) return null;
  let status = wrap.querySelector('[data-preview-status]');
  if (!status) {
    status = createEl('p', 'admin-feedback');
    status.setAttribute('data-preview-status', '');
    status.hidden = true;
    wrap.appendChild(status);
  }
  return status;
}

function updatePreview(imgEl, rawUrl) {
  if (!imgEl) return;
  const trimmed = String(rawUrl || '').trim();
  const safe = safeImageUrl(trimmed);
  const driveId = extractGoogleDriveFileId(trimmed);
  const wrap = imgEl.closest('[data-preview-wrap]');
  const statusEl = getPreviewStatusEl(wrap);

  if (!imgEl.dataset.previewBound) {
    imgEl.dataset.previewBound = '1';
    imgEl.addEventListener('load', () => {
      const currentWrap = imgEl.closest('[data-preview-wrap]');
      const currentStatus = getPreviewStatusEl(currentWrap);
      if (currentStatus && imgEl.dataset.previewNotice) {
        currentStatus.textContent = imgEl.dataset.previewNotice;
        currentStatus.className = 'admin-feedback is-ok';
        currentStatus.hidden = false;
      } else if (currentStatus) {
        currentStatus.textContent = '';
        currentStatus.hidden = true;
      }
    });
    imgEl.addEventListener('error', () => {
      const activeDriveId = imgEl.dataset.driveId || '';
      if (activeDriveId && imgEl.dataset.driveFallbackTried !== '1') {
        imgEl.dataset.driveFallbackTried = '1';
        const fallbackUrl = `https://lh3.googleusercontent.com/d/${encodeURIComponent(activeDriveId)}`;
        imgEl.src = fallbackUrl;
        const currentWrap = imgEl.closest('[data-preview-wrap]');
        const sourceImg = currentWrap?.querySelector('[data-story-source-preview]');
        if (sourceImg) {
          sourceImg.referrerPolicy = 'no-referrer';
          sourceImg.src = fallbackUrl;
        }
        return;
      }
      const currentWrap = imgEl.closest('[data-preview-wrap]');
      const currentStatus = getPreviewStatusEl(currentWrap);
      if (currentStatus) {
        const isDriveLike =
          Boolean(activeDriveId) ||
          /drive\.google\.com|drive\.usercontent\.google\.com|docs\.google\.com/i.test(
            imgEl.dataset.rawUrl || ''
          );
        currentStatus.textContent = isDriveLike
          ? "Foto Google Drive belum bisa dimuat. Pastikan aksesnya 'Siapa saja yang memiliki link' (Pelihat) dan tautannya mengarah ke file foto (bukan folder)."
          : 'Foto belum bisa dimuat. Pastikan tautan langsung mengarah ke file gambar yang bisa diakses publik.';
        currentStatus.className = 'admin-feedback is-error';
        currentStatus.hidden = false;
      }
    });
  }

  imgEl.referrerPolicy = 'no-referrer';
  imgEl.dataset.driveId = driveId;
  imgEl.dataset.driveFallbackTried = '';
  imgEl.dataset.rawUrl = trimmed;
  imgEl.dataset.previewNotice =
    driveId && safe && trimmed !== safe
      ? 'Tautan Google Drive otomatis diubah agar foto bisa tampil langsung.'
      : '';

  if (statusEl) {
    statusEl.textContent = '';
    statusEl.hidden = true;
  }

  const sourceImg = wrap?.querySelector('[data-story-source-preview]');
  if (safe) {
    imgEl.src = safe;
    imgEl.classList.toggle('img-crop-edge', shouldCropEdge(safe));
    if (sourceImg) {
      sourceImg.referrerPolicy = 'no-referrer';
      sourceImg.src = safe;
    }
    if (wrap) wrap.hidden = false;
    if (imgEl.hasAttribute('data-story-preview')) {
      syncCoverFramingUI();
    }
  } else {
    imgEl.removeAttribute('src');
    if (sourceImg) sourceImg.removeAttribute('src');
    if (wrap) wrap.hidden = true;
  }
}

function setCoverFramingValues(x, y, zoom) {
  const xIn = document.getElementById('story-cover-x');
  const yIn = document.getElementById('story-cover-y');
  const zIn = document.getElementById('story-cover-zoom');
  if (xIn) xIn.value = String(Math.max(0, Math.min(100, Math.round(x))));
  if (yIn) yIn.value = String(Math.max(0, Math.min(100, Math.round(y))));
  if (zIn) zIn.value = String(Math.max(100, Math.min(200, Math.round(zoom))));
  syncCoverFramingUI();
}

function syncCoverFramingUI() {
  const xIn = document.getElementById('story-cover-x');
  const yIn = document.getElementById('story-cover-y');
  const zIn = document.getElementById('story-cover-zoom');
  const { x, y, zoom } = normalizeCoverFraming({
    coverPosX: xIn?.value,
    coverPosY: yIn?.value,
    coverZoom: zIn?.value,
  });
  const xOut = document.querySelector('[data-cover-x-out]');
  const yOut = document.querySelector('[data-cover-y-out]');
  const zOut = document.querySelector('[data-cover-zoom-out]');
  if (xOut) xOut.textContent = `${x}%`;
  if (yOut) yOut.textContent = `${y}%`;
  if (zOut) zOut.textContent = `${zoom}%`;

  const dot = document.querySelector('[data-cover-focal-dot]');
  if (dot) {
    dot.style.left = `${x}%`;
    dot.style.top = `${y}%`;
  }

  applyCoverFraming(document.querySelector('[data-story-preview]'), {
    coverPosX: x,
    coverPosY: y,
    coverZoom: zoom,
  });
}

function syncMapPickerDot() {
  const dot = document.querySelector('[data-map-dot]');
  const xInput = document.getElementById('story-map-x');
  const yInput = document.getElementById('story-map-y');
  if (!dot || !xInput || !yInput) return;
  const x = Math.max(8, Math.min(92, Number(xInput.value) || 60));
  const y = Math.max(10, Math.min(90, Number(yInput.value) || 50));
  dot.style.left = `${x}%`;
  dot.style.top = `${y}%`;
}

function toggleMapPickerVisibility() {
  const chk = document.getElementById('story-show-map');
  const wrap = document.querySelector('[data-map-picker-wrap]');
  if (wrap && chk) {
    wrap.hidden = !chk.checked;
  }
}

function fillStoryForm(story = null, { clearFeedback = true } = {}) {
  state.editingStoryId = story ? story.id : null;
  state.editingStoryInFirestore = Boolean(story && story._inFirestore);
  state.editingStoryIsBuiltin = Boolean(story && story._isBuiltin);
  const form = document.querySelector('[data-story-form]');
  if (!form) return;
  clearFormErrors(form);

  const el = form.elements;
  el.title.value = story?.title || '';
  el.location.value = story?.location || '';
  el.region.value = story?.region || '';
  el.topic.value = story?.topic || '';
  el.defaultDays.value = story?.defaultDays ?? 2;
  el.author.value = AUTHORS.includes(story?.author) ? story.author : 'Ayah';
  el.category.value = CATEGORIES.includes(story?.category) ? story.category : 'Destinasi';
  el.dateLabel.value =
    story?.dateLabel ||
    new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(new Date());
  el.travelTime.value = story?.travelTime || '';
  el.travelCost.value = story?.travelCost || '';
  el.showOnMap.checked = story ? story.showOnMap !== false : true;
  el.mapX.value = story?.mapX ?? 60;
  el.mapY.value = story?.mapY ?? 50;
  syncMapPickerDot();
  toggleMapPickerVisibility();

  el.headline.value = story?.headline || '';
  el.standfirst.value = story?.standfirst || '';
  el.excerpt.value = story?.excerpt || '';
  el.body.value = story?.body || '';

  el.coverImage.value = story?.coverImage || BUILTIN_IMAGES[0].src;
  const framing = normalizeCoverFraming(story);
  if (el.coverPosX) el.coverPosX.value = String(framing.x);
  if (el.coverPosY) el.coverPosY.value = String(framing.y);
  if (el.coverZoom) el.coverZoom.value = String(framing.zoom);
  el.imageAlt.value = story?.imageAlt || BUILTIN_IMAGES[0].alt;
  el.detailImage.value = story?.detailImage || '';
  el.detailAlt.value = story?.detailAlt || '';
  el.detailCaption.value = story?.detailCaption || '';

  el.walkTitle.value = story?.walkTitle || '';
  el.walkMeta.value = story?.walkMeta || '';
  el.walkStepsText.value = story?.walkStepsText || '';
  el.lunchTitle.value = story?.lunchTitle || '';
  el.lunchBody.value = story?.lunchBody || '';

  el.keepsakeTitle.value = story?.keepsakeTitle || '';
  el.keepsakeBody.value = story?.keepsakeBody || '';
  el.letterBody.value = story?.letterBody || '';

  el.practicalTitle.value = story?.practicalTitle || '';
  el.practicalRates.value = story?.practicalRates || '';
  el.practicalIntro.value = story?.practicalIntro || '';
  el.stayBody.value = story?.stayBody || '';
  el.rainBody.value = story?.rainBody || '';
  el.scheduleHeading.value = story?.scheduleHeading || '';
  el.daysText.value = story?.daysText || '';

  el.published.checked = story ? Boolean(story.published) : true;

  state.extraPhotos = parseExtraPhotos(story?.extraPhotosJson).map((item) => ({ ...item }));
  renderExtraPhotosEditor();

  syncCoverFramingUI();
  updatePreview(document.querySelector('[data-story-preview]'), el.coverImage.value);

  const heading = document.querySelector('[data-story-form-heading]');
  if (heading) {
    heading.textContent = story
      ? `Edit ${story._isBuiltin ? 'cerita bawaan' : 'perjalanan'}: ${story.location || story.title}`
      : 'Tambah perjalanan / cerita baru';
  }
  const submitBtn = form.querySelector('[data-story-submit]');
  if (submitBtn) submitBtn.textContent = story ? 'Simpan perubahan' : 'Terbitkan perjalanan';
  const cancelBtn = form.querySelector('[data-story-cancel]');
  if (cancelBtn) cancelBtn.hidden = !story;
  if (clearFeedback) {
    setFeedback(document.querySelector('[data-story-feedback]'), '');
  }
}

function updateExtraThumb(imgEl, rawUrl) {
  if (!imgEl) return;
  const resolved = safeImageUrl(rawUrl);
  imgEl.referrerPolicy = 'no-referrer';
  imgEl.dataset.fallbackTried = '';
  if (!resolved) {
    imgEl.removeAttribute('src');
    imgEl.hidden = true;
    return;
  }
  imgEl.hidden = false;
  imgEl.onerror = () => {
    const fileId = extractGoogleDriveFileId(rawUrl);
    if (fileId && !imgEl.dataset.fallbackTried) {
      imgEl.dataset.fallbackTried = '1';
      imgEl.src = `https://lh3.googleusercontent.com/d/${fileId}`;
    } else {
      imgEl.hidden = true;
    }
  };
  imgEl.src = resolved;
}

function renderExtraPhotosEditor() {
  const listEl = document.querySelector('[data-extra-photos-list]');
  const countEl = document.querySelector('[data-extra-photos-count]');
  const addBtn = document.querySelector('[data-extra-photos-add]');
  if (!listEl) return;

  const items = state.extraPhotos;
  if (countEl) countEl.textContent = `${items.length} / ${MAX_EXTRA_PHOTOS} foto`;
  if (addBtn) addBtn.disabled = items.length >= MAX_EXTRA_PHOTOS;

  listEl.replaceChildren();
  if (!items.length) {
    listEl.appendChild(
      createEl('p', 'admin-note admin-extra-empty', 'Belum ada foto tambahan. Klik "+ Tambah foto" untuk menambahkan hingga 5 foto beserta captionnya.')
    );
    return;
  }

  items.forEach((item, idx) => {
    const row = createEl('div', 'admin-extra-row');

    const thumbWrap = createEl('div', 'admin-extra-thumb');
    const thumbImg = createEl('img', '');
    thumbImg.alt = `Pratinjau foto tambahan ${idx + 1}`;
    updateExtraThumb(thumbImg, item.url);
    thumbWrap.appendChild(thumbImg);

    const fields = createEl('div', 'admin-extra-fields');

    const urlLabel = createEl('label', '', `URL Foto Tambahan #${idx + 1} (https:// atau link Google Drive publik)`);
    const urlInput = document.createElement('input');
    urlInput.type = 'text';
    urlInput.maxLength = 2048;
    urlInput.placeholder = 'https://... atau link Google Drive';
    urlInput.value = item.url || '';
    urlInput.dataset.extraUrlIndex = String(idx);
    urlInput.addEventListener('input', (ev) => {
      state.extraPhotos[idx].url = ev.target.value;
      updateExtraThumb(thumbImg, ev.target.value);
    });
    urlLabel.appendChild(urlInput);

    const capLabel = createEl('label', '', `Caption foto #${idx + 1} (maks. 240 karakter)`);
    const capInput = document.createElement('textarea');
    capInput.rows = 2;
    capInput.maxLength = 240;
    capInput.placeholder = 'Tulis cerita singkat di balik foto ini...';
    capInput.value = item.caption || '';
    capInput.addEventListener('input', (ev) => {
      state.extraPhotos[idx].caption = ev.target.value;
    });
    capLabel.appendChild(capInput);

    fields.append(urlLabel, capLabel);

    const actions = createEl('div', 'admin-extra-actions');
    const upBtn = createEl('button', 'admin-extra-btn', '↑');
    upBtn.type = 'button';
    upBtn.disabled = idx === 0;
    upBtn.setAttribute('aria-label', `Geser foto ${idx + 1} ke atas`);
    upBtn.addEventListener('click', () => {
      const copy = [...state.extraPhotos];
      [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
      state.extraPhotos = copy;
      renderExtraPhotosEditor();
    });

    const downBtn = createEl('button', 'admin-extra-btn', '↓');
    downBtn.type = 'button';
    downBtn.disabled = idx === items.length - 1;
    downBtn.setAttribute('aria-label', `Geser foto ${idx + 1} ke bawah`);
    downBtn.addEventListener('click', () => {
      const copy = [...state.extraPhotos];
      [copy[idx], copy[idx + 1]] = [copy[idx + 1], copy[idx]];
      state.extraPhotos = copy;
      renderExtraPhotosEditor();
    });

    const delBtn = createEl('button', 'admin-extra-btn is-remove', 'Hapus');
    delBtn.type = 'button';
    delBtn.setAttribute('aria-label', `Hapus foto tambahan ${idx + 1}`);
    delBtn.addEventListener('click', () => {
      state.extraPhotos = state.extraPhotos.filter((_, i) => i !== idx);
      renderExtraPhotosEditor();
    });

    actions.append(upBtn, downBtn, delBtn);
    row.append(thumbWrap, fields, actions);
    listEl.appendChild(row);
  });
}

function fillPhotoForm(photo = null, { clearFeedback = true } = {}) {
  state.editingPhotoId = photo ? photo.id : null;
  const form = document.querySelector('[data-photo-form]');
  if (!form) return;
  clearFormErrors(form);

  form.elements.title.value = photo?.title || '';
  form.elements.location.value = photo?.location || '';
  form.elements.author.value = AUTHORS.includes(photo?.author) ? photo.author : 'Ayah';
  form.elements.imageUrl.value = photo?.imageUrl || BUILTIN_IMAGES[2].src;
  form.elements.altText.value = photo?.altText || BUILTIN_IMAGES[2].alt;
  form.elements.caption.value = photo?.caption || '';
  form.elements.featured.checked = Boolean(photo?.featured);
  form.elements.published.checked = photo ? Boolean(photo.published) : true;

  updatePreview(document.querySelector('[data-photo-preview]'), form.elements.imageUrl.value);

  const heading = document.querySelector('[data-photo-form-heading]');
  if (heading) heading.textContent = photo ? 'Edit foto' : 'Tambah foto baru';
  const submitBtn = form.querySelector('[data-photo-submit]');
  if (submitBtn) submitBtn.textContent = photo ? 'Simpan perubahan' : 'Simpan foto';
  const cancelBtn = form.querySelector('[data-photo-cancel]');
  if (cancelBtn) cancelBtn.hidden = !photo;
  if (clearFeedback) {
    setFeedback(document.querySelector('[data-photo-feedback]'), '');
  }
}

function fillSettingsForm() {
  const form = document.querySelector('[data-settings-form]');
  if (!form) return;
  clearFormErrors(form);
  form.elements.coverCaption.value = state.settings.coverCaption || '';
  form.elements.openingCopy.value = state.settings.openingCopy || '';
  form.elements.noticeLine1.value = state.settings.noticeLine1 || '';
  form.elements.noticeLine2.value = state.settings.noticeLine2 || '';
  form.elements.youtubeHandle.value = state.settings.youtubeHandle || '';
  form.elements.youtubeUrl.value = state.settings.youtubeUrl || '';
  form.elements.instagramHandle.value = state.settings.instagramHandle || '';
  form.elements.instagramUrl.value = state.settings.instagramUrl || '';
  renderFeaturedPicker();
}

function setFeaturedHint(msg = '') {
  const hint = document.querySelector('[data-featured-hint]');
  if (!hint) return;
  hint.textContent = msg;
  hint.hidden = !msg;
}

function moveFeaturedId(id, delta) {
  const idx = state.featuredIds.indexOf(id);
  const nextIdx = idx + delta;
  if (idx < 0 || nextIdx < 0 || nextIdx >= state.featuredIds.length) return;
  const copy = [...state.featuredIds];
  [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
  state.featuredIds = copy;
  setFeaturedHint('');
  renderFeaturedPicker();
}

function toggleFeaturedId(id) {
  const idx = state.featuredIds.indexOf(id);
  if (idx >= 0) {
    state.featuredIds = state.featuredIds.filter((x) => x !== id);
    setFeaturedHint('');
  } else {
    if (state.featuredIds.length >= MAX_HOME_FEATURED) {
      setFeaturedHint('Maksimal 8 perjalanan pilihan di beranda. Hapus salah satu dulu jika ingin mengganti.');
      return;
    }
    state.featuredIds = [...state.featuredIds, id];
    setFeaturedHint('');
  }
  renderFeaturedPicker();
}

function renderFeaturedPicker() {
  const countEl = document.querySelector('[data-featured-count]');
  const selectedEl = document.querySelector('[data-featured-selected]');
  const gridEl = document.querySelector('[data-featured-grid]');
  const resetBtn = document.querySelector('[data-featured-reset]');
  if (!selectedEl || !gridEl) return;

  const publishedStories = state.stories.filter((s) => s.published !== false);
  const storyById = new Map(publishedStories.map((s) => [s.id, s]));

  // Drop IDs that no longer exist among published stories from visible selection list
  state.featuredIds = state.featuredIds.filter((id) => storyById.has(id)).slice(0, MAX_HOME_FEATURED);

  if (countEl) {
    countEl.textContent = `${state.featuredIds.length} / ${MAX_HOME_FEATURED} dipilih`;
  }
  if (resetBtn) {
    resetBtn.disabled = state.featuredIds.length === 0;
  }

  selectedEl.replaceChildren();
  if (!state.featuredIds.length) {
    selectedEl.appendChild(
      createEl('p', 'admin-note admin-featured-empty', 'Belum ada pilihan khusus — beranda otomatis menampilkan 8 perjalanan terbaru.')
    );
  } else {
    state.featuredIds.forEach((id, idx) => {
      const s = storyById.get(id);
      if (!s) return;
      const chip = createEl('div', 'admin-featured-chip');
      chip.appendChild(createEl('span', 'admin-featured-order', `#${idx + 1}`));
      chip.appendChild(createEl('span', 'admin-featured-chip-name', s.location || s.title));

      const actions = createEl('span', 'admin-featured-chip-actions');
      const upBtn = createEl('button', 'admin-featured-mini', '↑');
      upBtn.type = 'button';
      upBtn.disabled = idx === 0;
      upBtn.setAttribute('aria-label', `Geser ${s.location || s.title} ke atas`);
      upBtn.addEventListener('click', () => moveFeaturedId(id, -1));

      const downBtn = createEl('button', 'admin-featured-mini', '↓');
      downBtn.type = 'button';
      downBtn.disabled = idx === state.featuredIds.length - 1;
      downBtn.setAttribute('aria-label', `Geser ${s.location || s.title} ke bawah`);
      downBtn.addEventListener('click', () => moveFeaturedId(id, 1));

      const removeBtn = createEl('button', 'admin-featured-mini is-remove', '×');
      removeBtn.type = 'button';
      removeBtn.setAttribute('aria-label', `Hapus ${s.location || s.title} dari pilihan beranda`);
      removeBtn.addEventListener('click', () => toggleFeaturedId(id));

      actions.append(upBtn, downBtn, removeBtn);
      chip.appendChild(actions);
      selectedEl.appendChild(chip);
    });
  }

  gridEl.replaceChildren();
  if (!publishedStories.length) {
    gridEl.appendChild(createEl('p', 'admin-note', 'Belum ada cerita yang tayang untuk dipilih.'));
    return;
  }

  publishedStories.forEach((s) => {
    const orderIdx = state.featuredIds.indexOf(s.id);
    const isSelected = orderIdx >= 0;
    const btn = createEl('button', `admin-featured-item${isSelected ? ' is-selected' : ''}`);
    btn.type = 'button';
    btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
    btn.addEventListener('click', () => toggleFeaturedId(s.id));

    const thumbWrap = createEl('span', 'admin-featured-thumb');
    const url = safeImageUrl(s.coverImage);
    if (url) {
      const img = createEl('img', shouldCropEdge(url) ? 'img-crop-edge' : '');
      img.referrerPolicy = 'no-referrer';
      img.src = url;
      img.alt = '';
      applyCoverFraming(img, s);
      thumbWrap.appendChild(img);
    }
    if (isSelected) {
      thumbWrap.appendChild(createEl('span', 'admin-featured-badge', `#${orderIdx + 1}`));
    }
    btn.appendChild(thumbWrap);

    const copy = createEl('span', 'admin-featured-item-copy');
    copy.appendChild(createEl('strong', '', s.location || s.title));
    copy.appendChild(createEl('small', '', s.dateLabel || s.category || 'Perjalanan'));
    btn.appendChild(copy);

    gridEl.appendChild(btn);
  });
}

function getUniqueSubscribers() {
  const map = new Map();
  for (const item of state.subscribers) {
    const email = String(item.email || '').trim().toLowerCase();
    if (!email) continue;
    const ts = toMillis(item.createdAt);
    const existing = map.get(email);
    if (!existing) {
      map.set(email, {
        email,
        source: item.source || 'index.html',
        createdAt: item.createdAt || null,
        ts,
        docIds: [item.id],
      });
    } else {
      existing.docIds.push(item.id);
      if (ts > existing.ts) {
        existing.ts = ts;
        existing.createdAt = item.createdAt;
        existing.source = item.source || existing.source;
      }
    }
  }
  return Array.from(map.values()).sort((a, b) => b.ts - a.ts);
}

function formatSubscriberDate(ts) {
  const ms = toMillis(ts);
  if (!ms) return 'Baru saja';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleDateString('id-ID');
  }
}

function formatSubscriberSource(source) {
  if (source === 'kabar-baru.html') return 'Halaman Kabar Baru';
  if (source === 'index.html') return 'Beranda';
  return source || 'Situs';
}

function renderSubscribersList() {
  const list = document.querySelector('[data-subscribers-list]');
  if (!list) return;
  list.replaceChildren();
  const unique = getUniqueSubscribers();
  if (!unique.length) {
    list.appendChild(
      createEl(
        'p',
        'admin-empty',
        'Belum ada pengunjung yang mendaftarkan alamat email.'
      )
    );
    return;
  }

  for (const sub of unique) {
    const row = createEl('article', 'admin-subscriber-row');
    const info = createEl('div', 'admin-subscriber-info');
    info.appendChild(createEl('strong', 'admin-subscriber-email', sub.email));
    const dupNote = sub.docIds.length > 1 ? ` · ${sub.docIds.length} catatan` : '';
    info.appendChild(
      createEl(
        'span',
        'admin-subscriber-meta',
        `${formatSubscriberSource(sub.source)} · ${formatSubscriberDate(sub.createdAt)}${dupNote}`
      )
    );
    const actions = createEl('div', 'admin-subscriber-actions');
    const copyBtn = createEl('button', 'btn', 'Salin');
    copyBtn.type = 'button';
    copyBtn.addEventListener('click', () => copySubscriberText(sub.email, `Email ${sub.email} disalin.`));
    const delBtn = createEl('button', 'btn btn-danger', 'Hapus');
    delBtn.type = 'button';
    delBtn.addEventListener('click', () => {
      openConfirmDialog(
        'Hapus email pengikut?',
        `Alamat ${sub.email} akan dihapus permanen dari daftar pengikut.`,
        async () => {
          const feedback = document.querySelector('[data-subscribers-feedback]');
          try {
            await Promise.all(sub.docIds.map((docId) => deleteDoc(doc(state.db, 'subscribers', docId))));
            const removed = new Set(sub.docIds);
            state.subscribers = state.subscribers.filter((s) => !removed.has(s.id));
            renderStats();
            renderSubscribersList();
            setFeedback(feedback, `Alamat ${sub.email} dihapus.`);
            announce('Email pengikut dihapus');
          } catch (err) {
            logFirestoreIssue(err, OperationType.DELETE, `subscribers/${sub.docIds[0] || ''}`);
            setFeedback(feedback, formatSaveError(err, 'Gagal menghapus email pengikut.'), true);
          }
        }
      );
    });
    actions.appendChild(copyBtn);
    actions.appendChild(delBtn);
    row.appendChild(info);
    row.appendChild(actions);
    list.appendChild(row);
  }
}

async function copySubscriberText(text, successMsg) {
  const feedback = document.querySelector('[data-subscribers-feedback]');
  try {
    await navigator.clipboard.writeText(text);
    setFeedback(feedback, successMsg);
    announce(successMsg);
  } catch {
    setFeedback(feedback, 'Tidak dapat menyalin otomatis. Gunakan tombol Unduh CSV.', true);
  }
}

function copyAllSubscriberEmails() {
  const feedback = document.querySelector('[data-subscribers-feedback]');
  const unique = getUniqueSubscribers();
  if (!unique.length) {
    setFeedback(feedback, 'Belum ada alamat email untuk disalin.', true);
    return;
  }
  const joined = unique.map((s) => s.email).join(', ');
  copySubscriberText(joined, `${unique.length} alamat email disalin ke papan klip.`);
}

function csvCell(val) {
  const str = String(val ?? '');
  return `"${str.replace(/"/g, '""')}"`;
}

function exportSubscribersCsv() {
  const feedback = document.querySelector('[data-subscribers-feedback]');
  const unique = getUniqueSubscribers();
  if (!unique.length) {
    setFeedback(feedback, 'Belum ada alamat email untuk diunduh.', true);
    return;
  }
  const lines = [
    ['Email', 'Sumber', 'Tanggal'].map(csvCell).join(','),
    ...unique.map((s) =>
      [s.email, formatSubscriberSource(s.source), formatSubscriberDate(s.createdAt)].map(csvCell).join(',')
    ),
  ];
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `pengikut-jejak-empat-langkah-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  setFeedback(feedback, `${unique.length} alamat email diunduh sebagai CSV.`);
}

async function refreshSubscribers() {
  const feedback = document.querySelector('[data-subscribers-feedback]');
  setFeedback(feedback, '');
  if (!state.db) return;
  try {
    const qSubs = query(collection(state.db, 'subscribers'), limit(100));
    const snap = await getDocs(qSubs);
    state.subscribers = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
    renderStats();
    renderSubscribersList();
    setFeedback(feedback, `Daftar diperbarui (${getUniqueSubscribers().length} email).`);
  } catch (err) {
    logFirestoreIssue(err, OperationType.LIST, 'subscribers');
    state.subscribers = [];
    renderStats();
    renderSubscribersList();
    setFeedback(feedback, formatSaveError(err, 'Daftar email pengikut belum bisa dimuat.'), true);
  }
}

function renderStats() {
  const publishedStories = state.stories.filter((s) => s.published).length;
  const publishedPhotos = state.photos.filter((p) => p.published).length;
  const uniqueSubs = getUniqueSubscribers().length;
  const storiesEl = document.querySelector('[data-stat-stories]');
  const photosEl = document.querySelector('[data-stat-photos]');
  const subsEl = document.querySelector('[data-stat-subscribers]');
  if (storiesEl) storiesEl.textContent = `${publishedStories} tayang · ${state.stories.length} total`;
  if (photosEl) photosEl.textContent = `${publishedPhotos} tayang · ${state.photos.length} total`;
  if (subsEl) subsEl.textContent = `${uniqueSubs} email`;
}

function renderStoryList() {
  const list = document.querySelector('[data-admin-stories-list]');
  const seedBtn = document.querySelector('[data-seed-stories]');
  const restoreBtn = document.querySelector('[data-restore-builtins]');
  if (!list) return;
  list.replaceChildren();

  if (restoreBtn) {
    const hiddenCount = state.hiddenBuiltinIds.length;
    restoreBtn.hidden = hiddenCount === 0;
    restoreBtn.textContent =
      hiddenCount > 0 ? `Pulihkan cerita bawaan (${hiddenCount})` : 'Pulihkan cerita bawaan';
  }
  if (seedBtn) {
    seedBtn.hidden = state.stories.length > 0;
  }

  if (!state.stories.length) {
    list.appendChild(
      createEl(
        'p',
        'admin-empty',
        'Belum ada cerita yang ditampilkan. Gunakan formulir di atas untuk menulis cerita baru, atau pulihkan cerita bawaan.'
      )
    );
    return;
  }

  for (const story of state.stories) {
    const row = createEl('article', 'admin-item');
    const imgUrl = safeImageUrl(story.coverImage);
    if (imgUrl) {
      const thumb = createEl('div', 'img-frame admin-item-thumb');
      const img = createEl('img', shouldCropEdge(imgUrl) ? 'img-crop-edge' : '');
      img.src = imgUrl;
      img.alt = story.imageAlt || story.title;
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      applyCoverFraming(img, story);
      thumb.appendChild(img);
      row.appendChild(thumb);
    }

    const content = createEl('div', 'admin-item-body');
    const sourceLabel = story._isBuiltin
      ? story._inFirestore
        ? 'Bawaan web (diedit)'
        : 'Bawaan web'
      : 'Cerita baru';
    const metaText = [
      sourceLabel,
      story.published ? 'Tayang' : 'Draf',
      story.category,
      story.location,
      story.author,
      story.dateLabel,
    ]
      .filter(Boolean)
      .join(' · ');
    content.appendChild(createEl('p', 'admin-item-meta', metaText));
    content.appendChild(createEl('h3', 'admin-item-title', story.title));
    content.appendChild(createEl('p', 'admin-item-excerpt', story.excerpt));

    const actions = createEl('div', 'admin-item-actions');
    if (story.published) {
      const viewHref = story._inFirestore
        ? `destinasi.html?id=${encodeURIComponent(story.id)}`
        : story._sourceFile || `destinasi.html?id=${encodeURIComponent(story.id)}`;
      const viewLink = createEl('a', 'btn under', 'Lihat halaman →');
      viewLink.setAttribute('href', viewHref);
      actions.appendChild(viewLink);
    }

    const editBtn = createEl('button', 'btn under', 'Edit');
    editBtn.type = 'button';
    editBtn.addEventListener('click', () => {
      fillStoryForm(story);
      document.querySelector('[data-story-form]')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    const toggleBtn = createEl('button', 'btn', story.published ? 'Jadikan draf' : 'Terbitkan');
    toggleBtn.type = 'button';
    toggleBtn.addEventListener('click', async () => {
      if (!state.user || !state.db) return;
      toggleBtn.disabled = true;
      const nextPublished = !story.published;
      let opType = OperationType.WRITE;
      let stepLabel = `stories/${story.id}`;
      try {
        // Refresh auth token once silently to ensure verified claims are current
        if (typeof state.user.getIdToken === 'function') {
          await state.user.getIdToken(true);
        }
        const storyRef = doc(state.db, 'stories', story.id);
        let existsInDb = Boolean(story._inFirestore);
        if (story._isBuiltin && !existsInDb) {
          opType = OperationType.GET;
          stepLabel = `stories/${story.id} (read)`;
          existsInDb = await docExistsOnServer(storyRef);
        }
        if (existsInDb) {
          opType = OperationType.UPDATE;
          stepLabel = `stories/${story.id} (update)`;
          await updateDoc(storyRef, {
            published: nextPublished,
            updatedAt: serverTimestamp(),
          });
        } else {
          opType = OperationType.CREATE;
          stepLabel = `stories/${story.id} (create)`;
          await setDoc(storyRef, {
            ...toFirestoreStoryPayload({ ...story, published: nextPublished }),
            ownerId: state.user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        if (story._isBuiltin) {
          opType = OperationType.UPDATE;
          stepLabel = 'site_settings/main (hiddenBuiltinIds)';
          const nextHidden = nextPublished
            ? state.hiddenBuiltinIds.filter((id) => id !== story.id)
            : [...new Set([...state.hiddenBuiltinIds, story.id])];
          await saveHiddenBuiltinIds(nextHidden);
        }
        announce(nextPublished ? 'Cerita berhasil diterbitkan.' : 'Cerita dipindahkan ke draf.');
        setFeedback(document.querySelector('[data-story-feedback]'), '');
        await loadAllData();
      } catch (err) {
        setFeedback(
          document.querySelector('[data-story-feedback]'),
          formatSaveError(err, 'Gagal mengubah status tayang cerita.', stepLabel),
          true
        );
        logFirestoreIssue(err, opType, stepLabel);
      } finally {
        toggleBtn.disabled = false;
      }
    });

    const delBtn = createEl('button', 'btn btn-danger', 'Hapus');
    delBtn.type = 'button';
    delBtn.addEventListener('click', () => {
      const confirmMsg = story._isBuiltin
        ? `Cerita bawaan "${story.title}" akan dihapus dari tampilan situs dan daftar cerita. Anda dapat memulihkannya kapan saja lewat tombol "Pulihkan cerita bawaan".`
        : `Cerita "${story.title}" akan dihapus permanen dari situs.`;
      openConfirmDialog('Hapus cerita?', confirmMsg, async () => {
        if (!state.user || !state.db) return;
        let stepLabel = `stories/${story.id} (delete)`;
        try {
          if (story._inFirestore) {
            await deleteDoc(doc(state.db, 'stories', story.id));
          }
          if (story._isBuiltin) {
            stepLabel = 'site_settings/main (hiddenBuiltinIds)';
            const nextHidden = [...new Set([...state.hiddenBuiltinIds, story.id])];
            await saveHiddenBuiltinIds(nextHidden);
          }
          if (state.editingStoryId === story.id) fillStoryForm(null);
          announce('Cerita telah dihapus.');
          await loadAllData();
        } catch (err) {
          setFeedback(
            document.querySelector('[data-story-feedback]'),
            formatSaveError(err, 'Gagal menghapus cerita.', stepLabel),
            true
          );
          logFirestoreIssue(err, OperationType.DELETE, stepLabel);
        }
      });
    });

    actions.append(editBtn, toggleBtn, delBtn);
    content.appendChild(actions);
    row.appendChild(content);
    list.appendChild(row);
  }
}

function renderPhotoList() {
  const list = document.querySelector('[data-admin-photos-list]');
  const seedBtn = document.querySelector('[data-seed-photos]');
  if (!list) return;
  list.replaceChildren();

  if (seedBtn) seedBtn.hidden = state.photos.length > 0;

  if (!state.photos.length) {
    list.appendChild(
      createEl(
        'p',
        'admin-empty',
        'Belum ada foto tambahan di galeri. Tambahkan tautan foto atau pilih salah satu foto bawaan.'
      )
    );
    return;
  }

  for (const photo of state.photos) {
    const card = createEl('article', 'admin-photo-card');
    const imgUrl = safeImageUrl(photo.imageUrl);
    if (imgUrl) {
      const frame = createEl('div', 'img-frame admin-photo-frame');
      const img = createEl('img', shouldCropEdge(imgUrl) ? 'img-crop-edge' : '');
      img.src = imgUrl;
      img.alt = photo.altText || photo.title;
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      frame.appendChild(img);
      card.appendChild(frame);
    }

    const body = createEl('div', 'admin-photo-body');
    const meta = [
      photo.published ? 'Tayang' : 'Draf',
      photo.featured ? 'Unggulan' : null,
      photo.location,
      photo.author,
    ]
      .filter(Boolean)
      .join(' · ');
    body.appendChild(createEl('p', 'admin-item-meta', meta));
    body.appendChild(createEl('h3', 'admin-item-title', photo.title));
    if (photo.caption) body.appendChild(createEl('p', 'admin-item-excerpt', photo.caption));

    const actions = createEl('div', 'admin-item-actions');
    const editBtn = createEl('button', 'btn under', 'Edit');
    editBtn.type = 'button';
    editBtn.addEventListener('click', () => {
      fillPhotoForm(photo);
      document.querySelector('[data-photo-form]')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    const delBtn = createEl('button', 'btn btn-danger', 'Hapus');
    delBtn.type = 'button';
    delBtn.addEventListener('click', () => {
      openConfirmDialog(
        'Hapus foto?',
        `Foto "${photo.title}" akan dihapus permanen dari galeri.`,
        async () => {
          try {
            await deleteDoc(doc(state.db, 'photos', photo.id));
            if (state.editingPhotoId === photo.id) fillPhotoForm(null);
            announce('Foto telah dihapus.');
            await loadAllData();
          } catch (err) {
            setFeedback(
              document.querySelector('[data-photo-feedback]'),
              formatSaveError(err, 'Gagal menghapus foto.'),
              true
            );
            logFirestoreIssue(err, OperationType.DELETE, `photos/${photo.id}`);
          }
        }
      );
    });

    actions.append(editBtn, delBtn);
    body.appendChild(actions);
    card.appendChild(body);
    list.appendChild(card);
  }
}

function buildMergedStories() {
  const firestoreIds = new Set(state.firestoreStories.map((s) => s.id));
  const hiddenSet = new Set(state.hiddenBuiltinIds);

  const dbStories = state.firestoreStories
    .filter((s) => !(BUILTIN_ID_SET.has(s.id) && hiddenSet.has(s.id) && s.published === true))
    .map((s) => ({
      ...s,
      _isBuiltin: BUILTIN_ID_SET.has(s.id),
      _inFirestore: true,
      _sourceFile: BUILTIN_BY_ID[s.id]?.file || null,
    }));

  const uneditedBuiltins = BUILTIN_ISLANDS.filter(
    (isl) => !firestoreIds.has(isl.id) && !hiddenSet.has(isl.id)
  ).map(buildBuiltinStory);

  return [...dbStories, ...uneditedBuiltins];
}

async function loadAllData() {
  try {
    const qStories = query(collection(state.db, 'stories'), limit(100));
    const snap = await getDocs(qStories);
    state.firestoreStories = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => toMillis(b.updatedAt || b.createdAt) - toMillis(a.updatedAt || a.createdAt));
  } catch (err) {
    logFirestoreIssue(err, OperationType.LIST, 'stories');
    state.firestoreStories = [];
    setFeedback(
      document.querySelector('[data-story-feedback]'),
      formatSaveError(err, 'Daftar cerita dari database belum bisa dimuat.'),
      true
    );
  }

  try {
    const qPhotos = query(collection(state.db, 'photos'), limit(100));
    const snap = await getDocs(qPhotos);
    state.photos = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  } catch (err) {
    logFirestoreIssue(err, OperationType.LIST, 'photos');
    state.photos = [];
  }

  try {
    const settingsSnap = await getDoc(doc(state.db, 'site_settings', 'main'));
    if (settingsSnap.exists()) {
      state.settings = { ...DEFAULT_SETTINGS, ...settingsSnap.data() };
      state.settingsExists = true;
    } else {
      state.settings = { ...DEFAULT_SETTINGS };
      state.settingsExists = false;
    }
    state.hiddenBuiltinIds = parseHiddenIds(state.settings.hiddenBuiltinIds);
    state.featuredIds = parseFeaturedIds(state.settings.homeFeaturedIds);
  } catch (err) {
    logFirestoreIssue(err, OperationType.GET, 'site_settings/main');
    state.settings = { ...DEFAULT_SETTINGS };
    state.settingsExists = false;
    state.hiddenBuiltinIds = [];
    state.featuredIds = [];
  }

  try {
    const qSubs = query(collection(state.db, 'subscribers'), limit(100));
    const snap = await getDocs(qSubs);
    state.subscribers = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  } catch (err) {
    logFirestoreIssue(err, OperationType.LIST, 'subscribers');
    state.subscribers = [];
    setFeedback(
      document.querySelector('[data-subscribers-feedback]'),
      formatSaveError(err, 'Daftar email pengikut belum bisa dimuat.'),
      true
    );
  }

  state.stories = buildMergedStories();

  renderStats();
  renderStoryList();
  renderPhotoList();
  renderSubscribersList();
  fillSettingsForm();
}

// ---------- Form Submit Handlers ----------

async function handleStorySubmit(ev) {
  ev.preventDefault();
  const form = ev.currentTarget;
  const feedback = document.querySelector('[data-story-feedback]');
  clearFormErrors(form);
  setFeedback(feedback, '');

  if (!state.user || !state.db) {
    setFeedback(feedback, 'Sesi admin belum siap. Muat ulang halaman lalu masuk kembali.', true);
    return;
  }

  const el = form.elements;
  const invalid = [];
  const addErr = (input, msg) => {
    setFieldError(input, msg);
    invalid.push({ el: input, msg });
  };

  const checkRequiredStr = (input, label, maxLen) => {
    const val = input.value.trim();
    if (!val) {
      addErr(input, `${label} wajib diisi.`);
    } else if (val.length > maxLen) {
      addErr(input, `${label} maksimal ${maxLen.toLocaleString('id-ID')} karakter (saat ini ${val.length.toLocaleString('id-ID')}).`);
    }
    return val;
  };

  const checkOptionalStr = (input, label, maxLen) => {
    const val = input.value.trim();
    if (val.length > maxLen) {
      addErr(input, `${label} maksimal ${maxLen.toLocaleString('id-ID')} karakter (saat ini ${val.length.toLocaleString('id-ID')}).`);
    }
    return val;
  };

  const title = checkRequiredStr(el.title, 'Judul tempat / cerita', STORY_LIMITS.title);
  const location = checkRequiredStr(el.location, 'Nama singkat lokasi', STORY_LIMITS.location);
  const region = checkOptionalStr(el.region, 'Wilayah', STORY_LIMITS.region);
  const topic = checkOptionalStr(el.topic, 'Topik singkat', STORY_LIMITS.topic);
  const dateLabel = checkRequiredStr(el.dateLabel, 'Tanggal tampil', STORY_LIMITS.dateLabel);
  const travelTime = checkOptionalStr(el.travelTime, 'Perkiraan lama jalan', STORY_LIMITS.travelTime);
  const travelCost = checkOptionalStr(el.travelCost, 'Perkiraan biaya perjalanan', STORY_LIMITS.travelCost);

  const rawDays = el.defaultDays.value.trim();
  const parsedDays = rawDays === '' ? 2 : Number(rawDays);
  if (!Number.isFinite(parsedDays) || !Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > 7) {
    addErr(el.defaultDays, 'Lama perjalanan harus angka bulat 1 sampai 7 hari.');
  }
  const defaultDays = Math.max(1, Math.min(7, Math.round(Number.isFinite(parsedDays) ? parsedDays : 2)));

  const author = el.author.value;
  if (!AUTHORS.includes(author)) addErr(el.author, 'Pilih penulis yang tersedia.');
  const category = el.category.value;
  if (!CATEGORIES.includes(category)) addErr(el.category, 'Pilih kategori yang tersedia.');

  const showOnMap = el.showOnMap.checked;
  const rawMapX = el.mapX.value.trim();
  const rawMapY = el.mapY.value.trim();
  const parsedMapX = rawMapX === '' ? 60 : Number(rawMapX);
  const parsedMapY = rawMapY === '' ? 50 : Number(rawMapY);
  if (showOnMap) {
    if (!Number.isFinite(parsedMapX) || parsedMapX < 8 || parsedMapX > 92) {
      addErr(el.mapX, 'Posisi mendatar X harus angka antara 8 sampai 92.');
    }
    if (!Number.isFinite(parsedMapY) || parsedMapY < 10 || parsedMapY > 90) {
      addErr(el.mapY, 'Posisi tegak Y harus angka antara 10 sampai 90.');
    }
  }
  const mapX = Math.max(8, Math.min(92, Math.round(Number.isFinite(parsedMapX) ? parsedMapX : 60)));
  const mapY = Math.max(10, Math.min(90, Math.round(Number.isFinite(parsedMapY) ? parsedMapY : 50)));

  const headline = checkOptionalStr(el.headline, 'Sub-judul cerita utama', STORY_LIMITS.headline);
  const standfirst = checkOptionalStr(el.standfirst, 'Kata awal / paragraf pembuka', STORY_LIMITS.standfirst);
  const excerpt = checkRequiredStr(el.excerpt, 'Ringkasan singkat', STORY_LIMITS.excerpt);
  const body = checkRequiredStr(el.body, 'Isi cerita lengkap', STORY_LIMITS.body);

  const rawCover = el.coverImage.value.trim();
  const coverImage = safeImageUrl(rawCover);
  if (!rawCover) {
    addErr(el.coverImage, 'URL foto sampul wajib diisi (atau klik salah satu foto bawaan di bawah).');
  } else if (rawCover.length > STORY_LIMITS.coverImage) {
    addErr(el.coverImage, `URL foto sampul terlalu panjang (maks. ${STORY_LIMITS.coverImage} karakter).`);
  } else if (!coverImage) {
    addErr(el.coverImage, 'URL foto sampul harus diawali https:// (tanpa spasi) atau berasal dari galeri bawaan.');
  }

  const imageAlt = checkRequiredStr(el.imageAlt, 'Deskripsi singkat foto sampul', STORY_LIMITS.imageAlt);

  const rawDetailImg = el.detailImage.value.trim();
  const detailImage = rawDetailImg ? safeImageUrl(rawDetailImg) : '';
  if (rawDetailImg && rawDetailImg.length > STORY_LIMITS.detailImage) {
    addErr(el.detailImage, `URL foto kedua terlalu panjang (maks. ${STORY_LIMITS.detailImage} karakter).`);
  } else if (rawDetailImg && !detailImage) {
    addErr(el.detailImage, 'URL foto kedua harus diawali https:// (tanpa spasi) atau berasal dari galeri bawaan.');
  }

  const detailAlt = checkOptionalStr(el.detailAlt, 'Deskripsi singkat foto kedua', STORY_LIMITS.detailAlt);
  const detailCaption = checkOptionalStr(el.detailCaption, 'Caption foto kedua', STORY_LIMITS.detailCaption);

  const normalizedExtras = [];
  for (let i = 0; i < state.extraPhotos.length; i++) {
    const rawUrl = String(state.extraPhotos[i]?.url || '').trim();
    const rawCap = String(state.extraPhotos[i]?.caption || '').trim().slice(0, 240);
    if (!rawUrl && !rawCap) continue;
    const safeUrl = safeImageUrl(rawUrl);
    if (!rawUrl || !safeUrl) {
      const urlInput = document.querySelector(`[data-extra-url-index="${i}"]`);
      addErr(
        urlInput || form.querySelector('[data-extra-photos-box]'),
        `URL foto tambahan #${i + 1} harus diawali https:// (tanpa spasi) atau link Google Drive publik.`
      );
      continue;
    }
    normalizedExtras.push({ url: safeUrl, caption: rawCap });
  }
  const extraPhotosJson = serializeExtraPhotos(normalizedExtras);

  const walkTitle = checkOptionalStr(el.walkTitle, 'Judul aktivitas utama', STORY_LIMITS.walkTitle);
  const walkMeta = checkOptionalStr(el.walkMeta, 'Info jarak / waktu', STORY_LIMITS.walkMeta);
  const walkStepsText = checkOptionalStr(el.walkStepsText, 'Langkah-langkah aktivitas', STORY_LIMITS.walkStepsText);
  const lunchTitle = checkOptionalStr(el.lunchTitle, 'Judul tempat makan', STORY_LIMITS.lunchTitle);
  const lunchBody = checkOptionalStr(el.lunchBody, 'Cerita singkat makan siang', STORY_LIMITS.lunchBody);

  const keepsakeTitle = checkOptionalStr(el.keepsakeTitle, 'Judul catatan / kenangan', STORY_LIMITS.keepsakeTitle);
  const keepsakeBody = checkOptionalStr(el.keepsakeBody, 'Ringkasan kenangan singkat', STORY_LIMITS.keepsakeBody);
  const letterBody = checkOptionalStr(el.letterBody, 'Surat / catatan pendek keluarga', STORY_LIMITS.letterBody);

  const practicalTitle = checkOptionalStr(el.practicalTitle, 'Judul bagian info praktis', STORY_LIMITS.practicalTitle);
  const practicalRates = checkOptionalStr(el.practicalRates, 'Kisaran biaya penginapan / tiket', STORY_LIMITS.practicalRates);
  const practicalIntro = checkOptionalStr(el.practicalIntro, 'Saran singkat perjalanan', STORY_LIMITS.practicalIntro);
  const stayBody = checkOptionalStr(el.stayBody, 'Info tempat menginap', STORY_LIMITS.stayBody);
  const rainBody = checkOptionalStr(el.rainBody, 'Kalau hujan turun', STORY_LIMITS.rainBody);
  const scheduleHeading = checkOptionalStr(el.scheduleHeading, 'Judul jadwal harian', STORY_LIMITS.scheduleHeading);
  const daysText = checkOptionalStr(el.daysText, 'Jadwal per hari', STORY_LIMITS.daysText);
  const published = el.published.checked;

  if (!finalizeFormErrors(form, feedback, invalid)) return;

  const submitBtn = form.querySelector('[data-story-submit]');
  submitBtn.disabled = true;
  let stepLabel = state.editingStoryId ? `stories/${state.editingStoryId}` : 'stories (create)';

  try {
    const baseFields = {
      title,
      location,
      region,
      topic,
      defaultDays,
      author,
      category,
      dateLabel,
      travelTime,
      travelCost,
      showOnMap,
      mapX,
      mapY,
      headline,
      standfirst,
      excerpt,
      body,
      coverImage,
      coverPosX: normalizeCoverFraming({ coverPosX: el.coverPosX?.value }).x,
      coverPosY: normalizeCoverFraming({ coverPosY: el.coverPosY?.value }).y,
      coverZoom: normalizeCoverFraming({ coverZoom: el.coverZoom?.value }).zoom,
      imageAlt,
      detailImage,
      detailAlt,
      detailCaption,
      extraPhotosJson,
      walkTitle,
      walkMeta,
      walkStepsText,
      lunchTitle,
      lunchBody,
      keepsakeTitle,
      keepsakeBody,
      letterBody,
      practicalTitle,
      practicalRates,
      practicalIntro,
      stayBody,
      rainBody,
      scheduleHeading,
      daysText,
      published,
    };

    const editingId = state.editingStoryId;
    const isBuiltin = state.editingStoryIsBuiltin;

    const stripEmptyOptionals = (obj) => {
      const requiredKeys = new Set([
        'title', 'location', 'author', 'category', 'dateLabel',
        'excerpt', 'body', 'coverImage', 'imageAlt', 'published',
      ]);
      const out = {};
      for (const [k, v] of Object.entries(obj)) {
        if (requiredKeys.has(k) || v !== '') {
          out[k] = v;
        }
      }
      return out;
    };

    if (editingId) {
      const storyRef = doc(state.db, 'stories', editingId);
      const existsInDb = Boolean(state.editingStoryInFirestore) || (await docExistsOnServer(storyRef));
      if (existsInDb) {
        stepLabel = `stories/${editingId} (update)`;
        await updateDoc(storyRef, {
          ...baseFields,
          updatedAt: serverTimestamp(),
        });
      } else {
        stepLabel = `stories/${editingId} (create)`;
        await setDoc(storyRef, {
          ...stripEmptyOptionals(baseFields),
          ownerId: state.user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } else {
      await addDoc(collection(state.db, 'stories'), {
        ...stripEmptyOptionals(baseFields),
        ownerId: state.user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (editingId && isBuiltin) {
      stepLabel = 'site_settings/main (hiddenBuiltinIds)';
      const nextHidden = published
        ? state.hiddenBuiltinIds.filter((id) => id !== editingId)
        : [...new Set([...state.hiddenBuiltinIds, editingId])];
      await saveHiddenBuiltinIds(nextHidden);
    }

    const okMsg = editingId
      ? 'Perubahan perjalanan berhasil disimpan!'
      : 'Perjalanan baru berhasil ditambahkan dan langsung tampil di Peta!';
    fillStoryForm(null, { clearFeedback: false });
    setFeedback(feedback, okMsg, false);
    announce(editingId ? 'Perjalanan diperbarui.' : 'Perjalanan baru tersimpan.');
    await loadAllData();
  } catch (err) {
    setFeedback(
      feedback,
      formatSaveError(err, 'Gagal menyimpan perjalanan. Periksa kembali isian Anda.', stepLabel),
      true
    );
    logFirestoreIssue(
      err,
      state.editingStoryId && state.editingStoryInFirestore ? OperationType.UPDATE : OperationType.CREATE,
      stepLabel
    );
  } finally {
    submitBtn.disabled = false;
  }
}

async function handlePhotoSubmit(ev) {
  ev.preventDefault();
  const form = ev.currentTarget;
  const feedback = document.querySelector('[data-photo-feedback]');
  clearFormErrors(form);
  setFeedback(feedback, '');

  if (!state.user || !state.db) {
    setFeedback(feedback, 'Sesi admin belum siap. Muat ulang halaman lalu masuk kembali.', true);
    return;
  }

  const invalid = [];
  const addErr = (input, msg) => {
    setFieldError(input, msg);
    invalid.push({ el: input, msg });
  };

  const title = form.elements.title.value.trim();
  if (!title) addErr(form.elements.title, 'Judul foto wajib diisi.');
  else if (title.length > 120) addErr(form.elements.title, 'Judul foto maksimal 120 karakter.');

  const location = form.elements.location.value.trim();
  if (!location) addErr(form.elements.location, 'Lokasi wajib diisi.');
  else if (location.length > 100) addErr(form.elements.location, 'Lokasi maksimal 100 karakter.');

  const author = form.elements.author.value;
  if (!AUTHORS.includes(author)) addErr(form.elements.author, 'Pilih pemotret yang valid.');

  const rawUrl = form.elements.imageUrl.value.trim();
  const imageUrl = safeImageUrl(rawUrl);
  if (!rawUrl) addErr(form.elements.imageUrl, 'URL foto wajib diisi.');
  else if (rawUrl.length > 2048) addErr(form.elements.imageUrl, 'URL foto terlalu panjang (maks. 2048 karakter).');
  else if (!imageUrl) addErr(form.elements.imageUrl, 'URL foto harus diawali https:// (tanpa spasi) atau berasal dari galeri bawaan.');

  const altText = form.elements.altText.value.trim();
  if (!altText) addErr(form.elements.altText, 'Deskripsi singkat foto wajib diisi.');
  else if (altText.length > 200) addErr(form.elements.altText, 'Deskripsi singkat foto maksimal 200 karakter.');

  const caption = form.elements.caption.value.trim();
  if (caption.length > 400) addErr(form.elements.caption, 'Catatan foto maksimal 400 karakter.');

  const featured = form.elements.featured.checked;
  const published = form.elements.published.checked;

  if (!finalizeFormErrors(form, feedback, invalid)) return;

  const submitBtn = form.querySelector('[data-photo-submit]');
  submitBtn.disabled = true;

  try {
    const baseFields = {
      title,
      location,
      author,
      imageUrl,
      altText,
      caption,
      featured,
      published,
    };

    const editingId = state.editingPhotoId;
    if (editingId) {
      await updateDoc(doc(state.db, 'photos', editingId), {
        ...baseFields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await addDoc(collection(state.db, 'photos'), {
        ...baseFields,
        ownerId: state.user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const okMsg = editingId
      ? 'Perubahan foto berhasil disimpan.'
      : 'Foto baru berhasil ditambahkan ke galeri.';
    fillPhotoForm(null, { clearFeedback: false });
    setFeedback(feedback, okMsg, false);
    announce(editingId ? 'Foto diperbarui.' : 'Foto baru tersimpan.');
    await loadAllData();
  } catch (err) {
    setFeedback(
      feedback,
      formatSaveError(err, 'Gagal menyimpan foto. Periksa kembali URL dan isian Anda.'),
      true
    );
    logFirestoreIssue(err, state.editingPhotoId ? OperationType.UPDATE : OperationType.CREATE, 'photos');
  } finally {
    submitBtn.disabled = false;
  }
}

async function handleSettingsSubmit(ev) {
  ev.preventDefault();
  const form = ev.currentTarget;
  const feedback = document.querySelector('[data-settings-feedback]');
  clearFormErrors(form);
  setFeedback(feedback, '');

  if (!state.user || !state.db) {
    setFeedback(feedback, 'Sesi admin belum siap. Muat ulang halaman lalu masuk kembali.', true);
    return;
  }

  const invalid = [];
  const addErr = (input, msg) => {
    setFieldError(input, msg);
    invalid.push({ el: input, msg });
  };

  const req = (input, label, maxLen) => {
    const val = input.value.trim();
    if (!val) addErr(input, `${label} wajib diisi.`);
    else if (val.length > maxLen) addErr(input, `${label} maksimal ${maxLen} karakter.`);
    return val;
  };

  const coverCaption = req(form.elements.coverCaption, 'Caption sampul', 140);
  const openingCopy = req(form.elements.openingCopy, 'Kalimat pembuka', 320);
  const noticeLine1 = req(form.elements.noticeLine1, 'Catatan footer baris 1', 180);
  const noticeLine2 = req(form.elements.noticeLine2, 'Catatan footer baris 2', 180);
  const youtubeHandle = req(form.elements.youtubeHandle, 'Handle YouTube', 80);
  const rawYtUrl = form.elements.youtubeUrl.value.trim();
  const youtubeUrl = safeExternalUrl(rawYtUrl);
  if (!youtubeUrl) addErr(form.elements.youtubeUrl, 'URL YouTube harus diawali https:// (tanpa spasi, maks. 512 karakter).');

  const instagramHandle = req(form.elements.instagramHandle, 'Handle Instagram', 80);
  const rawIgUrl = form.elements.instagramUrl.value.trim();
  const instagramUrl = safeExternalUrl(rawIgUrl);
  if (!instagramUrl) addErr(form.elements.instagramUrl, 'URL Instagram harus diawali https:// (tanpa spasi, maks. 512 karakter).');

  if (!finalizeFormErrors(form, feedback, invalid)) return;

  const submitBtn = form.querySelector('[data-settings-submit]');
  submitBtn.disabled = true;

  try {
    const payload = {
      coverCaption,
      openingCopy,
      noticeLine1,
      noticeLine2,
      youtubeHandle,
      youtubeUrl,
      instagramHandle,
      instagramUrl,
      hiddenBuiltinIds: serializeHiddenIds(state.hiddenBuiltinIds),
      homeFeaturedIds: serializeFeaturedIds(state.featuredIds),
    };
    const ref = doc(state.db, 'site_settings', 'main');
    const exists = await docExistsOnServer(ref);
    if (exists) {
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
      state.settingsExists = true;
    } else {
      await setDoc(ref, {
        ...payload,
        ownerId: state.user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      state.settingsExists = true;
    }
    setFeedback(feedback, 'Pengaturan situs berhasil disimpan dan langsung aktif di halaman utama.');
    announce('Pengaturan situs tersimpan.');
    await loadAllData();
  } catch (err) {
    setFeedback(
      feedback,
      formatSaveError(err, 'Gagal menyimpan pengaturan situs.', 'site_settings/main'),
      true
    );
    logFirestoreIssue(err, OperationType.WRITE, 'site_settings/main');
  } finally {
    submitBtn.disabled = false;
  }
}

async function restoreBuiltinStories() {
  if (!state.user || !state.db || !state.hiddenBuiltinIds.length) return;
  const feedback = document.querySelector('[data-story-feedback]');
  try {
    await saveHiddenBuiltinIds([]);
    setFeedback(feedback, 'Semua cerita bawaan web berhasil dipulihkan kembali ke situs dan daftar cerita.', false);
    announce('Cerita bawaan dipulihkan.');
    await loadAllData();
  } catch (err) {
    setFeedback(feedback, formatSaveError(err, 'Gagal memulihkan cerita bawaan.'), true);
    logFirestoreIssue(err, OperationType.UPDATE, 'site_settings/main');
  }
}

async function seedSampleStories() {
  const feedback = document.querySelector('[data-story-feedback]');
  const samples = [
    {
      title: 'Pagi Berkebun & Teh Hangat di Malino',
      location: 'Malino',
      region: 'Dataran tinggi selatan',
      topic: 'Hutan pinus & teh hangat',
      defaultDays: 2,
      author: 'Bunda',
      category: 'Destinasi',
      dateLabel: 'Juni 2026',
      travelTime: '2 jam 30 mnt',
      travelCost: 'Rp 150.000/orang',
      showOnMap: true,
      mapX: 60,
      mapY: 48,
      headline: 'Langkah pelan di antara pohon pinus',
      standfirst: 'Udara sejuk dan wangi daun pinus membuat Zain dan Maryam betah berjalan santai sepanjang pagi.',
      excerpt: 'Zain dan Maryam pertama kali melihat kabut tipis di sela kebun teh sambil menikmati pisang goreng hangat.',
      body: 'Pagi itu suhu udara masih sangat sejuk ketika kami keluar dari penginapan. Zain langsung menunjuk kabut tipis yang masih menggantung di sela pohon pinus.\n\nKami tidak terburu-buru. Cukup berjalan santai melewati jalur kebun teh, berhenti untuk membeli jagung bakar hangat, dan merekam potongan pendek untuk episode YouTube Jejak Empat Langkah.',
      coverImage: 'images/dest_dieng_1798387859156.jpg',
      imageAlt: 'Jalur batu berkabut di perbukitan hijau',
      detailImage: 'images/cover_jejak_1798387858423.jpg',
      detailAlt: 'Ayah, Bunda, Zain, dan Maryam memandang hamparan bukit pagi',
      detailCaption: 'Berhenti sebentar sambil membuka bekal roti dan teh manis hangat bersama keluarga.',
      walkTitle: 'Jalan santai kebun teh & pinus',
      walkMeta: 'Pintu kebun ke gubuk kayu · 2 km pulang-pergi · Ramah anak',
      walkStepsText:
        'Gerbang kebun teh | Mulai jalan pagi saat sinar matahari masih lembut di kulit.\nJalur batu pinus | Berhenti sejenak menebak suara burung dan memungut biji pinus.\nBeranda bukit | Duduk minum teh hangat sambil merekam penutup video keluarga.',
      lunchTitle: 'Pisang goreng & teh hangat',
      lunchBody: 'Paling nikmat dimakan hangat-hangat di warung kayu tepi kebun sambil memandang lembah hijau.',
      keepsakeTitle: 'Yang kami bawa pulang',
      keepsakeBody: 'Satu kantong kecil berisi biji pinus pilihan Maryam dan tawa panjang anak-anak di bawah kabut pagi.',
      letterBody: 'Zain dan Maryam bilang tempat dingin begini bikin mereka tidak cepat capek jalan kaki.\n\nSemoga kelak saat mereka besar, wangi daun pinus tetap mengingatkan pada pagi hangat kami berempat.',
      practicalTitle: 'Datang lebih pagi bersama anak',
      practicalIntro: 'Berangkat selepas subuh agar jalan masih lengang dan kabut pagi masih tampak jelas.',
      stayBody: 'Pilih pondok kayu dengan halaman rumput aman di sekitar hutan pinus.',
      rainBody: 'Duduk di teras penginapan sambil menggambar pohon pinus dan menyeduh cokelat hangat.',
      practicalRates: 'Kisaran kamar Rp 400.000/malam · Tiket kebun Rp 25.000/orang',
      scheduleHeading: 'Dua hari santai di Malino',
      daysText:
        'Tiba menjelang siang, jalan pelan ke hutan pinus, makan siang pisang goreng & teh hangat.\nBangun pagi menyapa kabut di kebun teh, bermain di halaman pondok, lalu pulang sore.',
      published: true,
    },
    {
      title: 'Mengumpulkan Kerang Putih di Pulau Derawan',
      location: 'Derawan',
      region: 'Pesisir timur Kalimantan',
      topic: 'Air jernih & perahu kayu',
      defaultDays: 2,
      author: 'Maryam',
      category: 'Destinasi',
      dateLabel: 'Mei 2026',
      travelTime: '4 jam perjalanan',
      travelCost: 'Rp 320.000/orang',
      showOnMap: true,
      mapX: 74,
      mapY: 24,
      headline: 'Siang paling tenang di dermaga kayu',
      standfirst: 'Air laut yang bening membuat Maryam dan Zain sibuk menghitung ikan kecil tepat dari tepi pantai.',
      excerpt: 'Ombak tenang dan pasir putih lembut membuat keluarga kami betah duduk lama di bawah pohon kelapa.',
      body: 'Ombak di laguna ini kecil sekali dan airnya jernih sampai jari kaki kami kelihatan semua. Ayah membantu Zain berenang pelan di dekat perahu kayu, sementara Maryam sibuk menyusun kerang putih menjadi bentuk bintang.\n\nPulangnya kami sudah tidak sabar menonton ulang video senja dari kamera kecil Ayah.',
      coverImage: 'images/dest_karimunjawa_1798387858358.jpg',
      imageAlt: 'Pantai pasir putih lengkung dan perahu kayu',
      detailImage: 'images/dest_labuan_bajo_1798387860295.jpg',
      detailAlt: 'Perahu kayu tradisional di teluk tenang',
      detailCaption: 'Naik perahu kayu pelan-pelan mengelilingi teluk dangkal menjelang sore.',
      walkTitle: 'Susur pantai & dermaga sore',
      walkMeta: 'Pantai utara ke dermaga · 1,5 km santai · Ramah balita',
      walkStepsText:
        'Pantai pasir putih | Main pasir basah dan mencari kerang kecil di pagi hari.\nDermaga kayu | Menunggu perahu nelayan kembali sambil menyapa ikan kecil di bawah air.',
      lunchTitle: 'Ikan bakar tepi pantai',
      lunchBody: 'Warung sederhana dengan meja kayu di bawah pohon rindang dan kelapa muda segar.',
      keepsakeTitle: 'Yang kami bawa pulang',
      keepsakeBody: 'Video pendek Maryam tertawa saat ombak menyentuh telapak kakinya untuk pertama kali.',
      letterBody: 'Maryam menulis di buku kecilnya: laut ini seperti kolam raksasa yang bening sekali.\n\nAyah dan Bunda hanya tersenyum — kenangan sederhana seperti ini yang selalu ingin kami ulang.',
      practicalTitle: 'Bawa baju ganti & topi lebar',
      practicalIntro: 'Matahari pesisir cukup terik sejak pukul sepuluh, jadi sediakan air minum dan tabir surya anak.',
      stayBody: 'Penginapan tepi pantai lantai dasar memudahkan anak-anak keluar bermain sore.',
      rainBody: 'Istirahat di beranda sambil membaca buku cerita laut dan mendengarkan hujan di atap kayu.',
      practicalRates: 'Kisaran kamar Rp 550.000/malam · Sewa perahu santai Rp 150.000/orang',
      scheduleHeading: 'Dua hari santai di tepi laut',
      daysText:
        'Tiba siang, bermain pasir lembut di pantai tenang, lalu menonton matahari terbenam dari dermaga.\nNaik perahu kayu pagi-pagi, makan kelapa muda, dan pulang menjelang sore.',
      published: true,
    },
  ];
  try {
    for (const s of samples) {
      await addDoc(collection(state.db, 'stories'), {
        ...s,
        ownerId: state.user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    announce('Dua cerita contoh berhasil ditambahkan.');
    await loadAllData();
  } catch (err) {
    setFeedback(feedback, formatSaveError(err, 'Gagal memuat cerita contoh.'), true);
    logFirestoreIssue(err, OperationType.CREATE, 'stories');
  }
}

async function seedSamplePhotos() {
  const feedback = document.querySelector('[data-photo-feedback]');
  const samples = [
    {
      title: 'Empat Langkah di Atas Bukit',
      location: 'Labuan Bajo',
      author: 'Ayah',
      imageUrl: 'images/cover_jejak_1798387858423.jpg',
      altText: 'Ayah, Bunda, Zain, dan Maryam memandang hamparan pulau dari atas bukit',
      caption: 'Foto pembuka favorit kami yang selalu mengingatkan alasan memulai Jejak Empat Langkah.',
      featured: true,
      published: true,
    },
    {
      title: 'Sepeda Tua di Gang Teduh',
      location: 'Yogyakarta',
      author: 'Zain',
      imageUrl: 'images/dest_yogyakarta_1798387859148.jpg',
      altText: 'Gang teduh penuh tanaman hijau dan sepeda antik di Yogyakarta',
      caption: 'Sudut tenang sebelum kami masuk ke lokakarya batik ramah anak.',
      featured: false,
      published: true,
    },
    {
      title: 'Mercusuar Pagi Barat Jawa',
      location: 'Ujung Kulon',
      author: 'Bunda',
      imageUrl: 'images/dest_ujung_kulon_1798387857436.jpg',
      altText: 'Mercusuar putih di tepi tebing hijau Ujung Kulon',
      caption: 'Angin laut pagi membuat langkah naik ke bukit terasa ringan.',
      featured: false,
      published: true,
    },
  ];
  try {
    for (const p of samples) {
      await addDoc(collection(state.db, 'photos'), {
        ...p,
        ownerId: state.user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    announce('Tiga foto contoh berhasil ditambahkan.');
    await loadAllData();
  } catch (err) {
    setFeedback(feedback, formatSaveError(err, 'Gagal memuat foto contoh.'), true);
    logFirestoreIssue(err, OperationType.CREATE, 'photos');
  }
}

function bindEvents() {
  document.querySelector('[data-admin-login]')?.addEventListener('click', async (ev) => {
    const btn = ev.currentTarget;
    const errEl = document.querySelector('[data-login-error]');
    setFeedback(errEl, '');
    btn.disabled = true;
    try {
      await signInWithGoogle();
    } catch (err) {
      const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
      if (code === 'auth/popup-blocked') {
        setFeedback(errEl, 'Jendela login Google diblokir peramban. Izinkan pop-up untuk situs ini lalu coba lagi.', true);
      } else if (code === 'auth/unauthorized-domain') {
        setFeedback(errEl, 'Domain ini belum diizinkan untuk login Google pada pengaturan Firebase.', true);
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setFeedback(errEl, 'Jendela login ditutup sebelum selesai. Klik lagi untuk masuk.', true);
      } else {
        setFeedback(errEl, 'Login dibatalkan atau gagal. Silakan coba lagi.', true);
      }
      console.error('Login error:', err);
    } finally {
      btn.disabled = false;
    }
  });

  document.querySelectorAll('[data-admin-logout]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      setSessionHint(false);
      await logOut();
      announce('Anda telah keluar dari panel admin.');
    });
  });

  document.querySelectorAll('[data-admin-tab]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.getAttribute('data-admin-tab')));
  });

  const storyForm = document.querySelector('[data-story-form]');
  const photoForm = document.querySelector('[data-photo-form]');
  const settingsForm = document.querySelector('[data-settings-form]');

  attachLiveErrorClear(storyForm);
  attachLiveErrorClear(photoForm);
  attachLiveErrorClear(settingsForm);

  storyForm?.addEventListener('submit', handleStorySubmit);
  document.querySelector('[data-story-cancel]')?.addEventListener('click', () => fillStoryForm(null));
  document.getElementById('story-cover')?.addEventListener('input', (ev) => {
    updatePreview(document.querySelector('[data-story-preview]'), ev.target.value);
  });
  document.querySelector('[data-extra-photos-add]')?.addEventListener('click', () => {
    if (state.extraPhotos.length >= MAX_EXTRA_PHOTOS) return;
    state.extraPhotos = [...state.extraPhotos, { url: '', caption: '' }];
    renderExtraPhotosEditor();
  });
  renderExtraPhotosEditor();

  photoForm?.addEventListener('submit', handlePhotoSubmit);
  document.querySelector('[data-photo-cancel]')?.addEventListener('click', () => fillPhotoForm(null));
  document.getElementById('photo-url')?.addEventListener('input', (ev) => {
    updatePreview(document.querySelector('[data-photo-preview]'), ev.target.value);
  });

  settingsForm?.addEventListener('submit', handleSettingsSubmit);
  document.querySelector('[data-featured-reset]')?.addEventListener('click', () => {
    state.featuredIds = [];
    setFeaturedHint('Pilihan dikosongkan — klik "Simpan pengaturan" untuk memakai 8 terbaru secara otomatis.');
    renderFeaturedPicker();
  });
  document.querySelector('[data-restore-builtins]')?.addEventListener('click', restoreBuiltinStories);
  document.querySelector('[data-seed-stories]')?.addEventListener('click', seedSampleStories);
  document.querySelector('[data-seed-photos]')?.addEventListener('click', seedSamplePhotos);

  document.querySelector('[data-confirm-cancel]')?.addEventListener('click', closeConfirmDialog);
  document.querySelector('[data-confirm-ok]')?.addEventListener('click', async () => {
    const action = state.confirmAction;
    closeConfirmDialog();
    if (action) await action();
  });

  document.querySelector('[data-subscribers-copy]')?.addEventListener('click', copyAllSubscriberEmails);
  document.querySelector('[data-subscribers-export]')?.addEventListener('click', exportSubscribersCsv);
  document.querySelector('[data-subscribers-refresh]')?.addEventListener('click', refreshSubscribers);

  buildQuickPickers(
    document.querySelector('[data-story-pickers]'),
    'story-cover',
    'story-alt',
    document.querySelector('[data-story-preview]')
  );
  buildQuickPickers(
    document.querySelector('[data-story-detail-pickers]'),
    'story-detail-img',
    'story-detail-alt',
    null
  );
  buildQuickPickers(
    document.querySelector('[data-photo-pickers]'),
    'photo-url',
    'photo-alt',
    document.querySelector('[data-photo-preview]')
  );

  // Interactive mini-map click picker for story coordinates
  const mapPicker = document.querySelector('[data-map-picker]');
  if (mapPicker) {
    mapPicker.addEventListener('click', (ev) => {
      const rect = mapPicker.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const pctX = Math.round(Math.max(8, Math.min(92, ((ev.clientX - rect.left) / rect.width) * 100)));
      const pctY = Math.round(Math.max(10, Math.min(90, ((ev.clientY - rect.top) / rect.height) * 100)));
      const xIn = document.getElementById('story-map-x');
      const yIn = document.getElementById('story-map-y');
      if (xIn) {
        xIn.value = String(pctX);
        clearFieldError(xIn);
      }
      if (yIn) {
        yIn.value = String(pctY);
        clearFieldError(yIn);
      }
      syncMapPickerDot();
    });
  }
  document.getElementById('story-map-x')?.addEventListener('input', syncMapPickerDot);
  document.getElementById('story-map-y')?.addEventListener('input', syncMapPickerDot);
  document.getElementById('story-show-map')?.addEventListener('change', toggleMapPickerVisibility);

  // Interactive cover photo framing controls (full-photo focal picker, porthole drag, sliders)
  document.getElementById('story-cover-x')?.addEventListener('input', syncCoverFramingUI);
  document.getElementById('story-cover-y')?.addEventListener('input', syncCoverFramingUI);
  document.getElementById('story-cover-zoom')?.addEventListener('input', syncCoverFramingUI);
  document.querySelector('[data-cover-center-btn]')?.addEventListener('click', () => {
    setCoverFramingValues(50, 50, 100);
  });
  document.querySelector('[data-cover-reset-btn]')?.addEventListener('click', () => {
    setCoverFramingValues(50, 12, 100);
  });

  const sourcePicker = document.querySelector('[data-cover-source-picker]');
  if (sourcePicker) {
    let picking = false;
    const pickFromEvent = (ev) => {
      const rect = sourcePicker.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const pctX = ((ev.clientX - rect.left) / rect.width) * 100;
      const pctY = ((ev.clientY - rect.top) / rect.height) * 100;
      const zIn = document.getElementById('story-cover-zoom');
      const currentZoom = normalizeCoverFraming({ coverZoom: zIn?.value }).zoom;
      setCoverFramingValues(pctX, pctY, currentZoom);
    };
    sourcePicker.addEventListener('pointerdown', (ev) => {
      picking = true;
      sourcePicker.setPointerCapture?.(ev.pointerId);
      pickFromEvent(ev);
    });
    sourcePicker.addEventListener('pointermove', (ev) => {
      if (!picking) return;
      pickFromEvent(ev);
    });
    const endPick = () => {
      picking = false;
    };
    sourcePicker.addEventListener('pointerup', endPick);
    sourcePicker.addEventListener('pointercancel', endPick);
  }

  const portholeDrag = document.querySelector('[data-cover-porthole-drag]');
  if (portholeDrag) {
    let dragState = null;
    portholeDrag.addEventListener('pointerdown', (ev) => {
      const xIn = document.getElementById('story-cover-x');
      const yIn = document.getElementById('story-cover-y');
      const zIn = document.getElementById('story-cover-zoom');
      const current = normalizeCoverFraming({
        coverPosX: xIn?.value,
        coverPosY: yIn?.value,
        coverZoom: zIn?.value,
      });
      dragState = {
        pointerId: ev.pointerId,
        startClientX: ev.clientX,
        startClientY: ev.clientY,
        startX: current.x,
        startY: current.y,
        zoom: current.zoom,
      };
      portholeDrag.classList.add('is-dragging');
      portholeDrag.setPointerCapture?.(ev.pointerId);
    });
    portholeDrag.addEventListener('pointermove', (ev) => {
      if (!dragState || ev.pointerId !== dragState.pointerId) return;
      const rect = portholeDrag.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const sensitivity = 100 / Math.max(1, dragState.zoom / 100);
      const dx = ev.clientX - dragState.startClientX;
      const dy = ev.clientY - dragState.startClientY;
      const nextX = dragState.startX - (dx / rect.width) * sensitivity;
      const nextY = dragState.startY - (dy / rect.height) * sensitivity;
      setCoverFramingValues(nextX, nextY, dragState.zoom);
    });
    const endDrag = (ev) => {
      if (!dragState || ev.pointerId !== dragState.pointerId) return;
      dragState = null;
      portholeDrag.classList.remove('is-dragging');
    };
    portholeDrag.addEventListener('pointerup', endDrag);
    portholeDrag.addEventListener('pointercancel', endDrag);
  }
}

function hasSessionHint() {
  try {
    return window.localStorage.getItem(SESSION_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

function setSessionHint(active) {
  try {
    if (active) {
      window.localStorage.setItem(SESSION_HINT_KEY, '1');
    } else {
      window.localStorage.removeItem(SESSION_HINT_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

async function initAdmin() {
  if (document.body.dataset.page !== 'admin.html') return;
  bindEvents();
  fillStoryForm(null);
  fillPhotoForm(null);

  const expectingSession = hasSessionHint();
  showView(expectingSession ? 'loading' : 'login');

  let authResolved = false;
  const fallbackTimer = expectingSession
    ? setTimeout(() => {
        if (!authResolved) showView('login');
      }, 4500)
    : null;

  try {
    const { auth, db } = await getFirebase();
    state.auth = auth;
    state.db = db;
    testConnection(db).catch(() => {});

    onAuthStateChanged(auth, async (user) => {
      authResolved = true;
      if (fallbackTimer) clearTimeout(fallbackTimer);
      state.user = user;
      if (!user) {
        state.isAdmin = false;
        setSessionHint(false);
        showView('login');
        return;
      }

      const emailEl = document.querySelectorAll('[data-admin-user-email]');
      emailEl.forEach((el) => {
        el.textContent = user.email || user.displayName || 'Akun Google';
      });

      showView('loading');
      const allowed = await isAuthorizedAdmin(user, db);
      state.isAdmin = allowed;

      if (!allowed) {
        setSessionHint(false);
        showView('denied');
        return;
      }

      setSessionHint(true);
      showView('dashboard');
      switchTab(state.tab);
      await loadAllData();
    });
  } catch (err) {
    authResolved = true;
    if (fallbackTimer) clearTimeout(fallbackTimer);
    console.error('Admin init error:', err);
    showView('login');
    setFeedback(
      document.querySelector('[data-login-error]'),
      'Tidak dapat terhubung ke database saat ini. Coba muat ulang halaman.',
      true
    );
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initAdmin);
} else {
  initAdmin();
}
