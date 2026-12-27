import { duel } from './duel.mjs';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, mkdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
const temp = mkdtempSync(join(tmpdir(), 'duck-e2e-'));
execFileSync(
  'openssl',
  [
    'req',
    '-x509',
    '-newkey',
    'rsa:2048',
    '-nodes',
    '-days',
    '1',
    '-subj',
    '/CN=localhost',
    '-addext',
    'subjectAltName=DNS:localhost,IP:127.0.0.1',
    '-keyout',
    join(temp, 'key.pem'),
    '-out',
    join(temp, 'cert.pem'),
  ],
  { stdio: 'ignore' },
);
const port = 18443;
const server = spawn(process.execPath, ['--import', 'tsx', 'server/index.ts'], {
  env: {
    ...process.env,
    PORT: String(port),
    TLS_KEY: join(temp, 'key.pem'),
    TLS_CERT: join(temp, 'cert.pem'),
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let browser;
try {
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(Error('Server timeout')), 10000);
    server.stdout.on('data', (d) => {
      if (String(d).includes('running:')) {
        clearTimeout(timeout);
        resolve();
      }
    });
    server.stderr.on('data', (d) => process.stderr.write(d));
    server.on('exit', (c) => reject(Error('Server exited ' + c)));
  });
  const binary = process.env.CHROMIUM_PATH;
  browser = await chromium.launch({
    timeout: 15000,
    headless: true,
    executablePath: binary,
    args: [
      '--no-sandbox',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
    ],
  });
  const context = await browser.newContext({
    ignoreHTTPSErrors: true,
    viewport: { width: 1280, height: 720 },
  });
  const host = await context.newPage();
  host.setDefaultTimeout(12000);
  const errors = [];
  host.on('pageerror', (e) => {
    errors.push(e.message);
    console.error('Host page error:', e.message);
  });
  host.on('console', (m) => {
    if (m.type() === 'error') {
      console.error('Host console:', m.text());
      if (m.text().includes('Shader Error')) errors.push(m.text());
    }
  });
  await host.addInitScript(() => {
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (dest, ...args) {
      if (dest === this.context.destination) {
        if (!window.meter) {
          window.meter = this.context.createAnalyser();
          connect.call(window.meter, dest);
        }
        return connect.call(this, window.meter);
      }
      return connect.call(this, dest, ...args);
    };
    window.peak = () => {
      const a = new Float32Array(2048);
      window.meter?.getFloatTimeDomainData(a);
      return Math.max(...a.map(Math.abs));
    };
  });
  await host.goto('https://127.0.0.1:' + port, {
    timeout: 15000,
    waitUntil: 'domcontentloaded',
  });
  await host
    .locator('#roomCode')
    .filter({ hasText: /^\d{6}$/ })
    .waitFor();
  const code = await host.locator('#roomCode').textContent();
  assert.match(code, /^\d{6}$/);
  await host.locator('#qr').waitFor({ state: 'visible' });
  assert.match(
    await host.locator('#qr').getAttribute('src'),
    /^data:image\/png/,
  );
  mkdirSync('test-results', { recursive: true });
  const landscape = host.locator('#world canvas.landscape');
  await landscape.waitFor();
  const morning = await landscape.screenshot();
  await host.waitForTimeout(550);
  assert.notDeepEqual(
    await landscape.screenshot(),
    morning,
    'Latar lobi harus bergerak',
  );
  await host.screenshot({ path: 'test-results/lobby.png' });
  await host.locator('.manual summary').click();
  const previousOrigin = await host.locator('#origin').inputValue();
  await host.locator('#origin').fill('invalid');
  await host.locator('#qrUpdate').click();
  assert.equal(await host.locator('#qr').isVisible(), false);
  assert.equal(
    await host.locator('#controllerLink').getAttribute('href'),
    null,
  );
  await host.locator('#origin').fill(previousOrigin);
  await host.locator('#qrUpdate').click();
  await host.locator('#qr').waitFor();
  assert.equal(
    new URL(
      await host.locator('#controllerLink').getAttribute('href'),
    ).searchParams.get('room'),
    code,
  );
  await host.locator('.manual summary').click();
  if (process.argv.includes('--duel')) {
    await duel(browser, host, errors);
  } else {
    const mobileContext = await browser.newContext({
      ignoreHTTPSErrors: true,
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    const phone = await mobileContext.newPage();
    phone.setDefaultTimeout(12000);
    phone.on('pageerror', (e) => errors.push(e.message));
    await phone.addInitScript(() => {
      window.WebSocket = class extends WebSocket {
        constructor(...args) {
          super(...args);
          window.testTransport = this;
        }
      };
      Object.defineProperty(window, 'sessionStorage', {
        get() {
          throw new DOMException('Storage blocked', 'SecurityError');
        },
      });

      for (const ctor of [
        window.DeviceOrientationEvent,
        window.DeviceMotionEvent,
      ])
        if (ctor)
          Object.defineProperty(ctor, 'requestPermission', {
            configurable: true,
            value: async () => 'granted',
          });
    });
    await phone.goto('https://127.0.0.1:' + port + '/controller?room=' + code, {
      timeout: 15000,
      waitUntil: 'domcontentloaded',
    });
    await phone.getByText('Room ' + code + ' terhubung.').waitFor();
    await phone.screenshot({ path: 'test-results/setup.png' });
    await phone.locator('#sensor').click();
    // Simulate browser-delivered sensor events. No real phone sensor is present in CI.
    const emit = () =>
      phone.evaluate(() => {
        window.dispatchEvent(
          new DeviceOrientationEvent('deviceorientation', {
            alpha: 0,
            beta: 90,
            gamma: 0,
          }),
        );
      });
    await phone.waitForFunction(
      () => !document.querySelector('#recenter').disabled,
    );
    await phone.evaluate(() => {
      window.__sensor = setInterval(
        () =>
          window.dispatchEvent(
            new DeviceOrientationEvent('deviceorientation', {
              alpha: 0,
              beta: 90,
              gamma: 0,
            }),
          ),
        40,
      );
    });
    await phone.waitForFunction(() =>
      document
        .querySelector('#sensorStatus')
        .textContent.includes('Sensor aktif'),
    );
    await emit();
    const remoteStart = phone.locator('#remoteStart');
    assert.equal(await remoteStart.isVisible(), false);
    await phone.locator('#recenter').click();
    await remoteStart.waitFor();
    await phone.screenshot({ path: 'test-results/ready.png' });
    await host.locator('#start').waitFor({ state: 'visible' });
    await host.waitForFunction(
      () => !document.querySelector('#start').disabled,
    );
    await host.locator('#sound summary').click();
    await host.waitForFunction(() => window.peak() > 0.001);
    await host.locator('#mute').check();
    await host.waitForFunction(() => window.peak() < 0.00001);
    await host.locator('#mute').uncheck();
    await host.waitForFunction(() => window.peak() > 0.001);
    // Isolate the effects bus from background music.
    await host.locator('#music').evaluate((slider) => {
      slider.value = '0';
      slider.dispatchEvent(new Event('input'));
    });
    await remoteStart.tap();
    await remoteStart.waitFor({ state: 'hidden' });
    await phone.getByText(/lihat hitung mundur/).waitFor();
    await host.evaluate(() => document.querySelector('#start').click());
    assert.equal(await host.locator('#cross').isVisible(), false);
    await phone.waitForFunction(
      () => !document.querySelector('#fire').disabled,
    );
    await phone.evaluate(() => {
      clearInterval(window.__sensor);
      window.__sensor = setInterval(
        () =>
          window.dispatchEvent(
            new DeviceOrientationEvent('deviceorientation', {
              alpha: 12,
              beta: 90,
              gamma: 0,
            }),
          ),
        20,
      );
    });
    await host.waitForFunction(
      () =>
        Math.abs(parseFloat(document.querySelector('#cross').style.left) - 50) >
        4,
    );
    async function measureEffect(action, threshold) {
      await host.evaluate(() => {
        window.maxPeak = 0;
        window.sampleTimer = setInterval(() => {
          window.maxPeak = Math.max(window.maxPeak, window.peak());
        }, 8);
      });
      try {
        await phone.locator(action).tap();
        await host.waitForFunction((min) => window.maxPeak > min, threshold, {
          timeout: 2000,
        });
      } finally {
        await host.evaluate(() => clearInterval(window.sampleTimer));
      }
    }
    await host.waitForTimeout(600);
    await measureEffect('#fire', 0.08);
    await phone.waitForFunction(
      () => document.querySelector('#mobileAmmo').textContent === '5 / 6',
    );
    for (let i = 0; i < 5; i++) {
      await phone.waitForTimeout(220);
      await phone.locator('#fire').tap();
    }
    await host.locator('#reloadPrompt').waitFor();
    assert.match(
      await host.locator('#reloadAction').innerText(),
      /Isi ulang.*HP/,
    );
    await host.screenshot({ path: 'test-results/reload-phone.png' });
    await host.waitForTimeout(450);
    await measureEffect('#reload', 0.04);
    await phone.waitForFunction(
      () => document.querySelector('#mobileAmmo').textContent === '6 / 6',
    );
    await phone.locator('#hold').tap();
    await phone.waitForTimeout(700);
    assert.ok(
      await host.evaluate(
        () =>
          Math.abs(
            parseFloat(document.querySelector('#cross').style.left) - 50,
          ) > 4,
      ),
    );
    await phone.locator('#hold').click({ delay: 750 });
    await host.waitForFunction(
      () =>
        Math.abs(parseFloat(document.querySelector('#cross').style.left) - 50) <
        1,
    );
    await phone.screenshot({ path: 'test-results/sensor.png' });
    await phone.evaluate(() => clearInterval(window.__sensor));
    await phone.getByText(/Data sensor berhenti/).waitFor();
    assert.equal(await phone.locator('#fire').isEnabled(), false);
    await emit();
    await phone.locator('#recenter').tap();
    await phone.locator('#options').tap();
    await phone.locator('#config summary').tap();
    await phone.locator('#lefty').check();
    await phone.locator('#touchMode').click();
    await phone.evaluate(() => clearInterval(window.__sensor));
    await phone.waitForFunction(
      () => window.testTransport?.readyState === WebSocket.OPEN,
    );
    await phone.evaluate(() => window.testTransport.close());
    await phone
      .locator('#mobileConnection')
      .filter({ hasText: 'Offline' })
      .waitFor();
    await phone
      .locator('#mobileConnection')
      .filter({ hasText: 'Terhubung' })
      .waitFor();
    await host.waitForFunction(
      () => !document.querySelector('#start').disabled,
    );
    await phone.locator('#touchpad').tap({ position: { x: 30, y: 20 } });
    await host.waitForFunction(
      () => parseFloat(document.querySelector('#cross').style.top) < 40,
    );
    await phone.screenshot({
      path: 'test-results/controller.png',
      fullPage: true,
    });
    for (const [width, height] of [
      [320, 568],
      [844, 390],
      [390, 844],
    ]) {
      await phone.setViewportSize({ width, height });
      await phone.waitForFunction(
        () => document.querySelector('#deck').offsetHeight > 0,
      );
      const boxes = await Promise.all(
        ['fire', 'reload', 'touchpad', 'options'].map((id) =>
          phone.locator('#' + id).boundingBox(),
        ),
      );
      for (const b of boxes) {
        assert.ok(
          b &&
            b.y >= 0 &&
            b.x >= 0 &&
            b.x + b.width <= width + 1 &&
            b.y + b.height <= height + 1,
          JSON.stringify(boxes),
        );
      }
      for (const [i, a] of boxes.entries())
        for (const b of boxes.slice(i + 1))
          assert.ok(
            a.x + a.width <= b.x ||
              b.x + b.width <= a.x ||
              a.y + a.height <= b.y ||
              b.y + b.height <= a.y,
            JSON.stringify(boxes),
          );
    }
    await host.waitForTimeout(1800);
    await host.screenshot({ path: 'test-results/game.png' });
    await host.locator('#end').click();
    await host.locator('#result').waitFor({ state: 'visible' });
    assert.equal(await host.locator('#finalShots').textContent(), '6');
    await phone.getByRole('button', { name: 'Main lagi' }).waitFor();
    await host.locator('#back').click();
    await phone.getByRole('button', { name: 'Mulai permainan' }).waitFor();
    await host.locator('#mouse').click();
    await host.locator('#cross.active').waitFor();
    await phone.getByText(/Ronde dengan mouse/).waitFor();
    assert.equal(await remoteStart.isVisible(), false);
    // Sample the actual WebGL sprite on a rendered frame, ignoring the CSS scenery.
    await host.waitForFunction(() => {
      const canvas = document.querySelector('#world canvas');
      const probe = document.createElement('canvas');
      probe.width = 160;
      probe.height = 90;
      const ctx = probe.getContext('2d');
      ctx.drawImage(canvas, 0, 0, 160, 90);
      const data = ctx.getImageData(0, 0, 160, 90).data;
      for (let y = 14; y < 74; y++)
        for (let x = 10; x < 150; x++) {
          const a = 4 * (y * 160 + x) + 3;
          if ([0, -4, 4, -640, 640].every((offset) => data[a + offset] > 200)) {
            canvas.dispatchEvent(
              new PointerEvent('pointerdown', {
                bubbles: true,
                clientX: ((x + 0.5) * innerWidth) / 160,
                clientY: ((y + 0.5) * innerHeight) / 90,
              }),
            );
            return true;
          }
        }
      return false;
    });
    assert.notEqual(await host.locator('#score').textContent(), '0');
    await host.waitForFunction(
      () => document.querySelector('#ammoText').textContent === '5/6',
    );
    await host.waitForTimeout(300);
    const sight = await host.locator('#cross').boundingBox();
    assert.ok(
      Math.abs(sight.width - 80) < 1 && Math.abs(sight.height - 80) < 1,
      JSON.stringify(sight),
    );
    for (let i = 0; i < 5; i++) {
      await host.waitForTimeout(200);
      await host.mouse.click(620, 360);
    }
    const prompt = host.locator('#reloadPrompt');
    await prompt.waitFor();
    await host.waitForTimeout(950);
    assert.match(await prompt.innerText(), /Tekan R untuk isi ulang/);
    await host.screenshot({ path: 'test-results/reload.png' });
    await host.keyboard.press('r');
    await prompt.waitFor({ state: 'hidden' });
    await host.waitForFunction(
      () => document.querySelector('#ammoText').textContent === '6/6',
    );
    await host.locator('#end').click();
    assert.equal(await host.locator('#finalShots').textContent(), '6');
    assert.deepEqual(errors, []);
    console.log(
      'PASS: HTTPS lobby, QR recovery, pairing, sensor timeout, recenter, crosshair, fire/reload audio, touchpad, reconnect, result, mouse mode.',
    );
  }
} finally {
  await browser?.close();
  server.kill();
  rmSync(temp, { recursive: true, force: true });
}
