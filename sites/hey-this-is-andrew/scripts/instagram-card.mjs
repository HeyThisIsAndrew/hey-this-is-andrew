// Local-only typography and compositing. No remote fonts, images or APIs.
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';

export const sizes = {
  '4:3': { width: 1440, height: 1080 },
  '3:4': { width: 1080, height: 1440 },
};

export function headline(title) {
  const clean = title?.replace(/\s+/g, ' ').trim();
  if (!clean) throw new Error('The story has no title.');
  const divider = clean.indexOf(' | ');
  return divider < 0 ? [clean, ''] : [clean.slice(0, divider), clean.slice(divider + 3)];
}

const asset = async file => (await readFile(new URL('../' + file, import.meta.url))).toString('base64');

export async function openRenderer() {
  const [logo, display, mono, inter] = await Promise.all([
    'src/assets/brand-logos/hey-thisisandrew.png', 'public/fonts/barlow-condensed-700.woff2',
    'public/fonts/jetbrains-mono-latin.woff2', 'public/fonts/inter.woff2',
  ].map(asset));
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ offline: true, deviceScaleFactor: 1 });

  async function render({ title, kind, destination }, input, ratio) {
    if (!Object.hasOwn(sizes, ratio)) throw new Error('Choose 4:3 or 3:4.');
    const [main, sub] = headline(title);
    const { width, height } = sizes[ratio];
    const { data, info } = await sharp(input).rotate().resize({
      width: 1800, height: 1800, fit: 'inside', withoutEnlargement: true,
    }).png().toBuffer({ resolveWithObject: true });
    const art = 'data:image/png;base64,' + data.toString('base64');
    const landscape = width > height;
    // Keep square/tall photos beside the headline in wide mode. A widescreen
    // still gets the full band. Only the decorative blurred background bleeds.
    const side = landscape && info.width / info.height < 1.5;
    const frameHeight = landscape ? 604 : Math.min(878, Math.max(608, Math.round(width * info.height / info.width) + 6));
    await page.setViewportSize({ width, height });
    await page.setContent(`<!doctype html><html lang="en"><meta charset="utf-8"><style>
      @font-face{font-family:Display;src:url(data:font/woff2;base64,${display});font-weight:700}
      @font-face{font-family:Mono;src:url(data:font/woff2;base64,${mono});font-weight:100 800}
      @font-face{font-family:Inter;src:url(data:font/woff2;base64,${inter});font-weight:100 900}
      *{margin:0;box-sizing:border-box}
      body{background:#070809;color:#fafafa;overflow:hidden}
      .wash{position:absolute;inset:-100px;background:center/cover url(${art});filter:blur(60px) saturate(.85) brightness(.38)}
      .card{position:absolute;inset:0;display:grid;grid-template-rows:${landscape ? 120 : 150}px 1fr ${landscape ? 92 : 114}px;
        background:linear-gradient(145deg,#080909de,transparent 60%),linear-gradient(transparent 32%,#050606ed 100%)}
      header,footer{margin:0 64px;display:flex;align-items:center;justify-content:space-between}
      header img{width:${landscape ? 236 : 278}px}
      header span,footer span{display:flex;align-items:center;gap:18px;font:700 27px/1 Mono;letter-spacing:.095em}
      header svg{width:36px;height:36px}
      section{display:grid;min-height:0;grid-template-rows:${frameHeight}px 1fr}
      figure{position:relative;min-height:0;border-bottom:6px solid #f0efec;background:#0003;overflow:hidden}
      figure .wash{filter:blur(34px) brightness(.36)}
      figure img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
      article{display:flex;align-items:center;padding:24px 64px;min-height:0;min-width:0}
      hgroup{width:100%;overflow-wrap:normal;text-wrap:balance}
      h1{font:700 96px/.99 Display;text-transform:uppercase;letter-spacing:-.012em}
      p{font:500 38px/1.18 Inter;color:#e2e2e2;margin-top:22px}
      p:empty{display:none}
      footer{border-top:2px solid #ffffff42}
      footer span{font-size:23px;letter-spacing:.11em;color:#d5d5d5}
      footer span:first-child{letter-spacing:.025em;text-transform:uppercase}
      .side section{grid-template-rows:1fr;grid-template-columns:52% 48%;padding:18px 0 34px}
      .side figure{border:none;border-right:6px solid #f0efec}
      .side article{padding:20px 54px 20px 48px}
      .side hgroup{text-wrap:pretty}
    </style><body>
      <div class="wash"></div><div class="card${side ? ' side' : ''}">
        <header><img src="data:image/png;base64,${logo}" alt="Hey This Is Andrew">
          <span><svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="2.6">
          ${kind === 'video'
            ? '<circle cx="18" cy="18" r="15"/><path d="M15 11L25 18L15 25Z" stroke="none" fill="currentColor"/>'
            : '<path d="M5 3H31V33H5Z M10 10H26 M10 17H26 M10 24H20"/>'}
          </svg>NEW ${kind === 'video' ? 'VIDEO' : 'ARTICLE'}</span>
        </header>
        <section><figure><div class="wash"></div><img src="${art}" alt=""></figure>
        <article><hgroup><h1></h1><p></p></hgroup></article></section>
        <footer><span>@hey_thisisandrew</span><span><b></b>
          <svg viewBox="0 0 25 25" width="25" height="25" fill="none" stroke="currentColor" stroke-width="3"><path d="M3 22L22 3M5 3H22V20"/></svg>
        </span></footer>
      </div></body></html>`);
    const layout = await page.evaluate(async ({ main, sub, destination }) => {
      const h1 = document.querySelector('h1'), p = document.querySelector('p');
      h1.textContent = main;
      p.textContent = sub;
      document.querySelector('footer b').textContent = destination;
      await Promise.all([...document.images].map(i => i.decode()));
      await document.fonts.ready;
      const box = document.querySelector('article'), group = document.querySelector('hgroup');
      const padding = parseFloat(getComputedStyle(box).paddingTop) * 2;
      const maxSize = box.closest(".side") && main.length > 45 ? 94 : 168;
      for (let size = maxSize; size >= 38; size -= 2) {
        h1.style.fontSize = size + 'px';
        p.style.fontSize = Math.max(26, Math.min(46, Math.round(size * .44))) + 'px';
        if (group.offsetHeight <= box.clientHeight - padding && group.scrollWidth <= group.clientWidth) {
          const img = document.querySelector('figure img');
          const scale = Math.min(img.width / img.naturalWidth, img.height / img.naturalHeight);
          return { size, fit: getComputedStyle(img).objectFit,
            imageWidth: img.naturalWidth * scale, imageHeight: img.naturalHeight * scale,
            frameWidth: img.width, frameHeight: img.height };
        }
      }
      throw new Error('Title too long to fit at a readable size. Shorten the display title with --title.');
    }, { main, sub, destination });
    const shot = await page.screenshot({ type: 'png' });
    const jpeg = await sharp(shot).jpeg({ quality: 94, chromaSubsampling: '4:4:4', progressive: true }).toBuffer();
    return { jpeg, layout };
  }
  return { render, close: () => browser.close() };
}
