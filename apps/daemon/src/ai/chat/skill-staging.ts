export interface StageActiveChatSkillOptions {
  cwd: string | null | undefined;
  activeSkillDir: string | null | undefined;
  stageActiveSkill: (
    cwd: string,
    folderName: string,
    sourceDir: string,
    log: (message: string) => void,
  ) => Promise<{
    staged: boolean;
    stagedPath?: string;
    reason?: string | null;
  }>;
  pathModule: {
    basename(path: string): string;
  };
  consoleWarn: (message: string) => void;
}

export async function stageActiveChatSkill({
  cwd,
  activeSkillDir,
  stageActiveSkill,
  pathModule,
  consoleWarn,
}: StageActiveChatSkillOptions): Promise<void> {
  if (cwd && activeSkillDir) {
    const result = await stageActiveSkill(
      cwd,
      pathModule.basename(activeSkillDir),
      activeSkillDir,
      (msg) => consoleWarn(msg),
    );
    if (!result.staged) {
      consoleWarn(
        `[od] skill-stage skipped: ${result.reason ?? 'unknown reason'}; falling back to absolute paths`,
      );
    }
  }
}
