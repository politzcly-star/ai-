// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NewProjectPanel } from '../../src/components/NewProjectPanel';
import { I18nProvider } from '../../src/i18n';

describe('NewProjectPanel media provider badges', () => {
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      disconnect() {}
      unobserve() {}
    });
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('treats daemon-restored apiKeyConfigured providers as configured', () => {
    render(
      <NewProjectPanel
        skills={[]}
        designSystems={[]}
        defaultDesignSystemId={null}
        templates={[]}
        promptTemplates={[]}
        onCreate={vi.fn()}
        mediaProviders={{
          openai: {
            apiKey: '',
            apiKeyConfigured: true,
            apiKeyTail: '1234',
            baseUrl: '',
          },
        }}
      />,
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Image' }));

    const openaiGroup = screen.getByText('OpenAI').closest('.newproj-model-group');
    expect(openaiGroup?.textContent).toContain('Configured');
    expect(openaiGroup?.textContent).not.toContain('Integrated');
  });

  it('shows exactly the two Route B models, with a 15-second HappyHorse default and usage-settled Seedance reserve', () => {
    render(
      <NewProjectPanel
        skills={[]}
        designSystems={[]}
        defaultDesignSystemId={null}
        templates={[]}
        promptTemplates={[]}
        onCreate={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Video Beta' }));

    expect(screen.getByTestId('video-beta-model-contract').textContent).toContain('HappyHorse / Jinsha · happyhorse-1.1-t2v');
    expect(screen.getByTestId('video-beta-model-contract').textContent).toContain('Seedance 2.0 / Jinsha · doubao-seedance-2.0');
    expect(screen.getByTestId('video-beta-model-contract').textContent).toContain('Text-to-video only · 720p');
    expect(screen.queryByText('hyperframes-html')).toBeNull();
    expect(screen.getByRole('option', { name: '5s' })).toBeTruthy();
    expect(screen.getByRole('option', { name: '10s' })).toBeTruthy();
    expect(screen.getByRole('option', { name: '15s' })).toBeTruthy();
    expect(screen.queryByRole('option', { name: '30s' })).toBeNull();
    expect(screen.queryByText('4:3')).toBeNull();
    expect(screen.queryByText('3:4')).toBeNull();
    expect(screen.queryByText(/image-to-video|reference image|upload image|built-in audio|voiceover|subtitles/i)).toBeNull();
    expect(screen.getByText('$2.10 USD')).toBeTruthy();
    expect(screen.getByText('152 points')).toBeTruthy();
    expect(screen.getByText(/Official 720P list-price estimate/)).toBeTruthy();

    fireEvent.change(screen.getByRole('combobox'), { target: { value: '10' } });
    expect(screen.getByText('$1.40 USD')).toBeTruthy();
    expect(screen.getByText('101 points')).toBeTruthy();

    fireEvent.change(screen.getByRole('combobox'), { target: { value: '15' } });
    expect(screen.getByText('$2.10 USD')).toBeTruthy();
    expect(screen.getByText('152 points')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Seedance 2\.0/ }));
    expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe('15');
    expect(screen.getByText('¥46.00 CNY max')).toBeTruthy();
    expect(screen.getByText('460 points')).toBeTruthy();
    expect(screen.getByText(/实际 token/)).toBeTruthy();
  });

  it('creates V3 model-aware video metadata without a prompt template or general-catalogue state', () => {
    const onCreate = vi.fn();
    render(
      <NewProjectPanel
        skills={[]}
        designSystems={[]}
        defaultDesignSystemId={null}
        templates={[]}
        promptTemplates={[]}
        onCreate={onCreate}
      />,
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Video Beta' }));
    fireEvent.change(screen.getByTestId('new-project-name'), { target: { value: 'Contract video' } });
    fireEvent.change(screen.getByTestId('video-prompt'), { target: { value: 'A blue geometric product reveal.' } });
    fireEvent.click(screen.getByTestId('create-project'));

    expect(onCreate).toHaveBeenCalledWith(expect.objectContaining({
      metadata: {
        kind: 'video',
        videoModel: 'happyhorse-1.1-t2v',
        videoPrompt: 'A blue geometric product reveal.',
        videoBetaContractVersion: 3,
        videoAspect: '16:9',
        videoLength: 15,
      },
    }));
  });

  it('uses Chinese Video Beta creation copy under the default locale', () => {
    render(
      <I18nProvider initial="zh-CN">
        <NewProjectPanel
          skills={[]}
          designSystems={[]}
          defaultDesignSystemId={null}
          templates={[]}
          promptTemplates={[]}
          onCreate={vi.fn()}
        />
      </I18nProvider>,
    );

    fireEvent.click(screen.getByRole('tab', { name: '视频' }));

    expect(screen.getByText('Beta 功能')).toBeTruthy();
    expect(screen.getByLabelText('视频提示词').getAttribute('placeholder')).toBe('描述你想生成的视频内容');
    expect(screen.getByTestId('video-beta-model-contract').textContent).toContain('仅支持文生视频 · 720p');
    expect(screen.getByText('按 720P 官方原价预估；下方积分会为本次请求预扣。')).toBeTruthy();
  });
});
