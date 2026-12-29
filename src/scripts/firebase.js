import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  setPersistence,
  indexedDBLocalPersistence,
  browserLocalPersistence,
} from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-auth.js';
import {
  getFirestore,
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
  where,
  limit,
  serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-firestore.js';

export const ADMIN_EMAIL = 'misya.bus@gmail.com';
export const ADMIN_EMAILS = ['misya.bus@gmail.com', 'misya.processengineer@gmail.com'];

export const AUTHORS = ['Ayah', 'Bunda', 'Zain', 'Maryam', 'Keluarga'];
export const CATEGORIES = ['Cerita', 'Destinasi', 'Tips', 'Kabar'];

export const BUILTIN_IMAGES = [
  {
    src: 'images/cover_jejak_1798387858423.jpg',
    label: 'Sampul Keluarga',
    alt: 'Ayah, Bunda, Zain, dan Maryam memandang hamparan pulau dari atas bukit',
  },
  {
    src: 'images/dest_ujung_kulon_1798387857436.jpg',
    label: 'Ujung Kulon',
    alt: 'Mercusuar putih di tepi tebing hijau Ujung Kulon',
  },
  {
    src: 'images/dest_karimunjawa_1798387858358.jpg',
    label: 'Karimunjawa',
    alt: 'Pantai pasir putih lengkung dan perahu kayu di Karimunjawa',
  },
  {
    src: 'images/dest_dieng_1798387859156.jpg',
    label: 'Dieng',
    alt: 'Jalur batu berkabut di perbukitan hijau Dieng',
  },
  {
    src: 'images/dest_yogyakarta_1798387859148.jpg',
    label: 'Yogyakarta',
    alt: 'Gang teduh penuh tanaman hijau dan sepeda antik di Yogyakarta',
    cropEdge: true,
  },
  {
    src: 'images/dest_labuan_bajo_1798387860295.jpg',
    label: 'Labuan Bajo',
    alt: 'Perahu kayu tradisional di teluk tenang Labuan Bajo',
  },
];

export const OperationType = Object.freeze({
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
});

let cachedPromise = null;
let authRef = null;

const DRIVE_FILE_ID_RE = /^[a-zA-Z0-9_-]{10,128}$/;

export function extractGoogleDriveFileId(raw) {
  const value = String(raw || '').trim();
  if (!value || /\s/.test(value)) return '';
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    return '';
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
  const host = parsed.hostname.toLowerCase();
  if (host === 'drive.google.com' || host === 'drive.usercontent.google.com') {
    const fileMatch = parsed.pathname.match(/\/file\/(?:u\/\d+\/)?d\/([^/]+)/);
    if (fileMatch && DRIVE_FILE_ID_RE.test(fileMatch[1])) {
      return fileMatch[1];
    }
    const idParam = parsed.searchParams.get('id') || '';
    if (DRIVE_FILE_ID_RE.test(idParam)) {
      return idParam;
    }
  }
  if (host === 'docs.google.com') {
    const fileMatch = parsed.pathname.match(/\/file\/(?:u\/\d+\/)?d\/([^/]+)/);
    if (fileMatch && DRIVE_FILE_ID_RE.test(fileMatch[1])) {
      return fileMatch[1];
    }
  }
  return '';
}

function normalizeGoogleDriveImageUrl(parsed) {
  const host = parsed.hostname.toLowerCase();
  if (
    host !== 'drive.google.com' &&
    host !== 'drive.usercontent.google.com' &&
    host !== 'docs.google.com'
  ) {
    return parsed.href;
  }
  const fileId = extractGoogleDriveFileId(parsed.href);
  if (!fileId) return parsed.href;
  return `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w1600`;
}

export function safeImageUrl(raw) {
  let value = String(raw || '').trim();
  if (!value) return '';
  if (/^\/images\/[a-zA-Z0-9._-]+$/.test(value)) {
    value = value.slice(1);
  }
  if (/^images\/[a-zA-Z0-9._-]+$/.test(value)) return value;
  if (/\s/.test(value)) return '';
  try {
    const parsed = new URL(value);
    if (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      parsed.href.length <= 2048
    ) {
      const normalized = normalizeGoogleDriveImageUrl(parsed);
      return normalized.length <= 2048 ? normalized : '';
    }
  } catch {
    return '';
  }
  return '';
}

export function safeExternalUrl(raw) {
  const value = String(raw || '').trim();
  if (!value || /\s/.test(value)) return '';
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'https:' && parsed.href.length <= 512) {
      return parsed.href;
    }
  } catch {
    return '';
  }
  return '';
}

export function shouldCropEdge(url) {
  return String(url || '').includes('dest_yogyakarta_1798387859148.jpg');
}

export function normalizeCoverFraming(story) {
  const rawX = story?.coverPosX;
  const rawY = story?.coverPosY;
  const rawZ = story?.coverZoom;
  const xNum = rawX === '' || rawX == null ? NaN : Number(rawX);
  const yNum = rawY === '' || rawY == null ? NaN : Number(rawY);
  const zNum = rawZ === '' || rawZ == null ? NaN : Number(rawZ);
  return {
    x: Number.isFinite(xNum) ? Math.max(0, Math.min(100, Math.round(xNum))) : 50,
    y: Number.isFinite(yNum) ? Math.max(0, Math.min(100, Math.round(yNum))) : 12,
    zoom: Number.isFinite(zNum) ? Math.max(100, Math.min(200, Math.round(zNum))) : 100,
  };
}

export function applyCoverFraming(imgEl, story) {
  if (!imgEl) return;
  const { x, y, zoom } = normalizeCoverFraming(story);
  imgEl.style.objectPosition = `${x}% ${y}%`;
  imgEl.style.transformOrigin = `${x}% ${y}%`;
  imgEl.style.scale = zoom > 100 ? String(zoom / 100) : '';
}

export const MAX_EXTRA_PHOTOS = 5;

export function parseExtraPhotos(raw) {
  if (!raw) return [];
  let arr = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    try {
      arr = JSON.parse(trimmed);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(arr)) return [];
  const out = [];
  for (const item of arr) {
    if (!item || typeof item !== 'object') continue;
    const url = safeImageUrl(item.url);
    if (!url) continue;
    const caption = String(item.caption || '').trim().slice(0, 240);
    out.push({ url, caption });
    if (out.length >= MAX_EXTRA_PHOTOS) break;
  }
  return out;
}

export function serializeExtraPhotos(list) {
  const clean = parseExtraPhotos(list);
  if (!clean.length) return '';
  return JSON.stringify(clean).slice(0, 12000);
}

export function handleFirestoreError(error, operationType, path) {
  const user = authRef?.currentUser || null;
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: user?.uid || null,
      email: user?.email || null,
      emailVerified: Boolean(user?.emailVerified),
      isAnonymous: Boolean(user?.isAnonymous),
      tenantId: user?.tenantId || null,
      providerInfo: (user?.providerData || []).map((provider) => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL,
      })),
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function getFirebase() {
  if (!cachedPromise) {
    cachedPromise = (async () => {
      const response = await fetch('./firebase-applet-config.json', { cache: 'no-store' });
      if (!response.ok) {
        throw new Error('Konfigurasi database belum tersedia.');
      }
      const cfg = await response.json();
      const app = initializeApp(cfg);
      const auth = getAuth(app);
      authRef = auth;
      try {
        await setPersistence(auth, indexedDBLocalPersistence);
      } catch {
        try {
          await setPersistence(auth, browserLocalPersistence);
        } catch {
          // Browser restricted persistent storage; Firebase will use default fallback
        }
      }
      const db = getFirestore(app, cfg.firestoreDatabaseId);
      const googleProvider = new GoogleAuthProvider();
      googleProvider.setCustomParameters({ prompt: 'select_account' });
      return { app, auth, db, googleProvider, cfg };
    })();
  }
  return cachedPromise;
}

export async function testConnection(db) {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.toLowerCase().includes('offline')) {
      console.warn('Koneksi database sedang offline.');
    }
  }
}

export async function signInWithGoogle() {
  const { auth, googleProvider } = await getFirebase();
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function logOut() {
  const { auth } = await getFirebase();
  await signOut(auth);
}

export async function isAuthorizedAdmin(user, db) {
  if (!user || !user.emailVerified) return false;
  if (ADMIN_EMAILS.includes(String(user.email || '').toLowerCase())) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function subscribeFollowerEmail(rawEmail, rawSource) {
  const email = String(rawEmail || '').trim().toLowerCase();
  if (email.length < 5 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('INVALID_EMAIL');
  }
  const source =
    String(rawSource || 'index.html')
      .trim()
      .replace(/[^a-zA-Z0-9._-]/g, '-')
      .slice(0, 60) || 'index.html';
  const { db } = await getFirebase();
  await addDoc(collection(db, 'subscribers'), {
    email,
    source,
    createdAt: serverTimestamp(),
  });
  return { email, source };
}

export {
  onAuthStateChanged,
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
  where,
  limit,
  serverTimestamp,
};
