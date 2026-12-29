import { DATA } from './data.js';

const ISLANDS = DATA.islands;
const ISLAND_BY_ID = Object.fromEntries(ISLANDS.map((i) => [i.id, i]));
const LETTERS = DATA.letters;
const LETTER_BY_ID = Object.fromEntries(LETTERS.map((l) => [l.id, l]));
const SEASONS = DATA.seasons;
const SEASON_BY_ID = Object.fromEntries(SEASONS.map((s) => [s.id, s]));
const SAILINGS = DATA.sailings;
const SITE = DATA.site;
const MAINLAND = 'rumah';

const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const shortDateFmt = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

// ---------- Utilities ----------

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function prefersReducedMotion() {
  return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function getSailing(from, to) {
  return SAILINGS[`${from}::${to}`] || { minutes: 0, fare: 0 };
}

function formatMinutes(total) {
  const hrs = Math.floor(total / 60);
  const mins = total % 60;
  if (hrs === 0) return `${mins} mnt`;
  if (mins === 0) return `${hrs} jam`;
  return `${hrs} jam ${mins} mnt`;
}

function formatRupiah(amount) {
  return `Rp ${Math.round(Number(amount) || 0).toLocaleString('id-ID')}`;
}

function countLabel(n, word) {
  return `${n} ${word}`;
}

function parseIsoDate(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  if (iso > SITE.maxStartDate) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt;
}

function addUtcDays(utcDate, offset) {
  return new Date(utcDate.getTime() + offset * 86400000);
}

function formatStopRange(startDayIndex, days, startUtc) {
  if (startUtc) {
    const first = addUtcDays(startUtc, startDayIndex);
    if (days === 1) return shortDateFmt.format(first);
    const last = addUtcDays(startUtc, startDayIndex + days - 1);
    return `${shortDateFmt.format(first)} – ${shortDateFmt.format(last)}`;
  }
  const firstNum = startDayIndex + 1;
  if (days === 1) return `Hari ${firstNum}`;
  return `Hari ${firstNum} – ${firstNum + days - 1}`;
}

function formatSingleDayLabel(dayIndex, startUtc) {
  if (startUtc) {
    return shortDateFmt.format(addUtcDays(startUtc, dayIndex));
  }
  return `Hari ${dayIndex + 1}`;
}

function getStopDayDescriptions(island, days) {
  if (days === 1 && island.singleDay) {
    return [island.singleDay];
  }
  return island.days.slice(0, days);
}

// ---------- Persistent Storage with Memory Fallback ----------

let storageAvailable = false;
try {
  const probe = '__jejak_probe__';
  window.localStorage.setItem(probe, '1');
  window.localStorage.removeItem(probe);
  storageAvailable = true;
} catch {
  storageAvailable = false;
}

const memoryStore = {
  route: { stops: [], startDate: '' },
  tools: { trips: {}, newsletterEmail: '' },
};

function sanitizeRoute(raw) {
  const seen = new Set();
  const stops = [];
  if (raw && Array.isArray(raw.stops)) {
    for (const item of raw.stops) {
      if (!item || !ISLAND_BY_ID[item.id] || seen.has(item.id)) continue;
      seen.add(item.id);
      const rawDays = Number(item.days);
      const days = Number.isFinite(rawDays)
        ? Math.min(SITE.daysMax, Math.max(SITE.daysMin, Math.round(rawDays)))
        : ISLAND_BY_ID[item.id].defaultDays;
      stops.push({ id: item.id, days });
    }
  }
  const startDate = raw && typeof raw.startDate === 'string' && parseIsoDate(raw.startDate)
    ? raw.startDate
    : '';
  return { stops, startDate };
}

function sanitizeTools(raw) {
  const trips = raw && raw.trips && typeof raw.trips === 'object' ? raw.trips : {};
  const newsletterEmail =
    raw && typeof raw.newsletterEmail === 'string' ? raw.newsletterEmail.slice(0, 254) : '';
  return { trips, newsletterEmail };
}

function loadRoute() {
  if (!storageAvailable) return sanitizeRoute(memoryStore.route);
  let raw;
  try {
    raw = window.localStorage.getItem(SITE.storageRouteKey);
  } catch {
    storageAvailable = false;
    return sanitizeRoute(memoryStore.route);
  }
  if (!raw) return { stops: [], startDate: '' };
  try {
    return sanitizeRoute(JSON.parse(raw));
  } catch {
    return sanitizeRoute(memoryStore.route);
  }
}

function saveRoute(route) {
  const clean = sanitizeRoute(route);
  memoryStore.route = clean;
  if (storageAvailable) {
    try {
      window.localStorage.setItem(SITE.storageRouteKey, JSON.stringify(clean));
    } catch {
      storageAvailable = false;
    }
  }
  return clean;
}

function loadTools() {
  if (!storageAvailable) return sanitizeTools(memoryStore.tools);
  let raw;
  try {
    raw = window.localStorage.getItem(SITE.storageToolsKey);
  } catch {
    storageAvailable = false;
    return sanitizeTools(memoryStore.tools);
  }
  if (!raw) return { trips: {}, newsletterEmail: '' };
  try {
    return sanitizeTools(JSON.parse(raw));
  } catch {
    return sanitizeTools(memoryStore.tools);
  }
}

function saveTools(tools) {
  const clean = sanitizeTools(tools);
  memoryStore.tools = clean;
  if (storageAvailable) {
    try {
      window.localStorage.setItem(SITE.storageToolsKey, JSON.stringify(clean));
    } catch {
      storageAvailable = false;
    }
  }
  return clean;
}

function getTripKey(route) {
  return `${route.stops.map((s) => `${s.id}:${s.days}`).join('|')}@${route.startDate || ''}`;
}

function getTripRecord(tools, route) {
  const key = getTripKey(route);
  if (!tools.trips[key] || typeof tools.trips[key] !== 'object') {
    tools.trips[key] = {
      checked: {},
      customItems: [],
      guests: SITE.guestsDefault,
      rates: {},
    };
  }
  const rec = tools.trips[key];
  if (!rec.checked || typeof rec.checked !== 'object') rec.checked = {};
  if (!Array.isArray(rec.customItems)) rec.customItems = [];
  if (!rec.rates || typeof rec.rates !== 'object') rec.rates = {};
  const g = Number(rec.guests);
  rec.guests = Number.isFinite(g)
    ? Math.min(SITE.guestsMax, Math.max(SITE.guestsMin, Math.round(g)))
    : SITE.guestsDefault;
  return rec;
}

// ---------- App State ----------

let stateRoute = loadRoute();
let stateTools = loadTools();
let selectedIslandId = 'ujung-kulon';
let activeSeasonId = 'awal-tahun';
let liveTimer = null;

function announce(text, duration = 2300) {
  const el = document.querySelector('[data-live-region]');
  if (!el) return;
  if (liveTimer) clearTimeout(liveTimer);
  el.textContent = '';
  requestAnimationFrame(() => {
    el.textContent = text;
    el.classList.add('is-visible');
  });
  liveTimer = setTimeout(() => {
    el.classList.remove('is-visible');
    el.textContent = '';
  }, duration);
}

function totalRouteDays(route = stateRoute) {
  return route.stops.reduce((sum, s) => sum + s.days, 0);
}

function getRouteLegs(route = stateRoute) {
  if (route.stops.length === 0) return [];
  const legs = [];
  let prev = MAINLAND;
  for (const stop of route.stops) {
    const leg = getSailing(prev, stop.id);
    legs.push({
      key: `leg:${prev}->${stop.id}`,
      from: prev,
      to: stop.id,
      fromName: prev === MAINLAND ? 'Rumah' : ISLAND_BY_ID[prev].name,
      toName: ISLAND_BY_ID[stop.id].name,
      minutes: leg.minutes,
      defaultRate: leg.fare,
    });
    prev = stop.id;
  }
  const ret = getSailing(prev, MAINLAND);
  legs.push({
    key: `leg:${prev}->${MAINLAND}`,
    from: prev,
    to: MAINLAND,
    fromName: ISLAND_BY_ID[prev].name,
    toName: 'Rumah',
    minutes: ret.minutes,
    defaultRate: ret.fare,
  });
  return legs;
}

function computePackingGroups(route = stateRoute) {
  const n = totalRouteDays(route);
  const startUtc = parseIsoDate(route.startDate);
  const groups = [];

  groups.push({
    id: 'boat',
    title: 'Tas pegangan (Ayah & Bunda)',
    items: [
      { key: 'boat:ticket', label: 'KTP, kartu identitas anak & bukti pemesanan' },
      { key: 'boat:meds', label: 'Kotak P3K kecil, obat demam & plester anak' },
      { key: 'boat:bottle', label: 'Botol minum & termos air hangat' },
      { key: 'boat:cam', label: 'Kamera, baterai cadangan & kabel pengisi daya' },
    ],
  });

  if (n > 1) {
    const nights = n - 1;
    const clothes = Math.min(n + 1, 6);
    const items = [
      { key: 'away:sleepwear', label: 'Baju tidur nyaman untuk Zain & Maryam' },
      { key: 'away:toiletries', label: 'Perlengkapan mandi & handuk kecil' },
      { key: 'away:clothes', label: `${clothes} stel baju ganti nyaman per anak` },
      { key: 'away:snacks', label: 'Camilan kering & tisu basah untuk perjalanan' },
    ];
    if (n > 4) {
      items.push({ key: 'away:soap', label: 'Sabun cuci kecil untuk baju darurat' });
    }
    groups.push({
      id: 'away',
      title: `${nights} malam menginap`,
      items,
    });
  }

  if (startUtc) {
    const monthIdx = startUtc.getUTCMonth();
    const monthName = MONTH_NAMES[monthIdx];
    const isRainy = monthIdx >= 10 || monthIdx <= 2;
    groups.push({
      id: 'season',
      title: `Bulan ${monthName}`,
      items: isRainy
        ? [
            { key: 'season:raincoat', label: 'Jas hujan ringan & payung lipat' },
            { key: 'season:sandals', label: 'Sandal anti selip & kantong baju basah' },
          ]
        : [
            { key: 'season:sunhat', label: 'Topi kain untuk Zain & Maryam' },
            { key: 'season:sunscreen', label: 'Tabir surya ramah kulit anak' },
          ],
    });
  }

  for (const stop of route.stops) {
    const isl = ISLAND_BY_ID[stop.id];
    groups.push({
      id: `island-${isl.id}`,
      title: isl.name,
      items: isl.pack.map((label, idx) => ({
        key: `isl:${isl.id}:${idx}`,
        label,
      })),
    });
  }

  return groups;
}

function getRate(rec, key, fallback) {
  if (Object.prototype.hasOwnProperty.call(rec.rates, key)) {
    const val = Number(rec.rates[key]);
    if (Number.isFinite(val) && val >= SITE.priceMin && val <= SITE.priceMax) {
      return Math.round(val);
    }
  }
  return fallback;
}

function computeCosts(route = stateRoute, tools = stateTools) {
  const rec = getTripRecord(tools, route);
  const guests = rec.guests;
  const rooms = Math.ceil(guests / 2);
  const totalDays = totalRouteDays(route);
  const totalNights = Math.max(0, totalDays - 1);

  const legs = getRouteLegs(route).map((leg) => {
    const rate = getRate(rec, leg.key, leg.defaultRate);
    return {
      ...leg,
      label: `${leg.fromName} ke ${leg.toName}`,
      meta: countLabel(guests, 'orang'),
      rate,
      total: rate * guests,
    };
  });
  const boatSubtotal = legs.reduce((s, l) => s + l.total, 0);

  const roomLines = [];
  route.stops.forEach((stop, idx) => {
    const isl = ISLAND_BY_ID[stop.id];
    const nights = idx === route.stops.length - 1 ? stop.days - 1 : stop.days;
    if (nights <= 0) return;
    const key = `room:${isl.id}`;
    const rate = getRate(rec, key, isl.roomRate);
    roomLines.push({
      key,
      label: isl.roomName,
      islandName: isl.name,
      nights,
      meta: `${countLabel(rooms, 'kamar')} × ${countLabel(nights, 'malam')}`,
      rate,
      total: rate * rooms * nights,
    });
  });
  const roomsSubtotal = roomLines.reduce((s, r) => s + r.total, 0);

  const mealRate = getRate(rec, 'meals', SITE.mealRateDefault);
  const mealsLine = {
    key: 'meals',
    label: 'Makan & camilan',
    meta: `${countLabel(guests, 'orang')} × ${countLabel(totalDays, 'hari')}`,
    rate: mealRate,
    total: mealRate * guests * totalDays,
  };

  const visitLines = route.stops.map((stop) => {
    const isl = ISLAND_BY_ID[stop.id];
    const key = `visit:${isl.id}`;
    const rate = getRate(rec, key, isl.visitRate);
    return {
      key,
      label: isl.visitName,
      islandName: isl.name,
      meta: countLabel(guests, 'orang'),
      rate,
      total: rate * guests,
    };
  });

  const otherRate = getRate(rec, 'other', 0);
  const otherLine = {
    key: 'other',
    label: 'Pengeluaran lain',
    meta: 'Total perjalanan',
    rate: otherRate,
    total: otherRate,
  };

  const extrasSubtotal =
    mealsLine.total +
    visitLines.reduce((s, v) => s + v.total, 0) +
    otherLine.total;

  const grandTotal = boatSubtotal + roomsSubtotal + extrasSubtotal;
  const perGuest = Math.round(grandTotal / guests);

  return {
    guests,
    rooms,
    totalDays,
    totalNights,
    legs,
    boatSubtotal,
    roomLines,
    roomsSubtotal,
    mealsLine,
    visitLines,
    otherLine,
    extrasSubtotal,
    grandTotal,
    perGuest,
  };
}

// ---------- Downloads (UTF-8 .txt) ----------

function downloadTextFile(filename, content) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function buildPackingDownloadText() {
  const route = stateRoute;
  const rec = getTripRecord(stateTools, route);
  const groups = computePackingGroups(route);
  const names = route.stops.map((s) => ISLAND_BY_ID[s.id].name).join(', ');
  const totalDays = totalRouteDays(route);
  const lines = [
    'JEJAK EMPAT LANGKAH — DAFTAR BAWAAN KELUARGA',
    `${names} · ${countLabel(totalDays, 'hari')}${route.startDate ? ` · Mulai ${route.startDate}` : ''}`,
    'Ayah, Bunda, Zain & Maryam · YouTube & Instagram: @jejakempatlangkah',
    '',
  ];

  for (const g of groups) {
    lines.push(g.title.toUpperCase());
    for (const item of g.items) {
      const mark = rec.checked[item.key] ? 'x' : ' ';
      lines.push(`  [${mark}] ${item.label}`);
    }
    lines.push('');
  }

  if (rec.customItems.length > 0) {
    lines.push('BARANG TAMBAHAN');
    for (const item of rec.customItems) {
      const mark = rec.checked[item.id] ? 'x' : ' ';
      lines.push(`  [${mark}] ${item.text}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

function buildCostsDownloadText() {
  const route = stateRoute;
  const costs = computeCosts(route, stateTools);
  const names = route.stops.map((s) => ISLAND_BY_ID[s.id].name).join(', ');
  const lines = [
    'JEJAK EMPAT LANGKAH — ESTIMASI BIAYA',
    `${names} · ${countLabel(costs.guests, 'orang')} · ${countLabel(costs.totalDays, 'hari')} · ${countLabel(costs.totalNights, 'malam')}`,
    'Perkiraan biaya dalam Rupiah dan dapat disesuaikan.',
    '',
    'TRANSPORTASI',
  ];

  for (const l of costs.legs) {
    lines.push(`  ${l.label} (${l.meta} @ ${formatRupiah(l.rate)}): ${formatRupiah(l.total)}`);
  }
  lines.push(`  Subtotal: ${formatRupiah(costs.boatSubtotal)}`, '');

  if (costs.roomLines.length > 0) {
    lines.push('PENGINAPAN');
    for (const r of costs.roomLines) {
      lines.push(`  ${r.label} — ${r.islandName} (${r.meta} @ ${formatRupiah(r.rate)}): ${formatRupiah(r.total)}`);
    }
    lines.push(`  Subtotal: ${formatRupiah(costs.roomsSubtotal)}`, '');
  }

  lines.push('MAKAN & AKTIVITAS');
  lines.push(`  ${costs.mealsLine.label} (${costs.mealsLine.meta} @ ${formatRupiah(costs.mealsLine.rate)}): ${formatRupiah(costs.mealsLine.total)}`);
  for (const v of costs.visitLines) {
    lines.push(`  ${v.label} — ${v.islandName} (${v.meta} @ ${formatRupiah(v.rate)}): ${formatRupiah(v.total)}`);
  }
  lines.push(`  ${costs.otherLine.label}: ${formatRupiah(costs.otherLine.total)}`);
  lines.push(`  Subtotal: ${formatRupiah(costs.extrasSubtotal)}`, '');
  lines.push(`TOTAL PERKIRAAN: ${formatRupiah(costs.grandTotal)} (${formatRupiah(costs.perGuest)} per orang)`);
  lines.push('');
  return lines.join('\n');
}

function buildFieldGuideDownloadText() {
  const route = stateRoute;
  const startUtc = parseIsoDate(route.startDate);
  const legs = getRouteLegs(route);
  const totalMinutes = legs.reduce((s, l) => s + l.minutes, 0);
  const names = route.stops.map((s) => ISLAND_BY_ID[s.id].name).join(' → ');
  const lines = [
    'JEJAK EMPAT LANGKAH — PANDUAN PERJALANAN KELUARGA',
    `Rute: Rumah → ${names} → Rumah`,
    `${countLabel(route.stops.length, 'tujuan')} · ${countLabel(totalRouteDays(route), 'hari')} · ${legs.length} perjalanan (${formatMinutes(totalMinutes)})`,
    route.startDate ? `Hari pertama: ${route.startDate}` : 'Hari pertama: Fleksibel',
    'YouTube & Instagram: Jejak Empat Langkah (@jejakempatlangkah)',
    '',
    'RINGKASAN HARIAN',
    '----------------',
  ];

  let dayCursor = 0;
  route.stops.forEach((stop, idx) => {
    const isl = ISLAND_BY_ID[stop.id];
    const leg = legs[idx];
    const range = formatStopRange(dayCursor, stop.days, startUtc);
    lines.push('');
    lines.push(`[Perjalanan] ${leg.fromName} ke ${leg.toName} · ${formatMinutes(leg.minutes)} · ${formatRupiah(leg.defaultRate)}/orang`);
    lines.push(`${idx + 1}. ${isl.name} (${range} · ${countLabel(stop.days, 'hari')})`);
    const descs = getStopDayDescriptions(isl, stop.days);
    descs.forEach((desc, dIdx) => {
      lines.push(`   ${formatSingleDayLabel(dayCursor + dIdx, startUtc)}: ${desc}`);
    });
    lines.push(`   Jalan santai: ${isl.practical.walkTitle} (${isl.practical.walkMeta})`);
    lines.push(`   Bekal/makan: ${isl.practical.lunchTitle} — ${isl.practical.lunchBody}`);
    lines.push(`   Menginap: ${isl.practical.stayHeading} — ${isl.practical.stayBody}`);
    lines.push(`   Catatan: ${isl.practical.title} — ${isl.practical.intro}`);
    lines.push(`   Kalau hujan: ${isl.practical.rainBody}`);
    dayCursor += stop.days;
  });

  const retLeg = legs[legs.length - 1];
  lines.push('');
  lines.push(`[Pulang] ${retLeg.fromName} ke ${retLeg.toName} · ${formatMinutes(retLeg.minutes)} · ${formatRupiah(retLeg.defaultRate)}/orang`);
  lines.push('');
  lines.push('========================================');
  lines.push('');
  lines.push(buildPackingDownloadText());
  lines.push('========================================');
  lines.push('');
  lines.push(buildCostsDownloadText());

  return lines.join('\n');
}

// ---------- Route Mutations ----------

function toggleIsland(id, { silent = false } = {}) {
  const isl = ISLAND_BY_ID[id];
  if (!isl) return;
  const idx = stateRoute.stops.findIndex((s) => s.id === id);
  let actionWord = 'ditambahkan';
  if (idx >= 0) {
    stateRoute.stops.splice(idx, 1);
    actionWord = 'dihapus';
  } else {
    stateRoute.stops.push({ id, days: isl.defaultDays });
    actionWord = 'ditambahkan';
  }
  stateRoute = saveRoute(stateRoute);
  syncAllUI();
  if (!silent) {
    const d = totalRouteDays(stateRoute);
    announce(
      stateRoute.stops.length === 0
        ? `${isl.name} dihapus · 0 hari`
        : `${isl.name} ${actionWord} · ${countLabel(d, 'hari')}`
    );
  }
}

function appendMissingIslands(ids) {
  let addedNames = [];
  for (const id of ids) {
    const isl = ISLAND_BY_ID[id];
    if (!isl) continue;
    if (!stateRoute.stops.some((s) => s.id === id)) {
      stateRoute.stops.push({ id, days: isl.defaultDays });
      addedNames.push(isl.name);
    }
  }
  stateRoute = saveRoute(stateRoute);
  syncAllUI();
  const d = totalRouteDays(stateRoute);
  if (addedNames.length > 0) {
    announce(`${addedNames.join(' dan ')} ditambahkan · ${countLabel(d, 'hari')}`);
  } else {
    announce(`Sudah ada dalam rencana · ${countLabel(d, 'hari')}`);
  }
}

function setSampleRoute(ids) {
  const stops = ids
    .filter((id) => Boolean(ISLAND_BY_ID[id]))
    .map((id) => ({ id, days: ISLAND_BY_ID[id].defaultDays }));
  stateRoute = saveRoute({ stops, startDate: stateRoute.startDate });
  syncAllUI();
  const names = stops.map((s) => ISLAND_BY_ID[s.id].name).join(' dan ');
  announce(`${names} dipilih · ${countLabel(totalRouteDays(stateRoute), 'hari')}`);
}

// ---------- UI Synchronizers ----------

function syncGlobalBadgesAndToggles() {
  const count = stateRoute.stops.length;
  document.querySelectorAll('[data-passage-count]').forEach((el) => {
    el.textContent = String(count);
  });

  document.querySelectorAll('[data-toggle-island]').forEach((btn) => {
    const id = btn.getAttribute('data-toggle-island');
    const inRoute = stateRoute.stops.some((s) => s.id === id);
    if (btn.hasAttribute('data-place-btn')) {
      btn.classList.toggle('is-selected', inRoute);
      btn.setAttribute('aria-pressed', inRoute ? 'true' : 'false');
      const mark = btn.querySelector('[data-place-mark]');
      if (mark) mark.textContent = inRoute ? '✓' : '+';
    } else {
      btn.classList.toggle('is-added', inRoute);
      btn.setAttribute('aria-pressed', inRoute ? 'true' : 'false');
      btn.textContent = inRoute ? '✓ Ada di rencana' : '+ Tambah ke rencana';
    }
  });
}

function syncAtlas({ animateCard = false, traceLine = false } = {}) {
  const atlas = document.querySelector('[data-atlas]');
  if (!atlas) return;

  const orderMap = new Map(stateRoute.stops.map((s, idx) => [s.id, idx + 1]));

  atlas.querySelectorAll('[data-pin]').forEach((pin) => {
    const id = pin.getAttribute('data-pin');
    const order = orderMap.get(id);
    const isSelected = id === selectedIslandId;
    pin.classList.toggle('is-planned', Boolean(order));
    pin.classList.toggle('is-selected', isSelected);
    pin.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
    const disc = pin.querySelector('[data-pin-disc]');
    if (disc) {
      disc.textContent = order ? String(order) : '✧';
    }
  });

  const poly = atlas.querySelector('[data-route-line]');
  if (poly) {
    if (stateRoute.stops.length >= 2) {
      const pts = stateRoute.stops
        .map((s) => {
          const isl = ISLAND_BY_ID[s.id];
          return `${(isl.anchor[0] * 8).toFixed(2)},${(isl.anchor[1] * 5.8).toFixed(2)}`;
        })
        .join(' ');
      poly.setAttribute('points', pts);
      if (traceLine && !prefersReducedMotion() && typeof poly.getTotalLength === 'function') {
        const len = poly.getTotalLength();
        poly.style.transition = 'none';
        poly.style.strokeDasharray = `${len}`;
        poly.style.strokeDashoffset = `${len}`;
        poly.getBoundingClientRect();
        poly.style.transition = 'stroke-dashoffset 1.1s cubic-bezier(.18,.7,.2,1)';
        poly.style.strokeDashoffset = '0';
        setTimeout(() => {
          poly.style.transition = '';
          poly.style.strokeDasharray = '6 5';
          poly.style.strokeDashoffset = '';
        }, 1150);
      } else {
        poly.style.strokeDasharray = '6 5';
        poly.style.strokeDashoffset = '';
      }
    } else {
      poly.setAttribute('points', '');
    }
  }

  const isl = ISLAND_BY_ID[selectedIslandId] || ISLANDS[0];
  const stopIdx = stateRoute.stops.findIndex((s) => s.id === isl.id);
  const stopEntry = stopIdx >= 0 ? stateRoute.stops[stopIdx] : null;
  const days = stopEntry ? stopEntry.days : isl.defaultDays;

  let prevId = MAINLAND;
  if (stopIdx > 0) {
    prevId = stateRoute.stops[stopIdx - 1].id;
  } else if (stopIdx === -1 && stateRoute.stops.length > 0) {
    prevId = stateRoute.stops[stateRoute.stops.length - 1].id;
  }
  const prevName = prevId === MAINLAND ? 'Rumah' : ISLAND_BY_ID[prevId].name;
  const leg = getSailing(prevId, isl.id);

  const inner = atlas.querySelector('[data-postcard-inner]');
  const photoLink = atlas.querySelector('[data-card-photo-link]');
  const img = atlas.querySelector('[data-card-img]');
  const meta = atlas.querySelector('[data-card-meta]');
  const title = atlas.querySelector('[data-card-title]');
  const blurb = atlas.querySelector('[data-card-blurb]');
  const sailing = atlas.querySelector('[data-card-sailing]');
  const explore = atlas.querySelector('[data-card-explore]');
  const letterLink = atlas.querySelector('[data-card-letter]');

  if (photoLink) {
    photoLink.setAttribute('href', isl.file);
    photoLink.setAttribute('aria-label', `Buka kisah ${isl.name}`);
  }
  if (img) {
    img.src = isl.image;
    img.alt = isl.imageAlt;
    img.classList.toggle('img-crop-edge', isl.id === 'yogyakarta');
  }
  if (meta) meta.textContent = `${isl.region} · ${countLabel(days, 'hari')}`;
  if (title) title.textContent = isl.name;
  if (blurb) blurb.textContent = isl.postcard;
  if (sailing) {
    sailing.textContent = `Dari ${prevName} · ${formatMinutes(leg.minutes)} · ${formatRupiah(leg.fare)}/orang`;
  }
  if (explore) explore.setAttribute('href', isl.file);
  if (letterLink) letterLink.setAttribute('href', isl.letterFile);

  if (animateCard && inner && !prefersReducedMotion()) {
    inner.classList.remove('is-swapping');
    void inner.offsetWidth;
    inner.classList.add('is-swapping');
  }

  const legend = atlas.querySelector('[data-chart-legend]');
  if (legend) {
    legend.textContent = 'Peta ilustrasi · Klik titik untuk membaca cerita keluarga kami';
  }
}

function renderEmptySampleHtml() {
  return `<section class="sample-trip" data-empty-sample>
    <h2 class="sample-trip-heading">Mulai dari rute mana?</h2>
    <p class="sample-trip-lead">Coba salah satu rute keluarga kami untuk langsung melihat jadwal, daftar bawaan, dan perkiraan biaya berempat — atau pilih sendiri destinasi dari peta.</p>
    <div class="sample-trip-actions">
      <button type="button" class="btn btn-primary under" data-sample-trip="yogyakarta,dieng">Yogyakarta &amp; Dieng (4 hari)</button>
      <button type="button" class="btn under" data-sample-trip="ujung-kulon,karimunjawa">Ujung Kulon &amp; Karimunjawa</button>
      <a class="btn under" href="peta-perjalanan.html">Pilih lewat peta</a>
    </div>
  </section>`;
}

function renderPassagePage({ restoreFocusSelector = null } = {}) {
  const container = document.querySelector('[data-passage-content]');
  if (!container) return;

  const summary = document.querySelector('[data-passage-summary]');
  const storageLabel = storageAvailable ? 'Tersimpan di perangkat ini' : 'Tersedia selama kunjungan ini';

  if (stateRoute.stops.length === 0) {
    if (summary) summary.textContent = 'Pilih tujuan pertama untuk perjalanan keluarga Anda.';
    container.innerHTML = renderEmptySampleHtml();
    return;
  }

  const totalDays = totalRouteDays(stateRoute);
  if (summary) {
    summary.textContent = `${countLabel(stateRoute.stops.length, 'tujuan')} · ${countLabel(totalDays, 'hari')} · ${storageLabel}`;
  }

  const startUtc = parseIsoDate(stateRoute.startDate);
  const legs = getRouteLegs(stateRoute);
  const totalMinutes = legs.reduce((s, l) => s + l.minutes, 0);

  let dayCursor = 0;
  const stopRows = stateRoute.stops
    .map((stop, idx) => {
      const isl = ISLAND_BY_ID[stop.id];
      const range = formatStopRange(dayCursor, stop.days, startUtc);
      dayCursor += stop.days;
      return `<li class="stop-row" data-stop-id="${isl.id}">
        <a class="stop-link" href="${isl.file}">
          <span class="stop-dates">${esc(range)}</span>
          <span class="stop-name">${esc(isl.name)}</span>
        </a>
        <div class="stop-stepper">
          <button type="button" class="icon-btn" data-stop-action="dec" data-stop-id="${isl.id}" aria-label="Kurangi hari di ${esc(isl.name)}"${
            stop.days <= SITE.daysMin ? ' disabled' : ''
          }>−</button>
          <span class="stop-days-label">${countLabel(stop.days, 'hari')}</span>
          <button type="button" class="icon-btn" data-stop-action="inc" data-stop-id="${isl.id}" aria-label="Tambah hari di ${esc(isl.name)}"${
            stop.days >= SITE.daysMax ? ' disabled' : ''
          }>+</button>
        </div>
        <div class="stop-controls">
          <button type="button" class="icon-btn" data-stop-action="up" data-stop-id="${isl.id}" aria-label="Geser ${esc(isl.name)} lebih awal"${
            idx === 0 ? ' disabled' : ''
          }>↑</button>
          <button type="button" class="icon-btn" data-stop-action="down" data-stop-id="${isl.id}" aria-label="Geser ${esc(isl.name)} lebih akhir"${
            idx === stateRoute.stops.length - 1 ? ' disabled' : ''
          }>↓</button>
          <button type="button" class="icon-btn icon-btn-remove" data-stop-action="remove" data-stop-id="${isl.id}" aria-label="Hapus ${esc(isl.name)}">×</button>
        </div>
      </li>`;
    })
    .join('');

  let logCursor = 0;
  const logEntries = stateRoute.stops
    .map((stop, idx) => {
      const isl = ISLAND_BY_ID[stop.id];
      const leg = legs[idx];
      const descs = getStopDayDescriptions(isl, stop.days);
      const dayHtml = descs
        .map((desc, dIdx) => {
          const label =
            stop.days > 1 || startUtc
              ? `<strong>${esc(formatSingleDayLabel(logCursor + dIdx, startUtc))}</strong>`
              : '';
          return `<p class="logbook-day">${label}${esc(desc)}</p>`;
        })
        .join('');
      logCursor += stop.days;
      return `<p class="arrival">${esc(leg.fromName)} ke ${esc(leg.toName)} · ${formatMinutes(leg.minutes)} · ${formatRupiah(leg.defaultRate)}/orang</p>
        <h3 class="logbook-island">${esc(isl.name)}</h3>
        ${dayHtml}`;
    })
    .join('');

  const retLeg = legs[legs.length - 1];

  container.innerHTML = `<section class="ledger">
      <div class="ledger-head">
        <h2 class="ledger-heading">Urutan singgah</h2>
        <label class="date-field">
          <span>Tanggal berangkat</span>
          <input class="date-input" type="date" max="${SITE.maxStartDate}" value="${esc(stateRoute.startDate)}" data-start-date>
        </label>
      </div>
      <ol class="stop-list">
        ${stopRows}
      </ol>
      <div class="ledger-footer">
        <a class="btn under" href="peta-perjalanan.html">Lihat di peta</a>
        <button type="button" class="btn btn-primary" data-download-guide>Unduh panduan (.txt)</button>
      </div>
    </section>

    <section class="logbook">
      <h2 class="logbook-heading">Rangkaian harian</h2>
      <p class="fine">${legs.length} perjalanan dengan total waktu tempuh sekitar ${formatMinutes(totalMinutes)}.</p>
      ${logEntries}
      <p class="arrival">${esc(retLeg.fromName)} ke ${esc(retLeg.toName)} · ${formatMinutes(retLeg.minutes)} · ${formatRupiah(retLeg.defaultRate)}/orang</p>
      <div class="logbook-actions">
        <a class="btn under" href="daftar-bawaan.html">Siapkan daftar bawaan</a>
        <a class="btn under" href="estimasi-biaya.html">Hitung biaya</a>
      </div>
    </section>`;

  if (restoreFocusSelector) {
    const target = container.querySelector(restoreFocusSelector);
    if (target && !target.disabled) {
      target.focus({ preventScroll: true });
      const rect = target.getBoundingClientRect();
      if (rect.top < 0 || rect.bottom > window.innerHeight) {
        target.scrollIntoView({ block: 'nearest' });
      }
    }
  }
}

function renderPackingPage() {
  const container = document.querySelector('[data-packing-content]');
  if (!container) return;

  if (stateRoute.stops.length === 0) {
    container.innerHTML = renderEmptySampleHtml();
    return;
  }

  const rec = getTripRecord(stateTools, stateRoute);
  const groups = computePackingGroups(stateRoute);
  const totalDays = totalRouteDays(stateRoute);
  const startUtc = parseIsoDate(stateRoute.startDate);
  const names = stateRoute.stops.map((s) => ISLAND_BY_ID[s.id].name).join(', ');
  const routeLine = startUtc
    ? `${names} · ${countLabel(totalDays, 'hari')} · ${MONTH_NAMES[startUtc.getUTCMonth()]}`
    : `${names} · ${countLabel(totalDays, 'hari')}`;

  const allKeys = [
    ...groups.flatMap((g) => g.items.map((i) => i.key)),
    ...rec.customItems.map((c) => c.id),
  ];
  const checkedCount = allKeys.filter((k) => Boolean(rec.checked[k])).length;

  const groupsHtml = groups
    .map(
      (g) => `<div class="pack-group">
        <h2 class="pack-group-title">${esc(g.title)}</h2>
        <ul class="pack-list">
          ${g.items
            .map((item) => {
              const checked = Boolean(rec.checked[item.key]);
              return `<li class="pack-item${checked ? ' is-checked' : ''}">
                <label class="pack-label">
                  <input class="pack-check" type="checkbox" data-pack-check="${esc(item.key)}"${checked ? ' checked' : ''}>
                  <span class="pack-text">${esc(item.label)}</span>
                </label>
              </li>`;
            })
            .join('')}
        </ul>
      </div>`
    )
    .join('');

  const customListHtml =
    rec.customItems.length > 0
      ? `<ul class="pack-list" style="margin-bottom: 18px;">
          ${rec.customItems
            .map((item) => {
              const checked = Boolean(rec.checked[item.id]);
              return `<li class="pack-item${checked ? ' is-checked' : ''}">
                <label class="pack-label">
                  <input class="pack-check" type="checkbox" data-pack-check="${esc(item.id)}"${checked ? ' checked' : ''}>
                  <span class="pack-text">${esc(item.text)}</span>
                </label>
                <button type="button" class="pack-delete" data-pack-delete="${esc(item.id)}" aria-label="Hapus ${esc(item.text)}">×</button>
              </li>`;
            })
            .join('')}
        </ul>`
      : '';

  const persistNote = storageAvailable
    ? 'Centang dan barang tambahan tersimpan otomatis untuk rute, durasi, dan tanggal ini di peramban Anda.'
    : 'Tersedia selama kunjungan ini.';

  container.innerHTML = `<div class="manifest">
      <div class="manifest-head">
        <p class="manifest-route">${esc(routeLine)}</p>
        <p class="manifest-count" data-pack-count>${checkedCount} dari ${allKeys.length} siap</p>
      </div>
      <div class="pack-groups">
        ${groupsHtml}
      </div>
      <div class="pack-custom-section">
        <h2 class="pack-group-title">Barang tambahan sendiri</h2>
        ${customListHtml}
        <form class="pack-custom-form" data-pack-form>
          <input class="pack-input" type="text" maxlength="72" placeholder="Boneka kesayangan Maryam, buku Zain…" aria-label="Barang bawaan tambahan" data-pack-input>
          <button type="submit" class="btn btn-primary under">Tambah</button>
        </form>
      </div>
      <p class="fine">${esc(persistNote)}</p>
      <div class="manifest-actions">
        <button type="button" class="btn btn-primary under" data-download-packing>Unduh daftar</button>
        <button type="button" class="btn under" data-uncheck-all>Hapus centang</button>
        <a class="btn under" href="estimasi-biaya.html">Hitung biaya</a>
      </div>
    </div>`;
}

function updateCostDisplayInPlace() {
  const form = document.querySelector('[data-costs-form]');
  if (!form) return;
  const costs = computeCosts(stateRoute, stateTools);

  const totalEl = form.querySelector('[data-cost-grand]');
  const grandRowEl = form.querySelector('[data-cost-grand-row]');
  const metaEl = form.querySelector('[data-cost-meta]');
  const noteEl = form.querySelector('[data-cost-note]');
  if (totalEl) totalEl.textContent = formatRupiah(costs.grandTotal);
  if (grandRowEl) grandRowEl.textContent = formatRupiah(costs.grandTotal);
  if (metaEl) {
    metaEl.textContent =
      costs.totalNights > 0
        ? `${formatRupiah(costs.perGuest)}/orang · ${countLabel(costs.totalDays, 'hari')} · ${countLabel(costs.totalNights, 'malam')}`
        : `${formatRupiah(costs.perGuest)}/orang · ${countLabel(costs.totalDays, 'hari')} · pulang hari sama`;
  }
  if (noteEl) {
    noteEl.textContent =
      costs.totalNights > 0
        ? `Menghitung ${countLabel(costs.rooms, 'kamar')} per malam (maksimal 2 orang per kamar). Ubah angka ke 0 jika tidak diperlukan.`
        : 'Perjalanan pulang di hari yang sama tanpa biaya menginap.';
  }

  for (const l of costs.legs) {
    const row = form.querySelector(`[data-cost-row="${CSS.escape(l.key)}"]`);
    if (row) {
      row.querySelector('[data-cost-detail]').textContent = l.meta;
      row.querySelector('[data-cost-line-total]').textContent = formatRupiah(l.total);
    }
  }
  const boatSub = form.querySelector('[data-sub-boat]');
  if (boatSub) boatSub.textContent = formatRupiah(costs.boatSubtotal);

  for (const r of costs.roomLines) {
    const row = form.querySelector(`[data-cost-row="${CSS.escape(r.key)}"]`);
    if (row) {
      row.querySelector('[data-cost-detail]').textContent = r.meta;
      row.querySelector('[data-cost-line-total]').textContent = formatRupiah(r.total);
    }
  }
  const roomsSub = form.querySelector('[data-sub-rooms]');
  if (roomsSub) roomsSub.textContent = formatRupiah(costs.roomsSubtotal);

  const mealsRow = form.querySelector('[data-cost-row="meals"]');
  if (mealsRow) {
    mealsRow.querySelector('[data-cost-detail]').textContent = costs.mealsLine.meta;
    mealsRow.querySelector('[data-cost-line-total]').textContent = formatRupiah(costs.mealsLine.total);
  }

  for (const v of costs.visitLines) {
    const row = form.querySelector(`[data-cost-row="${CSS.escape(v.key)}"]`);
    if (row) {
      row.querySelector('[data-cost-detail]').textContent = v.meta;
      row.querySelector('[data-cost-line-total]').textContent = formatRupiah(v.total);
    }
  }

  const otherRow = form.querySelector('[data-cost-row="other"]');
  if (otherRow) {
    otherRow.querySelector('[data-cost-line-total]').textContent = formatRupiah(costs.otherLine.total);
  }
  const extrasSub = form.querySelector('[data-sub-extras]');
  if (extrasSub) extrasSub.textContent = formatRupiah(costs.extrasSubtotal);
}

function renderCostsPage() {
  const container = document.querySelector('[data-costs-content]');
  if (!container) return;

  if (stateRoute.stops.length === 0) {
    container.innerHTML = renderEmptySampleHtml();
    return;
  }

  const costs = computeCosts(stateRoute, stateTools);
  const names = stateRoute.stops.map((s) => ISLAND_BY_ID[s.id].name).join(', ');
  const metaLine =
    costs.totalNights > 0
      ? `${formatRupiah(costs.perGuest)}/orang · ${countLabel(costs.totalDays, 'hari')} · ${countLabel(costs.totalNights, 'malam')}`
      : `${formatRupiah(costs.perGuest)}/orang · ${countLabel(costs.totalDays, 'hari')} · pulang hari sama`;
  const noteLine =
    costs.totalNights > 0
      ? `Menghitung ${countLabel(costs.rooms, 'kamar')} per malam (maksimal 2 orang per kamar). Ubah angka ke 0 jika tidak diperlukan.`
      : 'Perjalanan pulang di hari yang sama tanpa biaya menginap.';
  const persistNote = storageAvailable
    ? 'Angka perubahan disimpan di peramban ini untuk rute yang sedang dipilih.'
    : 'Tersedia selama kunjungan ini.';

  const renderRow = (item) => `<div class="cost-row" data-cost-row="${esc(item.key)}">
      <div class="cost-label">
        <span class="cost-name">${esc(item.label)}</span>
        <span class="cost-detail" data-cost-detail>${esc(item.meta)}</span>
      </div>
      <div class="cost-rate-wrap">
        <span aria-hidden="true">Rp</span>
        <input class="cost-input" type="number" inputmode="numeric" min="${SITE.priceMin}" max="${SITE.priceMax}" step="5000" value="${item.rate}" aria-label="${esc(item.label)} dalam Rupiah" data-rate-key="${esc(item.key)}">
      </div>
      <span class="cost-line-total" data-cost-line-total>${formatRupiah(item.total)}</span>
    </div>`;

  const roomsSection =
    costs.roomLines.length > 0
      ? `<div class="cost-group">
          <h2 class="cost-group-heading">Penginapan</h2>
          ${costs.roomLines.map(renderRow).join('')}
          <div class="cost-subtotal">
            <span>Subtotal</span>
            <strong data-sub-rooms>${formatRupiah(costs.roomsSubtotal)}</strong>
          </div>
        </div>`
      : '';

  container.innerHTML = `<form class="manifest receipt" data-costs-form novalidate>
      <div class="receipt-top">
        <label class="guests-control">
          <span>Jumlah orang (bawaan: 4 keluarga)</span>
          <input class="guests-input" type="number" inputmode="numeric" min="${SITE.guestsMin}" max="${SITE.guestsMax}" step="1" value="${costs.guests}" aria-label="Jumlah orang" data-guests-input>
        </label>
        <a class="btn under" href="rencana-kami.html">Ubah rute &amp; malam</a>
      </div>

      <div class="receipt-summary">
        <p class="receipt-route">${esc(names)}</p>
        <p class="receipt-total" data-cost-grand>${formatRupiah(costs.grandTotal)}</p>
        <p class="receipt-meta" data-cost-meta>${esc(metaLine)}</p>
      </div>

      <p class="fine receipt-note" data-cost-note>${esc(noteLine)}</p>

      <div class="cost-group">
        <h2 class="cost-group-heading">Transportasi</h2>
        ${costs.legs.map(renderRow).join('')}
        <div class="cost-subtotal">
          <span>Subtotal</span>
          <strong data-sub-boat>${formatRupiah(costs.boatSubtotal)}</strong>
        </div>
      </div>

      ${roomsSection}

      <div class="cost-group">
        <h2 class="cost-group-heading">Makan &amp; aktivitas</h2>
        ${renderRow(costs.mealsLine)}
        ${costs.visitLines.map(renderRow).join('')}
        ${renderRow(costs.otherLine)}
        <div class="cost-subtotal">
          <span>Subtotal</span>
          <strong data-sub-extras>${formatRupiah(costs.extrasSubtotal)}</strong>
        </div>
      </div>

      <div class="cost-grand-total">
        <span>Total perkiraan</span>
        <span data-cost-grand-row>${formatRupiah(costs.grandTotal)}</span>
      </div>

      <p class="fine" style="margin-top: 24px; text-align: center;">${esc(persistNote)}</p>

      <div class="manifest-actions">
        <button type="button" class="btn btn-primary under" data-download-costs>Unduh estimasi</button>
        <button type="button" class="btn under" data-reset-rates>Kembalikan angka awal</button>
        <a class="btn under" href="daftar-bawaan.html">Daftar bawaan</a>
      </div>
    </form>`;
}

function syncNewsletterBox() {
  const box = document.querySelector('[data-newsletter-box]');
  if (!box) return;
  const saved = stateTools.newsletterEmail;
  if (saved) {
    box.innerHTML = `<div class="airmail-saved">
        <h3 class="airmail-saved-title">Terima kasih sudah mengikuti!</h3>
        <p class="airmail-saved-addr">${esc(saved)}</p>
        <p class="fine">Alamat email Anda telah dikirim aman ke daftar pengikut admin Jejak Empat Langkah. Jangan lupa juga mengikuti YouTube dan Instagram kami.</p>
        <div class="airmail-saved-actions">
          <button type="button" class="btn under" data-newsletter-remove>Ganti alamat email</button>
        </div>
      </div>`;
  } else {
    box.innerHTML = `<form class="airmail-form" data-newsletter-form novalidate>
        <label class="airmail-label" for="newsletter-email">Alamat email</label>
        <div class="airmail-row">
          <input class="airmail-input" id="newsletter-email" name="email" type="email" autocomplete="email" maxlength="254" placeholder="nama@contoh.com" required>
          <button type="submit" class="btn btn-primary under">Ikuti</button>
        </div>
        <p class="airmail-error" data-newsletter-error role="alert" hidden></p>
        <p class="fine">Email Anda dikirim aman ke daftar pengikut admin Jejak Empat Langkah untuk kabar catatan baru.</p>
      </form>`;
  }
}

function updateDocumentMetaForLetter(letter) {
  const fullTitle = `${letter.pageTitle} — ${SITE.name}`;
  document.title = fullTitle;
  const setMeta = (selector, attr, val) => {
    const el = document.querySelector(selector);
    if (el) el.setAttribute(attr, val);
  };
  setMeta('meta[name="description"]', 'content', letter.description);
  setMeta('meta[property="og:title"]', 'content', fullTitle);
  setMeta('meta[property="og:description"]', 'content', letter.description);
  setMeta('meta[name="twitter:title"]', 'content', fullTitle);
  setMeta('meta[name="twitter:description"]', 'content', letter.description);

  const siteBase = document.documentElement.getAttribute('data-site-base') || '';
  const imgUrl = siteBase ? new URL(letter.detailImage, siteBase).toString() : letter.detailImage;
  setMeta('meta[property="og:image"]', 'content', imgUrl);
  setMeta('meta[name="twitter:image"]', 'content', imgUrl);

  if (siteBase) {
    const pageUrl = `${siteBase}${letter.file}`;
    setMeta('link[rel="canonical"]', 'href', pageUrl);
    setMeta('meta[property="og:url"]', 'content', pageUrl);
  }
}

function selectLetter(id, { animate = true, updateHistory = true } = {}) {
  const rack = document.querySelector('[data-letter-rack]');
  if (!rack) return;
  const letter = LETTER_BY_ID[id] || LETTERS[0];
  const standalone = rack.getAttribute('data-standalone') === 'true';
  rack.setAttribute('data-active-letter', letter.id);

  rack.querySelectorAll('[data-letter-btn]').forEach((btn) => {
    const isOpen = btn.getAttribute('data-letter-btn') === letter.id;
    btn.classList.toggle('is-open', isOpen);
    btn.setAttribute('aria-pressed', isOpen ? 'true' : 'false');
  });

  const heading = rack.querySelector('[data-letter-heading]');
  const place = rack.querySelector('[data-letter-place]');
  const img = rack.querySelector('[data-letter-img]');
  const body = rack.querySelector('[data-letter-body]');
  const visit = rack.querySelector('[data-letter-visit]');
  const paper = rack.querySelector('[data-letter-paper]');

  if (heading) heading.textContent = letter.heading;
  if (place) place.textContent = letter.placeDate;
  if (img) {
    img.src = letter.detailImage;
    img.alt = letter.detailAlt;
    img.classList.toggle('img-crop-edge', letter.id === 'yogyakarta' || letter.id === 'bandung');
  }
  if (body) {
    body.innerHTML = `<p class="paper-salutation">${esc(letter.salutation)}</p>
      ${letter.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('')}
      <p class="signature">${esc(letter.signature)}</p>
      <p class="paper-role">${esc(letter.role)}</p>`;
  }
  if (visit) {
    visit.setAttribute('href', letter.islandFile);
    visit.textContent = letter.visitLabel;
  }

  if (animate && paper && !prefersReducedMotion()) {
    paper.classList.remove('is-fresh');
    void paper.offsetWidth;
    paper.classList.add('is-fresh');
  }

  if (standalone && updateHistory) {
    const targetUrl = new URL(letter.file, window.location.href);
    window.history.replaceState({ file: letter.file }, '', targetUrl.href);
    currentRenderedUrl = new URL(targetUrl.href);
    document.body.setAttribute('data-page', letter.file);
    updateDocumentMetaForLetter(letter);
  }
}

function selectSeason(seasonId, { animate = true, announceChange = false } = {}) {
  const desk = document.querySelector('[data-season-desk]');
  if (!desk) return;
  const season = SEASON_BY_ID[seasonId] || SEASONS[0];
  activeSeasonId = season.id;

  desk.querySelectorAll('[data-season-btn]').forEach((btn) => {
    const isSelected = btn.getAttribute('data-season-btn') === season.id;
    btn.classList.toggle('is-selected', isSelected);
    btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
  });

  const islA = ISLAND_BY_ID[season.islands[0]];
  const islB = ISLAND_BY_ID[season.islands[1]];
  const cardA = desk.querySelector('[data-season-card-a]');
  const cardB = desk.querySelector('[data-season-card-b]');
  const title = desk.querySelector('[data-season-title]');
  const body = desk.querySelector('[data-season-body]');
  const addBtn = desk.querySelector('[data-season-add]');
  const panel = desk.querySelector('[data-season-panel]');

  if (cardA) {
    cardA.setAttribute('href', islA.file);
    const imgA = cardA.querySelector('img');
    imgA.src = islA.image;
    imgA.alt = islA.imageAlt;
    imgA.classList.toggle('img-crop-edge', islA.id === 'yogyakarta');
    cardA.querySelector('.season-card-name').textContent = islA.name;
  }
  if (cardB) {
    cardB.setAttribute('href', islB.file);
    const imgB = cardB.querySelector('img');
    imgB.src = islB.image;
    imgB.alt = islB.imageAlt;
    imgB.classList.toggle('img-crop-edge', islB.id === 'yogyakarta');
    cardB.querySelector('.season-card-name').textContent = islB.name;
  }
  const linkA = desk.querySelector('[data-season-link-a]');
  const linkB = desk.querySelector('[data-season-link-b]');
  if (title) title.textContent = season.title;
  if (body) body.textContent = season.body;
  if (linkA) {
    linkA.setAttribute('href', islA.file);
    linkA.textContent = `Baca kisah ${islA.name}`;
  }
  if (linkB) {
    linkB.setAttribute('href', islB.file);
    linkB.textContent = `Baca kisah ${islB.name}`;
  }

  if (animate && panel && !prefersReducedMotion()) {
    panel.classList.remove('is-changing');
    void panel.offsetWidth;
    panel.classList.add('is-changing');
  }
  if (announceChange) {
    announce(`${season.label}: ${islA.name} dan ${islB.name}`);
  }
}

function syncAllUI(opts = {}) {
  syncGlobalBadgesAndToggles();
  syncAtlas({ animateCard: false, traceLine: Boolean(opts.traceLine) });
  syncNewsletterBox();
}

// ---------- Reveal Observer & Cover Loader ----------

let revealObserver = null;

function initReveals() {
  if (revealObserver) revealObserver.disconnect();
  const sections = Array.from(document.querySelectorAll('.reveal-section'));
  if (sections.length === 0 || prefersReducedMotion() || !('IntersectionObserver' in window)) {
    sections.forEach((el) => {
      el.classList.remove('is-pending');
      el.classList.add('is-revealed');
    });
    return;
  }

  document.documentElement.classList.add('js-ready');
  revealObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.remove('is-pending');
          entry.target.classList.add('is-revealed');
          revealObserver.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.06, rootMargin: '0px 0px -40px 0px' }
  );

  for (const el of sections) {
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.92) {
      el.classList.remove('is-pending');
      el.classList.add('is-revealed');
    } else {
      el.classList.add('is-pending');
      revealObserver.observe(el);
    }
  }
}

function initCoverLoader() {
  const loader = document.querySelector('[data-cover-loader]');
  if (!loader) return;
  if (!document.documentElement.classList.contains('has-loader')) {
    loader.remove();
    return;
  }

  try {
    window.sessionStorage.setItem('jejak-loader-seen', '1');
  } catch {
    // ignore
  }

  let finished = false;
  const dismiss = (fadeMs = 720) => {
    if (finished) return;
    finished = true;
    loader.style.transitionDuration = `${fadeMs}ms`;
    loader.classList.add('is-leaving');
    setTimeout(() => {
      loader.remove();
      document.documentElement.classList.remove('has-loader');
    }, Math.min(fadeMs, 750));
  };

  const onInteract = () => dismiss(260);
  window.addEventListener('pointerdown', onInteract, { once: true });
  window.addEventListener('keydown', onInteract, { once: true });

  const startReadyDismiss = () => setTimeout(() => dismiss(720), 360);
  if (document.readyState === 'complete') {
    startReadyDismiss();
  } else {
    window.addEventListener('load', startReadyDismiss, { once: true });
  }

  setTimeout(() => dismiss(500), 1000);
  setTimeout(() => {
    if (loader.isConnected) loader.remove();
    document.documentElement.classList.remove('has-loader');
  }, 1600);
}

// ---------- History-Enhanced Same-Tab Navigation ----------

let navInFlight = false;
let pendingPopstateUrl = null;

function updateHeaderNavActive(file, navKey) {
  document.querySelectorAll('.site-header a').forEach((a) => {
    a.classList.remove('is-current');
    a.removeAttribute('aria-current');
  });
  const logo = document.querySelector('.site-header .logo');
  if (file === 'index.html' && logo) {
    logo.setAttribute('aria-current', 'page');
  }
  const map = {
    home: 'index.html',
    letters: 'catatan-ujung-kulon.html',
    atlas: 'peta-perjalanan.html',
    tips: 'tips-keluarga.html',
    gallery: 'rencana-kami.html',
  };
  const hrefTarget = map[navKey];
  if (hrefTarget) {
    const activeLink = document.querySelector(`.site-header .site-nav a[href="${hrefTarget}"]`);
    if (activeLink) {
      activeLink.classList.add('is-current');
      activeLink.setAttribute('aria-current', 'page');
    }
  }
}

let currentRenderedUrl = new URL(window.location.href);

async function navigateTo(url, { push = true } = {}) {
  if (navInFlight) {
    if (!push) pendingPopstateUrl = url;
    return;
  }
  const targetUrl = new URL(url, window.location.href);

  if (targetUrl.pathname === currentRenderedUrl.pathname && !targetUrl.hash) {
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    return;
  }

  navInFlight = true;
  const main = document.getElementById('main');
  if (
    targetUrl.pathname.endsWith('/admin.html') ||
    targetUrl.pathname.endsWith('/destinasi.html') ||
    document.body.getAttribute('data-page') === 'admin.html' ||
    document.body.getAttribute('data-page') === 'destinasi.html'
  ) {
    window.location.href = targetUrl.href;
    return;
  }

  try {
    const res = await fetch(targetUrl.href, { credentials: 'same-origin' });
    if (!res.ok) {
      window.location.href = targetUrl.href;
      return;
    }
    const htmlText = await res.text();
    const doc = new DOMParser().parseFromString(htmlText, 'text/html');
    const nextMain = doc.getElementById('main');
    if (!nextMain || !main) {
      window.location.href = targetUrl.href;
      return;
    }

    if (!prefersReducedMotion()) {
      main.classList.remove('is-entering');
      main.classList.add('is-fading-out');
      await new Promise((r) => setTimeout(r, 360));
    }

    main.innerHTML = nextMain.innerHTML;
    currentRenderedUrl = new URL(targetUrl.href);
    document.title = doc.title;

    const copyMeta = (sel, attr) => {
      const next = doc.querySelector(sel);
      const curr = document.querySelector(sel);
      if (next && curr) {
        curr.setAttribute(attr, next.getAttribute(attr) || '');
      } else if (next && !curr) {
        document.head.appendChild(next.cloneNode(true));
      } else if (!next && curr) {
        curr.remove();
      }
    };
    copyMeta('meta[name="description"]', 'content');
    copyMeta('meta[name="robots"]', 'content');
    copyMeta('link[rel="canonical"]', 'href');
    copyMeta('meta[property="og:type"]', 'content');
    copyMeta('meta[property="og:title"]', 'content');
    copyMeta('meta[property="og:description"]', 'content');
    copyMeta('meta[property="og:image"]', 'content');
    copyMeta('meta[property="og:url"]', 'content');
    copyMeta('meta[name="twitter:title"]', 'content');
    copyMeta('meta[name="twitter:description"]', 'content');
    copyMeta('meta[name="twitter:image"]', 'content');

    const nextPage = doc.body.getAttribute('data-page') || '';
    const nextNav = doc.body.getAttribute('data-nav') || '';
    document.body.setAttribute('data-page', nextPage);
    document.body.setAttribute('data-nav', nextNav);
    updateHeaderNavActive(nextPage, nextNav);

    if (push) {
      window.history.pushState({ file: nextPage }, '', targetUrl.href);
    }

    window.scrollTo({ top: 0, behavior: 'auto' });
    main.classList.remove('is-fading-out');
    if (!prefersReducedMotion()) {
      main.classList.add('is-entering');
      setTimeout(() => main.classList.remove('is-entering'), 540);
    }

    hydrateCurrentPage();
    window.dispatchEvent(new CustomEvent('jejak:navigated'));
    main.focus({ preventScroll: true });
  } catch {
    window.location.href = targetUrl.href;
  } finally {
    navInFlight = false;
    if (pendingPopstateUrl) {
      const nextUrl = pendingPopstateUrl;
      pendingPopstateUrl = null;
      navigateTo(nextUrl, { push: false });
    }
  }
}

// ---------- Event Delegation ----------

function handleDocumentClick(e) {
  const scrollBtn = e.target.closest('[data-scroll-atlas]');
  if (scrollBtn) {
    const atlas = document.getElementById('atlas');
    if (atlas) {
      atlas.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    }
    return;
  }

  const pin = e.target.closest('[data-pin]');
  if (pin) {
    const id = pin.getAttribute('data-pin');
    if (id && ISLAND_BY_ID[id]) {
      selectedIslandId = id;
      document.querySelectorAll('[data-dynamic-pin]').forEach((dp) => {
        dp.classList.remove('is-selected');
        dp.setAttribute('aria-pressed', 'false');
      });
      syncAtlas({ animateCard: true, traceLine: false });
      announce(`${ISLAND_BY_ID[id].name} dipilih di peta`, 1800);
    }
    return;
  }

  const toggleBtn = e.target.closest('[data-toggle-island]');
  if (toggleBtn) {
    const id = toggleBtn.getAttribute('data-toggle-island');
    const prevWasAtlas = Boolean(toggleBtn.closest('[data-atlas]'));
    toggleIsland(id);
    if (prevWasAtlas) {
      syncAtlas({ animateCard: false, traceLine: true });
    }
    return;
  }

  const letterBtn = e.target.closest('[data-letter-btn]');
  if (letterBtn) {
    const id = letterBtn.getAttribute('data-letter-btn');
    if (id && LETTER_BY_ID[id]) {
      selectLetter(id, { animate: true, updateHistory: true });
    }
    return;
  }

  const seasonBtn = e.target.closest('[data-season-btn]');
  if (seasonBtn) {
    const id = seasonBtn.getAttribute('data-season-btn');
    if (id && SEASON_BY_ID[id]) {
      selectSeason(id, { animate: true, announceChange: true });
    }
    return;
  }

  const sampleBtn = e.target.closest('[data-sample-trip]');
  if (sampleBtn) {
    const ids = (sampleBtn.getAttribute('data-sample-trip') || '').split(',').filter(Boolean);
    setSampleRoute(ids);
    return;
  }

  const presetBtn = e.target.closest('[data-add-preset]');
  if (presetBtn) {
    const ids = (presetBtn.getAttribute('data-add-preset') || '').split(',').filter(Boolean);
    appendMissingIslands(ids);
    navigateTo('rencana-kami.html');
    return;
  }

  const stopBtn = e.target.closest('[data-stop-action]');
  if (stopBtn) {
    const action = stopBtn.getAttribute('data-stop-action');
    const id = stopBtn.getAttribute('data-stop-id');
    const idx = stateRoute.stops.findIndex((s) => s.id === id);
    if (idx < 0) return;
    const isl = ISLAND_BY_ID[id];
    let restoreSelector = `[data-stop-action="${action}"][data-stop-id="${id}"]`;

    if (action === 'dec' && stateRoute.stops[idx].days > SITE.daysMin) {
      stateRoute.stops[idx].days -= 1;
      if (stateRoute.stops[idx].days <= SITE.daysMin) {
        restoreSelector = `[data-stop-action="inc"][data-stop-id="${id}"]`;
      }
      announce(`${isl.name} diatur ${countLabel(stateRoute.stops[idx].days, 'hari')}`);
    } else if (action === 'inc' && stateRoute.stops[idx].days < SITE.daysMax) {
      stateRoute.stops[idx].days += 1;
      if (stateRoute.stops[idx].days >= SITE.daysMax) {
        restoreSelector = `[data-stop-action="dec"][data-stop-id="${id}"]`;
      }
      announce(`${isl.name} diatur ${countLabel(stateRoute.stops[idx].days, 'hari')}`);
    } else if (action === 'up' && idx > 0) {
      const [moved] = stateRoute.stops.splice(idx, 1);
      stateRoute.stops.splice(idx - 1, 0, moved);
      if (idx - 1 === 0) {
        restoreSelector = `[data-stop-action="down"][data-stop-id="${id}"]`;
      }
      announce(`${isl.name} digeser lebih awal`);
    } else if (action === 'down' && idx < stateRoute.stops.length - 1) {
      const [moved] = stateRoute.stops.splice(idx, 1);
      stateRoute.stops.splice(idx + 1, 0, moved);
      if (idx + 1 === stateRoute.stops.length - 1) {
        restoreSelector = `[data-stop-action="up"][data-stop-id="${id}"]`;
      }
      announce(`${isl.name} digeser lebih akhir`);
    } else if (action === 'remove') {
      stateRoute.stops.splice(idx, 1);
      restoreSelector = null;
      const d = totalRouteDays(stateRoute);
      announce(`${isl.name} dihapus · ${countLabel(d, 'hari')}`);
    }

    stateRoute = saveRoute(stateRoute);
    syncAllUI({ restoreFocusSelector: restoreSelector });
    return;
  }

  const delCustom = e.target.closest('[data-pack-delete]');
  if (delCustom) {
    const itemId = delCustom.getAttribute('data-pack-delete');
    const rec = getTripRecord(stateTools, stateRoute);
    rec.customItems = rec.customItems.filter((c) => c.id !== itemId);
    delete rec.checked[itemId];
    stateTools = saveTools(stateTools);
    renderPackingPage();
    announce('Barang dihapus dari daftar');
    return;
  }

  if (e.target.closest('[data-uncheck-all]')) {
    const rec = getTripRecord(stateTools, stateRoute);
    rec.checked = {};
    stateTools = saveTools(stateTools);
    renderPackingPage();
    announce('Semua centang dihapus');
    return;
  }

  if (e.target.closest('[data-download-guide]')) {
    downloadTextFile('jejak-empat-langkah-panduan.txt', buildFieldGuideDownloadText());
    announce('Panduan perjalanan diunduh');
    return;
  }

  if (e.target.closest('[data-download-packing]')) {
    downloadTextFile('jejak-empat-langkah-bawaan.txt', buildPackingDownloadText());
    announce('Daftar bawaan diunduh');
    return;
  }

  if (e.target.closest('[data-download-costs]')) {
    downloadTextFile('jejak-empat-langkah-biaya.txt', buildCostsDownloadText());
    announce('Estimasi biaya diunduh');
    return;
  }

  if (e.target.closest('[data-reset-rates]')) {
    const rec = getTripRecord(stateTools, stateRoute);
    rec.rates = {};
    rec.guests = SITE.guestsDefault;
    stateTools = saveTools(stateTools);
    renderCostsPage();
    announce('Angka awal dikembalikan');
    return;
  }

  if (e.target.closest('[data-newsletter-remove]')) {
    stateTools.newsletterEmail = '';
    stateTools = saveTools(stateTools);
    syncNewsletterBox();
    const input = document.getElementById('newsletter-email');
    if (input) input.focus();
    announce('Silakan masukkan alamat email lain');
    return;
  }

  const link = e.target.closest('a[href]');
  if (!link) return;
  if (
    e.defaultPrevented ||
    e.button !== 0 ||
    e.metaKey ||
    e.ctrlKey ||
    e.shiftKey ||
    e.altKey ||
    link.target ||
    link.hasAttribute('download')
  ) {
    return;
  }
  const href = link.getAttribute('href');
  if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) {
    return;
  }
  const resolved = new URL(href, window.location.href);
  if (resolved.origin !== window.location.origin) return;
  if (!resolved.pathname.endsWith('.html') && !resolved.pathname.endsWith('/')) return;
  if (
    link.hasAttribute('data-full-nav') ||
    resolved.pathname.endsWith('/admin.html') ||
    resolved.pathname.endsWith('/destinasi.html') ||
    document.body.getAttribute('data-page') === 'admin.html' ||
    document.body.getAttribute('data-page') === 'destinasi.html'
  ) {
    return;
  }

  e.preventDefault();
  navigateTo(resolved.href, { push: true });
}

function handleDocumentChange(e) {
  const dateInput = e.target.closest('[data-start-date]');
  if (dateInput) {
    const val = dateInput.value.trim();
    if (val === '') {
      stateRoute.startDate = '';
    } else if (parseIsoDate(val)) {
      stateRoute.startDate = val;
    } else {
      dateInput.value = stateRoute.startDate;
      return;
    }
    stateRoute = saveRoute(stateRoute);
    syncAllUI();
    return;
  }

  const packCheck = e.target.closest('[data-pack-check]');
  if (packCheck) {
    const key = packCheck.getAttribute('data-pack-check');
    const rec = getTripRecord(stateTools, stateRoute);
    rec.checked[key] = packCheck.checked;
    stateTools = saveTools(stateTools);
    const li = packCheck.closest('.pack-item');
    if (li) li.classList.toggle('is-checked', packCheck.checked);
    const allChecks = document.querySelectorAll('[data-pack-check]');
    const checkedNow = Array.from(allChecks).filter((c) => c.checked).length;
    const countEl = document.querySelector('[data-pack-count]');
    if (countEl) countEl.textContent = `${checkedNow} dari ${allChecks.length} siap`;
    return;
  }
}

function handleDocumentInput(e) {
  const guestsInput = e.target.closest('[data-guests-input]');
  if (guestsInput) {
    const raw = guestsInput.value.trim();
    if (raw === '') return;
    const n = Number(raw);
    if (!Number.isInteger(n) || n < SITE.guestsMin || n > SITE.guestsMax) return;
    const rec = getTripRecord(stateTools, stateRoute);
    rec.guests = n;
    stateTools = saveTools(stateTools);
    updateCostDisplayInPlace();
    return;
  }

  const rateInput = e.target.closest('[data-rate-key]');
  if (rateInput) {
    const raw = rateInput.value.trim();
    if (raw === '') return;
    const n = Number(raw);
    if (!Number.isInteger(n) || n < SITE.priceMin || n > SITE.priceMax) return;
    const key = rateInput.getAttribute('data-rate-key');
    const rec = getTripRecord(stateTools, stateRoute);
    rec.rates[key] = n;
    stateTools = saveTools(stateTools);
    updateCostDisplayInPlace();
    return;
  }
}

function handleDocumentSubmit(e) {
  const packForm = e.target.closest('[data-pack-form]');
  if (packForm) {
    e.preventDefault();
    const input = packForm.querySelector('[data-pack-input]');
    if (!input) return;
    const text = input.value.trim().slice(0, 72);
    if (!text) {
      input.focus();
      return;
    }
    const rec = getTripRecord(stateTools, stateRoute);
    const id = `custom:${Date.now()}:${Math.random().toString(36).slice(2, 6)}`;
    rec.customItems.push({ id, text });
    stateTools = saveTools(stateTools);
    renderPackingPage();
    const nextInput = document.querySelector('[data-pack-input]');
    if (nextInput) nextInput.focus();
    announce(`${text} ditambahkan ke daftar`);
    return;
  }

  const newsForm = e.target.closest('[data-newsletter-form]');
  if (newsForm) {
    e.preventDefault();
    const input = newsForm.querySelector('#newsletter-email');
    const errEl = newsForm.querySelector('[data-newsletter-error]');
    const submitBtn = newsForm.querySelector('button[type="submit"]');
    if (!input) return;
    const email = input.value.trim().toLowerCase();
    const valid = email.length >= 5 && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    if (!valid) {
      if (errEl) {
        errEl.textContent = 'Masukkan alamat email yang benar, misalnya nama@contoh.com.';
        errEl.hidden = false;
      }
      input.setAttribute('aria-invalid', 'true');
      input.focus();
      return;
    }
    if (errEl) {
      errEl.textContent = '';
      errEl.hidden = true;
    }
    input.removeAttribute('aria-invalid');
    const prevLabel = submitBtn ? submitBtn.textContent : 'Ikuti';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Menyimpan...';
    }
    const source = document.body.dataset.page || 'index.html';
    const alreadySaved = (stateTools.newsletterEmail || '').trim().toLowerCase() === email;
    (async () => {
      try {
        if (!alreadySaved) {
          const { subscribeFollowerEmail } = await import('./firebase.js');
          await subscribeFollowerEmail(email, source);
        }
        stateTools.newsletterEmail = email;
        stateTools = saveTools(stateTools);
        syncNewsletterBox();
        announce('Terima kasih, alamat email Anda sudah tercatat');
      } catch (err) {
        console.error('Subscriber save failed:', err);
        if (errEl) {
          errEl.textContent = 'Maaf, email belum berhasil disimpan. Periksa koneksi internet Anda lalu coba lagi.';
          errEl.hidden = false;
        }
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = prevLabel;
        }
        announce('Gagal menyimpan alamat email');
      }
    })();
    return;
  }

  if (e.target.closest('[data-costs-form]')) {
    e.preventDefault();
  }
}

// ---------- Page Hydration ----------

function hydrateCurrentPage() {
  syncAllUI({ traceLine: false });
  if (document.querySelector('[data-season-desk]')) {
    selectSeason(activeSeasonId, { animate: false, announceChange: false });
  }
  initReveals();
}

// ---------- Boot ----------

document.addEventListener('click', handleDocumentClick);
document.addEventListener('change', handleDocumentChange);
document.addEventListener('input', handleDocumentInput);
document.addEventListener('submit', handleDocumentSubmit);

window.addEventListener('popstate', () => {
  navigateTo(window.location.href, { push: false });
});

function syncStickyHeader() {
  const header = document.querySelector('.site-header');
  if (!header) return;
  header.classList.toggle('is-scrolled', window.scrollY > 12);
}

initCoverLoader();
hydrateCurrentPage();
syncStickyHeader();
window.addEventListener('scroll', syncStickyHeader, { passive: true });
