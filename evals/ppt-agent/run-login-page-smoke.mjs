const { chromium } = await import('playwright');

const email = process.env.TL_EMAIL;
const password = process.env.TL_PASSWORD;

if (!email || !password) {
  throw new Error('TL_EMAIL and TL_PASSWORD are required');
}

const profile = `/tmp/taolong-ppt-agent-login-${Date.now()}`;
const context = await chromium.launchPersistentContext(profile, {
  headless: true,
  viewport: { width: 1366, height: 900 },
});

try {
  const page = await context.newPage();
  const apiFailures = [];
  page.on('response', (resp) => {
    const url = resp.url();
    if (url.includes('/api/') && resp.status() >= 400) {
      apiFailures.push({ url, status: resp.status() });
    }
  });

  let loginResp = await context.request.post('https://ai.taolong.com/api/auth/login', {
    data: { email, password },
  });
  let loginStatus = loginResp.status();
  let usedRegisterFallback = false;
  if (!loginResp.ok() && process.env.TL_REGISTER_FALLBACK === '1') {
    const fallbackEmail = process.env.TL_REGISTER_EMAIL;
    const fallbackPassword = process.env.TL_REGISTER_PASSWORD;
    if (!fallbackEmail || !fallbackPassword) {
      throw new Error(`login failed ${loginStatus}; fallback credentials missing`);
    }
    const registerResp = await context.request.post('https://ai.taolong.com/api/auth/register', {
      data: { email: fallbackEmail, password: fallbackPassword, displayName: 'PPT Agent Smoke' },
    });
    if (!registerResp.ok() && registerResp.status() !== 409) {
      throw new Error(`login failed ${loginStatus}; register fallback failed ${registerResp.status()}`);
    }
    loginResp = await context.request.post('https://ai.taolong.com/api/auth/login', {
      data: { email: fallbackEmail, password: fallbackPassword },
    });
    loginStatus = loginResp.status();
    usedRegisterFallback = true;
  }
  if (!loginResp.ok()) {
    throw new Error(`login failed ${loginStatus}`);
  }
  const loginJson = await loginResp.json();

  await page.goto('https://ai.taolong.com/', { waitUntil: 'domcontentloaded' });
  await page.evaluate(({ token, expiresAt }) => {
    localStorage.setItem('od:auth:token', token);
    localStorage.setItem('od:auth:expiresAt', String(expiresAt));
  }, { token: loginJson.token, expiresAt: loginJson.expiresAt });

  await page.goto('https://ai.taolong.com/projects/', { waitUntil: 'networkidle', timeout: 60000 });
  const authMe = await page.evaluate(async () => fetch('/api/auth/me', {
    headers: { Authorization: `Bearer ${localStorage.getItem('od:auth:token')}` },
  }).then((resp) => resp.status));
  const projects = await page.evaluate(async () => fetch('/api/projects', {
    headers: { Authorization: `Bearer ${localStorage.getItem('od:auth:token')}` },
  }).then((resp) => resp.status));
  const bodyText = await page.locator('body').innerText({ timeout: 30000 }).catch(() => '');

  console.log(JSON.stringify({
    loginStatus,
    authMe,
    projects,
    url: page.url(),
    title: await page.title(),
    bodyLength: bodyText.length,
    usedRegisterFallback,
    apiFailures,
  }, null, 2));
} finally {
  await context.close();
}
