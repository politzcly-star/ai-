import { useState, useCallback, useMemo } from 'react';
import { Icon } from './Icon';
import { useT } from '../i18n';

/**
 * Types for parameter suggestions
 */
export interface ParameterSuggestion {
  id: string;
  label: string;
  currentValue: number | string;
  suggestedValue: number | string;
  type: 'slider' | 'color' | 'select';
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  options?: { value: string; label: string }[];
}

export interface AppliedParams {
  [key: string]: number | string;
}

interface Props {
  suggestions: ParameterSuggestion[];
  onApply: (params: AppliedParams) => void;
  onDismiss: () => void;
}

/**
 * Parses parameter suggestions from AI response text.
 * Looks for JSON-like structure like: __params__:{...}__
 * or standalone JSON objects with parameter keys.
 */
export function parseParameterSuggestions(text: string): ParameterSuggestion[] {
  // Try to find __params__:{...}__ pattern first
  const paramsMatch = text.match(/__params__\s*:\s*(\{[\s\S]*?\})\s*__/);
  if (paramsMatch) {
    try {
      const parsed = JSON.parse(paramsMatch[1]!);
      return normalizeSuggestions(parsed);
    } catch {
      // Fall through to try other patterns
    }
  }

  // Try to find JSON object at the end of text or in a code block
  const jsonBlockMatch = text.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
  if (jsonBlockMatch) {
    try {
      const parsed = JSON.parse(jsonBlockMatch[1]!);
      return normalizeSuggestions(parsed);
    } catch {
      // Fall through
    }
  }

  // Try to find standalone JSON object with common parameter keys
  const standaloneJsonMatch = text.match(/(\{[\s\S]*?"(brightness|saturation|contrast|fontSize|primaryColor)":[\s\S]*?\})/);
  if (standaloneJsonMatch) {
    try {
      const parsed = JSON.parse(standaloneJsonMatch[1]!);
      return normalizeSuggestions(parsed);
    } catch {
      // Fall through
    }
  }

  return [];
}

function normalizeSuggestions(parsed: Record<string, unknown>): ParameterSuggestion[] {
  const suggestions: ParameterSuggestion[] = [];

  if (typeof parsed.brightness === 'number') {
    suggestions.push({
      id: 'brightness',
      label: 'Brightness',
      currentValue: 100,
      suggestedValue: parsed.brightness,
      type: 'slider',
      min: 0,
      max: 200,
      step: 1,
      unit: '%',
    });
  }

  if (typeof parsed.saturation === 'number') {
    suggestions.push({
      id: 'saturation',
      label: 'Saturation',
      currentValue: 100,
      suggestedValue: parsed.saturation,
      type: 'slider',
      min: 0,
      max: 200,
      step: 1,
      unit: '%',
    });
  }

  if (typeof parsed.contrast === 'number') {
    suggestions.push({
      id: 'contrast',
      label: 'Contrast',
      currentValue: 100,
      suggestedValue: parsed.contrast,
      type: 'slider',
      min: 0,
      max: 200,
      step: 1,
      unit: '%',
    });
  }

  if (typeof parsed.fontSize === 'number') {
    suggestions.push({
      id: 'fontSize',
      label: 'Font Size',
      currentValue: 16,
      suggestedValue: parsed.fontSize,
      type: 'slider',
      min: 12,
      max: 24,
      step: 1,
      unit: 'px',
    });
  }

  if (typeof parsed.primaryColor === 'string') {
    suggestions.push({
      id: 'primaryColor',
      label: 'Primary Color',
      currentValue: '#ff6107',
      suggestedValue: parsed.primaryColor,
      type: 'color',
    });
  }

  return suggestions;
}

/**
 * ParameterSuggestionPanel displays AI-suggested adjustments as interactive sliders.
 * Appears after a design is generated, giving users one-click fine-tuning.
 */
export function ParameterSuggestionPanel({ suggestions, onApply, onDismiss }: Props) {
  const t = useT();
  const [values, setValues] = useState<Record<string, number | string>>(() => {
    const initial: Record<string, number | string> = {};
    for (const s of suggestions) {
      initial[s.id] = s.suggestedValue;
    }
    return initial;
  });

  const handleChange = useCallback((id: string, value: number | string) => {
    setValues((prev) => ({ ...prev, [id]: value }));
  }, []);

  const handleApply = useCallback(() => {
    onApply(values);
  }, [onApply, values]);

  const paramLabels: Record<string, string> = useMemo(() => ({
    brightness: t('params.brightness'),
    saturation: t('params.saturation'),
    contrast: t('params.contrast'),
    fontSize: t('params.fontSize'),
    primaryColor: t('params.primaryColor'),
  }), [t]);

  if (suggestions.length === 0) return null;

  return (
    <div className="param-panel" role="region" aria-label={t('params.title')}>
      <div className="param-panel-header">
        <span className="param-panel-icon" aria-hidden>
          <Icon name="sparkles" size={14} />
        </span>
        <span className="param-panel-title">{t('params.aiSuggested')}</span>
        <button
          type="button"
          className="param-panel-close"
          onClick={onDismiss}
          aria-label={t('common.close')}
          title={t('common.close')}
        >
          <Icon name="close" size={12} />
        </button>
      </div>
      <div className="param-panel-body">
        {suggestions.map((suggestion) => (
          <div key={suggestion.id} className="param-row">
            <label className="param-label" htmlFor={`param-${suggestion.id}`}>
              {paramLabels[suggestion.id] ?? suggestion.label}
            </label>
            <div className="param-control">
              {suggestion.type === 'slider' ? (
                <SliderControl
                  id={suggestion.id}
                  value={values[suggestion.id] as number ?? suggestion.suggestedValue}
                  suggested={suggestion.suggestedValue as number}
                  min={suggestion.min ?? 0}
                  max={suggestion.max ?? 100}
                  step={suggestion.step ?? 1}
                  unit={suggestion.unit ?? ''}
                  onChange={(v) => handleChange(suggestion.id, v)}
                />
              ) : suggestion.type === 'color' ? (
                <ColorControl
                  id={suggestion.id}
                  value={values[suggestion.id] as string ?? suggestion.suggestedValue}
                  suggested={suggestion.suggestedValue as string}
                  onChange={(v) => handleChange(suggestion.id, v)}
                />
              ) : suggestion.type === 'select' && suggestion.options ? (
                <SelectControl
                  id={suggestion.id}
                  value={values[suggestion.id] as string ?? suggestion.suggestedValue}
                  suggested={suggestion.suggestedValue as string}
                  options={suggestion.options}
                  onChange={(v) => handleChange(suggestion.id, v)}
                />
              ) : null}
            </div>
          </div>
        ))}
      </div>
      <div className="param-panel-footer">
        <button type="button" className="param-dismiss-btn" onClick={onDismiss}>
          {t('params.dismiss')}
        </button>
        <button type="button" className="param-apply-btn primary" onClick={handleApply}>
          {t('params.apply')}
        </button>
      </div>
    </div>
  );
}

function SliderControl({
  id,
  value,
  suggested,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  id: string;
  value: number;
  suggested: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (value: number) => void;
}) {
  const percentage = ((value - min) / (max - min)) * 100;
  const suggestedPercentage = ((suggested - min) / (max - min)) * 100;

  return (
    <div className="param-slider-wrap">
      <div className="param-slider-track">
        <div
          className="param-slider-fill"
          style={{ width: `${percentage}%` }}
          aria-hidden
        />
        <div
          className="param-slider-marker"
          style={{ left: `${suggestedPercentage}%` }}
          title={`Suggested: ${suggested}${unit}`}
          aria-hidden
        />
      </div>
      <input
        type="range"
        id={`param-${id}`}
        className="param-slider"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={`${id}: ${value}${unit}`}
      />
      <div className="param-value">
        <span className="param-current">{value}{unit}</span>
        <span className="param-suggested">→ {suggested}{unit}</span>
      </div>
    </div>
  );
}

function ColorControl({
  id,
  value,
  suggested,
  onChange,
}: {
  id: string;
  value: string;
  suggested: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="param-color-wrap">
      <input
        type="color"
        id={`param-${id}`}
        className="param-color-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={`${id}: ${value}`}
      />
      <span className="param-color-swatch" style={{ backgroundColor: value }} aria-hidden />
      <span className="param-current param-color-value">{value}</span>
      <span className="param-suggested">→ {suggested}</span>
    </div>
  );
}

function SelectControl({
  id,
  value,
  suggested,
  options,
  onChange,
}: {
  id: string;
  value: string;
  suggested: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <div className="param-select-wrap">
      <select
        id={`param-${id}`}
        className="param-select"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={`${id}: ${value}`}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      <span className="param-suggested">Suggested: {suggested}</span>
    </div>
  );
}
