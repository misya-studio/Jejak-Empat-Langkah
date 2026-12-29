import { SITE } from '../data/theme.js';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeBaseUrl(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.href.endsWith('/') ? parsed.href : `${parsed.href}/`;
  } catch {
    return '';
  }
}

function buildJsonLd(page, pageUrl, imageUrl) {
  if (page.private) return '';
  const fullTitle = `${page.title} — ${SITE.name}`;
  const data = {
    '@context': 'https://schema.org',
    '@type': page.type || 'WebPage',
    name: fullTitle,
    description: page.description,
    inLanguage: 'id-ID',
  };
  if (page.type === 'Article' || page.type === 'BlogPosting') {
    data.headline = page.title;
  }
  if (pageUrl) {
    data.url = pageUrl;
  }
  if (imageUrl) {
    data.image = imageUrl;
  }
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
}

export function renderDocument({ page, bodyHtml, baseUrl = '', isHome = false }) {
  const publishedBase = normalizeBaseUrl(baseUrl);
  const fullTitle = `${page.title} — ${SITE.name}`;
  const pageUrl = publishedBase ? (page.file === 'index.html' ? publishedBase : `${publishedBase}${page.file}`) : '';
  const imageUrl = publishedBase ? new URL(page.shareImage, publishedBase).toString() : page.shareImage;
  const robotsMeta = page.private
    ? '<meta name="robots" content="noindex,follow">'
    : '<meta name="robots" content="index,follow">';

  const canonicalTag = pageUrl ? `\n  <link rel="canonical" href="${escapeHtml(pageUrl)}">` : '';
  const ogUrlTag = pageUrl ? `\n  <meta property="og:url" content="${escapeHtml(pageUrl)}">` : '';
  const ogType = page.type === 'Article' || page.type === 'BlogPosting' ? 'article' : 'website';
  const jsonLd = buildJsonLd(page, pageUrl, publishedBase ? imageUrl : '');

  const navLinks = [
    { label: 'Beranda', href: 'index.html', key: 'home' },
    { label: 'Catatan', href: 'catatan-ujung-kulon.html', key: 'letters' },
    { label: 'Peta', href: 'peta-perjalanan.html', key: 'atlas' },
    { label: 'Tips', href: 'tips-keluarga.html', key: 'tips' },
    { label: 'Galeri', href: 'rencana-kami.html', key: 'gallery' },
  ];

  const footerLinks = [
    { label: 'Beranda', href: 'index.html' },
    { label: 'Catatan', href: 'catatan-ujung-kulon.html' },
    { label: 'Peta perjalanan', href: 'peta-perjalanan.html' },
    { label: 'Galeri foto', href: 'rencana-kami.html' },
    { label: 'Tips keluarga', href: 'tips-keluarga.html' },
    { label: 'Yang kami bawa', href: 'daftar-bawaan.html' },
    { label: 'Gambaran biaya', href: 'estimasi-biaya.html' },
    { label: 'Kabar baru', href: 'kabar-baru.html' },
    { label: 'Admin', href: 'admin.html' },
  ];

  const loaderMarkup = isHome
    ? `<div class="cover-loader" data-cover-loader aria-hidden="true">
    <div class="loader-emblem">
      <span class="loader-ring loader-ring-outer"></span>
      <span class="loader-ring loader-ring-inner"></span>
      <img class="loader-shell" src="images/logo-jejak.png" alt="" width="136" height="136">
    </div>
  </div>`
    : '';

  const loaderInlineBoot = isHome
    ? `<script>(function(){try{if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;if(sessionStorage.getItem('jejak-loader-seen'))return;document.documentElement.classList.add('has-loader');}catch(e){}})();</script>`
    : '';

  const { youtube, instagram } = SITE.socials;

  return `<!DOCTYPE html>
<html lang="id"${publishedBase ? ` data-site-base="${escapeHtml(publishedBase)}"` : ''}>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(fullTitle)}</title>
  <meta name="description" content="${escapeHtml(page.description)}">
  ${robotsMeta}${canonicalTag}
  <meta property="og:site_name" content="${escapeHtml(SITE.name)}">
  <meta property="og:type" content="${ogType}">
  <meta property="og:title" content="${escapeHtml(fullTitle)}">
  <meta property="og:description" content="${escapeHtml(page.description)}">
  <meta property="og:image" content="${escapeHtml(imageUrl)}">${ogUrlTag}
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(fullTitle)}">
  <meta name="twitter:description" content="${escapeHtml(page.description)}">
  <meta name="twitter:image" content="${escapeHtml(imageUrl)}">
  <link rel="icon" type="image/png" sizes="32x32" href="images/favicon-32.png">
  <link rel="icon" type="image/png" sizes="192x192" href="images/favicon-192.png">
  <link rel="shortcut icon" href="favicon.ico">
  <link rel="apple-touch-icon" sizes="180x180" href="images/apple-touch-icon.png">
  <link rel="preload" href="fonts/libre-caslon-display-400-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="fonts/dm-sans-500-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="styles.css">
  ${jsonLd}
  ${loaderInlineBoot}
</head>
<body data-page="${escapeHtml(page.file)}" data-nav="${escapeHtml(page.nav)}">
  <a class="skip-link" href="#main">Loncat ke isi</a>
  ${loaderMarkup}
  <header class="site-header">
    <a class="logo" href="index.html"${page.file === 'index.html' ? ' aria-current="page"' : ''}>
      <img class="logo-mark" src="images/logo-jejak.png" alt="" width="44" height="44" decoding="async">
      <span class="logo-name">${escapeHtml(SITE.name)}</span>
    </a>
    <nav class="site-nav" aria-label="Navigasi utama">
      ${navLinks
        .map(
          (item) =>
            `<a class="nav-link${page.nav === item.key ? ' is-current' : ''}" href="${item.href}"${
              page.nav === item.key ? ' aria-current="page"' : ''
            }>${escapeHtml(item.label)}</a>`
        )
        .join('\n      ')}
    </nav>
  </header>
  <main id="main" class="page-main" tabindex="-1">
${bodyHtml}
  </main>
  <footer class="site-footer">
    <div class="footer-inner">
      <div class="footer-brand">
        <a class="footer-logo" href="index.html">
          <img class="footer-logo-mark" src="images/logo-jejak.png" alt="" width="44" height="44" decoding="async">
          <span>${escapeHtml(SITE.name)}</span>
        </a>
        <p class="footer-notice"><span data-site-notice-1>${escapeHtml(SITE.noticeLine1)}</span><br><span data-site-notice-2>${escapeHtml(SITE.noticeLine2)}</span></p>
        <div class="footer-socials" aria-label="Kanal media sosial">
          <a class="footer-social-link" data-social-yt-link href="${escapeHtml(youtube.url)}" target="_blank" rel="noopener noreferrer">YouTube · <span data-social-yt-handle>${escapeHtml(youtube.handle)}</span></a>
          <span class="footer-sep" aria-hidden="true">/</span>
          <a class="footer-social-link" data-social-ig-link href="${escapeHtml(instagram.url)}" target="_blank" rel="noopener noreferrer">Instagram · <span data-social-ig-handle>${escapeHtml(instagram.handle)}</span></a>
        </div>
      </div>
      <nav class="footer-nav" aria-label="Navigasi bawah">
        ${footerLinks
          .map(
            (item) =>
              `<a class="footer-link" href="${item.href}"${
                item.href === 'admin.html' ? ' data-full-nav' : ''
              }>${escapeHtml(item.label)}</a>`
          )
          .join('\n        ')}
      </nav>
    </div>
  </footer>
  <div class="live-region" role="status" aria-live="polite" aria-atomic="true" data-live-region></div>
  <script type="module" src="app.js"></script>
  ${
    page.file === 'admin.html'
      ? '<script type="module" src="admin.js"></script>'
      : '<script type="module" src="content-sync.js"></script>'
  }
</body>
</html>
`;
}
