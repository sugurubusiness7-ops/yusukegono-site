// Run "node build.mjs [output-directory]". The source of titles, years, image
// dimensions, display order and contact details is the editable index.html.
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const output = process.argv[2] ? resolve(process.argv[2]) : join(root, 'public');
assert(output !== root && !root.startsWith(output + sep)
  && !['img', 'media', 'en', 'works'].includes(relative(root, output).split(sep)[0]),
  'Choose an output directory separate from the sources');
const origin = 'https://yusukegono.com';
const lastmod = '2026-12-14';
const source = readFileSync(join(root, 'index.html'), 'utf8');
const graph = JSON.parse(source.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
const entity = type => graph.find(node => node['@type'] === type);
const attr = (tag, key) => tag.match(new RegExp(' ' + key + '="([^"]*)"'))?.[1];
const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
const route = (lang, work) => (lang === 'ja' ? '/' : '/en/') + (work ? `works/${work.slug}/` : '');
const url = (lang, work) => origin + route(lang, work);
const other = lang => lang === 'ja' ? 'en' : 'ja';
const locale = { ja: 'ja_JP', en: 'en_US' };
const descriptionTag = source.match(/<meta name="description"[^>]+>/)[0];
const homeDescription = { ja: attr(descriptionTag, 'content'), en: attr(descriptionTag, 'data-en') };
const homeTitle = { ja: source.match(/<title>(.*?)<\/title>/)[1], en: 'Yusuke Gono (後野祐介) | Digital Artist' };
const medium = { ja: 'デジタルペインティング', en: 'Digital painting' };
const press = source.match(/class="press"[^>]*>\s*<a [^>]*href="([^"]+)"/)?.[1];

// Descriptions of what is visible, without assigning an interpretation to the artist.
const captions = {
  meeting: {
    ja: 'オレンジの地に、緑や青、ピンクの葉や手のようなかたちが幾重にも重なる。',
    en: 'Green, blue and pink shapes resembling leaves and hands overlap on orange.'
  },
  nature: {
    ja: '淡い緑の地に、青緑から深い緑まで、芽や葉を思わせるかたちが広がる。',
    en: 'Shapes like leaves and shoots spread in shades of turquoise and dark green.'
  },
  'ninna-love': {
    ja: '黄色い背景に二人の黒いシルエット。「仁和」と「LOVE」と書かれた緑のかばんを提げている。',
    en: 'Two black silhouettes on yellow carry green bags marked “仁和” and “LOVE”.'
  },
  'love-shape': {
    ja: '白い余白を挟んで、オレンジや水色、緑のハートがさまざまな向きに並ぶ。',
    en: 'Orange, pale blue and green hearts point in different directions across white space.'
  },
  'yet-to-meet': {
    ja: 'オレンジの地に青や緑のかたちが折り重なり、星や「PEACE」の文字が点在する。',
    en: 'Stars and the word “PEACE” appear among overlapping blue and green shapes on orange.'
  },
  akhenaten: {
    ja: '黄色い画面いっぱいに、細い線で描かれた正面の顔と横顔が上下を反転しながら繰り返される。',
    en: 'Fine lines trace repeating faces and profiles, upright and inverted, on yellow.'
  },
  'ars-longa': {
    ja: '赤とオレンジの大きな色面に、葉の連なりや手のような模様とラテン語の文字が重なる。',
    en: 'Leafy stems, hand-like shapes and Latin lettering cross broad areas of red and orange.'
  },
  fuji: {
    ja: '色とりどりの細い線が絡み合って山のかたちをつくり、頂に大きな赤い円が重なる。',
    en: 'Fine lines of many colours form a mountain beneath a large red disc.'
  },
  moon: {
    ja: '黒い画面の中央に小さな円が浮かび、その内側にだけ白と黒の筆跡が見える。',
    en: 'Black and white strokes fill a small circle at the centre of a black field.'
  },
  'blue-planet': {
    ja: '白地に何度も描かれた青い輪を、水色と濃い青の線が水平に横切る。',
    en: 'Horizontal strokes of cyan and deep blue cross a cluster of blue rings on white.'
  },
  'small-lives': {
    ja: '黄緑と鮮やかなピンクの境界がギザギザに連なり、色とりどりの花のようなかたちが散らばる。',
    en: 'Bright, flower-like forms scatter below a jagged edge where pink meets lime green.'
  }
};

const works = Array.from(source.matchAll(/<a class="work"[^>]*>\s*<img [^>]+>/g), ([card]) => {
  const slug = attr(card, 'data-work');
  const original = graph.find(node => node['@type'] === 'VisualArtwork' && node.image === origin + attr(card, 'src'));
  assert(original && captions[slug], `Missing artwork or description for ${slug}`);
  return {
    slug, name: { ja: original.name, en: original.alternateName }, year: original.dateCreated, caption: captions[slug],
    image: original.image, full: original.image.replace('-1200.jpg', '-2400.jpg'),
    width: attr(card, 'width'), height: attr(card, 'height')
  };
});
assert.equal(new Set(works.map(w => w.slug)).size, graph.filter(n => n['@type'] === 'VisualArtwork').length);
assert(works.length && homeDescription.en && homeDescription.ja);

function metadata(lang, work) {
  const ja = lang === 'ja';
  const name = work?.name[lang];
  const title = !work ? homeTitle[lang] : ja
    ? `${name}｜後野祐介（Yusuke Gono）` : `${name} | Yusuke Gono (後野祐介)`;
  const description = !work ? homeDescription[lang] : ja
    ? `後野祐介のデジタルペインティング《${name}》（${work.year}年）。${work.caption.ja}`
    : `“${name}” (${work.year}), a digital painting by Yusuke Gono. ${work.caption.en}`;
  const image = work?.image ?? origin + '/img/og.jpg';
  const alt = (work?.caption ?? captions.meeting)[lang];
  const canonical = url(lang, work);
  const alternates = { ja: url('ja', work), en: url('en', work), 'x-default': url('ja', work) };
  const social = {
    'og:type': work ? 'article' : 'website', 'og:site_name': 'Yusuke Gono', 'og:url': canonical,
    'og:title': title, 'og:description': description, 'og:image': image, 'og:image:type': 'image/jpeg',
    'og:image:width': work?.width ?? '1200', 'og:image:height': work?.height ?? '630', 'og:image:alt': alt,
    'og:locale': locale[lang], 'og:locale:alternate': locale[other(lang)],
    'twitter:card': 'summary_large_image', 'twitter:title': title, 'twitter:description': description,
    'twitter:image': image, 'twitter:image:alt': alt
  };
  const head = [
    `<title>${escape(title)}</title>`,
    `<meta name="description" content="${escape(description)}" data-ja="${homeDescription.ja}" data-en="${homeDescription.en}">`,
    '<meta name="robots" content="max-image-preview:large">',
    `<link rel="canonical" href="${canonical}">`,
    ...Object.entries(alternates).map(([lang, href]) => `<link rel="alternate" hreflang="${lang}" href="${href}">`),
    ...Object.entries(social).map(([key, value]) =>
      `<meta ${key.startsWith('og:') ? 'property' : 'name'}="${key}" content="${escape(value)}">`)
  ].join('\n');
  return { title, description, canonical, alternates, head };
}

function structuredData(lang, work, meta) {
  const ja = lang === 'ja';
  const website = entity('WebSite');
  const artist = {
    ...entity('Person'), name: ja ? '後野祐介' : 'Yusuke Gono',
    alternateName: [ja ? 'Yusuke Gono' : '後野祐介', 'ごの ゆうすけ'],
    jobTitle: ja ? 'デジタルアーティスト' : 'Digital artist',
    description: ja ? 'スマートフォンとタブレットで描くデジタルアーティスト。'
      : 'A digital artist who paints on a smartphone and tablet.'
  };
  const ref = node => ({ '@id': node['@id'] });
  const artwork = w => ({
    '@type': 'VisualArtwork', '@id': url('ja', w) + '#artwork',
    url: url(lang, w), name: w.name[lang], alternateName: w.name[other(lang)],
    dateCreated: w.year, artform: ja ? '絵画' : 'Painting', artMedium: medium[lang],
    creator: ref(artist), image: w.full, description: w.caption[lang]
  });
  const pieces = (work ? [work] : works).map(artwork);
  const page = {
    '@type': work ? 'ItemPage' : 'CollectionPage', '@id': meta.canonical + '#page',
    url: meta.canonical, inLanguage: lang, isPartOf: ref(website), name: meta.title,
    description: meta.description, dateModified: lastmod, about: ref(artist),
    mainEntity: work ? ref(pieces[0]) : ref(artist), image: work?.full ?? artist.image
  };
  const nodes = [website, artist, page, ...pieces];
  if (!work) {
    const event = entity('ExhibitionEvent');
    const [jp, en] = event.name.split(' / ');
    page.hasPart = pieces.map(ref);
    page.mentions = { '@id': origin + '/#exhibition' };
    nodes.push({
      ...event, ...page.mentions, name: ja ? jp : en, alternateName: ja ? en : jp,
      url: meta.canonical + '#exhibition',
      location: { ...event.location, name: ja ? event.location.name : 'Kuroshoin, Ninna-ji, Kyoto' },
      subjectOf: press ? { '@type': 'WebPage', url: press, inLanguage: 'ja' } : undefined
    });
  }
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }).replaceAll('<', '\\u003c');
}

// Localize real tag attributes as well as the text shown by the language CSS.
// The other values are retained for in-place language changes in gallery.js.
function homeBody(lang) {
  const body = source.slice(source.indexOf('<body'), source.indexOf('</body>'));
  return body.replace(/<img src="\/img\/art\/([\w-]+)-1200.jpg"[^>]+data-en="[^"]+"[^>]*>/g, (tag, slug) => {
    const caption = captions[slug];
    return tag.replace(/ alt="[^"]*"/, ` alt="${escape(caption.ja)}"`)
      .replace(/ data-en="[^"]*"/, ` data-en="${escape(caption.en)}"`);
  }).replace(/<[\w-]+ [^<>]* data-en="([^"]*)"[^<>]*>/g, (tag, en) => {
    const key = tag.includes(' alt=') ? 'alt' : 'aria-label';
    const subject = tag.match(/\?subject=([^"]+)"/)?.[1];
    const ja = subject ?? attr(tag, key);
    assert(ja, `Unrecognized bilingual tag: ${tag}`);
    const value = lang === 'ja' ? ja : en;
    return tag.replace(' data-en=', ` data-ja="${ja}" data-en=`)
      .replace(subject ? `?subject=${ja}"` : `${key}="${ja}"`,
        subject ? `?subject=${encodeURIComponent(value)}"` : `${key}="${value}"`);
  }).replace(/<a [^>]* data-lang="([^"]+)"[^>]*>/g, (tag, choice) =>
    tag.replace(/ aria-current="page"/, '').replace('>', choice === lang ? ' aria-current="page">' : '>')
  ).replace(/<a [^>]* data-work="([^"]+)"[^>]*>/g, (tag, slug) => {
    if (tag.includes(' data-scene=')) return tag;
    const work = works.find(w => w.slug === slug);
    assert(work, `Unknown work link: ${slug}`);
    const localized = tag.replace(/ href="[^"]*"/, ` href="${route(lang, work)}"`);
    return tag.includes('class="work"') ? localized.replace('>',
      ` data-caption-ja="${escape(work.caption.ja)}" data-caption-en="${escape(work.caption.en)}">`) : localized;
  });
}

// Details remain a useful page if scripting is unavailable. The template is
// inert until gallery.js can enhance the page with the full interactive viewer.
function detailBody(lang, work, body) {
  const ja = lang === 'ja';
  const i = works.indexOf(work);
  const prev = works[(i + works.length - 1) % works.length];
  const next = works[(i + 1) % works.length];
  const home = route(lang);
  const change = other(lang);
  const subject = ja ? `作品《${work.name.ja}》について` : `Inquiry about “${work.name.en}”`;
  const image = new URL(work.image).pathname;
  const full = new URL(work.full).pathname;
  const index = body.indexOf('>') + 1;
  const template = body.slice(index).replace('fetchpriority="high"', 'loading="lazy"')
    .replace(/<a [^>]* data-lang="([^"]+)"[^>]*>/g, (tag, choice) =>
      tag.replace(/ href="[^"]*"/, ` href="${route(choice, work)}"`));
  return `${body.slice(0, index)}
<main id="standalone" aria-labelledby="piece-title">
  <div>
    <a href="${home}#works">${ja ? '作品一覧' : 'All works'}</a>
    <a href="${route(change, work)}" hreflang="${change}">${ja ? 'English' : '日本語'}</a>
  </div>
  <article>
    <a href="${full}" aria-label="${ja ? '作品を拡大' : 'Full-size image'}">
      <img src="${image}" srcset="${image} 1200w, ${full} 2400w" sizes="92vw" width="${work.width}" height="${work.height}" alt="${escape(work.caption[lang])}" fetchpriority="high">
    </a>
    <h1 id="piece-title">${escape(work.name[lang])}</h1>
    <p><a href="${home}#about">${ja ? '後野祐介（Yusuke Gono）' : 'Yusuke Gono (後野祐介)'}</a> · <time>${work.year}</time> · ${medium[lang]}</p>
    <p>${escape(work.caption[lang])}</p>
    <a href="${entity('Person').email}?subject=${encodeURIComponent(subject)}">${ja ? 'この作品について問い合わせる' : 'Inquire about this work'}</a>
  </article>
  <div>
    <a href="${route(lang, prev)}" rel="prev">${ja ? '前の作品' : 'Previous'}</a>
    <span>${i + 1} / ${works.length}</span>
    <a href="${route(lang, next)}" rel="next">${ja ? '次の作品' : 'Next'}</a>
  </div>
</main>
<template id="home-template">${template}</template>
<script>
  // Restore the normal DOM before the deferred gallery script runs.
  { const home = document.getElementById('home-template'); home.replaceWith(home.content); }
</script>
`;
}

const detailStyles = `<style>
#standalone ~ :not(dialog) { display: none !important; }
#standalone { min-height: 100svh; background: #121210; color: #fff; padding: 0 var(--margin); display: grid; grid-template: auto 1fr auto / minmax(0, 1fr); }
#standalone > div { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding-block: .75rem; }
#standalone > div:last-child { border-top: 1px solid #444; }
#standalone article { align-self: center; padding-bottom: 1rem; }
#standalone img { max-height: 60svh; object-fit: contain; cursor: zoom-in; }
#standalone h1 { margin: 1.2rem 0 .5rem; font-size: clamp(1.15rem, 1.8vw, 1.8rem); line-height: 1.5; letter-spacing: normal; -webkit-text-stroke: 0; white-space: normal; overflow-wrap: anywhere; }
#standalone p, #standalone time { color: #d2d2ce; }
#standalone a { display: inline-block; padding-block: .65rem; text-decoration: underline; text-underline-offset: .3em; }
#standalone article > a:first-child { display: block; padding: 0; }
</style>`;

const headTemplate = source.slice(0, source.indexOf('</head>'))
  .replace(/<meta (?:name="(?:description|twitter:[^"]+|robots)"|property="og:[^"]+")[^>]*>\s*/g, '')
  .replace(/<link rel="(?:alternate|canonical)"[^>]*>\s*/g, '');
const homeImages = new Set();
for (const [img] of source.matchAll(/<img src="\/img\/[^>]*>/g)) {
  if (!attr(img, 'alt')) continue;
  const largest = attr(img, 'srcset')?.split(',').at(-1).trim().split(' ')[0];
  homeImages.add(origin + (largest ?? attr(img, 'src')));
}
const sitemap = [];

function emit(relative, data) {
  const file = join(output, relative);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, data);
}

for (const lang of ['ja', 'en']) {
  const body = homeBody(lang);
  for (const work of [null, ...works]) {
    const meta = metadata(lang, work);
    const head = headTemplate.replace('<html lang="ja">', `<html lang="${lang}">`)
      .replace(/<title>.*?<\/title>/, () => meta.head)
      .replace(/(<script type="application\/ld\+json">)[\s\S]*?<\/script>/,
        (_, start) => start + structuredData(lang, work, meta) + '</script>');
    const markup = work ? detailBody(lang, work, body) : body;
    emit(route(lang, work) + 'index.html',
      `${head}${work ? detailStyles + '\n' : ''}</head>\n${markup}</body>\n</html>\n`);

    const images = work ? [work.full] : [...homeImages];
    sitemap.push([
      '  <url>',
      `    <loc>${meta.canonical}</loc>`,
      `    <lastmod>${lastmod}</lastmod>`,
      ...Object.entries(meta.alternates).map(([key, href]) =>
        `    <xhtml:link rel="alternate" hreflang="${key}" href="${href}"/>`),
      ...images.map(src => `    <image:image><image:loc>${escape(src)}</image:loc></image:image>`),
      '  </url>'
    ].join('\n'));
  }
}
emit('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
  xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${sitemap.join('\n')}
</urlset>
`);

// Preserve original image and film URLs, while keeping source files and
// development-only pages out of the deployment.
function copy(file) {
  mkdirSync(dirname(join(output, file)), { recursive: true });
  copyFileSync(join(root, file), join(output, file));
}
function copyAssets(directory, extension) {
  for (const entry of readdirSync(join(root, directory), { withFileTypes: true })) {
    const file = join(directory, entry.name);
    if (entry.isDirectory()) copyAssets(file, extension);
    else if (entry.isFile() && extension.test(file)) copy(file);
  }
}
for (const file of ['favicon.svg', 'gallery.css', 'gallery.js', 'robots.txt']) copy(file);
copyAssets('img', /\.(jpg|webp)$/);
copyAssets('media', /\.mp4$/);
console.log(`Built ${sitemap.length} pages with localized metadata and image sitemap in ${output}`);

