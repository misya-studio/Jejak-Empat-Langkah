import { ISLANDS, ISLAND_BY_ID } from '../data/islands.js';
import { LETTERS, LETTER_BY_ID } from '../data/letters.js';
import { getSailing, formatMinutes, formatRupiah, MAINLAND } from '../data/sailings.js';
import { SITE } from '../data/theme.js';
import {
  renderCompassRose,
  renderEnvelopeSvg,
  renderLetterTin,
  renderTicketIcon,
} from '../data/artwork.js';
import { escapeHtml } from './layout.js';

const CONTOUR_SCALES = [1.26, 1.13, 1.04, 1, 0.91, 0.82, 0.72, 0.61, 0.52, 0.4, 0.28, 0.14];

function renderChartSvg() {
  const gridLines = [];
  for (let x = 100; x < 800; x += 100) {
    gridLines.push(`<line x1="${x}" y1="0" x2="${x}" y2="580"/>`);
  }
  for (let y = 100; y < 580; y += 100) {
    gridLines.push(`<line x1="0" y1="${y}" x2="800" y2="${y}"/>`);
  }

  const crosses = [];
  for (let x = 100; x < 800; x += 100) {
    for (let y = 100; y < 580; y += 100) {
      crosses.push(
        `<path d="M${x - 7} ${y}H${x + 7}M${x} ${y - 7}V${y + 7}"/>`
      );
    }
  }

  const islandGroups = ISLANDS.map((isl) => {
    const cx = +(isl.anchor[0] * 8).toFixed(2);
    const cy = +(isl.anchor[1] * 5.8).toFixed(2);
    const rings = CONTOUR_SCALES.map((s) => {
      if (s === 1) {
        return `<path d="${isl.contour}" fill="#a9c3cc" stroke="#133961" stroke-width="1.8" stroke-opacity="0.95" vector-effect="non-scaling-stroke"/>`;
      }
      const opacity = s > 1 ? '0.22' : '0.37';
      return `<path d="${isl.contour}" transform="scale(${s})" fill="none" stroke="#133961" stroke-width="1" stroke-opacity="${opacity}" vector-effect="non-scaling-stroke"/>`;
    }).join('');
    return `<g class="chart-island" data-chart-island="${isl.id}" transform="translate(${cx} ${cy}) rotate(${isl.rotation}) scale(0.79)">${rings}</g>`;
  }).join('\n          ');

  return `<svg class="chart-svg" viewBox="0 0 800 580" role="img" aria-label="Peta ilustrasi delapan tempat singgah Jejak Empat Langkah">
        <g class="chart-grid" stroke="#133961" stroke-width="1" stroke-opacity="0.18">
          ${gridLines.join('')}
        </g>
        <g class="chart-crosses" stroke="#133961" stroke-width="1" stroke-opacity="0.22" fill="none">
          ${crosses.join('')}
        </g>
        <g class="chart-islands">
          ${islandGroups}
        </g>
        <polyline class="route-line" data-route-line fill="none" stroke="#a33221" stroke-width="2.4" stroke-dasharray="6 5" stroke-linecap="round" stroke-linejoin="round" points=""/>
      </svg>`;
}

export function renderFamilyStrip() {
  const members = SITE.family
    .map(
      (m, idx) => `<article class="family-card">
        <p class="family-num">0${idx + 1}</p>
        <h3 class="family-name">${escapeHtml(m.name)}</h3>
        <p class="family-role">${escapeHtml(m.role)}</p>
        <p class="family-note">${escapeHtml(m.note)}</p>
      </article>`
    )
    .join('\n      ');

  return `<section class="family-strip" aria-label="Anggota keluarga Jejak Empat Langkah">
    <div class="family-grid">
      ${members}
    </div>
  </section>`;
}

export function renderSocialChannels({ compact = false } = {}) {
  const { youtube, instagram } = SITE.socials;
  return `<section class="channels${compact ? ' channels-compact' : ''}" id="kanal">
    <div class="channels-head">
      <h2 class="channels-heading">Tonton &amp; ikuti kami</h2>
      <p class="channels-lead">Selain tulisan di sini, kisah perjalanan Ayah, Bunda, Zain, dan Maryam juga kami bagikan rutin lewat video dan foto di dua kanal bernama sama: <strong>Jejak Empat Langkah</strong>.</p>
    </div>
    <div class="channels-grid">
      <article class="channel-card channel-yt">
        <div class="channel-visual">
          <img src="images/cover_jejak_1798387858423.jpg" alt="Cuplikan sampul video YouTube Jejak Empat Langkah bersama keluarga di atas bukit laut" width="1344" height="756" loading="lazy" referrerpolicy="no-referrer">
          <span class="channel-play" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>
          </span>
        </div>
        <div class="channel-body">
          <p class="channel-kicker">Channel YouTube · <span data-social-yt-handle>${escapeHtml(youtube.handle)}</span></p>
          <h3 class="channel-title">${escapeHtml(youtube.name)}</h3>
          <p class="channel-desc">${escapeHtml(youtube.description)}</p>
          <a class="btn btn-primary" data-social-yt-link href="${escapeHtml(youtube.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(youtube.cta)}</a>
        </div>
      </article>
      <article class="channel-card channel-ig">
        <div class="channel-collage">
          <img src="images/dest_karimunjawa_1798387858358.jpg" alt="Potret pantai pasir putih Karimunjawa untuk Instagram Jejak Empat Langkah" width="800" height="600" loading="lazy" referrerpolicy="no-referrer">
          <img src="images/dest_dieng_1798387859156.jpg" alt="Potret perbukitan berkabut Dieng untuk Instagram Jejak Empat Langkah" width="800" height="600" loading="lazy" referrerpolicy="no-referrer">
          <img src="images/dest_yogyakarta_1798387859148.jpg" class="img-crop-edge" alt="Potret gang teduh Yogyakarta untuk Instagram Jejak Empat Langkah" width="800" height="600" loading="lazy" referrerpolicy="no-referrer">
        </div>
        <div class="channel-body">
          <p class="channel-kicker">Instagram · <span data-social-ig-handle>${escapeHtml(instagram.handle)}</span></p>
          <h3 class="channel-title">${escapeHtml(instagram.name)}</h3>
          <p class="channel-desc">${escapeHtml(instagram.description)}</p>
          <a class="btn" data-social-ig-link href="${escapeHtml(instagram.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(instagram.cta)}</a>
        </div>
      </article>
    </div>
  </section>`;
}

export function renderAtlasSpread({ headingTag = 'h2', standalone = false, hideMast = false } = {}) {
  const initial = ISLAND_BY_ID['ujung-kulon'];
  const leg = getSailing(MAINLAND, initial.id);
  const daysWord = `${initial.defaultDays} hari`;

  const pins = ISLANDS.map((isl) => {
    const isSelected = isl.id === initial.id;
    return `<button type="button" class="chart-pin${isSelected ? ' is-selected' : ''}" data-pin="${isl.id}" aria-pressed="${
      isSelected ? 'true' : 'false'
    }" style="left:${isl.anchor[0]}%;top:${isl.anchor[1]}%">
          <span class="pin-disc" data-pin-disc aria-hidden="true">✧</span>
          <span class="pin-label">${escapeHtml(isl.name)}</span>
        </button>`;
  }).join('\n        ');

  const mastHtml = hideMast
    ? ''
    : `<div class="mast">
      <${headingTag} class="atlas-heading">Peta perjalanan</${headingTag}>
      <p class="mast-lead">Pilih satu titik di peta untuk membuka ringkasan singkat dan membaca cerita kami dari tempat tersebut.</p>
    </div>`;

  return `<section class="atlas${standalone ? ' atlas-standalone' : ''}" id="atlas" data-atlas>
    ${mastHtml}
    <div class="chart-body">
      <div class="sea-chart">
        ${renderCompassRose('chart-compass')}
        ${renderChartSvg()}
        ${pins}
      </div>
      <section class="postcard" aria-label="Destinasi terpilih" data-postcard>
        <div class="postcard-inner" data-postcard-inner>
          <a class="card-print" href="${initial.file}" aria-label="Buka kisah ${escapeHtml(initial.name)}" data-card-photo-link>
            <span class="img-frame">
              <img src="${initial.image}" alt="${escapeHtml(initial.imageAlt)}" class="${initial.id === 'yogyakarta' ? 'img-crop-edge' : ''}" width="508" height="508" loading="lazy" referrerpolicy="no-referrer" data-card-img>
            </span>
            <p class="card-meta" data-card-meta>${escapeHtml(initial.region)} · ${daysWord}</p>
          </a>
          <h3 class="card-title" data-card-title>${escapeHtml(initial.name)}</h3>
          <p class="card-blurb" data-card-blurb>${escapeHtml(initial.postcard)}</p>
          <p class="card-sailing" data-card-sailing>Dari Rumah · ${formatMinutes(leg.minutes)} · ${formatRupiah(leg.fare)}/orang</p>
          <div class="card-actions">
            <a class="btn btn-primary under" href="${initial.file}" data-card-explore>Baca ceritanya</a>
            <a class="btn under" href="${initial.letterFile}" data-card-letter>Catatan keluarga</a>
          </div>
        </div>
      </section>
    </div>
    <div class="legend">
      <p class="legend-text" data-chart-legend>Peta ilustrasi · Klik titik untuk membaca cerita keluarga kami</p>
      <a class="btn under" href="rencana-kami.html">Lihat galeri foto</a>
    </div>
  </section>`;
}

export function renderTicketRegistry() {
  const stubs = ISLANDS.map((isl) => {
    const leg = getSailing(MAINLAND, isl.id);
    return `<a class="stub" href="${isl.file}">
        <span class="stub-icon">${renderTicketIcon(isl.ticketIcon, 'stub-svg')}</span>
        <span class="stub-main">
          <span class="stub-name">${escapeHtml(isl.name)}</span>
          <span class="stub-topic">${escapeHtml(isl.topic)}</span>
        </span>
        <span class="stub-tear" aria-hidden="true"></span>
        <span class="stub-fare">
          <span class="stub-time">${formatMinutes(leg.minutes)}</span>
          <span class="stub-price">${formatRupiah(leg.fare)}</span>
        </span>
      </a>`;
  }).join('\n      ');

  return `<section class="registry">
    <h2 class="registry-heading">Dari rumah kami</h2>
    <p class="registry-lead">Delapan tempat singgah yang pernah kami kunjungi atau kami rangkum untuk liburan keluarga berikutnya.</p>
    <div class="tickets">
      ${stubs}
    </div>
  </section>`;
}

export function renderLetterRack({ activeId = 'ujung-kulon', standalone = false } = {}) {
  const active = LETTER_BY_ID[activeId] || LETTERS[0];

  const envelopes = LETTERS.map((letter) => {
    const isActive = letter.id === active.id;
    return `<button type="button" class="envelope${isActive ? ' is-open' : ''}" data-letter-btn="${letter.id}" data-letter-file="${letter.file}" aria-pressed="${
      isActive ? 'true' : 'false'
    }">
          ${renderEnvelopeSvg()}
          <span class="env-date">${escapeHtml(letter.date)}</span>
        </button>`;
  }).join('\n        ');

  const headingBlock = standalone
    ? ''
    : `<h2 class="papers-heading">Catatan dari<br>perjalanan</h2>`;

  return `<section class="papers${standalone ? ' papers-standalone' : ''}" data-letter-rack data-standalone="${
    standalone ? 'true' : 'false'
  }" data-active-letter="${active.id}">
    ${headingBlock}
    <p class="papers-lead">Buka amplop tanggal di bawah untuk membaca surat pendek dari Ayah, Bunda, Zain, dan Maryam di sepanjang perjalanan kami.</p>
    <div class="envelopes" role="group" aria-label="Catatan perjalanan">
      ${envelopes}
    </div>
    <div class="letter-stage" data-letter-stage>
      <article class="paper" data-letter-paper>
        <div class="paper-head">
          <div class="paper-title-group">
            <h3 class="paper-heading" data-letter-heading>${escapeHtml(active.heading)}</h3>
            <p class="paper-place-date" data-letter-place>${escapeHtml(active.placeDate)}</p>
          </div>
          <img class="paper-detail${active.id === 'yogyakarta' || active.id === 'bandung' ? ' img-crop-edge' : ''}" src="${active.detailImage}" alt="${escapeHtml(active.detailAlt)}" width="508" height="508" loading="lazy" referrerpolicy="no-referrer" data-letter-img>
        </div>
        <div class="paper-body" data-letter-body>
          <p class="paper-salutation">${escapeHtml(active.salutation)}</p>
          ${active.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('\n          ')}
          <p class="signature">${escapeHtml(active.signature)}</p>
          <p class="paper-role">${escapeHtml(active.role)}</p>
        </div>
      </article>
      <div class="letter-cta">
        <a class="btn under" href="${active.islandFile}" data-letter-visit>${escapeHtml(active.visitLabel)}</a>
      </div>
    </div>
  </section>`;
}

export function renderNewsletterSection({ headingTag = 'h2', standalone = false } = {}) {
  const springPreview = standalone
    ? `<article class="sample-mail">
      <h2 class="sample-mail-heading">Edisi pilihan: Rute pantai &amp; kota</h2>
      <p>Untuk Anda yang baru mengenal <strong>Jejak Empat Langkah</strong>, dua destinasi favorit Zain dan Maryam adalah bermain air tenang di Karimunjawa lalu berjalan pagi di gang teduh Yogyakarta. Keduanya ramah anak dan punya banyak sudut tenang untuk bercerita.</p>
      <div class="sample-pair">
        <figure class="sample-shot sample-shot-left">
          <img src="images/dest_karimunjawa_1798387858358.jpg" alt="Pantai pasir putih tenang di Karimunjawa" width="508" height="508" loading="lazy" referrerpolicy="no-referrer">
        </figure>
        <figure class="sample-shot sample-shot-right">
          <img src="images/dest_yogyakarta_1798387859148.jpg" class="img-crop-edge" alt="Gang teduh penuh tanaman hijau di Yogyakarta" width="508" height="508" loading="lazy" referrerpolicy="no-referrer">
        </figure>
      </div>
      <p>Jangan lupa singgah ke channel YouTube dan Instagram <strong>Jejak Empat Langkah</strong> untuk melihat potongan video tawa mereka di dua tempat ini.</p>
      <div class="sample-mail-actions">
        <a class="btn under" href="karimunjawa.html">Baca kisah Karimunjawa</a>
        <a class="btn under" href="yogyakarta.html">Baca kisah Yogyakarta</a>
      </div>
    </article>`
    : `<div class="edition-preview">
      <a class="btn under" href="kabar-baru.html">Lihat kanal &amp; edisi pilihan</a>
    </div>`;

  return `<section class="edition${standalone ? ' edition-standalone' : ''}">
    ${renderLetterTin()}
    <${headingTag} class="edition-heading">Kabar episode baru</${headingTag}>
    <p class="edition-lead">Simpan alamat email Anda untuk pengingat catatan baru, atau langsung ikuti YouTube dan Instagram <strong>Jejak Empat Langkah</strong>.</p>
    <div class="airmail-card" data-newsletter-box>
      <form class="airmail-form" data-newsletter-form novalidate>
        <label class="airmail-label" for="newsletter-email">Alamat email</label>
        <div class="airmail-row">
          <input class="airmail-input" id="newsletter-email" name="email" type="email" autocomplete="email" maxlength="254" placeholder="nama@contoh.com" required>
          <button type="submit" class="btn btn-primary under">Ikuti</button>
        </div>
        <p class="airmail-error" data-newsletter-error role="alert" hidden></p>
        <p class="fine">Email Anda dikirim aman ke daftar pengikut admin Jejak Empat Langkah untuk kabar catatan baru.</p>
      </form>
    </div>
    ${springPreview}
  </section>`;
}

export function renderCompanionNav(activeKey) {
  const items = [
    { key: 'tips', label: 'Tips keluarga', href: 'tips-keluarga.html' },
    { key: 'packing', label: 'Yang kami bawa', href: 'daftar-bawaan.html' },
    { key: 'costs', label: 'Gambaran biaya', href: 'estimasi-biaya.html' },
    { key: 'gallery', label: 'Galeri foto', href: 'rencana-kami.html' },
  ];
  return `<nav class="companion" aria-label="Catatan seputar perjalanan">
      ${items
        .map(
          (item) =>
            `<a class="companion-link${activeKey === item.key ? ' is-active' : ''}" href="${item.href}"${
              activeKey === item.key ? ' aria-current="page"' : ''
            }>${escapeHtml(item.label)}</a>`
        )
        .join('\n      ')}
    </nav>`;
}

export function renderEmptySampleCard() {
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
