import type { Browser, ScreenshotOptions } from 'puppeteer';

export type ImageFormat = 'png' | 'jpg';
export type ImageScale = 1 | 2 | 3;

export interface ImageExportOptions {
  browser: Browser;
  format: ImageFormat;
  previewUrl: string;
  projectTitle: string;
  requestHeaders?: Record<string, string>;
  scale: ImageScale;
}

export interface ImageExportResult {
  buffer: Buffer;
  contentType: string;
  filename: string;
}

export async function captureScreenshot(options: ImageExportOptions): Promise<ImageExportResult> {
  const { browser, format, previewUrl, projectTitle, requestHeaders, scale } = options;

  const page = await browser.newPage();

  try {
    await page.setViewport({
      deviceScaleFactor: scale,
      width: 1920,
      height: 1080,
    });

    if (requestHeaders && Object.keys(requestHeaders).length > 0) {
      await page.setExtraHTTPHeaders(requestHeaders);
    }

    await page.goto(previewUrl, {
      waitUntil: 'networkidle0',
      timeout: 30000,
    });

    await page.waitForFunction(
      'document.readyState === "complete" && !document.body.classList.contains("loading")',
      { timeout: 10000 },
    ).catch(() => {
      // Ignore timeout - page may already be loaded
    });

    const screenshotOptions: ScreenshotOptions = {
      type: format === 'jpg' ? 'jpeg' : 'png',
      fullPage: true,
    };

    if (format === 'jpg') {
      screenshotOptions.quality = 90;
    }

    const buffer = Buffer.from(await page.screenshot(screenshotOptions));

    const extension = format === 'jpg' ? 'jpg' : 'png';
    const filename = `${safeFilename(projectTitle, 'artifact')}_${scale}x.${extension}`;
    const contentType = format === 'jpg' ? 'image/jpeg' : 'image/png';

    return {
      buffer,
      contentType,
      filename,
    };
  } finally {
    await page.close();
  }
}

function safeFilename(name: string, fallback: string): string {
  const slug = (name || fallback)
    .replace(/[^\w.\-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return slug || fallback;
}

let cachedBrowser: Browser | null = null;

export async function getOrCreateBrowser(): Promise<Browser> {
  if (cachedBrowser && cachedBrowser.connected) {
    return cachedBrowser;
  }

  const puppeteer = await import('puppeteer');
  cachedBrowser = await puppeteer.default.launch({
    headless: true,
    executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-crash-reporter',
      '--disable-crashpad',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--no-zygote',
      '--user-data-dir=/tmp/taolong-image-export-chromium',
    ],
    env: {
      ...process.env,
      XDG_CACHE_HOME: '/tmp',
      XDG_CONFIG_HOME: '/tmp',
    },
  });

  return cachedBrowser;
}

export async function closeBrowser(): Promise<void> {
  if (cachedBrowser && cachedBrowser.connected) {
    await cachedBrowser.close();
    cachedBrowser = null;
  }
}
