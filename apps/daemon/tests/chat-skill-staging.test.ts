import { describe, expect, it, vi } from 'vitest';

import { stageActiveChatSkill } from '../src/ai/chat/skill-staging.js';

function createPathModule(folderName = 'active-skill') {
  return {
    basename: vi.fn(() => folderName),
  };
}

describe('stageActiveChatSkill', () => {
  it('does not call stageActiveSkill without a cwd', async () => {
    const stageActiveSkill = vi.fn();

    await stageActiveChatSkill({
      cwd: null,
      activeSkillDir: '/repo/skills/active-skill',
      stageActiveSkill,
      pathModule: createPathModule(),
      consoleWarn: vi.fn(),
    });

    expect(stageActiveSkill).not.toHaveBeenCalled();
  });

  it('does not call stageActiveSkill without an active skill directory', async () => {
    const stageActiveSkill = vi.fn();

    await stageActiveChatSkill({
      cwd: '/project',
      activeSkillDir: null,
      stageActiveSkill,
      pathModule: createPathModule(),
      consoleWarn: vi.fn(),
    });

    expect(stageActiveSkill).not.toHaveBeenCalled();
  });

  it('calls stageActiveSkill with cwd, basename, source directory, and warn callback', async () => {
    const consoleWarn = vi.fn();
    const pathModule = createPathModule('active-skill');
    const stageActiveSkill = vi.fn(async () => ({ staged: true }));

    await stageActiveChatSkill({
      cwd: '/project',
      activeSkillDir: '/repo/skills/active-skill',
      stageActiveSkill,
      pathModule,
      consoleWarn,
    });

    expect(pathModule.basename).toHaveBeenCalledWith('/repo/skills/active-skill');
    expect(stageActiveSkill).toHaveBeenCalledTimes(1);
    expect(stageActiveSkill).toHaveBeenCalledWith(
      '/project',
      'active-skill',
      '/repo/skills/active-skill',
      expect.any(Function),
    );
    expect(consoleWarn).not.toHaveBeenCalled();
  });

  it('logs the staging skip warning with a failure reason', async () => {
    const consoleWarn = vi.fn();

    await stageActiveChatSkill({
      cwd: '/project',
      activeSkillDir: '/repo/skills/active-skill',
      stageActiveSkill: vi.fn(async () => ({
        staged: false,
        reason: 'source missing',
      })),
      pathModule: createPathModule(),
      consoleWarn,
    });

    expect(consoleWarn).toHaveBeenCalledWith(
      '[od] skill-stage skipped: source missing; falling back to absolute paths',
    );
  });

  it('uses unknown reason when the failure reason is missing', async () => {
    const consoleWarn = vi.fn();

    await stageActiveChatSkill({
      cwd: '/project',
      activeSkillDir: '/repo/skills/active-skill',
      stageActiveSkill: vi.fn(async () => ({ staged: false })),
      pathModule: createPathModule(),
      consoleWarn,
    });

    expect(consoleWarn).toHaveBeenCalledWith(
      '[od] skill-stage skipped: unknown reason; falling back to absolute paths',
    );
  });

  it('uses unknown reason when the failure reason is null', async () => {
    const consoleWarn = vi.fn();

    await stageActiveChatSkill({
      cwd: '/project',
      activeSkillDir: '/repo/skills/active-skill',
      stageActiveSkill: vi.fn(async () => ({ staged: false, reason: null })),
      pathModule: createPathModule(),
      consoleWarn,
    });

    expect(consoleWarn).toHaveBeenCalledWith(
      '[od] skill-stage skipped: unknown reason; falling back to absolute paths',
    );
  });

  it('routes the stageActiveSkill warning callback to consoleWarn', async () => {
    const consoleWarn = vi.fn();

    await stageActiveChatSkill({
      cwd: '/project',
      activeSkillDir: '/repo/skills/active-skill',
      stageActiveSkill: vi.fn(async (_cwd, _folder, _source, warn) => {
        warn('[od] skill-stage inner warning');
        return { staged: true };
      }),
      pathModule: createPathModule(),
      consoleWarn,
    });

    expect(consoleWarn).toHaveBeenCalledWith('[od] skill-stage inner warning');
  });
});
