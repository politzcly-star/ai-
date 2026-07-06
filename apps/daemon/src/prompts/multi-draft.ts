/**
 * Multi-draft variation instructions for generating distinct design directions.
 *
 * When a user requests multiple drafts (A/B testing), each draft receives
 * variation instructions to ensure the AI generates DIFFERENT design approaches,
 * not just the same design twice.
 */

export interface MultiDraftOptions {
  brief: string;
  draftIndex: number;
  totalDrafts: number;
}

/**
 * Pre-defined variation themes for multi-draft generation.
 * Each theme represents a distinctly different design philosophy.
 */
const VARIATION_THEMES = [
  {
    name: 'bold-contrast',
    description: 'Explore a bold, high-contrast approach with strong typography and vibrant colors.',
    guidance: 'Use dramatic color contrasts, bold sans-serif typography, and energetic visual elements. Emphasize hierarchy through size and color weight.',
  },
  {
    name: 'minimal-refined',
    description: 'Take a clean, minimalist direction with subtle colors and refined spacing.',
    guidance: 'Use restrained color palettes with muted tones, elegant serif or geometric sans typography, and generous whitespace. Prioritize clarity and breathing room.',
  },
  {
    name: 'asymmetric-dynamic',
    description: 'Experiment with an asymmetric layout and dynamic visual hierarchy.',
    guidance: 'Break from grid conventions, use overlapping elements, varied scale for emphasis, and unconventional composition. Create visual tension and movement.',
  },
  {
    name: 'warm-approachable',
    description: 'Focus on a warm, approachable feel with rounded elements and soft tones.',
    guidance: 'Use warm color palettes, rounded corners, friendly typography, and organic shapes. Emphasize accessibility and human connection.',
  },
] as const;

/**
 * Get the variation theme for a specific draft index.
 */
function getVariationTheme(draftIndex: number) {
  return VARIATION_THEMES[draftIndex % VARIATION_THEMES.length]!;
}

/**
 * Build multi-draft variation instructions to append to the system prompt.
 *
 * When totalDrafts > 1, this generates distinct variation instructions for
 * each draft, ensuring the AI creates different design directions rather
 * than variations of the same concept.
 */
export function buildMultiDraftInstructions(options: MultiDraftOptions): string {
  const { brief, draftIndex, totalDrafts } = options;

  if (totalDrafts <= 1) {
    return '';
  }

  const theme = getVariationTheme(draftIndex);

  return `
---

## Multi-Draft Variation Instructions (Draft ${draftIndex + 1} of ${totalDrafts})

**Your design brief:** ${brief}

**Variation theme:** ${theme.name}

**Design direction:** ${theme.description}

**Guidance for this draft:** ${theme.guidance}

### What makes this draft distinct:

When generating this design, focus on:
- **Color palette**: Choose colors that embody the "${theme.name}" theme
- **Layout structure**: Apply the composition principles of ${theme.name}
- **Typography**: Select fonts that reinforce the ${theme.name} personality
- **Visual metaphors**: Use imagery and icons aligned with ${theme.name}
- **Overall mood**: Create an aesthetic that feels uniquely "${theme.name}"

### Important:

Generate a **distinctly different** design direction from other drafts. Other drafts may explore different themes, color schemes, layouts, or moods. Your job is to fully commit to YOUR assigned theme and create the best possible interpretation of the brief within that direction.

Do not hedge or try to please everyone — lean into your theme fully. A strong, cohesive ${theme.name} design will be more useful for comparison than a bland compromise.

### Draft numbering context:

${Array.from({ length: totalDrafts }, (_, i) => {
  const t = getVariationTheme(i);
  return `- Draft ${i + 1}: ${t.name} — ${t.description}`;
}).join('\n')}

---

`.trim();
}

/**
 * Get a summary of all draft variations for a multi-draft project.
 * Useful for displaying to users what each draft represents.
 */
export function getDraftVariationSummary(totalDrafts: number): Array<{ index: number; name: string; description: string }> {
  return Array.from({ length: Math.min(totalDrafts, 4) }, (_, i) => {
    const theme = getVariationTheme(i);
    return {
      index: i,
      name: theme.name,
      description: theme.description,
    };
  });
}
