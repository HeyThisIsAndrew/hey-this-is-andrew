import path from 'node:path';

// Exercise the real scroll camera, including a reverse crossing. Wait for its
// measured height so slow software rendering captures the same view as a GPU.
export async function captureScenes(browser, url, dir) {
  const errors = [];
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: width === 390 });
    try {
      const page = await context.newPage();
      page.on('pageerror', e => errors.push(String(e)));
      page.on('console', m => {
        if (m.type() === 'error' || /shader error|VALIDATE_STATUS|GL_INVALID/i.test(m.text())) errors.push(m.text());
      });
      await page.addInitScript(() => sessionStorage.setItem('venomslab_intro_seen', '1'));
      await page.goto(url, { waitUntil: 'networkidle' });
      await page.waitForSelector('html.v-world-3d');
      for (const [name, y] of [['spine',-49], ['above',-78.6], ['surface',-79.6], ['below',-80.3], ['roots',-83.1], ['return',-79.45]]) {
        // Invert the same smoothstep used between camera keyframes.
        let t = 0;
        if (name !== 'spine') {
          const fraction = (-y-77)/8;
          t = 3.5 + 0.5*(0.5-Math.sin(Math.asin(1-2*fraction)/3));
        } else t = 2;
        await page.evaluate(morph => {
          const header = Math.round(document.querySelector('#site-header')?.getBoundingClientRect().height || 0);
          const anchor = i => {
            const el = document.querySelector('[data-floor-index="'+i+'"]');
            return scrollY + el.getBoundingClientRect().top + Math.min(el.offsetHeight*0.22,innerHeight*0.28);
          };
          const i = Math.floor(morph);
          scrollTo({top:anchor(i)+(anchor(i+1)-anchor(i))*(morph-i)-header-innerHeight*0.36,behavior:'instant'});
        }, t);
        await page.waitForFunction(target => Math.abs(Number(document.querySelector('#venom-elevator-stage')?.dataset.cameraY)-target)<0.09, y, { timeout: 60000 });
        await page.waitForTimeout(name === 'below' ? 120 : 350);
        await page.screenshot({ path: path.join(dir, width+'-'+name+'.png'), timeout: 60000 });
        console.error('Captured', width, name, await page.locator('#venom-elevator-stage').getAttribute('data-camera-y'));
      }
    } catch (e) {
      errors.push(width+'px scene capture: '+String(e));
    } finally {
      await context.close();
    }
  }
  return errors;
}
