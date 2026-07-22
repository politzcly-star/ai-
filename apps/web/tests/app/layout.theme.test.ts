// @vitest-environment jsdom

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const layoutSource = readFileSync(
  resolve(process.cwd(), 'app/layout.tsx'),
  'utf8',
);
const scriptMatch = /const themeInitScript = `(.*?)`;/s.exec(layoutSource);

function runThemeInit(config?: Record<string, unknown>) {
  document.documentElement.removeAttribute('data-theme');
  window.localStorage.clear();
  if (config) {
    window.localStorage.setItem('open-design:config', JSON.stringify(config));
  }
  expect(scriptMatch?.[1]).toBeTruthy();
  new Function(scriptMatch?.[1] ?? '')();
}

describe('theme pre-hydration script', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('data-theme');
    window.localStorage.clear();
  });

  it('paints light for a fresh user and the pre-v2 system default', () => {
    runThemeInit();
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');

    runThemeInit({ configMigrationVersion: 1, theme: 'system' });
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });

  it('keeps v2 explicit system unmanaged and preserves explicit dark', () => {
    runThemeInit({ configMigrationVersion: 2, theme: 'system' });
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);

    runThemeInit({ configMigrationVersion: 2, theme: 'dark' });
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });
});
