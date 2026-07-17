import { describe, expect, it } from 'vitest';

import { supportedModels } from '../../src/components/NewProjectPanel';
import { IMAGE_MODELS } from '../../src/media/models';

describe('NewProjectPanel image provider visibility', () => {
  it('shows only the formal GPT Image 2 model', () => {
    const models = supportedModels('gpt-image-2', IMAGE_MODELS);
    expect(models.map((model) => model.id)).toEqual(['gpt-image-2']);
  });
});
