// @ts-nocheck

import { createAgentStreamEventForwarder } from './agent-stream-events.js';
import { resolveChatAgentOptions } from './agent-options.js';
import { attachChatChildLifecycleHandlers } from './chat-child-lifecycle.js';
import { maybeRunCritiqueBranch } from './critique-branch.js';
import {
  resolveMcpSpawnContext,
  syncClaudeProjectMcpFile,
} from './mcp-spawn-context.js';
import { resolveChatProjectWorkspace } from './project-workspace.js';
import {
  renderCwdHint,
  renderExistingFilesBlock,
  renderLinkedDirsHint,
  renderProjectAttachmentHint,
  resolveLinkedDirsForChat,
  resolveSafeChatImages,
  resolveSafeProjectAttachments,
} from './prompt-helpers.js';
import { applyChatRunMetadata } from './run-metadata.js';
import { stageActiveChatSkill } from './skill-staging.js';
import { prepareAgentSpawnPreflight } from './spawn-preflight.js';
import { createChatRunInactivityWatchdog } from './chat-run-timeouts.js';
import { attachChatRunStreamHandlers } from './chat-stream-handlers.js';
import { createChatToolTokenLifecycle } from './tool-token-lifecycle.js';

export function createChatRunStarter(deps) {
  const {
    activeChatAgentEventSinks,
    agentCliEnvForAgent,
    attachAcpSession,
    attachPiRpcSession,
    buildAcpMcpServers,
    buildClaudeMcpJson,
    buildLiveArtifactsMcpServersForAgent,
    CHAT_TOOL_ENDPOINTS,
    CHAT_TOOL_OPERATIONS,
    checkPromptArgvBudget,
    checkWindowsCmdShimCommandLineBudget,
    checkWindowsDirectExeCommandLineBudget,
    composeDaemonSystemPrompt,
    composeLiveInstructionPrompt,
    createAgentRuntimeEnv,
    createAgentRuntimeToolPrompt,
    createClaudeStreamHandler,
    createCommandInvocation,
    createCopilotStreamHandler,
    createJsonEventStreamHandler,
    createQoderStreamHandler,
    createSseErrorPayload,
    critiqueCfg,
    CRITIQUE_ARTIFACTS_DIR,
    critiqueRunRegistry,
    critiqueWarnedAdapters,
    DAEMON_AGENT_EXECUTION_FAILED_MESSAGE,
    daemonSystemPromptDeps,
    db,
    design,
    DESIGN_SYSTEMS_DIR,
    ensureProject,
    fs,
    getAgentDef,
    getDaemonUrl,
    getProject,
    isKnownModel,
    isManagedProjectCwd,
    isTokenExpired,
    listFiles,
    normalizeCommentAttachments,
    OD_BIN,
    OD_NODE_BIN,
    path,
    PROJECT_ROOT,
    PROJECTS_DIR,
    readAllTokens,
    readAppConfig,
    readMcpConfig,
    refreshAndPersistToken,
    renderCommentAttachmentHint,
    resolveAgentBin,
    resolveChatExtraAllowedDirs,
    resolveChatRunInactivityTimeoutMs,
    resolveCodexGeneratedImagesDir,
    resolveGrantedCodexImagegenOverride,
    resolveResearchCommandContract,
    RUNTIME_DATA_DIR,
    runOrchestrator,
    sanitizeCustomModel,
    SKILLS_DIR,
    spawn,
    spawnEnvForAgent,
    stageActiveSkill,
    telemetryPromptFromRunRequest,
    toolTokenRegistry,
    UPLOAD_DIR,
    validateCodexGeneratedImagesDir,
    validateLinkedDirs,
  } = deps;

  return async (chatBody, run) => {
    /** @type {Partial<ChatRequest> & { imagePaths?: string[]; userId?: string }} */
    chatBody = chatBody || {};
    const daemonUrl = getDaemonUrl();
    const {
      agentId,
      message,
      currentPrompt,
      systemPrompt,
      imagePaths = [],
      projectId,
      conversationId,
      assistantMessageId,
      clientRequestId,
      skillId,
      designSystemId,
      attachments = [],
      commentAttachments = [],
      model,
      reasoning,
      research,
      userId,
    } = chatBody;
    applyChatRunMetadata(
      run,
      {
        agentId,
        message,
        currentPrompt,
        projectId,
        conversationId,
        assistantMessageId,
        clientRequestId,
        model,
        reasoning,
        skillId,
        designSystemId,
      },
      telemetryPromptFromRunRequest,
    );
    const def = getAgentDef(agentId);
    if (!def)
      return design.runs.fail(
        run,
        'AGENT_UNAVAILABLE',
        `unknown agent: ${agentId}`,
      );
    if (!def.bin)
      return design.runs.fail(
        run,
        'AGENT_UNAVAILABLE',
        'agent has no binary',
      );
    const safeCommentAttachments =
      normalizeCommentAttachments(commentAttachments);
    if (
      (typeof message !== 'string' || !message.trim()) &&
      safeCommentAttachments.length === 0
    ) {
      return design.runs.fail(run, 'BAD_REQUEST', '\u8bf7\u8f93\u5165\u8981\u53d1\u9001\u7ed9 AI \u52a9\u624b\u7684\u5185\u5bb9');
    }
    if (run.cancelRequested || design.runs.isTerminal(run.status)) return;
    const runId = run.id;

    // Resolve the project working directory (creating the folder if it
    // doesn't exist yet). Without one we don't pass cwd to spawn 鈥?the
    // agent then runs in whatever inherited dir, which still lets API
    // mode work but loses file-tool addressability.
    // For git-linked projects (metadata.baseDir), use that folder directly
    // so the agent writes back to the user's original source tree.
    const projectWorkspace = await resolveChatProjectWorkspace({
      db,
      projectId,
      userId,
      projectsDir: PROJECTS_DIR,
      getProject,
      ensureProject,
      listFiles,
    });
    if (!projectWorkspace.ok) {
      return design.runs.fail(
        run,
        projectWorkspace.code,
        projectWorkspace.message,
      );
    }
    const { cwd, existingProjectFiles } = projectWorkspace;
    if (run.cancelRequested || design.runs.isTerminal(run.status)) return;

    // Sanitise supplied image paths: must live under UPLOAD_DIR.
    const safeImages = resolveSafeChatImages({
      imagePaths,
      uploadDir: UPLOAD_DIR,
      pathModule: path,
      existsSync: fs.existsSync,
    });

    // Project-scoped attachments: project-relative paths inside cwd. Each
    // is run through the same path-traversal guard the file CRUD endpoints
    // use, then existence-checked. Whatever survives shows up as an
    // explicit list at the bottom of the user message so the agent knows
    // to Read it.
    const safeAttachments = resolveSafeProjectAttachments({
      cwd,
      attachments,
      pathModule: path,
      existsSync: fs.existsSync,
    });

    // Local code agents don't accept a separate "system" channel the way the
    // Messages API does 鈥?we fold the skill + design-system prompt into the
    // user message. The <artifact> wrapping instruction comes from
    // systemPrompt. We also stitch in the cwd hint so the agent knows
    // where its file tools should write, and the attachment list so it
    // doesn't have to guess what the user just dropped in.
    // Also ship the current file listing so the agent can pick a unique
    // filename instead of clobbering a previous artifact.
    const filesListBlock = renderExistingFilesBlock(existingProjectFiles);
    const projectRecord =
      typeof projectId === 'string' && projectId
        ? getProject(db, projectId)
        : null;
    const linkedDirs = resolveLinkedDirsForChat(projectRecord, validateLinkedDirs);
    const cwdHint = renderCwdHint({ cwd, filesListBlock });
    const linkedDirsHint = renderLinkedDirsHint(linkedDirs);
    const attachmentHint = renderProjectAttachmentHint(safeAttachments);
    const toolTokenLifecycle = createChatToolTokenLifecycle({
      cwd,
      projectId,
      runId,
      toolTokenRegistry,
      allowedEndpoints: CHAT_TOOL_ENDPOINTS,
      allowedOperations: CHAT_TOOL_OPERATIONS,
    });
    const toolTokenGrant = toolTokenLifecycle.grant;
    const revokeToolToken = toolTokenLifecycle.revoke;
    const runtimeToolPrompt = createAgentRuntimeToolPrompt(daemonUrl, toolTokenGrant);
    const commentHint = renderCommentAttachmentHint(safeCommentAttachments);

    // Resolve external MCP config + stored OAuth tokens up-front so the
    // system prompt can warn the model away from Claude Code's synthetic
    // `*_authenticate` / `*_complete_authentication` tools for any
    // server the daemon already holds a valid Bearer for. We re-use both
    // values further down at .mcp.json write time 鈥?see the spawn block
    // below 鈥?instead of re-reading.
    const {
      enabledExternalMcp,
      oauthTokensForSpawn,
      connectedExternalMcp,
    } = await resolveMcpSpawnContext({
      dataDir: RUNTIME_DATA_DIR,
      deps: {
        readMcpConfig,
        readAllTokens,
        isTokenExpired,
        refreshAndPersistToken,
        consoleWarn: console.warn,
      },
    });
    const { prompt: daemonSystemPrompt, activeSkillDir, critiqueShouldRun } =
      await composeDaemonSystemPrompt({
        agentId,
        projectId,
        skillId,
        designSystemId,
        streamFormat: def?.streamFormat ?? 'plain',
        connectedExternalMcp,
      }, daemonSystemPromptDeps);

    // Make skill side files reachable through three layers, in order of
    // preference. The skill preamble emitted by `withSkillRootPreamble()`
    // advertises both the cwd-relative path (1) and the absolute path
    // (2/3) so the agent can pick whichever works.
    //
    //   1. CWD-relative copy. Stage the *active* skill into
    //      `<cwd>/.od-skills/<folder>/` so any agent CLI 鈥?not just the
    //      ones that honour `--add-dir` 鈥?can reach those files via a
    //      path inside its working directory. We copy (not symlink) so
    //      the staged directory is a true write barrier 鈥?agents cannot
    //      mutate the shipped repo resource through their cwd.
    //   2. `--add-dir` allowlist. For non-Codex agents, pass `SKILLS_DIR`
    //      and `DESIGN_SYSTEMS_DIR` so the absolute fallback path in the
    //      preamble is reachable when staging fails (e.g. the project has
    //      no on-disk cwd, or fs.cp errored). Codex treats `--add-dir`
    //      entries as writable, so Codex receives only the narrow
    //      `${CODEX_HOME:-$HOME/.codex}/generated_images` output folder
    //      for allowlisted gpt-image image projects.
    //   3. PROJECT_ROOT cwd. When `cwd` is null, the agent runs with
    //      `cwd: PROJECT_ROOT` 鈥?there the absolute path is already an
    //      in-cwd path, so neither (1) nor (2) is required for it to
    //      resolve.
    //
    // Design systems are *not* staged here. Their bodies are read by the
    // daemon and folded into the system prompt directly (see
    // `readDesignSystem`), so an agent never has to open them via the
    // filesystem.
    if (cwd && activeSkillDir) {
      await stageActiveChatSkill({
        cwd,
        activeSkillDir,
        stageActiveSkill,
        pathModule: path,
        consoleWarn: console.warn,
      });
    }
    // Resolve the agent's effective working directory once and use it
    // everywhere the agent could read it (buildArgs runtimeContext, spawn
    // cwd, ACP session new). Falling back to PROJECT_ROOT 鈥?rather than
    // letting `spawn` inherit the daemon process cwd 鈥?is what makes the
    // absolute-path fallback in the skill preamble actually in-cwd for
    // no-project runs (packaged daemons / service launches do not start
    // their working directory from the workspace root).
    const effectiveCwd = cwd ?? PROJECT_ROOT;
    let codexGeneratedImagesDir = resolveCodexGeneratedImagesDir(
      agentId,
      projectRecord?.metadata,
    );
    if (codexGeneratedImagesDir) {
      codexGeneratedImagesDir = validateCodexGeneratedImagesDir(
        codexGeneratedImagesDir,
        {
          protectedDirs: [SKILLS_DIR, DESIGN_SYSTEMS_DIR, ...linkedDirs],
        },
      );
    }
    const extraAllowedDirs = resolveChatExtraAllowedDirs({
      agentId,
      skillsDir: SKILLS_DIR,
      designSystemsDir: DESIGN_SYSTEMS_DIR,
      linkedDirs,
      codexGeneratedImagesDir,
    });
    const codexImagegenOverride = resolveGrantedCodexImagegenOverride({
      agentId,
      metadata: projectRecord?.metadata,
      codexGeneratedImagesDir,
      extraAllowedDirs,
    });
    const researchCommandContract = resolveResearchCommandContract(
      research,
      message,
    );
    const clientInstructionPrompt = [researchCommandContract, systemPrompt]
      .map((part) => (typeof part === 'string' ? part.trim() : ''))
      .filter(Boolean)
      .join('\n\n---\n\n');
    const instructionPrompt = composeLiveInstructionPrompt({
      daemonSystemPrompt,
      runtimeToolPrompt,
      clientSystemPrompt: clientInstructionPrompt,
      finalPromptOverride: codexImagegenOverride,
    });
    const composed = [
      instructionPrompt
        ? `# Instructions (read first)\n\n${instructionPrompt}${cwdHint}${linkedDirsHint}\n\n---\n`
        : cwdHint
          ? `# Instructions${cwdHint}${linkedDirsHint}\n\n---\n`
          : linkedDirsHint
            ? `# Instructions${linkedDirsHint}\n\n---\n`
            : '',
      `# User request\n\n${message || '(No extra typed instruction.)'}${attachmentHint}${commentHint}`,
      safeImages.length
        ? `\n\n${safeImages.map((p) => `@${p}`).join(' ')}`
        : '',
    ].join('');
    // Per-agent model + reasoning the user picked in the model menu.
    // Trust the value when it matches the most recent /api/agents listing
    // (live or fallback). Otherwise allow it through if it passes a
    // permissive sanitizer 鈥?that's the path for user-typed custom model
    // ids the CLI's listing didn't surface yet.
    const agentOptions = resolveChatAgentOptions({
      def,
      model,
      reasoning,
      isKnownModel,
      sanitizeCustomModel,
    });
    const { model: safeModel, reasoning: safeReasoning } = agentOptions;
    const mcpServers = buildLiveArtifactsMcpServersForAgent(def, {
      enabled: Boolean(toolTokenGrant?.token),
      command: process.execPath,
      argsPrefix: [OD_BIN],
    });

    // External MCP servers configured by the user in Settings 鈫?External MCP.
    // Open Design relays them to the agent so the model can call those tools.
    // Two delivery shapes today:
    //   - Claude Code: write a `.mcp.json` into the project cwd. Claude Code
    //     auto-loads that file at spawn (same format the CLI accepts via
    //     `claude mcp add` + Claude Desktop's config). Fire-and-forget; we
    //     deliberately do NOT block spawn on a write failure since the agent
    //     can still run without external tools 鈥?log a warning and continue.
    //   - ACP agents (Hermes/Kimi): merge stdio entries into the existing
    //     `mcpServers` array; SSE/HTTP entries are skipped because ACP's
    //     stdio-only descriptor can't represent them yet.
    // Other agents (Codex, Gemini, OpenCode, Cursor, Qwen, Qoder, Copilot,
    // Pi, DeepSeek) inherit the user's per-CLI MCP config from their own
    // home dir for now 鈥?a future change can grow this list.
    //
    // The MCP config + OAuth tokens were resolved earlier (above
    // composeDaemonSystemPrompt) so the system prompt could mention any
    // already-authenticated servers; we reuse `enabledExternalMcp` and
    // `oauthTokensForSpawn` here for the Claude `.mcp.json` write +
    // ACP merge so we don't pay for a second filesystem read.
    //
    // Claude Code: write `.mcp.json` to the daemon-managed project cwd before
    // spawn so Claude Code auto-loads the user's external MCP servers. Strict
    // gating is essential here:
    //   - cwd must be set (no project 鈫?no `.mcp.json` write).
    //   - cwd must live UNDER PROJECTS_DIR. We never write to a git-linked
    //     baseDir (= the user's own repo), since that would silently overwrite
    //     a hand-crafted .mcp.json the user already keeps in their source tree.
    // We also unlink a stale `.mcp.json` we previously wrote when the user has
    // since disabled all servers, so removing a server actually takes effect
    // on the next run.
    await syncClaudeProjectMcpFile({
      agentId: def.id,
      cwd,
      projectsDir: PROJECTS_DIR,
      enabledExternalMcp,
      oauthTokensForSpawn,
      buildClaudeMcpJson,
      isManagedProjectCwd,
      fsPromises: fs.promises,
      pathModule: path,
      consoleWarn: console.warn,
    });
    if (enabledExternalMcp.length > 0 && def.streamFormat === 'acp-json-rpc') {
      const acpExternal = buildAcpMcpServers(enabledExternalMcp);
      mcpServers.push(...acpExternal);
    }

    // Pre-flight the composed prompt against any argv-byte budget the
    // adapter declared (only DeepSeek TUI today 鈥?its CLI doesn't accept
    // a `-` stdin sentinel, so the prompt has to ride argv). Doing this
    // before bin resolution means the test harness pins the guard
    // independently of whether the adapter binary happens to be on PATH
    // in the CI environment, and the user gets the actionable
    // adapter-named error even if /api/agents hadn't refreshed yet.
    const spawnPreflight = await prepareAgentSpawnPreflight({
      def,
      agentId,
      composed,
      safeImages,
      extraAllowedDirs,
      agentOptions,
      effectiveCwd,
      runtimeDataDir: RUNTIME_DATA_DIR,
      deps: {
        checkPromptArgvBudget,
        readAppConfig,
        agentCliEnvForAgent,
        resolveAgentBin,
        checkWindowsCmdShimCommandLineBudget,
        checkWindowsDirectExeCommandLineBudget,
      },
    });
    if (!spawnPreflight.ok) {
      design.runs.emit(
        run,
        'error',
        createSseErrorPayload(
          spawnPreflight.error.code,
          spawnPreflight.error.message,
          { retryable: false },
        ),
      );
      return design.runs.finish(run, 'failed', 1, null);
    }
    const { configuredAgentEnv, resolvedBin, args } = spawnPreflight;

    const send = (event, data) => design.runs.emit(run, event, data);
    const inactivityTimeoutMs = resolveChatRunInactivityTimeoutMs();
    const chatRunInactivityWatchdog = createChatRunInactivityWatchdog({
      inactivityTimeoutMs,
      isCanceled: () => run.cancelRequested,
      isTerminal: () => design.runs.isTerminal(run.status),
      getChild: () => child,
      getAcpSession: () => acpSession,
      send,
      createSseErrorPayload,
      finishFailed: () => design.runs.finish(run, 'failed', 1, null),
    });
    const { clearInactivityWatchdog, noteAgentActivity } = chatRunInactivityWatchdog;
    const unregisterChatAgentEventSink = () => {
      activeChatAgentEventSinks.delete(toolTokenGrant?.runId ?? runId);
    };
    if (toolTokenGrant?.runId) {
      activeChatAgentEventSinks.set(toolTokenGrant.runId, (payload) =>
        (noteAgentActivity(), send('agent', payload)),
      );
    }
    // If detection can't find the binary, surface a friendly SSE error
    // pointing at /api/agents instead of silently falling back to
    // spawn(def.bin) 鈥?that fallback re-introduces the exact ENOENT symptom
    // from issue #10.
    if (!resolvedBin) {
      revokeToolToken('child_exit');
      unregisterChatAgentEventSink();
      send('error', createSseErrorPayload(
        'AGENT_UNAVAILABLE',
        `\u5f53\u524d\u9009\u62e9\u7684 AI \u52a9\u624b\u201c${def.name}\u201d\u6682\u65f6\u4e0d\u53ef\u7528\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5\u6216\u8054\u7cfb\u7ba1\u7406\u5458\u68c0\u67e5\u670d\u52a1\u914d\u7f6e\u3002`,
        { retryable: true },
      ));
      return design.runs.finish(run, 'failed', 1, null);
    }
    const odMediaEnv = {
      OD_BIN,
      OD_NODE_BIN,
      OD_DAEMON_URL: daemonUrl,
      ...(typeof projectId === 'string' && projectId && cwd
        ? {
            OD_PROJECT_ID: projectId,
            OD_PROJECT_DIR: cwd,
          }
        : {}),
    };
    if (run.cancelRequested || design.runs.isTerminal(run.status)) {
      revokeToolToken('child_exit');
      unregisterChatAgentEventSink();
      return;
    }

    run.status = 'running';
    run.updatedAt = Date.now();
    send('start', {
      runId,
      agentId,
      bin: resolvedBin,
      streamFormat: def.streamFormat ?? 'plain',
      projectId: typeof projectId === 'string' ? projectId : null,
      cwd,
      model: safeModel,
      reasoning: safeReasoning,
      toolTokenExpiresAt: toolTokenGrant?.expiresAt ?? null,
    });
    noteAgentActivity();

    let child;
    let acpSession = null;
    let writePromptToChildStdin = false;
    try {
      // Prompt delivery via stdin is now the universal default. This bypasses
      // both the cmd.exe 8KB limit and the CreateProcess 32KB limit.
      const stdinMode =
        def.promptViaStdin || def.streamFormat === 'acp-json-rpc'
          ? 'pipe'
          : 'ignore';
      const env = {
        ...spawnEnvForAgent(
          def.id,
          {
            ...createAgentRuntimeEnv(process.env, daemonUrl, toolTokenGrant),
            ...(def.env || {}),
          },
          configuredAgentEnv,
        ),
        ...odMediaEnv,
      };
      const invocation = createCommandInvocation({
        command: resolvedBin,
        args,
        env,
      });
      child = spawn(invocation.command, invocation.args, {
        env,
        stdio: [stdinMode, 'pipe', 'pipe'],
        cwd: effectiveCwd,
        shell: false,
        // Required when invocation wraps a Windows .cmd/.bat shim through
        // cmd.exe; without this, Node re-escapes the inner command line and
        // breaks paths containing spaces (issue #315).
        windowsVerbatimArguments: invocation.windowsVerbatimArguments,
      });
      run.child = child;
      if (def.promptViaStdin && child.stdin && def.streamFormat !== 'pi-rpc') {
        // EPIPE from a fast-exiting CLI (bad auth, missing model, exit on
        // launch) would otherwise surface as an unhandled stream error and
        // crash the daemon. Swallow it 鈥?the regular exit/close handlers
        // below already route the underlying failure to SSE via stderr.
        child.stdin.on('error', (err) => {
          if (err.code !== 'EPIPE') {
            send(
              'error',
              createSseErrorPayload(
                'AGENT_EXECUTION_FAILED',
                `stdin: ${err.message}`,
              ),
            );
          }
        });
        writePromptToChildStdin = true;
      }
    } catch (err) {
      revokeToolToken('child_exit');
      unregisterChatAgentEventSink();
      console.error(`[chat] spawn failed run=${runId}:`, err);
      send('error', createSseErrorPayload('AGENT_EXECUTION_FAILED', DAEMON_AGENT_EXECUTION_FAILED_MESSAGE, { retryable: true }));
      design.runs.finish(run, 'failed', 1, null);
      return;
    }

    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');

    // Reset the inactivity watchdog on every raw stdout byte so that
    // structured adapters that buffer partial lines (Codex item.completed,
    // pi-rpc session/prompt, ACP agent messages) and models that spend a
    // long time in non-streamed reasoning still keep the run alive.
    child.stdout.on('data', () => noteAgentActivity());

    // Critique Theater branch (M0 dark launch, default disabled).
    // Only plain-stream adapters are routed through runOrchestrator in v1.
    // Adapters that emit structured wrappers (claude-stream-json,
    // qoder-stream-json, copilot-stream-json, json-event-stream,
    // acp-json-rpc, pi-rpc) fall
    // through to the legacy single-pass code path below with a one-time
    // stderr warning so the parser never sees wrapper bytes. Per-format
    // decoding into the orchestrator is a v2 concern.
    //
    // Use critiqueShouldRun (computed in the prompt builder) instead of just
    // critiqueCfg.enabled so the orchestrator gate is in lockstep with the
    // panel addendum. Media surfaces and runs missing brand/skill context
    // never get the panel prompt, so they must also skip the orchestrator
    // and fall through to legacy generation; otherwise the parser waits for
    // <CRITIQUE_RUN> tags the model was never told to emit.
    const critiqueHandled = await maybeRunCritiqueBranch({
      agentId,
      artifactRoot: CRITIQUE_ARTIFACTS_DIR,
      child,
      conversationId,
      createSseErrorPayload,
      critiqueCfg,
      critiqueRunRegistry,
      critiqueShouldRun,
      critiqueWarnedAdapters,
      db,
      def,
      design,
      noteAgentActivity,
      path,
      projectId,
      run,
      runOrchestrator,
      send,
    });
    if (critiqueHandled) return;

    const agentStreamEvents = createAgentStreamEventForwarder({
      clearInactivityWatchdog,
      createSseErrorPayload,
      noteAgentActivity,
      send,
    });
    const sendAgentEvent = agentStreamEvents.sendAgentEvent;

    const streamHandlers = attachChatRunStreamHandlers({
      UPLOAD_DIR,
      attachAcpSession,
      attachPiRpcSession,
      child,
      composed,
      createClaudeStreamHandler,
      createCopilotStreamHandler,
      createJsonEventStreamHandler,
      createQoderStreamHandler,
      def,
      effectiveCwd,
      mcpServers,
      noteAgentActivity,
      safeImages,
      safeModel,
      send,
      sendAgentEvent,
    });
    acpSession = streamHandlers.acpSession;
    const { trackingSubstantiveOutput } = streamHandlers;

    // Wire the acpSession onto the run so cancel() can call abort()
    // instead of raw SIGTERM (applies to pi-rpc and acp-json-rpc).
    run.acpSession = acpSession;
    child.stderr.on('data', (chunk) => {
      noteAgentActivity();
      send('stderr', { chunk });
    });

    attachChatChildLifecycleHandlers({
      DAEMON_AGENT_EXECUTION_FAILED_MESSAGE,
      acpSession,
      agentStreamEvents,
      child,
      clearInactivityWatchdog,
      createSseErrorPayload,
      finish: (targetRun, status, code, signal) =>
        design.runs.finish(targetRun, status, code, signal),
      revokeToolToken,
      run,
      runId,
      send,
      trackingSubstantiveOutput,
      unregisterChatAgentEventSink,
    });

    if (writePromptToChildStdin && child.stdin) {
      child.stdin.end(composed, 'utf8');
    }
  };
}
