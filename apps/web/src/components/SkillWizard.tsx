import { useCallback, useState } from 'react';
import { useT } from '../i18n';
import type { UserSkillParameter } from '../api/user-skills';
import {
  wizardStateToYaml,
  validateSkillWizard,
  type WizardState,
} from '../utils/skill-yaml';
import { createUserSkill } from '../api/user-skills';

const CATEGORIES = [
  'Landing Page',
  'Marketing',
  'Social Media',
  'Document',
  'Presentation',
  'Other',
];

const PARAM_TYPES: { value: UserSkillParameter['type']; label: string }[] = [
  { value: 'text', label: 'Text' },
  { value: 'number', label: 'Number' },
  { value: 'select', label: 'Select' },
  { value: 'boolean', label: 'Boolean' },
];

const LAYOUTS = [
  { value: 'chat', label: 'Chat' },
  { value: 'form', label: 'Form' },
  { value: 'artifact', label: 'Artifact' },
];

const COLOR_THEMES = [
  { value: 'default', label: 'Default', color: '#6366f1' },
  { value: 'warm', label: 'Warm', color: '#f97316' },
  { value: 'cool', label: 'Cool', color: '#0ea5e9' },
  { value: 'green', label: 'Green', color: '#22c55e' },
  { value: 'rose', label: 'Rose', color: '#f43f5e' },
  { value: 'purple', label: 'Purple', color: '#a855f7' },
];

const EMOJI_ICONS = [
  '🎨', '✨', '🚀', '💡', '📝', '📊', '🎯', '🛠️',
  '⚡', '🎭', '📱', '💻', '🌐', '🔧', '📦', '🎪',
  '🏷️', '📋', '🎋', '🌟', '🔮', '💎', '🎓', '🏆',
];

function emptyWizardState(): WizardState {
  return {
    step: 1,
    basicInfo: { name: '', description: '', category: '', icon: '🎨', tags: [] },
    prompts: { system: '', user: '', followUp: [] },
    parameters: [],
    uiConfig: { preferredLayout: 'chat', colorTheme: 'default' },
  };
}

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated?: (skillId: string) => void;
}

export function SkillWizard({ open, onClose, onCreated }: Props) {
  const t = useT();
  const [state, setState] = useState<WizardState>(emptyWizardState);
  const [tagInput, setTagInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [yamlPreview, setYamlPreview] = useState('');

  const updateBasic = useCallback((patch: Partial<WizardState['basicInfo']>) => {
    setState((s) => ({ ...s, basicInfo: { ...s.basicInfo, ...patch } }));
  }, []);

  const updatePrompts = useCallback((patch: Partial<WizardState['prompts']>) => {
    setState((s) => ({ ...s, prompts: { ...s.prompts, ...patch } }));
  }, []);

  const updateUiConfig = useCallback((patch: Partial<WizardState['uiConfig']>) => {
    setState((s) => ({ ...s, uiConfig: { ...s.uiConfig, ...patch } }));
  }, []);

  const addTag = useCallback(() => {
    const tag = tagInput.trim();
    if (!tag || state.basicInfo.tags.includes(tag)) return;
    updateBasic({ tags: [...state.basicInfo.tags, tag] });
    setTagInput('');
  }, [tagInput, state.basicInfo.tags, updateBasic]);

  const removeTag = useCallback((tag: string) => {
    updateBasic({ tags: state.basicInfo.tags.filter((t) => t !== tag) });
  }, [state.basicInfo.tags, updateBasic]);

  const addFollowUp = useCallback(() => {
    updatePrompts({ followUp: [...state.prompts.followUp, ''] });
  }, [state.prompts.followUp, updatePrompts]);

  const updateFollowUp = useCallback((index: number, value: string) => {
    const updated = [...state.prompts.followUp];
    updated[index] = value;
    updatePrompts({ followUp: updated });
  }, [state.prompts.followUp, updatePrompts]);

  const removeFollowUp = useCallback((index: number) => {
    updatePrompts({ followUp: state.prompts.followUp.filter((_, i) => i !== index) });
  }, [state.prompts.followUp, updatePrompts]);

  const addParameter = useCallback(() => {
    const newParam: UserSkillParameter = {
      name: '',
      type: 'text',
      label: '',
      description: '',
      defaultValue: '',
      required: false,
      options: [],
    };
    setState((s) => ({ ...s, parameters: [...s.parameters, newParam] }));
  }, []);

  const updateParameter = useCallback((index: number, patch: Partial<UserSkillParameter>) => {
    setState((s) => ({
      ...s,
      parameters: s.parameters.map((p, i) => (i === index ? { ...p, ...patch } : p)),
    }));
  }, []);

  const removeParameter = useCallback((index: number) => {
    setState((s) => ({ ...s, parameters: s.parameters.filter((_, i) => i !== index) }));
  }, []);

  const handleStepChange = useCallback((step: 1 | 2 | 3 | 4) => {
    setState((s) => ({ ...s, step }));
    if (step === 4) {
      setYamlPreview(wizardStateToYaml(state));
    }
  }, [state]);

  const handleSave = useCallback(async () => {
    setError(null);
    const validation = validateSkillWizard(state);
    if (!validation.valid) {
      setError(validation.errors.join('\n'));
      return;
    }
    setSaving(true);
    try {
      const skill = await createUserSkill({
        name: state.basicInfo.name.trim(),
        description: state.basicInfo.description.trim(),
        icon: state.basicInfo.icon,
        category: state.basicInfo.category,
        tags: state.basicInfo.tags,
        prompts: state.prompts,
        parameters: state.parameters,
        uiConfig: state.uiConfig,
      });
      onCreated?.(skill.id);
      onClose();
      setState(emptyWizardState());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save skill');
    } finally {
      setSaving(false);
    }
  }, [state, onClose, onCreated]);

  const handleClose = useCallback(() => {
    onClose();
    setState(emptyWizardState());
    setError(null);
  }, [onClose]);

  if (!open) return null;

  return (
    <div className="skill-wizard-overlay" onClick={handleClose}>
      <div className="skill-wizard-container" onClick={(e) => e.stopPropagation()}>
        <div className="skill-wizard-header">
          <h2>{t('skillWizard.title')}</h2>
          <button className="skill-wizard-close" onClick={handleClose} aria-label={t('common.close')}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M12 4L4 12M4 4l8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
          </button>
        </div>

        <div className="skill-wizard-step-indicator">
          {([1, 2, 3, 4] as const).map((step) => (
            <button
              key={step}
              className={`skill-wizard-step ${state.step === step ? 'skill-wizard-step-active' : ''} ${state.step > step ? 'skill-wizard-step-done' : ''}`}
              onClick={() => handleStepChange(step)}
            >
              <span className="step-num">{state.step > step ? '✓' : step}</span>
              <span className="step-label">
                {step === 1 && t('skillWizard.basicInfo')}
                {step === 2 && t('skillWizard.prompts')}
                {step === 3 && t('skillWizard.parameters')}
                {step === 4 && t('skillWizard.uiPreview')}
              </span>
            </button>
          ))}
        </div>

        <div className="skill-wizard-content">
          {state.step === 1 && (
            <div className="skill-wizard-step-panel">
              <h3>{t('skillWizard.step1Title')}</h3>

              <div className="skill-wizard-field">
                <label>{t('skillWizard.name')} *</label>
                <input
                  type="text"
                  value={state.basicInfo.name}
                  onChange={(e) => updateBasic({ name: e.target.value })}
                  placeholder={t('skillWizard.namePlaceholder')}
                  maxLength={64}
                />
              </div>

              <div className="skill-wizard-field">
                <label>{t('skillWizard.description')} *</label>
                <textarea
                  value={state.basicInfo.description}
                  onChange={(e) => updateBasic({ description: e.target.value })}
                  placeholder={t('skillWizard.descriptionPlaceholder')}
                  rows={3}
                  maxLength={500}
                />
              </div>

              <div className="skill-wizard-field">
                <label>{t('skillWizard.category')}</label>
                <select
                  value={state.basicInfo.category}
                  onChange={(e) => updateBasic({ category: e.target.value })}
                >
                  <option value="">{t('skillWizard.selectCategory')}</option>
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              <div className="skill-wizard-field">
                <label>{t('skillWizard.icon')}</label>
                <div className="skill-wizard-emoji-picker">
                  {EMOJI_ICONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      className={`emoji-btn ${state.basicInfo.icon === emoji ? 'selected' : ''}`}
                      onClick={() => updateBasic({ icon: emoji })}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>

              <div className="skill-wizard-field">
                <label>{t('skillWizard.tags')}</label>
                <div className="skill-wizard-tag-input-row">
                  <input
                    type="text"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ',') {
                        e.preventDefault();
                        addTag();
                      }
                    }}
                    placeholder={t('skillWizard.tagsPlaceholder')}
                  />
                  <button type="button" className="btn-add-tag" onClick={addTag}>+</button>
                </div>
                {state.basicInfo.tags.length > 0 && (
                  <div className="skill-wizard-tags">
                    {state.basicInfo.tags.map((tag) => (
                      <span key={tag} className="skill-wizard-tag">
                        {tag}
                        <button type="button" onClick={() => removeTag(tag)}>×</button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {state.step === 2 && (
            <div className="skill-wizard-step-panel">
              <h3>{t('skillWizard.step2Title')}</h3>

              <div className="skill-wizard-field">
                <label>{t('skillWizard.systemPrompt')}</label>
                <textarea
                  value={state.prompts.system}
                  onChange={(e) => updatePrompts({ system: e.target.value })}
                  placeholder={t('skillWizard.systemPromptPlaceholder')}
                  rows={6}
                />
                <span className="hint">{t('skillWizard.promptHint')}</span>
              </div>

              <div className="skill-wizard-field">
                <label>{t('skillWizard.userPrompt')}</label>
                <textarea
                  value={state.prompts.user}
                  onChange={(e) => updatePrompts({ user: e.target.value })}
                  placeholder={t('skillWizard.userPromptPlaceholder')}
                  rows={4}
                />
              </div>

              <div className="skill-wizard-field">
                <label>{t('skillWizard.followUpQuestions')}</label>
                <div className="skill-wizard-followup-list">
                  {state.prompts.followUp.map((q, i) => (
                    <div key={i} className="skill-wizard-followup-row">
                      <input
                        type="text"
                        value={q}
                        onChange={(e) => updateFollowUp(i, e.target.value)}
                        placeholder={t('skillWizard.followUpPlaceholder')}
                      />
                      <button type="button" className="btn-remove" onClick={() => removeFollowUp(i)}>×</button>
                    </div>
                  ))}
                </div>
                <button type="button" className="skill-wizard-param-add" onClick={addFollowUp}>
                  + {t('skillWizard.addQuestion')}
                </button>
              </div>
            </div>
          )}

          {state.step === 3 && (
            <div className="skill-wizard-step-panel">
              <h3>{t('skillWizard.step3Title')}</h3>

              {state.parameters.length === 0 && (
                <p className="skill-wizard-empty-hint">{t('skillWizard.noParameters')}</p>
              )}

              {state.parameters.map((param, i) => (
                <div key={i} className="skill-wizard-param-card">
                  <div className="skill-wizard-param-header">
                    <span>{t('skillWizard.parameter')} #{i + 1}</span>
                    <button type="button" className="btn-remove" onClick={() => removeParameter(i)}>
                      {t('skillWizard.removeParameter')}
                    </button>
                  </div>

                  <div className="skill-wizard-param-row">
                    <div className="skill-wizard-field half">
                      <label>{t('skillWizard.parameterName')}</label>
                      <input
                        type="text"
                        value={param.name}
                        onChange={(e) => updateParameter(i, { name: e.target.value })}
                        placeholder="e.g. title"
                      />
                    </div>
                    <div className="skill-wizard-field half">
                      <label>{t('skillWizard.parameterType')}</label>
                      <select
                        value={param.type}
                        onChange={(e) => updateParameter(i, {
                          type: e.target.value as UserSkillParameter['type'],
                          options: e.target.value === 'select' ? (param.options || []) : undefined,
                        })}
                      >
                        {PARAM_TYPES.map((pt) => (
                          <option key={pt.value} value={pt.value}>{pt.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="skill-wizard-field half">
                    <label>{t('skillWizard.parameterLabel')}</label>
                    <input
                      type="text"
                      value={param.label}
                      onChange={(e) => updateParameter(i, { label: e.target.value })}
                      placeholder="e.g. Title"
                    />
                  </div>

                  <div className="skill-wizard-field half">
                    <label>{t('skillWizard.parameterDescription')}</label>
                    <input
                      type="text"
                      value={param.description ?? ''}
                      onChange={(e) => updateParameter(i, { description: e.target.value })}
                      placeholder={t('skillWizard.parameterDescriptionPlaceholder')}
                    />
                  </div>

                  {param.type === 'select' && (
                    <div className="skill-wizard-field">
                      <label>{t('skillWizard.parameterOptions')}</label>
                      <div className="skill-wizard-options-list">
                        {(param.options || []).map((opt, oi) => (
                          <div key={oi} className="skill-wizard-option-row">
                            <input
                              type="text"
                              value={opt}
                              onChange={(e) => {
                                const newOpts = [...(param.options || [])];
                                newOpts[oi] = e.target.value;
                                updateParameter(i, { options: newOpts });
                              }}
                            />
                            <button type="button" className="btn-remove-sm" onClick={() => {
                              updateParameter(i, { options: (param.options || []).filter((_, oi2) => oi2 !== oi) });
                            }}>×</button>
                          </div>
                        ))}
                        <button type="button" className="skill-wizard-param-add" onClick={() => {
                          updateParameter(i, { options: [...(param.options || []), ''] });
                        }}>
                          + {t('skillWizard.addOption')}
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="skill-wizard-param-footer">
                    <label className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={param.required ?? false}
                        onChange={(e) => updateParameter(i, { required: e.target.checked })}
                      />
                      {t('skillWizard.parameterRequired')}
                    </label>
                  </div>
                </div>
              ))}

              <button type="button" className="skill-wizard-param-add" onClick={addParameter}>
                + {t('skillWizard.addParameter')}
              </button>
            </div>
          )}

          {state.step === 4 && (
            <div className="skill-wizard-step-panel">
              <h3>{t('skillWizard.step4Title')}</h3>

              <div className="skill-wizard-field">
                <label>{t('skillWizard.preferredLayout')}</label>
                <select
                  value={state.uiConfig.preferredLayout ?? 'chat'}
                  onChange={(e) => updateUiConfig({ preferredLayout: e.target.value })}
                >
                  {LAYOUTS.map((layout) => (
                    <option key={layout.value} value={layout.value}>{layout.label}</option>
                  ))}
                </select>
              </div>

              <div className="skill-wizard-field">
                <label>{t('skillWizard.colorTheme')}</label>
                <div className="skill-wizard-color-swatches">
                  {COLOR_THEMES.map((theme) => (
                    <button
                      key={theme.value}
                      type="button"
                      className={`color-swatch ${state.uiConfig.colorTheme === theme.value ? 'selected' : ''}`}
                      style={{ background: theme.color }}
                      onClick={() => updateUiConfig({ colorTheme: theme.value })}
                      title={theme.label}
                    />
                  ))}
                </div>
              </div>

              <div className="skill-wizard-field">
                <label>{t('skillWizard.jsonPreview')}</label>
                <pre className="skill-wizard-json-preview">{yamlPreview}</pre>
              </div>
            </div>
          )}

          {error && (
            <div className="skill-wizard-error">
              {error}
            </div>
          )}
        </div>

        <div className="skill-wizard-nav">
          {state.step > 1 ? (
            <button
              type="button"
              className="skill-wizard-prev"
              onClick={() => handleStepChange((state.step - 1) as 1 | 2 | 3 | 4)}
            >
              ← {t('common.back')}
            </button>
          ) : <div />}

          {state.step < 4 ? (
            <button
              type="button"
              className="skill-wizard-next"
              onClick={() => handleStepChange((state.step + 1) as 1 | 2 | 3 | 4)}
            >
              {t('skillWizard.next')} →
            </button>
          ) : (
            <div className="skill-wizard-final-actions">
              <button
                type="button"
                className="skill-wizard-cancel"
                onClick={handleClose}
                disabled={saving}
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                className="skill-wizard-save"
                onClick={handleSave}
                disabled={saving}
              >
                {saving ? t('common.loading') : t('skillWizard.save')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
