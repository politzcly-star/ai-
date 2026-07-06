import type {
  UserSkillPrompts,
  UserSkillParameter,
  UserSkillUiConfig,
} from '../api/user-skills';

export interface WizardState {
  step: 1 | 2 | 3 | 4;
  basicInfo: {
    name: string;
    description: string;
    category: string;
    icon: string;
    tags: string[];
  };
  prompts: {
    system: string;
    user: string;
    followUp: string[];
  };
  parameters: UserSkillParameter[];
  uiConfig: UserSkillUiConfig;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateSkillWizard(state: WizardState): ValidationResult {
  const errors: string[] = [];

  // Step 1: Basic Info
  if (!state.basicInfo.name.trim()) {
    errors.push('Skill name is required');
  } else if (state.basicInfo.name.length > 64) {
    errors.push('Skill name must be 64 characters or less');
  }
  if (!state.basicInfo.description.trim()) {
    errors.push('Description is required');
  } else if (state.basicInfo.description.length > 500) {
    errors.push('Description must be 500 characters or less');
  }

  // Step 2: Prompts - at minimum, system or user prompt should exist
  if (!state.prompts.system.trim() && !state.prompts.user.trim()) {
    errors.push('At least one of system prompt or user prompt template is required');
  }

  // Step 3: Parameters - validate each parameter
  for (const param of state.parameters) {
    if (!param.name.trim()) {
      errors.push('Parameter name is required');
    } else if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(param.name)) {
      errors.push(`Parameter name "${param.name}" must be a valid identifier (letters, numbers, underscores, starting with a letter)`);
    }
    if (!param.label.trim()) {
      errors.push('Parameter label is required');
    }
    if (param.type === 'select' && (!param.options || param.options.length === 0)) {
      errors.push(`Select parameter "${param.label}" must have at least one option`);
    }
  }

  return { valid: errors.length === 0, errors };
}

export function wizardStateToYaml(state: WizardState): string {
  const { basicInfo, prompts, parameters, uiConfig } = state;

  const lines: string[] = [];

  // Frontmatter
  lines.push('---');
  lines.push(`name: ${escapeYaml(basicInfo.name)}`);

  // Description - handle multiline
  const descLines = basicInfo.description.split('\n');
  if (descLines.length === 1) {
    lines.push(`description: ${escapeYaml(basicInfo.description)}`);
  } else {
    lines.push('description: |');
    for (const line of descLines) {
      lines.push(`  ${line}`);
    }
  }

  // Icon
  if (basicInfo.icon) {
    lines.push(`icon: ${escapeYaml(basicInfo.icon)}`);
  }

  // Category
  if (basicInfo.category) {
    lines.push(`category: ${escapeYaml(basicInfo.category)}`);
  }

  // Triggers from tags
  if (basicInfo.tags.length > 0) {
    lines.push('triggers:');
    for (const tag of basicInfo.tags) {
      lines.push(`  - ${escapeYaml(tag)}`);
    }
  }

  // OD extensions
  if (parameters.length > 0 || Object.keys(uiConfig).length > 0) {
    lines.push('');
    lines.push('od:');
    if (parameters.length > 0) {
      lines.push('  inputs:');
      for (const param of parameters) {
        lines.push('    - name: ' + escapeYaml(param.name));
        lines.push('      type: ' + paramTypeToYaml(param.type));
        lines.push('      label: ' + escapeYaml(param.label));
        if (param.required) {
          lines.push('      required: true');
        }
        if (param.description) {
          lines.push('      description: ' + escapeYaml(param.description));
        }
        if (param.defaultValue !== undefined && param.defaultValue !== '') {
          lines.push(`      default: ${escapeYaml(String(param.defaultValue))}`);
        }
        if (param.options && param.options.length > 0) {
          lines.push('      values:');
          for (const opt of param.options) {
            lines.push(`        - ${escapeYaml(opt)}`);
          }
        }
      }
    }
    if (uiConfig.preferredLayout) {
      lines.push(`  preferredLayout: ${escapeYaml(uiConfig.preferredLayout)}`);
    }
    if (uiConfig.colorTheme) {
      lines.push(`  colorTheme: ${escapeYaml(uiConfig.colorTheme)}`);
    }
  }

  lines.push('---');
  lines.push('');

  // System prompt
  if (prompts.system.trim()) {
    lines.push(prompts.system.trim());
    lines.push('');
  }

  // User prompt template
  if (prompts.user.trim()) {
    lines.push('## User Prompt Template');
    lines.push('');
    lines.push(prompts.user.trim());
    lines.push('');
  }

  // Follow-up questions
  if (prompts.followUp.length > 0) {
    lines.push('## Suggested Follow-up Questions');
    lines.push('');
    for (const q of prompts.followUp) {
      if (q.trim()) {
        lines.push(`- ${q.trim()}`);
      }
    }
    lines.push('');
  }

  return lines.join('\n');
}

function escapeYaml(value: string): string {
  if (!value) return "''";
  // If contains special characters, use double quotes
  if (/[:\-\[\]{},\#\&\*\!\|\>\'\"\%\@\`\~]/.test(value) || value.includes('{{') || value.includes('}}')) {
    return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
  }
  // Simple string
  if (!value.includes('\n') && value.length < 80) {
    return value;
  }
  // Multi-line or long string - use quoted
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

function paramTypeToYaml(type: UserSkillParameter['type']): string {
  switch (type) {
    case 'text': return 'string';
    case 'number': return 'integer';
    case 'select': return 'enum';
    case 'boolean': return 'boolean';
    default: return 'string';
  }
}

export function renderPromptPreview(
  systemPrompt: string,
  userPrompt: string,
  params: Record<string, string | number | boolean>,
): { system: string; user: string } {
  const renderTemplate = (template: string, values: Record<string, string | number | boolean>) => {
    return template.replace(/\{\{(\w+(?:\.\w+)*)\}\}/g, (_match, key) => {
      return key in values ? String(values[key]) : `{{${key}}}`;
    });
  };

  const paramValues: Record<string, string | number | boolean> = {
    'user.input': 'sample user input text',
    ...params,
  };

  return {
    system: renderTemplate(systemPrompt, paramValues),
    user: renderTemplate(userPrompt, paramValues),
  };
}
