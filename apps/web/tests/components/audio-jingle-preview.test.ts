import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { JSDOM } from 'jsdom';

const previewPath = fileURLToPath(new URL('../../../../skills/audio-jingle/example.html', import.meta.url));
const audioPath = fileURLToPath(new URL('../../../../assets/template-media/audio/coffee-shop-jingle-original.wav', import.meta.url));

describe('audio-jingle preview', () => {
  it('ships an accessible local audio control and original WAV asset', () => {
    const preview = readFileSync(previewPath, 'utf8');
    const audio = readFileSync(audioPath);

    expect(preview).toContain('src="/template-media/audio/coffee-shop-jingle-original.wav"');
    expect(preview).toContain('type="button" aria-label="播放原创咖啡店开业音乐"');
    expect(preview).toContain('role="alert"');
    expect(preview).toContain('audio.play()');
    expect(statSync(audioPath).size).toBeGreaterThan(44);
    expect(audio.subarray(0, 4).toString('ascii')).toBe('RIFF');
    expect(audio.subarray(8, 12).toString('ascii')).toBe('WAVE');
  });

  it('shows the Chinese error feedback when the local audio element errors', () => {
    const dom = new JSDOM(readFileSync(previewPath, 'utf8'), {
      runScripts: 'dangerously',
      url: 'http://localhost',
    });
    const audio = dom.window.document.getElementById('jingle')!;
    const error = dom.window.document.getElementById('audio-error')!;

    expect(error.hidden).toBe(true);
    audio.dispatchEvent(new dom.window.Event('error'));
    expect(error.hidden).toBe(false);
    expect(error.textContent).toContain('加载失败');
  });
});
