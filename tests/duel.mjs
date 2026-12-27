import assert from 'node:assert/strict';
export async function duel(browser, host, errors) {
  await host.locator('#duel').click();
  await host.locator('#roster').waitFor();
  const code = await host.locator('#roomCode').innerText();
  async function join() {
    const page = await browser.newPage({
      ignoreHTTPSErrors: true,
      isMobile: true,
      hasTouch: true,
      viewport: { width: 390, height: 844 },
    });
    page.on('pageerror', (e) => errors.push(e.message));
    page.setDefaultTimeout(12000);
    await page.goto(new URL('/controller?room=' + code, host.url()).href);
    return page;
  }
  const a = await join();
  await a.locator('#nickname').fill('Arif');
  await a.locator('#touchMode').tap();
  assert.equal(await a.locator('#remoteStart').isVisible(), false);
  const b = await join();
  await b.locator('#nickname').fill('Dewi');
  await b.locator('#touchMode').tap();
  const extra = await join();
  await extra.getByText(/sudah penuh/).waitFor();
  await extra.close();
  await host.locator('#start').waitFor();
  await host.screenshot({ path: 'test-results/duel-lobby.png' });
  await b.locator('#remoteStart').tap();
  await host.locator('#board').waitFor();
  for (const [page, x] of [
    [a, 0.3],
    [b, 0.7],
  ]) {
    const pad = page.locator('#touchpad');
    const box = await pad.boundingBox();
    await pad.tap({ position: { x: box.width * x, y: box.height * 0.45 } });
  }
  await host.waitForFunction(
    () =>
      parseFloat(document.querySelector('#cross').style.left) < 40 &&
      parseFloat(document.querySelector('#cross2').style.left) > 60,
  );
  // Hold one rendered frame so both phones can shoot the same opaque pixel.
  const target = await host.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const limit = setTimeout(
          () => reject(Error('No target visible')),
          15000,
        );
        const canvas = document.querySelector('#world canvas'),
          probe = document.createElement('canvas');
        probe.width = 160;
        probe.height = 90;
        const ctx = probe.getContext('2d', { willReadFrequently: true });
        function locate() {
          ctx.drawImage(canvas, 0, 0, 160, 90);
          const pixels = ctx.getImageData(0, 0, 160, 90).data;
          for (let y = 14; y < 68; y++)
            for (let x = 20; x < 140; x++) {
              const a = (y * 160 + x) * 4 + 3;
              if (
                [0, 4, -4, 640, -640].every(
                  (offset) => pixels[a + offset] > 220,
                )
              ) {
                const original = window.requestAnimationFrame.bind(window);
                const queue = [];
                window.requestAnimationFrame = (fn) => queue.push(fn);
                window.playAgain = () => {
                  window.requestAnimationFrame = original;
                  queue.forEach((fn) => original(fn));
                };
                clearTimeout(limit);
                resolve({ x: (x + 0.5) / 160, y: (y + 0.5) / 90 });
                return;
              }
            }
          requestAnimationFrame(locate);
        }
        requestAnimationFrame(locate);
      }),
  );
  for (const page of [a, b]) {
    const pad = page.locator('#touchpad'),
      box = await pad.boundingBox();
    await pad.tap({
      position: { x: box.width * target.x, y: box.height * target.y },
    });
  }
  await Promise.all([a, b].map((page) => page.locator('#fire').tap()));
  for (const page of [a, b]) await page.getByText('5 / 6').waitFor();
  const scores = await host.locator('.playerScore strong').allTextContents();
  assert.equal(scores.filter((s) => s !== '0').length, 1);
  await host.evaluate(() => window.playAgain());
  await a.locator('#reload').tap();
  await a.getByText('6 / 6').waitFor();
  assert.equal(await b.locator('#mobileAmmo').innerText(), '5 / 6');
  await a.locator('#touchpad').tap({ position: { x: 46, y: 125 } });
  await b.locator('#touchpad').tap({ position: { x: 120, y: 158 } });
  await host.waitForTimeout(1500);
  await host.screenshot({ path: 'test-results/duel.png' });
  await b.screenshot({ path: 'test-results/p2.png' });
  await b.reload();
  await host.locator('#pause').waitFor();
  await host.screenshot({ path: 'test-results/duel-pause.png' });
  const frozen = await host.locator('#duelClock').textContent();
  await host.waitForTimeout(1100);
  assert.equal(await host.locator('#duelClock').textContent(), frozen);
  await b.locator('#touchMode').tap();
  await host.locator('#board').waitFor();
  await b.getByText('5 / 6').waitFor();
  assert.match(await b.locator('#identity').innerText(), /P2.*Dewi/);
  for (let j = 0; j < 5; j++) {
    await b.waitForTimeout(200);
    await b.locator('#touchpad').tap({ position: { x: 65, y: 270 } });
    await b.locator('#fire').tap();
  }
  await host.locator('#empty1').waitFor();
  assert.equal(await host.locator('#empty0').isVisible(), false);
  await host.locator('#stopDuel').click();
  await host.locator('#podium').waitFor();
  await host.waitForTimeout(500);
  assert.match(
    await host.locator('#podium h2').innerText(),
    scores[0] === '0' ? /P2.*menang/ : /P1.*menang/,
  );
  await host.screenshot({ path: 'test-results/duel-results.png' });
  await a.locator('#remoteStart').tap();
  await host.locator('#board').waitFor();
  for (const page of [a, b]) await page.getByText('6 / 6').waitFor();
  await host.locator('#stopDuel').click();
  await host.getByText('Seri!', { exact: true }).waitFor();
  await b.locator('#remoteStart').tap();
  await host.locator('#board').waitFor();
  await a.close();
  await host.locator('#pause').waitFor();
  await host.locator('#practice').waitFor({ timeout: 26000 });
  await host.locator('#practice').click();
  await host.locator('#hud').waitFor();
  await b.locator('#fire').tap();
  await b.getByText('5 / 6').waitFor();
  await host.locator('#end').click();
  await host.locator('#lobby').waitFor();
  await host.locator('#solo').click();
  await host.locator('#roster').waitFor({ state: 'hidden' });
  await host.locator('#mouse').waitFor();
  assert.deepEqual(errors, []);
  await b.close();
  console.log(
    'PASS: two phones, full room, separate aim, simultaneous fire, reload, pause, slot recovery, results, replay and solo',
  );
}
