import { ISLANDS, ISLAND_BY_ID } from '../data/islands.js';
import { SEASONS } from '../data/seasons.js';
import { SITE } from '../data/theme.js';
import { getSailing, formatMinutes, formatRupiah, MAINLAND } from '../data/sailings.js';
import {
  renderWaveField,
  renderCancellationStamp,
  renderCompassRose,
  renderPostBoat,
  renderTicketIcon,
} from '../data/artwork.js';
import {
  renderLetterRack,
  renderNewsletterSection,
  renderCompanionNav,
  renderEmptySampleCard,
  renderFamilyStrip,
  renderSocialChannels,
} from './components.js';
import { escapeHtml } from './layout.js';

export function renderHomePage() {
  const { youtube, instagram } = SITE.socials;
  const coverStamps = [
    { id: 'ujung-kulon', posClass: 'stamp-1' },
    { id: 'karimunjawa', posClass: 'stamp-2' },
    { id: 'yogyakarta', posClass: 'stamp-3' },
    { id: 'dieng', posClass: 'stamp-4' },
  ]
    .map(({ id, posClass }) => {
      const isl = ISLAND_BY_ID[id];
      return `<a class="ticket ${posClass}" href="${isl.file}" aria-label="Baca kisah ${escapeHtml(isl.name)}">
          <span class="stamp-frame">
            <span class="img-frame">
              <img src="${isl.image}" alt="${escapeHtml(isl.imageAlt)}" class="${id === 'yogyakarta' ? 'img-crop-edge' : ''}" width="508" height="508" decoding="async" referrerpolicy="no-referrer">
            </span>
            <span class="stamp-label">${escapeHtml(isl.name)}</span>
          </span>
        </a>`;
    })
    .join('\n        ');

  return `<section class="cover">
    <h1 class="masthead">Jejak Empat Langkah</h1>
    <div class="cover-stage">
      ${renderWaveField('water cover-water')}
      <div class="voyage">
        <figure class="cover-mount">
          <img class="cover-photo" src="images/cover_jejak_1798387858423.jpg" alt="Ayah, Bunda, Zain, dan Maryam berdiri bersama memandang hamparan pulau dan laut pagi" width="1344" height="756" decoding="sync" fetchpriority="high" referrerpolicy="no-referrer">
          <figcaption class="cover-caption" data-site-cover-caption>Ayah, Bunda, Zain &amp; Maryam</figcaption>
        </figure>
        ${coverStamps}
        ${renderCancellationStamp()}
      </div>
    </div>
    <div class="opening-line">
      ${renderCompassRose('opening-compass')}
      <p class="opening-copy" data-site-opening-copy>Catatan perjalanan saya, istri saya, Zain, dan Maryam — juga hadir di YouTube &amp; Instagram “Jejak Empat Langkah”.</p>
      <div class="opening-actions">
        <button type="button" class="btn btn-primary under" data-scroll-atlas>Jelajahi peta</button>
        <a class="opening-social-link" data-social-yt-link href="${escapeHtml(youtube.url)}" target="_blank" rel="noopener noreferrer">YouTube</a>
        <span class="opening-sep" aria-hidden="true">·</span>
        <a class="opening-social-link" data-social-ig-link href="${escapeHtml(instagram.url)}" target="_blank" rel="noopener noreferrer">Instagram</a>
      </div>
    </div>
  </section>

  <article class="preface reveal-section">
    ${renderPostBoat('outbound')}
    <h2 class="preface-heading">Empat langkah,<br>satu cerita</h2>
    <p class="opening">Setiap tempat yang kami datangi selalu terasa berbeda saat dilihat dari tinggi badan Zain dan Maryam.</p>
    <div class="folio">
      <p class="folio-left">Situs ini lahir sebagai buku kenangan terbuka dari perjalanan keluarga kecil kami: saya (Ayah), istri saya (Bunda), dan kedua buah hati kami, Zain serta Maryam. Kami tidak mengejar daftar tempat paling ramai — kami hanya ingin berjalan pelan dan benar-benar hadir.</p>
      <p class="folio-left">Di setiap kota atau pulau yang kami singgahi, selalu ada hal kecil yang lebih diingat daripada foto utama: roti hangat yang dimakan di tepi pantai, kabut pagi yang keluar dari napas anak-anak, atau sepeda tua di sudut gang yang membuat mereka berhenti lama.</p>
      <p class="folio-right">Semua catatan, peta rute, dan perkiraan biaya ramah anak kami rangkum di sini supaya mudah dibuka kembali kapan saja — baik untuk kami sendiri maupun keluarga lain yang sedang merencanakan liburan.</p>
      <p class="folio-right">Versi video perjalanannya kami unggah ke channel YouTube <strong>Jejak Empat Langkah</strong>, sementara potret harian dan cerita singkatnya kami bagikan di Instagram <strong>Jejak Empat Langkah</strong>.</p>
    </div>
    ${renderFamilyStrip()}
  </article>

  <section class="year-trail-panel home-trail-panel reveal-section" id="atlas" data-home-trail-panel>
    <div class="home-trail-head">
      <h2 class="home-trail-heading">Jalur perjalanan pilihan</h2>
      <p class="home-trail-lead">Delapan cerita terbaik kami dalam satu jalur perjalanan — klik foto untuk membuka kisahnya.</p>
    </div>
    <div class="trail-chapter-body" data-trail-chapter-body data-home-trail-body>
      <svg class="trail-svg-layer" data-trail-svg aria-hidden="true" focusable="false"></svg>
      <p class="trail-empty">Menyiapkan jalur perjalanan...</p>
    </div>
    <div class="home-trail-footer">
      <a class="btn btn-primary under" href="peta-perjalanan.html">Lihat semua jalur perjalanan</a>
    </div>
  </section>

  <div class="reveal-section">
    ${renderLetterRack({ activeId: 'ujung-kulon', standalone: false })}
  </div>

  <section class="live-section live-stories-section" data-live-stories-section hidden>
    <div class="live-section-head">
      <h2 class="live-section-heading">Cerita terbaru</h2>
      <p class="live-section-lead">Tulisan terbaru yang kami bagikan langsung dari perjalanan keluarga.</p>
    </div>
    <div class="live-stories-grid" data-live-stories></div>
  </section>

  <section class="live-section live-photos-section" data-live-photos-section hidden>
    <div class="live-section-head">
      <h2 class="live-section-heading">Galeri foto</h2>
      <p class="live-section-lead">Potret pilihan dari kamera Ayah, Bunda, Zain, dan Maryam. Klik foto untuk memperbesar.</p>
    </div>
    <div class="live-photos-grid" data-live-photos></div>
  </section>

  <div class="reveal-section">
    ${renderSocialChannels()}
  </div>

  <section class="crossings reveal-section">
    ${renderPostBoat('return')}
    <h2 class="crossings-heading">Dua kisah favorit kami</h2>
    <div class="crossings-copy">
      <p>Untuk suasana kota yang teduh lalu udara dingin pegunungan, dua cerita yang paling sering kami buka ulang adalah <strong>Yogyakarta</strong> dan <strong>Dieng</strong> — berjalan santai di gang tua bersama Zain dan Maryam, lalu menghangatkan diri dengan teh manis di bukit berkabut.</p>
      <p>Kalau sedang rindu suara ombak dan angin laut, kami selalu kembali membaca catatan dari <strong>Ujung Kulon</strong> dan <strong>Karimunjawa</strong>: memandang mercusuar putih di barat Jawa hingga bermain pasir lembut di laguna dangkal yang tenang.</p>
    </div>
    <div class="route-links">
      <a class="btn under" href="yogyakarta.html">Kisah Yogyakarta</a>
      <a class="btn under" href="dieng.html">Kisah Dieng</a>
      <a class="btn under" href="ujung-kulon.html">Kisah Ujung Kulon</a>
      <a class="btn under" href="karimunjawa.html">Kisah Karimunjawa</a>
    </div>
    <p class="preserve">Ingin melihat semuanya sekaligus? Jelajahi <a class="inline-link" href="rencana-kami.html">Galeri &amp; jejak cerita</a> atau buka <a class="inline-link" href="peta-perjalanan.html">Peta perjalanan</a>.</p>
  </section>

  <div class="reveal-section">
    ${renderNewsletterSection({ headingTag: 'h2', standalone: false })}
  </div>`;
}

export function renderAtlasPage() {
  return `<section class="map-view-shell" data-map-view-shell>
    <div class="mast map-page-mast">
      <h1 class="atlas-heading">Peta perjalanan</h1>
      <p class="mast-lead">Telusuri seluruh jejak perjalanan kami dalam jalur tahunan dari yang paling baru ke paling lama.</p>
    </div>
  </section>

  <section class="year-trail-panel" id="panel-map-trail" data-year-trail-panel>
    <div class="trail-filter-bar" role="group" aria-label="Filter tahun perjalanan" data-trail-year-filters></div>
    <div class="trail-chapters" data-trail-chapters>
      <p class="trail-empty">Menyiapkan jalur perjalanan...</p>
    </div>
  </section>`;
}

export function renderPassagePage() {
  const cards = ISLANDS.map(
    (isl, idx) => `<article class="gallery-archive-card ${idx % 2 === 0 ? 'place-tilt-a' : 'place-tilt-b'}">
          <a class="gallery-archive-link" href="${isl.file}">
            <span class="img-frame gallery-archive-media">
              <img src="${isl.image}" alt="${escapeHtml(isl.imageAlt)}" class="${isl.id === 'yogyakarta' ? 'img-crop-edge' : ''}" width="508" height="508" loading="lazy" referrerpolicy="no-referrer">
            </span>
            <span class="gallery-archive-body">
              <span class="gallery-archive-meta">${escapeHtml(isl.ordinal)} · ${escapeHtml(isl.region)} · ${isl.defaultDays} hari</span>
              <h3 class="gallery-archive-title">${escapeHtml(isl.name)}</h3>
              <p class="gallery-archive-blurb">${escapeHtml(isl.postcard)}</p>
              <span class="gallery-archive-cta">Baca ceritanya →</span>
            </span>
          </a>
        </article>`
  ).join('\n        ');

  return `<section class="plan plan-gallery">
    <div class="mast">
      <h1 class="plan-heading">Galeri &amp; jejak cerita</h1>
      <p class="mast-lead">Arsip perjalanan dan potret pilihan keluarga kami — Ayah, Bunda, Zain, dan Maryam — dari delapan tempat yang penuh kenangan.</p>
      ${renderCompanionNav('gallery')}
    </div>

    <section class="live-section live-photos-section" data-live-photos-section hidden>
      <div class="live-section-head">
        <h2 class="live-section-heading">Foto terbaru</h2>
        <p class="live-section-lead">Koleksi foto terbaru yang diunggah langsung dari Panel Admin. Klik foto untuk memperbesar.</p>
      </div>
      <div class="live-photos-grid" data-live-photos></div>
    </section>

    <section class="live-section live-stories-section" data-live-stories-section hidden>
      <div class="live-section-head">
        <h2 class="live-section-heading">Cerita terbaru</h2>
        <p class="live-section-lead">Tulisan tambahan terbaru di luar delapan destinasi utama.</p>
      </div>
      <div class="live-stories-grid" data-live-stories></div>
    </section>

    <div class="gallery-archive-wrap">
      <h2 class="gallery-archive-heading">Delapan jejak utama</h2>
      <div class="gallery-archive-grid">
        ${cards}
      </div>
    </div>
  </section>`;
}

export function renderPackingPage() {
  const groups = [
    {
      kicker: '01 · Selalu dekat',
      title: 'Tas kecil di kursi depan',
      intro: 'Satu tas jinjing yang tidak pernah kami simpan di bagasi supaya mudah diraih kapan saja Zain atau Maryam butuh.',
      items: [
        'Tisu basah, tisu kering, dan kantong plastik kecil untuk sampah',
        'Botol minum masing-masing dan camilan kering sederhana',
        'Satu set baju ganti cepat untuk Zain dan Maryam',
        'Minyak kayu putih, plester luka kecil, dan obat dasar anak',
      ],
    },
    {
      kicker: '02 · Pakaian nyaman',
      title: 'Baju & alas kaki ramah jalan',
      intro: 'Kami selalu memilih bahan adem, warna tidak terlalu terang, dan sandal yang nyaman dipakai berjalan pelan.',
      items: [
        'Kaus katun ringan secukupnya plus satu jaket tipis untuk pagi hari',
        'Topi lebar dan kacamata teduh saat pergi ke pesisir',
        'Sandal gunung atau sepatu lari yang sudah biasa dipakai anak',
        'Kaus kaki cadangan dan kantong kain untuk baju basah',
      ],
    },
    {
      kicker: '03 · Alam terbuka',
      title: 'Untuk pantai & perbukitan',
      intro: 'Perlengkapan ringan yang membuat kami betah duduk lebih lama tanpa terburu-buru pulang.',
      items: [
        'Tikar piknik lipat untuk berhenti istirahat di bawah pohon',
        'Payung lipat atau jas hujan tipis khusus musim hujan',
        'Handuk kecil cepat kering dan tabir surya ramah kulit anak',
        'Kantung kecil tempat Maryam menyimpan kerang atau batu unik',
      ],
    },
    {
      kicker: '04 · Kenangan keluarga',
      title: 'Rekam cerita secukupnya',
      intro: 'Kami berusaha tetap hadir bersama anak-anak, sambil menyimpan potongan momen untuk YouTube & Instagram.',
      items: [
        'Kamera ringan, satu lensa serbaguna, dan baterai cadangan',
        'Buku gambar kecil dan pensil warna untuk waktu tunggu di jalan',
        'Catatan saku Bunda untuk menulis kalimat lucu Zain & Maryam',
        'Pengisi daya bersama dan kabel cadangan secukupnya',
      ],
    },
  ];

  const cardsHtml = groups
    .map(
      (g) => `<article class="story-note-card">
        <p class="story-note-kicker">${escapeHtml(g.kicker)}</p>
        <h2 class="story-note-title">${escapeHtml(g.title)}</h2>
        <p class="story-note-intro">${escapeHtml(g.intro)}</p>
        <ul class="story-note-list">
          ${g.items.map((item) => `<li>${escapeHtml(item)}</li>`).join('\n          ')}
        </ul>
      </article>`
    )
    .join('\n      ');

  return `<section class="plan plan-story-notes">
    <div class="mast mast-tool">
      <h1 class="plan-heading">Yang selalu kami bawa</h1>
      <p class="mast-lead">Bukan daftar wajib yang kaku — sekadar catatan ringan tentang barang-barang yang paling sering menolong kami saat jalan berempat.</p>
      ${renderCompanionNav('packing')}
    </div>
    <div class="story-notes-grid">
      ${cardsHtml}
    </div>
    <div class="story-notes-footer">
      <p>Untuk tips mengatur ritme istirahat dan ide saat hujan turun di jalan, lanjutkan ke halaman <a class="inline-link" href="tips-keluarga.html">Tips keluarga</a>.</p>
    </div>
  </section>`;
}

export function renderCostsPage() {
  const rows = ISLANDS.map((isl) => {
    const leg = getSailing(MAINLAND, isl.id);
    const stayTotal = isl.roomRate * isl.defaultDays;
    const transportTotal = leg.fare * 4;
    const mealTotal = SITE.mealRateDefault * 4 * isl.defaultDays;
    const approxTotal = stayTotal + transportTotal + mealTotal;

    return `<article class="cost-share-row">
        <div class="cost-share-place">
          <a class="cost-share-link" href="${isl.file}">
            <span class="img-frame cost-share-thumb">
              <img src="${isl.image}" alt="${escapeHtml(isl.imageAlt)}" class="${isl.id === 'yogyakarta' ? 'img-crop-edge' : ''}" width="240" height="180" loading="lazy" referrerpolicy="no-referrer">
            </span>
            <div>
              <p class="cost-share-meta">${escapeHtml(isl.region)} · ${isl.defaultDays} hari · ${formatMinutes(leg.minutes)}</p>
              <h2 class="cost-share-name">${escapeHtml(isl.name)}</h2>
              <p class="cost-share-stay">${escapeHtml(isl.roomName)} · ${escapeHtml(isl.visitName)}</p>
            </div>
          </a>
        </div>
        <div class="cost-share-nums">
          <p><span>Perjalanan (4 org)</span><strong>${formatRupiah(transportTotal)}</strong></p>
          <p><span>Penginapan (${isl.defaultDays} mlm)</span><strong>${formatRupiah(stayTotal)}</strong></p>
          <p><span>Makan ringan &amp; harian</span><strong>${formatRupiah(mealTotal)}</strong></p>
          <p class="cost-share-total"><span>Kisaran berempat</span><strong>${formatRupiah(approxTotal)}</strong></p>
        </div>
      </article>`;
  }).join('\n      ');

  return `<section class="plan plan-story-notes">
    <div class="mast mast-tool">
      <h1 class="plan-heading">Gambaran biaya perjalanan</h1>
      <p class="mast-lead">Catatan jujur seputar kisaran pengeluaran keluarga kami berempat di tiap tempat singgah — sekadar referensi bacaan sebelum Anda bercerita atau merencanakan sendiri.</p>
      ${renderCompanionNav('costs')}
    </div>
    <div class="cost-share-list">
      ${rows}
    </div>
    <p class="cost-share-disclaimer">Semua angka di atas adalah perkiraan kasar dari catatan perjalanan kami (bukan harga pasti) dan dapat berubah tergantung musim liburan, pilihan transportasi, serta penginapan.</p>
  </section>`;
}

export function renderTipsPage() {
  const islandThumbs = ISLANDS.map(
    (isl, idx) => `<a class="listing-card ${idx % 2 === 0 ? 'listing-tilt-a' : 'listing-tilt-b'}" href="${isl.file}">
        <span class="img-frame">
          <img src="${isl.detailImage}" alt="${escapeHtml(isl.detailAlt)}" class="${isl.id === 'yogyakarta' || isl.id === 'bandung' ? 'img-crop-edge' : ''}" width="508" height="508" loading="lazy" referrerpolicy="no-referrer">
        </span>
        <span class="listing-name">${escapeHtml(isl.name)}</span>
      </a>`
  ).join('\n      ');

  const firstSeason = SEASONS[0];
  const pairA = ISLAND_BY_ID[firstSeason.islands[0]];
  const pairB = ISLAND_BY_ID[firstSeason.islands[1]];

  const seasonButtons = SEASONS.map(
    (s, idx) =>
      `<button type="button" class="btn under season-btn${idx === 0 ? ' is-selected' : ''}" data-season-btn="${s.id}" aria-pressed="${
        idx === 0 ? 'true' : 'false'
      }">${escapeHtml(s.label)}</button>`
  ).join('\n        ');

  const wetEntries = ISLANDS.map(
    (isl) => `<article class="wet-entry">
        <h3 class="wet-island">${escapeHtml(isl.name)}</h3>
        <p>${escapeHtml(isl.guide.rainBody)}</p>
        <a class="btn under" href="${isl.file}">Kisah ${escapeHtml(isl.name)}</a>
      </article>`
  ).join('\n      ');

  return `<section class="plan travel" data-tips-page>
    <div class="mast">
      <h1 class="plan-heading">Tips keluarga</h1>
      <p class="mast-lead">Apa saja yang kami pelajari selama bepergian berempat bersama Zain dan Maryam — supaya liburan tetap santai dari berangkat sampai pulang.</p>
      ${renderCompanionNav('tips')}
    </div>

    <div class="listing">
      ${islandThumbs}
    </div>

    <div class="practical practical-tips">
      <h2>Ritme perjalanan ramah anak</h2>
      <p>Kami selalu berangkat lebih pagi ketika tenaga Zain dan Maryam masih penuh. Dalam satu hari, cukup pilih satu tujuan utama dan sisakan waktu istirahat siang yang tenang di penginapan atau di bawah pohon teduh.</p>
      <p>Daripada mengejar sepuluh foto terburu-buru, lebih menyenangkan duduk agak lama di satu tempat agar anak-anak bisa benar-benar bermain dan menyimpan kenangan.</p>

      <h3>Memilih penginapan</h3>
      <p>Penginapan sederhana dengan halaman atau beranda yang aman seringkali jauh lebih nyaman bagi anak daripada hotel besar yang serba kaku. Jika menginap berempat, cek apakah tersedia kamar keluarga atau tempat tidur tambahan.</p>

      <h3>Tas kecil paling dekat</h3>
      <p>Siapkan satu tas jinjing berisi tisu basah, botol minum, jaket tipis, camilan kering, dan satu set pakaian ganti untuk anak. Letakkan di kursi depan agar mudah dijangkau kapan saja.</p>

      <h3>Waktu terbaik sepanjang tahun</h3>
      <p>Awal tahun pas untuk menikmati ombak tenang di Ujung Kulon dan Karimunjawa. Libur sekolah pertengahan tahun menyenangkan untuk Yogyakarta dan Dieng. Akhir pekan singkat cocok ke Bandung atau Banyuwangi, sementara penghujung tahun jadi waktu paling hangat menuju Bali Utara dan Labuan Bajo.</p>

      <div class="practical-actions">
        <a class="btn under" href="daftar-bawaan.html">Yang selalu kami bawa</a>
        <a class="btn under" href="estimasi-biaya.html">Gambaran biaya</a>
      </div>
    </div>

    <section class="calendar-book" data-season-desk>
      <h2 class="calendar-heading">Rencana sepanjang tahun</h2>
      <div class="season-tabs" role="group" aria-label="Pilihan musim liburan">
        ${seasonButtons}
      </div>
      <div class="season-panel" data-season-panel>
        <div class="season-photos">
          <a class="season-card season-card-a" href="${pairA.file}" data-season-card-a>
            <img src="${pairA.image}" alt="${escapeHtml(pairA.imageAlt)}" class="${pairA.id === 'yogyakarta' ? 'img-crop-edge' : ''}" width="508" height="508" loading="lazy" referrerpolicy="no-referrer">
            <span class="season-card-name">${escapeHtml(pairA.name)}</span>
          </a>
          <a class="season-card season-card-b" href="${pairB.file}" data-season-card-b>
            <img src="${pairB.image}" alt="${escapeHtml(pairB.imageAlt)}" class="${pairB.id === 'yogyakarta' ? 'img-crop-edge' : ''}" width="508" height="508" loading="lazy" referrerpolicy="no-referrer">
            <span class="season-card-name">${escapeHtml(pairB.name)}</span>
          </a>
        </div>
        <h3 class="season-title" data-season-title>${escapeHtml(firstSeason.title)}</h3>
        <p class="season-body" data-season-body>${escapeHtml(firstSeason.body)}</p>
        <div class="season-actions">
          <a class="btn btn-primary under" href="${pairA.file}" data-season-link-a>Baca kisah ${escapeHtml(pairA.name)}</a>
          <a class="btn under" href="${pairB.file}" data-season-link-b>Baca kisah ${escapeHtml(pairB.name)}</a>
        </div>
      </div>
    </section>

    <div class="wet">
      <h2 class="wet-heading">Kalau hujan turun di jalan</h2>
      <div class="wet-grid">
        ${wetEntries}
      </div>
    </div>

    <div class="tips-bottom-nav">
      ${renderCompanionNav('tips')}
    </div>
  </section>`;
}

export function renderNewsletterPage() {
  return `${renderSocialChannels({ compact: true })}
  ${renderNewsletterSection({ headingTag: 'h2', standalone: true })}`;
}

export function renderIslandPage(island) {
  const g = island.guide;
  const nextIsland = ISLAND_BY_ID[island.nextId];
  const daysWord = `${island.defaultDays} hari`;

  const scheduleDays = island.days
    .slice(0, island.defaultDays)
    .map(
      (text, i) => `<div class="schedule-row">
          <span class="schedule-day">Hari 0${i + 1}</span>
          <p>${escapeHtml(text)}</p>
        </div>`
    )
    .join('\n      ');

  const stepsHtml = g.walkSteps
    .map(
      (step, i) => `<li class="ramble-step">
          <span class="step-num" aria-hidden="true">${i + 1}</span>
          <div class="step-copy">
            <h3>${escapeHtml(step.title)}</h3>
            <p>${escapeHtml(step.body)}</p>
          </div>
        </li>`
    )
    .join('\n        ');

  return `<article class="field" data-island-page="${island.id}">
    <div class="landfall-wrap">
      ${renderWaveField('water landfall-water')}
      <section class="landfall">
        <p class="coordinates">Persinggahan ${escapeHtml(island.ordinal)} / ${escapeHtml(island.region)}</p>
        <h1 class="island-title">${escapeHtml(island.name)}</h1>
        <div class="porthole">
          <img class="porthole-img${island.id === 'yogyakarta' ? ' img-crop-edge' : ''}" src="${island.image}" alt="${escapeHtml(island.imageAlt)}" width="508" height="508" decoding="sync" fetchpriority="high" referrerpolicy="no-referrer">
        </div>
        <div class="landfall-bar">
          <p class="landfall-meta">${escapeHtml(island.topic)} · ${daysWord}</p>
          <a class="btn under" href="${island.letterFile}">Catatan keluarga</a>
        </div>
      </section>
    </div>

    <section class="reading reveal-section">
      <img class="reading-shell" src="images/shell.svg" alt="" width="62" height="53" loading="lazy">
      <h2 class="reading-heading">${escapeHtml(g.headline)}</h2>
      <p class="opening">${escapeHtml(g.standfirst)}</p>
      <div class="story-body">
        ${g.story.map((p) => `<p>${escapeHtml(p)}</p>`).join('\n        ')}
      </div>
    </section>

    <figure class="detail-plate reveal-section">
      <div class="detail-frame">
        <img src="${island.detailImage}" alt="${escapeHtml(island.detailAlt)}" class="${island.id === 'yogyakarta' || island.id === 'bandung' ? 'img-crop-edge' : ''}" width="508" height="508" loading="lazy" referrerpolicy="no-referrer">
      </div>
      <figcaption class="detail-caption">${escapeHtml(g.detailCaption)}</figcaption>
    </figure>

    <section class="ramble reveal-section">
      <div class="ramble-medallion" aria-hidden="true">
        ${renderTicketIcon(island.ticketIcon, 'ramble-icon')}
      </div>
      <h2 class="ramble-heading">${escapeHtml(g.walkTitle)}</h2>
      <p class="distance">${escapeHtml(g.walkMeta)}</p>
      <ol class="ramble-steps">
        ${stepsHtml}
      </ol>
      <aside class="lunch-slip">
        <h3 class="lunch-title">${escapeHtml(g.lunchTitle)}</h3>
        <p class="lunch-body">${escapeHtml(g.lunchBody)}</p>
      </aside>
    </section>

    <section class="glimpse reveal-section">
      <h2 class="glimpse-heading">${escapeHtml(g.keepsakeTitle)}</h2>
      <p class="glimpse-body">${escapeHtml(g.keepsakeBody)}</p>
      <a class="btn under" href="${island.letterFile}">${escapeHtml(g.letterLinkLabel)}</a>
    </section>

    <section class="practical reveal-section">
      <h2>${escapeHtml(g.practicalTitle)}</h2>
      <p>${escapeHtml(g.practicalIntro)}</p>
      <h3>${escapeHtml(g.stayHeading)}</h3>
      <p>${escapeHtml(g.stayBody)}</p>
      <h3>${escapeHtml(g.rainHeading)}</h3>
      <p>${escapeHtml(g.rainBody)}</p>
      <div class="practical-facts">
        <p>${escapeHtml(g.practicalFact)}</p>
        <p>${escapeHtml(g.practicalRates)}</p>
        <p class="fine">Perkiraan harga dapat berubah sesuai musim liburan.</p>
      </div>
      <div class="practical-actions">
        <a class="btn under" href="tips-keluarga.html">Tips keluarga</a>
        <a class="btn under" href="rencana-kami.html">Galeri foto</a>
      </div>
    </section>

    <section class="schedule reveal-section">
      <h2 class="schedule-heading">${escapeHtml(g.scheduleHeading)}</h2>
      <div class="schedule-list">
        ${scheduleDays}
      </div>
      <div class="schedule-actions">
        <a class="btn btn-primary under" href="${island.letterFile}">${escapeHtml(g.letterLinkLabel)}</a>
        <a class="btn under" href="peta-perjalanan.html">Kembali ke peta</a>
      </div>
    </section>

    <a class="next-island" href="${nextIsland.file}">
      <img src="${nextIsland.image}" alt="${escapeHtml(nextIsland.imageAlt)}" class="${nextIsland.id === 'yogyakarta' ? 'img-crop-edge' : ''}" width="508" height="508" loading="lazy" referrerpolicy="no-referrer">
      <span class="next-overlay">
        <span class="next-name">${escapeHtml(nextIsland.name)}</span>
        <span class="next-label">Lanjut ke kisah berikutnya</span>
      </span>
    </a>
  </article>`;
}

export function renderLetterPage(letter) {
  return `<section class="single-letter">
    <div class="single-letter-head">
      ${renderWaveField('water letter-water')}
      <h1 class="single-letter-title">Catatan keluarga</h1>
    </div>
    ${renderLetterRack({ activeId: letter.id, standalone: true })}
  </section>`;
}

export function renderDynamicDestinationPage() {
  const defaultNext = ISLAND_BY_ID['ujung-kulon'];
  return `<section class="dyn-state" data-dyn-loading>
    <p class="dyn-state-text">Membuka kisah perjalanan...</p>
  </section>

  <section class="dyn-state" data-dyn-empty hidden>
    <h1 class="island-title">Kisah tidak ditemukan</h1>
    <p class="dyn-state-text">Halaman perjalanan ini mungkin masih berupa draf atau tautannya sudah berubah.</p>
    <div class="dyn-state-actions">
      <a class="btn btn-primary under" href="peta-perjalanan.html">Kembali ke peta</a>
      <a class="btn under" href="rencana-kami.html">Lihat galeri foto</a>
    </div>
  </section>

  <article class="field" data-dyn-article hidden>
    <div class="landfall-wrap">
      ${renderWaveField('water landfall-water')}
      <section class="landfall">
        <p class="coordinates" data-dyn-coordinates>Perjalanan keluarga</p>
        <h1 class="island-title" data-dyn-title>Kisah Perjalanan</h1>
        <div class="porthole">
          <img class="porthole-img" data-dyn-cover-img src="images/cover_jejak_1798387858423.jpg" alt="" width="508" height="508" decoding="sync" referrerpolicy="no-referrer">
        </div>
        <div class="landfall-bar">
          <p class="landfall-meta" data-dyn-meta></p>
          <a class="btn under" href="#catatan" data-dyn-catatan-btn>Catatan keluarga</a>
        </div>
      </section>
    </div>

    <section class="reading">
      <img class="reading-shell" src="images/shell.svg" alt="" width="62" height="53" loading="lazy">
      <h2 class="reading-heading" data-dyn-headline></h2>
      <p class="opening" data-dyn-standfirst></p>
      <div class="story-body" data-dyn-story-body></div>
    </section>

    <figure class="detail-plate" data-dyn-detail-section hidden>
      <div class="detail-frame">
        <img data-dyn-detail-img src="images/cover_jejak_1798387858423.jpg" alt="" width="508" height="508" loading="lazy" referrerpolicy="no-referrer">
      </div>
      <figcaption class="detail-caption" data-dyn-detail-caption></figcaption>
    </figure>

    <section class="story-extra-gallery" data-dyn-extra-gallery-section hidden>
      <h2 class="story-extra-heading">Potret perjalanan</h2>
      <p class="story-extra-lead">Klik foto untuk memperbesar dan membaca ceritanya.</p>
      <div class="story-extra-grid" data-dyn-extra-gallery-grid></div>
    </section>

    <div class="story-lightbox" role="dialog" aria-modal="true" aria-label="Pratinjau foto perjalanan" data-story-lightbox hidden>
      <button type="button" class="story-lightbox-close" aria-label="Tutup foto" data-story-lightbox-close>×</button>
      <figure class="story-lightbox-figure">
        <img data-story-lightbox-img src="" alt="" referrerpolicy="no-referrer">
        <figcaption data-story-lightbox-caption></figcaption>
      </figure>
    </div>

    <section class="ramble" data-dyn-ramble-section hidden>
      <div class="ramble-medallion" aria-hidden="true">
        ${renderTicketIcon(defaultNext.ticketIcon, 'ramble-icon')}
      </div>
      <h2 class="ramble-heading" data-dyn-walk-title></h2>
      <p class="distance" data-dyn-walk-meta></p>
      <ol class="ramble-steps" data-dyn-walk-steps></ol>
      <aside class="lunch-slip" data-dyn-lunch-section hidden>
        <h3 class="lunch-title" data-dyn-lunch-title></h3>
        <p class="lunch-body" data-dyn-lunch-body></p>
      </aside>
    </section>

    <section class="glimpse" id="catatan" data-dyn-keepsake-section hidden>
      <h2 class="glimpse-heading" data-dyn-keepsake-title>Yang kami bawa pulang</h2>
      <p class="glimpse-body" data-dyn-keepsake-body></p>
      <article class="dyn-letter-card" data-dyn-letter-card hidden>
        <p class="dyn-letter-meta" data-dyn-letter-meta></p>
        <div class="dyn-letter-body" data-dyn-letter-body></div>
      </article>
    </section>

    <section class="practical" data-dyn-practical-section hidden>
      <h2 data-dyn-practical-title></h2>
      <p data-dyn-practical-intro></p>
      <div data-dyn-stay-wrap hidden>
        <h3>Tempat menginap</h3>
        <p data-dyn-stay-body></p>
      </div>
      <div data-dyn-rain-wrap hidden>
        <h3>Kalau hujan turun</h3>
        <p data-dyn-rain-body></p>
      </div>
      <div class="practical-facts" data-dyn-facts-wrap hidden>
        <p data-dyn-facts-line></p>
        <p data-dyn-rates-line></p>
        <p class="fine">Perkiraan harga dan waktu dapat berubah sesuai musim liburan.</p>
      </div>
      <div class="practical-actions">
        <a class="btn under" href="tips-keluarga.html">Tips keluarga</a>
        <a class="btn under" href="rencana-kami.html">Galeri foto</a>
      </div>
    </section>

    <section class="schedule" data-dyn-schedule-section hidden>
      <h2 class="schedule-heading" data-dyn-schedule-heading></h2>
      <div class="schedule-list" data-dyn-schedule-list></div>
      <div class="schedule-actions">
        <a class="btn btn-primary under" href="peta-perjalanan.html">Kembali ke peta</a>
        <a class="btn under" href="rencana-kami.html">Galeri foto</a>
      </div>
    </section>

    <a class="next-island" href="${defaultNext.file}">
      <img src="${defaultNext.image}" alt="${escapeHtml(defaultNext.imageAlt)}" width="508" height="508" loading="lazy" referrerpolicy="no-referrer">
      <span class="next-overlay">
        <span class="next-name">${escapeHtml(defaultNext.name)}</span>
        <span class="next-label">Lanjut jelajahi destinasi lainnya</span>
      </span>
    </a>
  </article>`;
}

export function renderAdminPage() {
  return `<section class="admin-shell" data-admin-root>
    <div class="admin-head">
      <p class="admin-kicker">Ruang Redaksi · Jejak Empat Langkah</p>
      <h1 class="admin-heading">Panel Admin</h1>
      <p class="admin-lead">Tambahkan cerita perjalanan, unggah tautan foto ke galeri, dan perbarui teks serta kanal media sosial langsung dari sini.</p>
    </div>

    <div class="admin-card admin-loading" data-admin-view="loading" hidden>
      <p class="admin-note">Memeriksa akses akun...</p>
    </div>

    <div class="admin-card admin-auth-card" data-admin-view="login">
      <h2 class="admin-card-title">Login untuk akses admin</h2>
      <p class="admin-note">Silakan masuk dengan akun Google terdaftar untuk mengelola cerita, foto, dan pengaturan situs.</p>
      <div class="admin-auth-actions">
        <button type="button" class="btn btn-primary" data-admin-login>Masuk dengan Google</button>
        <a class="btn under" href="index.html">Kembali ke beranda</a>
      </div>
      <p class="admin-feedback is-error" data-login-error role="alert" hidden></p>
    </div>

    <div class="admin-card admin-auth-card" data-admin-view="denied" hidden>
      <h2 class="admin-card-title">Akses admin diperlukan</h2>
      <p class="admin-note">Akun <strong data-admin-user-email></strong> belum memiliki izin untuk mengelola situs ini.</p>
      <div class="admin-auth-actions">
        <button type="button" class="btn" data-admin-logout>Keluar &amp; ganti akun</button>
        <a class="btn under" href="index.html">Kembali ke beranda</a>
      </div>
    </div>

    <div class="admin-dashboard" data-admin-view="dashboard" hidden>
      <div class="admin-topbar">
        <div class="admin-topbar-meta">
          <p class="admin-user-line">Masuk sebagai <strong data-admin-user-email></strong></p>
          <p class="admin-stats-line">Cerita: <span data-stat-stories>0</span> · Foto: <span data-stat-photos>0</span> · Pengikut: <span data-stat-subscribers>0</span></p>
        </div>
        <div class="admin-topbar-actions">
          <a class="btn under" href="index.html">Lihat situs</a>
          <button type="button" class="btn" data-admin-logout>Keluar</button>
        </div>
      </div>

      <div class="admin-tabs" role="tablist" aria-label="Menu pengelolaan">
        <button type="button" class="admin-tab is-active" role="tab" aria-selected="true" data-admin-tab="stories">Cerita</button>
        <button type="button" class="admin-tab" role="tab" aria-selected="false" data-admin-tab="photos">Foto</button>
        <button type="button" class="admin-tab" role="tab" aria-selected="false" data-admin-tab="settings">Pengaturan Web</button>
        <button type="button" class="admin-tab" role="tab" aria-selected="false" data-admin-tab="subscribers">Pengikut</button>
      </div>

      <div class="admin-panel" role="tabpanel" data-admin-panel="stories">
        <form class="admin-form" data-story-form novalidate>
          <h2 class="admin-card-title" data-story-form-heading>Tambah perjalanan / cerita baru</h2>
          <p class="admin-note">Setiap postingan otomatis dibuatkan halaman lengkap yang sama persis dengan halaman destinasi bawaan, dan bisa langsung tampil di <strong>Peta perjalanan</strong>. Kolom bertanda <abbr class="req-mark" title="Wajib diisi">*</abbr> wajib diisi; kolom lain boleh dikosongkan.</p>
          <div class="admin-form-grid">
            <p class="admin-section-divider admin-span-2">1. Info utama &amp; posisi di peta</p>
            <label class="admin-field admin-span-2">
              <span>Judul tempat / cerita <abbr class="req-mark" title="Wajib diisi">*</abbr></span>
              <input id="story-title" name="title" type="text" maxlength="140" placeholder="Mis. Pagi sejuk di Malino" required>
            </label>
            <label class="admin-field">
              <span>Nama singkat kota / lokasi (tampil di peta) <abbr class="req-mark" title="Wajib diisi">*</abbr></span>
              <input id="story-location" name="location" type="text" maxlength="100" placeholder="Mis. Malino" required>
            </label>
            <label class="admin-field">
              <span>Wilayah (mis. Dataran tinggi Sulawesi)</span>
              <input id="story-region" name="region" type="text" maxlength="100" placeholder="Mis. Dataran tinggi selatan">
            </label>
            <label class="admin-field">
              <span>Topik singkat (mis. Kebun teh &amp; pinus)</span>
              <input id="story-topic" name="topic" type="text" maxlength="120" placeholder="Mis. Hutan pinus &amp; teh hangat">
            </label>
            <label class="admin-field">
              <span>Lama perjalanan (hari)</span>
              <input id="story-days-count" name="defaultDays" type="number" min="1" max="7" step="1" value="2">
            </label>
            <label class="admin-field">
              <span>Tanggal tampil <abbr class="req-mark" title="Wajib diisi">*</abbr></span>
              <input id="story-date" name="dateLabel" type="text" maxlength="60" placeholder="Mis. Desember 2026" required>
            </label>
            <label class="admin-field">
              <span>Penulis <abbr class="req-mark" title="Wajib diisi">*</abbr></span>
              <select id="story-author" name="author">
                <option value="Ayah">Ayah</option>
                <option value="Bunda">Bunda</option>
                <option value="Zain">Zain</option>
                <option value="Maryam">Maryam</option>
                <option value="Keluarga">Keluarga</option>
              </select>
            </label>
            <label class="admin-field">
              <span>Kategori <abbr class="req-mark" title="Wajib diisi">*</abbr></span>
              <select id="story-category" name="category">
                <option value="Destinasi">Destinasi</option>
                <option value="Cerita">Cerita</option>
                <option value="Tips">Tips</option>
                <option value="Kabar">Kabar</option>
              </select>
            </label>
            <label class="admin-field">
              <span>Perkiraan lama jalan dari rumah</span>
              <input id="story-travel-time" name="travelTime" type="text" maxlength="80" placeholder="Mis. 3 jam 30 mnt">
            </label>
            <label class="admin-field admin-span-2">
              <span>Perkiraan biaya perjalanan (per orang)</span>
              <input id="story-travel-cost" name="travelCost" type="text" maxlength="120" placeholder="Mis. Rp 180.000/orang">
            </label>
            <label class="admin-check admin-span-2">
              <input id="story-show-map" name="showOnMap" type="checkbox" checked>
              <span>Tampilkan juga sebagai pin baru di Peta perjalanan</span>
            </label>
            <div class="admin-span-2" data-map-picker-wrap>
              <p class="admin-sub-label">Klik area peta di bawah untuk menentukan posisi pin (koordinat terisi otomatis)</p>
              <div class="admin-map-picker" data-map-picker role="application" aria-label="Pilih lokasi pin di peta">
                <span class="admin-map-grid-bg" aria-hidden="true"></span>
                <span class="admin-map-dot" data-map-dot style="left:60%;top:50%" aria-hidden="true">★</span>
              </div>
              <div class="admin-map-coords">
                <label class="admin-field">
                  <span>Posisi mendatar X (%)</span>
                  <input id="story-map-x" name="mapX" type="number" min="8" max="92" step="1" value="60">
                </label>
                <label class="admin-field">
                  <span>Posisi tegak Y (%)</span>
                  <input id="story-map-y" name="mapY" type="number" min="10" max="90" step="1" value="50">
                </label>
              </div>
            </div>

            <p class="admin-section-divider admin-span-2">2. Kata awal &amp; kisah utama</p>
            <label class="admin-field admin-span-2">
              <span>Sub-judul cerita utama (opsional)</span>
              <input id="story-headline" name="headline" type="text" maxlength="140" placeholder="Mis. Pagi sejuk di bawah pohon pinus">
            </label>
            <label class="admin-field admin-span-2">
              <span>Kata awal / paragraf pembuka besar (opsional)</span>
              <textarea id="story-standfirst" name="standfirst" rows="2" maxlength="420" placeholder="Satu kalimat hangat pembuka cerita..."></textarea>
            </label>
            <label class="admin-field admin-span-2">
              <span>Ringkasan singkat (tampil di kartu peta &amp; beranda) <abbr class="req-mark" title="Wajib diisi">*</abbr></span>
              <textarea id="story-excerpt" name="excerpt" rows="2" maxlength="320" placeholder="Satu atau dua kalimat ringkas..." required></textarea>
            </label>
            <label class="admin-field admin-span-2">
              <span>Isi cerita lengkap (pisahkan paragraf dengan satu baris kosong) <abbr class="req-mark" title="Wajib diisi">*</abbr></span>
              <textarea id="story-body" name="body" rows="6" maxlength="12000" placeholder="Tulis cerita perjalanan keluarga di sini..." required></textarea>
            </label>

            <p class="admin-section-divider admin-span-2">3. Foto sampul &amp; foto kedua</p>
            <label class="admin-field admin-span-2">
              <span>URL foto sampul (https://, link Google Drive publik, atau foto bawaan di bawah) <abbr class="req-mark" title="Wajib diisi">*</abbr></span>
              <input id="story-cover" name="coverImage" type="text" maxlength="2048" placeholder="https://... atau images/..." required>
            </label>
            <div class="admin-span-2">
              <p class="admin-sub-label">Pilih cepat foto sampul dari galeri bawaan</p>
              <div class="admin-pickers" data-story-pickers></div>
            </div>
            <label class="admin-field admin-span-2">
              <span>Deskripsi singkat foto sampul <abbr class="req-mark" title="Wajib diisi">*</abbr></span>
              <input id="story-alt" name="imageAlt" type="text" maxlength="200" placeholder="Jelaskan isi foto secara singkat" required>
            </label>
            <div class="admin-preview admin-cover-editor admin-span-2" data-preview-wrap>
              <p class="admin-sub-label">Preview &amp; atur posisi foto sampul di tampilan jendela lengkung web</p>
              <p class="admin-hint">Klik titik fokus pada foto asli di kiri, geser langsung foto di dalam jendela lengkung di kanan, atau atur dengan penggeser di bawah.</p>
              <div class="admin-cover-grid">
                <div class="admin-cover-col">
                  <span class="admin-cover-caption">Foto asli (klik untuk pilih titik fokus)</span>
                  <div class="admin-source-box">
                    <div class="admin-source-stage" data-cover-source-picker>
                      <img data-story-source-preview alt="Foto asli sampul">
                      <span class="admin-focal-dot" data-cover-focal-dot aria-hidden="true"></span>
                    </div>
                  </div>
                </div>
                <div class="admin-cover-col">
                  <span class="admin-cover-caption">Tampilan jendela lengkung di web (bisa digeser)</span>
                  <div class="admin-porthole-stage" data-cover-porthole-drag role="group" aria-label="Pratinjau jendela lengkung foto sampul, geser untuk mengatur posisi">
                    <img data-story-preview alt="Pratinjau foto sampul dalam bingkai jendela lengkung" draggable="false">
                  </div>
                </div>
              </div>
              <div class="admin-crop-controls">
                <label class="admin-crop-slider">
                  <span class="admin-crop-label">
                    <span>Kiri – Kanan</span>
                    <output data-cover-x-out for="story-cover-x">50%</output>
                  </span>
                  <input id="story-cover-x" name="coverPosX" type="range" min="0" max="100" step="1" value="50">
                </label>
                <label class="admin-crop-slider">
                  <span class="admin-crop-label">
                    <span>Atas – Bawah</span>
                    <output data-cover-y-out for="story-cover-y">12%</output>
                  </span>
                  <input id="story-cover-y" name="coverPosY" type="range" min="0" max="100" step="1" value="12">
                </label>
                <label class="admin-crop-slider">
                  <span class="admin-crop-label">
                    <span>Perbesar</span>
                    <output data-cover-zoom-out for="story-cover-zoom">100%</output>
                  </span>
                  <input id="story-cover-zoom" name="coverZoom" type="range" min="100" max="200" step="1" value="100">
                </label>
              </div>
              <div class="admin-crop-actions">
                <button class="btn under" type="button" data-cover-center-btn>Tengah (50% / 50%)</button>
                <button class="btn under" type="button" data-cover-reset-btn>Reset posisi awal</button>
              </div>
            </div>
            <label class="admin-field admin-span-2">
              <span>URL foto kedua / detail (opsional)</span>
              <input id="story-detail-img" name="detailImage" type="text" maxlength="2048" placeholder="https://... atau images/...">
            </label>
            <div class="admin-span-2">
              <p class="admin-sub-label">Pilih cepat foto kedua dari galeri bawaan</p>
              <div class="admin-pickers" data-story-detail-pickers></div>
            </div>
            <label class="admin-field">
              <span>Deskripsi singkat foto kedua</span>
              <input id="story-detail-alt" name="detailAlt" type="text" maxlength="200" placeholder="Opsional">
            </label>
            <label class="admin-field">
              <span>Caption di bawah foto kedua</span>
              <input id="story-detail-caption" name="detailCaption" type="text" maxlength="360" placeholder="Cerita singkat di balik foto ini">
            </label>

            <div class="admin-extra-photos admin-span-2" data-extra-photos-box>
              <div class="admin-extra-photos-head">
                <div>
                  <span class="admin-extra-photos-title">Foto tambahan perjalanan (maks. 5 foto + caption)</span>
                  <p class="admin-hint">Selain foto utama, Anda bisa menambahkan hingga 5 foto tambahan beserta caption masing-masing. Link Google Drive publik otomatis dikonversi.</p>
                </div>
                <div class="admin-extra-photos-meta">
                  <span class="admin-featured-count" data-extra-photos-count>0 / 5 foto</span>
                  <button type="button" class="btn under" data-extra-photos-add>+ Tambah foto</button>
                </div>
              </div>
              <div class="admin-extra-photos-list" data-extra-photos-list></div>
            </div>

            <p class="admin-section-divider admin-span-2">4. Aktivitas ("ngapain aja") &amp; makan siang</p>
            <label class="admin-field">
              <span>Judul aktivitas utama</span>
              <input id="story-walk-title" name="walkTitle" type="text" maxlength="140" placeholder="Mis. Jalan pagi keliling kebun teh">
            </label>
            <label class="admin-field">
              <span>Info jarak / waktu santai</span>
              <input id="story-walk-meta" name="walkMeta" type="text" maxlength="160" placeholder="Mis. 2 km · Ramah anak (1,5 jam)">
            </label>
            <label class="admin-field admin-span-2">
              <span>Langkah-langkah aktivitas (1 baris = 1 langkah, format: Judul | Cerita singkat)</span>
              <textarea id="story-walk-steps" name="walkStepsText" rows="4" maxlength="3000" placeholder="Dari pintu kebun | Berjalan santai menyusuri jalur batu...&#10;Gubuk kayu di bukit | Berhenti minum teh hangat bersama Zain &amp; Maryam..."></textarea>
            </label>
            <label class="admin-field">
              <span>Judul tempat makan / bekal</span>
              <input id="story-lunch-title" name="lunchTitle" type="text" maxlength="140" placeholder="Mis. Teh hangat &amp; pisang goreng">
            </label>
            <label class="admin-field">
              <span>Cerita singkat makan siang</span>
              <input id="story-lunch-body" name="lunchBody" type="text" maxlength="600" placeholder="Makan sederhana di beranda kayu...">
            </label>

            <p class="admin-section-divider admin-span-2">5. Catatan keluarga</p>
            <label class="admin-field admin-span-2">
              <span>Judul catatan / kenangan yang dibawa pulang</span>
              <input id="story-keepsake-title" name="keepsakeTitle" type="text" maxlength="140" placeholder="Mis. Yang kami bawa pulang">
            </label>
            <label class="admin-field admin-span-2">
              <span>Ringkasan kenangan singkat</span>
              <textarea id="story-keepsake-body" name="keepsakeBody" rows="2" maxlength="600" placeholder="Satu momen kecil yang paling diingat..."></textarea>
            </label>
            <label class="admin-field admin-span-2">
              <span>Surat / catatan pendek keluarga (pisahkan paragraf dengan satu baris kosong)</span>
              <textarea id="story-letter-body" name="letterBody" rows="4" maxlength="4000" placeholder="Zain dan Maryam tersenyum lebar sepanjang jalan pulang..."></textarea>
            </label>

            <p class="admin-section-divider admin-span-2">6. Info praktis &amp; jadwal harian (2 hari ngapain aja)</p>
            <label class="admin-field">
              <span>Judul bagian info praktis</span>
              <input id="story-practical-title" name="practicalTitle" type="text" maxlength="140" placeholder="Mis. Datang lebih pagi bersama anak">
            </label>
            <label class="admin-field">
              <span>Kisaran biaya penginapan / tiket</span>
              <input id="story-practical-rates" name="practicalRates" type="text" maxlength="220" placeholder="Mis. Kamar Rp 450.000/malam · Tiket Rp 25.000/orang">
            </label>
            <label class="admin-field admin-span-2">
              <span>Saran singkat perjalanan</span>
              <textarea id="story-practical-intro" name="practicalIntro" rows="2" maxlength="700" placeholder="Waktu berangkat paling enak dan tips di jalan..."></textarea>
            </label>
            <label class="admin-field">
              <span>Info tempat menginap</span>
              <textarea id="story-stay-body" name="stayBody" rows="2" maxlength="700" placeholder="Jenis penginapan yang nyaman buat anak-anak..."></textarea>
            </label>
            <label class="admin-field">
              <span>Kalau hujan turun</span>
              <textarea id="story-rain-body" name="rainBody" rows="2" maxlength="700" placeholder="Ide seru saat cuaca hujan..."></textarea>
            </label>
            <label class="admin-field admin-span-2">
              <span>Judul jadwal harian</span>
              <input id="story-schedule-heading" name="scheduleHeading" type="text" maxlength="140" placeholder="Mis. Dua hari santai di sini">
            </label>
            <label class="admin-field admin-span-2">
              <span>Jadwal per hari (1 baris = 1 hari: baris 1 jadi Hari 01, baris 2 jadi Hari 02, dst.)</span>
              <textarea id="story-days-text" name="daysText" rows="4" maxlength="3000" placeholder="Tiba pagi, jalan santai ke titik pandang, makan siang bersama.&#10;Sarapan hangat, main di halaman penginapan, lalu pulang sore."></textarea>
            </label>

            <label class="admin-check admin-span-2">
              <input id="story-published" name="published" type="checkbox" checked>
              <span>Langsung tayangkan di Beranda, Galeri &amp; Peta</span>
            </label>
          </div>
          <p class="admin-feedback" data-story-feedback role="alert" hidden></p>
          <div class="admin-form-actions">
            <button type="submit" class="btn btn-primary" data-story-submit>Terbitkan perjalanan</button>
            <button type="button" class="btn" data-story-cancel hidden>Batal edit</button>
          </div>
        </form>

        <div class="admin-list-wrap">
          <div class="admin-list-head">
            <h2 class="admin-card-title">Daftar cerita</h2>
            <div class="admin-list-head-actions">
              <button type="button" class="btn under" data-restore-builtins hidden>Pulihkan cerita bawaan</button>
              <button type="button" class="btn under" data-seed-stories hidden>Muat 2 cerita contoh</button>
            </div>
          </div>
          <p class="admin-note admin-list-note">Semua cerita bawaan web maupun cerita baru tampil di bawah ini sehingga Anda bisa langsung mengedit, menjadikannya draf, atau menghapusnya.</p>
          <div class="admin-list" data-admin-stories-list></div>
        </div>
      </div>

      <div class="admin-panel" role="tabpanel" data-admin-panel="photos" hidden>
        <form class="admin-form" data-photo-form novalidate>
          <h2 class="admin-card-title" data-photo-form-heading>Tambah foto baru</h2>
          <p class="admin-note">Kolom bertanda <abbr class="req-mark" title="Wajib diisi">*</abbr> wajib diisi.</p>
          <div class="admin-form-grid">
            <label class="admin-field admin-span-2">
              <span>Judul foto <abbr class="req-mark" title="Wajib diisi">*</abbr></span>
              <input id="photo-title" name="title" type="text" maxlength="120" placeholder="Mis. Senja tenang di Karimunjawa" required>
            </label>
            <label class="admin-field">
              <span>Lokasi <abbr class="req-mark" title="Wajib diisi">*</abbr></span>
              <input id="photo-location" name="location" type="text" maxlength="100" placeholder="Mis. Karimunjawa" required>
            </label>
            <label class="admin-field">
              <span>Dipilih / difoto oleh <abbr class="req-mark" title="Wajib diisi">*</abbr></span>
              <select id="photo-author" name="author">
                <option value="Ayah">Ayah</option>
                <option value="Bunda">Bunda</option>
                <option value="Zain">Zain</option>
                <option value="Maryam">Maryam</option>
                <option value="Keluarga">Keluarga</option>
              </select>
            </label>
            <label class="admin-field admin-span-2">
              <span>URL foto (https://, link Google Drive publik, atau foto bawaan di bawah) <abbr class="req-mark" title="Wajib diisi">*</abbr></span>
              <input id="photo-url" name="imageUrl" type="text" maxlength="2048" placeholder="https://... atau images/..." required>
            </label>
            <div class="admin-span-2">
              <p class="admin-sub-label">Pilih cepat dari galeri bawaan</p>
              <div class="admin-pickers" data-photo-pickers></div>
            </div>
            <label class="admin-field admin-span-2">
              <span>Deskripsi singkat foto <abbr class="req-mark" title="Wajib diisi">*</abbr></span>
              <input id="photo-alt" name="altText" type="text" maxlength="200" placeholder="Jelaskan apa yang terlihat di foto" required>
            </label>
            <label class="admin-field admin-span-2">
              <span>Catatan di balik foto (opsional)</span>
              <textarea id="photo-caption" name="caption" rows="2" maxlength="400" placeholder="Cerita singkat saat memotret momen ini..."></textarea>
            </label>
            <div class="admin-preview admin-span-2" data-preview-wrap>
              <span class="img-frame admin-preview-frame">
                <img data-photo-preview alt="Pratinjau foto galeri">
              </span>
            </div>
            <label class="admin-check">
              <input id="photo-featured" name="featured" type="checkbox">
              <span>Tampilkan sebagai foto unggulan</span>
            </label>
            <label class="admin-check">
              <input id="photo-published" name="published" type="checkbox" checked>
              <span>Langsung tayangkan di galeri</span>
            </label>
          </div>
          <p class="admin-feedback" data-photo-feedback role="alert" hidden></p>
          <div class="admin-form-actions">
            <button type="submit" class="btn btn-primary" data-photo-submit>Simpan foto</button>
            <button type="button" class="btn" data-photo-cancel hidden>Batal edit</button>
          </div>
        </form>

        <div class="admin-list-wrap">
          <div class="admin-list-head">
            <h2 class="admin-card-title">Koleksi galeri</h2>
            <button type="button" class="btn under" data-seed-photos hidden>Muat 3 foto contoh</button>
          </div>
          <div class="admin-photo-grid" data-admin-photos-list></div>
        </div>
      </div>

      <div class="admin-panel" role="tabpanel" data-admin-panel="settings" hidden>
        <form class="admin-form" data-settings-form novalidate>
          <h2 class="admin-card-title">Teks utama &amp; kanal sosial</h2>
          <p class="admin-note">Perubahan di sini langsung menggantikan teks bawaan di beranda dan bagian bawah semua halaman. Kolom bertanda <abbr class="req-mark" title="Wajib diisi">*</abbr> wajib diisi.</p>
          <div class="admin-form-grid">
            <label class="admin-field admin-span-2">
              <span>Caption foto sampul utama <abbr class="req-mark" title="Wajib diisi">*</abbr></span>
              <input id="set-cover-caption" name="coverCaption" type="text" maxlength="140" required>
            </label>
            <label class="admin-field admin-span-2">
              <span>Kalimat pembuka beranda <abbr class="req-mark" title="Wajib diisi">*</abbr></span>
              <textarea id="set-opening-copy" name="openingCopy" rows="2" maxlength="320" required></textarea>
            </label>
            <label class="admin-field admin-span-2">
              <span>Catatan footer baris 1 <abbr class="req-mark" title="Wajib diisi">*</abbr></span>
              <input id="set-notice-1" name="noticeLine1" type="text" maxlength="180" required>
            </label>
            <label class="admin-field admin-span-2">
              <span>Catatan footer baris 2 <abbr class="req-mark" title="Wajib diisi">*</abbr></span>
              <input id="set-notice-2" name="noticeLine2" type="text" maxlength="180" required>
            </label>
            <label class="admin-field">
              <span>Handle YouTube <abbr class="req-mark" title="Wajib diisi">*</abbr></span>
              <input id="set-yt-handle" name="youtubeHandle" type="text" maxlength="80" placeholder="@jejakempatlangkah" required>
            </label>
            <label class="admin-field">
              <span>URL YouTube (https://) <abbr class="req-mark" title="Wajib diisi">*</abbr></span>
              <input id="set-yt-url" name="youtubeUrl" type="url" maxlength="512" placeholder="https://www.youtube.com/@jejakempatlangkah" required>
            </label>
            <label class="admin-field">
              <span>Handle Instagram <abbr class="req-mark" title="Wajib diisi">*</abbr></span>
              <input id="set-ig-handle" name="instagramHandle" type="text" maxlength="80" placeholder="@jejakempatlangkah" required>
            </label>
            <label class="admin-field">
              <span>URL Instagram (https://) <abbr class="req-mark" title="Wajib diisi">*</abbr></span>
              <input id="set-ig-url" name="instagramUrl" type="url" maxlength="512" placeholder="https://www.instagram.com/jejakempatlangkah" required>
            </label>
          </div>

          <div class="admin-featured-section" data-featured-section>
            <div class="admin-featured-head">
              <div>
                <h3 class="admin-card-title admin-featured-title">8 perjalanan terbaik di Beranda</h3>
                <p class="admin-note">Pilih hingga 8 perjalanan yang tampil di jalur beranda dan atur urutannya dari atas ke bawah. Jika belum dipilih atau kurang dari 8, beranda otomatis melengkapi dengan cerita terbaru.</p>
              </div>
              <div class="admin-featured-meta">
                <span class="admin-featured-count" data-featured-count>0 / 8 dipilih</span>
                <button type="button" class="btn under" data-featured-reset>Otomatis 8 terbaru</button>
              </div>
            </div>
            <p class="admin-featured-hint" data-featured-hint role="status" hidden></p>
            <div class="admin-featured-selected" data-featured-selected></div>
            <div class="admin-featured-grid" data-featured-grid></div>
          </div>

          <p class="admin-feedback" data-settings-feedback role="alert" hidden></p>
          <div class="admin-form-actions">
            <button type="submit" class="btn btn-primary" data-settings-submit>Simpan pengaturan</button>
          </div>
        </form>
      </div>

      <div class="admin-panel" role="tabpanel" data-admin-panel="subscribers" hidden>
        <div class="admin-card">
          <div class="admin-subscribers-head">
            <div>
              <h2 class="admin-card-title">Daftar email pengikut</h2>
              <p class="admin-note">Alamat email dari pengunjung yang mengisi formulir <strong>Kabar episode baru</strong>. Daftar ini hanya dapat dilihat dan dikelola oleh admin.</p>
            </div>
            <div class="admin-subscribers-actions">
              <button type="button" class="btn btn-primary" data-subscribers-copy>Salin semua email</button>
              <button type="button" class="btn" data-subscribers-export>Unduh CSV</button>
              <button type="button" class="btn under" data-subscribers-refresh>Muat ulang</button>
            </div>
          </div>
          <p class="admin-feedback" data-subscribers-feedback role="status" hidden></p>
          <div class="admin-subscribers-list" data-subscribers-list></div>
        </div>
      </div>
    </div>

    <div class="admin-modal" role="dialog" aria-modal="true" aria-labelledby="confirm-title" data-confirm-dialog hidden>
      <div class="admin-modal-card">
        <h2 id="confirm-title" class="admin-card-title" data-confirm-title>Konfirmasi</h2>
        <p class="admin-note" data-confirm-message></p>
        <div class="admin-form-actions">
          <button type="button" class="btn btn-danger-solid" data-confirm-ok>Ya, hapus</button>
          <button type="button" class="btn" data-confirm-cancel>Batal</button>
        </div>
      </div>
    </div>
  </section>`;
}
