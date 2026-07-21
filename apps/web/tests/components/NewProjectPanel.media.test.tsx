// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NewProjectPanel } from '../../src/components/NewProjectPanel';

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

    fireEvent.click(screen.getByRole('tab', { name: 'GPT Image 2 image' }));

    const openaiGroup = screen.getByText('OpenAI').closest('.newproj-model-group');
    expect(openaiGroup?.textContent).toContain('Configured');
    expect(openaiGroup?.textContent).not.toContain('Integrated');
  });

  it('shows only the frozen Grok Video Beta model and supported duration bands', () => {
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

    expect(screen.getByText('grok-imagine-video')).toBeTruthy();
    expect(screen.queryByText('seedance-2.0')).toBeNull();
    expect(screen.queryByText('hyperframes-html')).toBeNull();
    expect(screen.getByRole('option', { name: '5s' })).toBeTruthy();
    expect(screen.getByRole('option', { name: '10s' })).toBeTruthy();
    expect(screen.getByRole('option', { name: '15s' })).toBeTruthy();
    expect(screen.queryByRole('option', { name: '30s' })).toBeNull();
    expect(screen.getByText('$0.35 USD')).toBeTruthy();
    expect(screen.getByText(/Provider estimate only; Taolong points are charged separately/)).toBeTruthy();

    fireEvent.change(screen.getByRole('combobox'), { target: { value: '10' } });
    expect(screen.getByText('$0.70 USD')).toBeTruthy();

    fireEvent.change(screen.getByRole('combobox'), { target: { value: '15' } });
    expect(screen.getByText('$1.05 USD')).toBeTruthy();
  });
});
