import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PAGES } from '../src/data/pages.js';
import { ISLANDS, ISLAND_BY_ID } from '../src/data/islands.js';
import { LETTERS, LETTER_BY_ID } from '../src/data/letters.js';
import { SEASONS } from '../src/data/seasons.js';
import { SAILINGS } from '../src/data/sailings.js';
import { SITE } from '../src/data/theme.js';
import { buildShellFileSvg } from '../src/data/artwork.js';
import { renderDocument } from '../src/templates/layout.js';
import {
  renderHomePage,
  renderAtlasPage,
  renderPassagePage,
  renderPackingPage,
  renderCostsPage,
  renderTipsPage,
  renderNewsletterPage,
  renderIslandPage,
  renderLetterPage,
  renderAdminPage,
  renderDynamicDestinationPage,
} from '../src/templates/pages.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const SRC_DIR = path.join(ROOT, 'src');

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

function escapeXml(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

async function copyDir(from, to) {
  await fs.mkdir(to, { recursive: true });
  const entries = await fs.readdir(from, { withFileTypes: true }).catch(() => []);
  for (const entry of entries) {
    const srcPath = path.join(from, entry.name);
    const dstPath = path.join(to, entry.name);
    if (entry.isDirectory()) {
      await copyDir(srcPath, dstPath);
    } else {
      await fs.copyFile(srcPath, dstPath);
    }
  }
}

function renderPageBody(page) {
  switch (page.file) {
    case 'index.html':
      return renderHomePage();
    case 'peta-perjalanan.html':
      return renderAtlasPage();
    case 'rencana-kami.html':
      return renderPassagePage();
    case 'daftar-bawaan.html':
      return renderPackingPage();
    case 'estimasi-biaya.html':
      return renderCostsPage();
    case 'tips-keluarga.html':
      return renderTipsPage();
    case 'kabar-baru.html':
      return renderNewsletterPage();
    case 'admin.html':
      return renderAdminPage();
    case 'destinasi.html':
      return renderDynamicDestinationPage();
    default:
      if (page.islandId) {
        return renderIslandPage(ISLAND_BY_ID[page.islandId]);
      }
      if (page.letterId) {
        return renderLetterPage(LETTER_BY_ID[page.letterId]);
      }
      throw new Error(`Unknown page route: ${page.file}`);
  }
}

function buildSitemap(baseUrl) {
  const indexable = PAGES.filter((p) => !p.private);
  const urls = indexable
    .map((p) => {
      const loc = baseUrl
        ? p.file === 'index.html'
          ? baseUrl
          : `${baseUrl}${p.file}`
        : p.file;
      return `  <url>\n    <loc>${escapeXml(loc)}</loc>\n  </url>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

function buildRobots(baseUrl) {
  const lines = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin.html',
  ];
  if (baseUrl) {
    lines.push(`Sitemap: ${baseUrl}sitemap.xml`);
  }
  return `${lines.join('\n')}\n`;
}

function buildClientDataModule() {
  const payload = {
    site: SITE,
    islands: ISLANDS.map((isl) => ({
      id: isl.id,
      ordinal: isl.ordinal,
      name: isl.name,
      region: isl.region,
      topic: isl.topic,
      defaultDays: isl.defaultDays,
      file: isl.file,
      letterFile: isl.letterFile,
      anchor: isl.anchor,
      image: isl.image,
      imageAlt: isl.imageAlt,
      detailImage: isl.detailImage,
      detailAlt: isl.detailAlt,
      postcard: isl.postcard,
      roomName: isl.roomName,
      roomRate: isl.roomRate,
      visitName: isl.visitName,
      visitRate: isl.visitRate,
      pack: isl.pack,
      singleDay: isl.singleDay,
      days: isl.days,
      practical: {
        title: isl.guide.practicalTitle,
        intro: isl.guide.practicalIntro,
        stayHeading: isl.guide.stayHeading,
        stayBody: isl.guide.stayBody,
        rainHeading: isl.guide.rainHeading,
        rainBody: isl.guide.rainBody,
        walkTitle: isl.guide.walkTitle,
        walkMeta: isl.guide.walkMeta,
        lunchTitle: isl.guide.lunchTitle,
        lunchBody: isl.guide.lunchBody,
      },
      guide: {
        headline: isl.guide.headline,
        standfirst: isl.guide.standfirst,
        story: isl.guide.story,
        detailCaption: isl.guide.detailCaption,
        walkTitle: isl.guide.walkTitle,
        walkMeta: isl.guide.walkMeta,
        walkSteps: isl.guide.walkSteps,
        lunchTitle: isl.guide.lunchTitle,
        lunchBody: isl.guide.lunchBody,
        keepsakeTitle: isl.guide.keepsakeTitle,
        keepsakeBody: isl.guide.keepsakeBody,
        practicalTitle: isl.guide.practicalTitle,
        practicalIntro: isl.guide.practicalIntro,
        stayBody: isl.guide.stayBody,
        rainBody: isl.guide.rainBody,
        practicalRates: isl.guide.practicalRates,
        scheduleHeading: isl.guide.scheduleHeading,
      },
    })),
    letters: LETTERS,
    seasons: SEASONS,
    sailings: SAILINGS,
    pages: PAGES,
  };
  return `// Generated by scripts/build.mjs from src/data/\nexport const DATA = ${JSON.stringify(payload)};\n`;
}

async function build() {
  const baseUrl = normalizeBaseUrl(process.env.SITE_URL || '');

  await fs.mkdir(PUBLIC_DIR, { recursive: true });
  const existingEntries = await fs.readdir(PUBLIC_DIR, { withFileTypes: true }).catch(() => []);
  for (const entry of existingEntries) {
    if (entry.name === 'assets') continue;
    await fs.rm(path.join(PUBLIC_DIR, entry.name), { recursive: true, force: true });
  }

  await copyDir(path.join(SRC_DIR, 'assets', 'fonts'), path.join(PUBLIC_DIR, 'fonts'));
  await copyDir(path.join(SRC_DIR, 'assets', 'images'), path.join(PUBLIC_DIR, 'images'));
  await fs.copyFile(
    path.join(SRC_DIR, 'assets', 'images', 'favicon.ico'),
    path.join(PUBLIC_DIR, 'favicon.ico')
  );

  await fs.writeFile(
    path.join(PUBLIC_DIR, 'images', 'shell.svg'),
    buildShellFileSvg('#133961'),
    'utf8'
  );
  await fs.writeFile(
    path.join(PUBLIC_DIR, 'images', 'shell-vermilion.svg'),
    buildShellFileSvg('#a33221'),
    'utf8'
  );

  await fs.copyFile(
    path.join(SRC_DIR, 'styles', 'styles.css'),
    path.join(PUBLIC_DIR, 'styles.css')
  );
  await fs.copyFile(
    path.join(SRC_DIR, 'scripts', 'app.js'),
    path.join(PUBLIC_DIR, 'app.js')
  );
  await fs.copyFile(
    path.join(SRC_DIR, 'scripts', 'firebase.js'),
    path.join(PUBLIC_DIR, 'firebase.js')
  );
  await fs.copyFile(
    path.join(SRC_DIR, 'scripts', 'content-sync.js'),
    path.join(PUBLIC_DIR, 'content-sync.js')
  );
  await fs.copyFile(
    path.join(SRC_DIR, 'scripts', 'admin.js'),
    path.join(PUBLIC_DIR, 'admin.js')
  );
  const firebaseCfgPath = path.join(ROOT, 'firebase-applet-config.json');
  try {
    await fs.access(firebaseCfgPath);
    await fs.copyFile(firebaseCfgPath, path.join(PUBLIC_DIR, 'firebase-applet-config.json'));
  } catch {
    // Config not provisioned yet
  }
  await fs.writeFile(
    path.join(PUBLIC_DIR, 'data.js'),
    buildClientDataModule(),
    'utf8'
  );

  for (const page of PAGES) {
    const bodyHtml = renderPageBody(page);
    const html = renderDocument({
      page,
      bodyHtml,
      baseUrl,
      isHome: page.file === 'index.html',
    });
    await fs.writeFile(path.join(PUBLIC_DIR, page.file), html, 'utf8');
  }

  await fs.writeFile(path.join(PUBLIC_DIR, 'sitemap.xml'), buildSitemap(baseUrl), 'utf8');
  await fs.writeFile(path.join(PUBLIC_DIR, 'robots.txt'), buildRobots(baseUrl), 'utf8');
  await fs.writeFile(path.join(PUBLIC_DIR, '.nojekyll'), '', 'utf8');

  const indexableCount = PAGES.filter((p) => !p.private).length;
  console.log(
    `Built ${PAGES.length} pages (${indexableCount} indexable) into public/${
      baseUrl ? ` with SITE_URL=${baseUrl}` : ''
    }`
  );
}

build().catch((err) => {
  console.error(err);
  process.exit(1);
});
