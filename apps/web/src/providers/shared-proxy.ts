import type { AppConfig, ChatMessage } from '../types';
import type { StreamHandlers } from './anthropic';
import { streamProxyEndpoint } from './api-proxy';
import { getStoredToken } from '../state/auth';

type SharedAiProvider = 'openai' | 'anthropic' | 'azure' | 'google' | 'ollama';

interface SharedAiConfigResponse {
  provider?: SharedAiProvider;
  model?: string;
  enabled?: boolean;
}

const PROVIDER_ENDPOINTS: Record<SharedAiProvider, string> = {
  openai: '/api/proxy/openai/stream',
  anthropic: '/api/proxy/anthropic/stream',
  azure: '/api/proxy/azure/stream',
  google: '/api/proxy/google/stream',
  ollama: '/api/proxy/ollama/stream',
};

const SHARED_AI_ARTIFACT_ONLY_RULE = `

## 共享 AI 浏览器代理模式

你正在通过共享浏览器 AI 代理为中国用户生成结果。请始终使用简洁、自然的中文回复。
忽略此前关于本地工具、文件系统、命令行、项目根目录、TodoWrite 或工具调用计划的要求；当前环境不能调用工具、读写文件、运行命令或持久化内容。
不要向用户展示 JSON 表单、TodoWrite、工具计划、函数调用、内部步骤、文件路径或任何原始控制痕迹。
除非用户明确要求一起头脑风暴，否则不要追问表单式问题；请基于已有信息给出可用结果。
如果用户请求设计、原型、网页、看板、演示页或页面内容，请只输出一个完整的 artifact 块：

<artifact identifier="generated-design" type="text/html" title="Generated design">
<!doctype html>
...
</artifact>

artifact 内容必须是完整、独立、可见内容充足的 HTML 文档，CSS 内联。保留 <artifact> 解析格式，不要把解释性文字放进 artifact。`;

export async function streamSharedAiProxy(
  cfg: AppConfig,
  system: string,
  history: ChatMessage[],
  signal: AbortSignal,
  handlers: StreamHandlers,
): Promise<void> {
  const token = getStoredToken();
  if (!token) {
    handlers.onError(new Error('请先登录后再使用 AI 功能'));
    return;
  }

  try {
    handlers.onStatus?.('正在理解需求');
    const resp = await fetch('/api/proxy/config', {
      headers: { Authorization: `Bearer ${token}` },
      signal,
    });
    if (!resp.ok) {
      const text = await resp.text().catch(() => '');
      handlers.onError(new Error(`proxy config ${resp.status}: ${text || 'no body'}`));
      return;
    }
    const shared = (await resp.json()) as SharedAiConfigResponse;
    if (!shared.enabled || !shared.provider || !PROVIDER_ENDPOINTS[shared.provider]) {
      handlers.onError(new Error('AI 服务暂未配置，请稍后再试'));
      return;
    }
    handlers.onStatus?.('正在生成方案');
    await streamProxyEndpoint(
      PROVIDER_ENDPOINTS[shared.provider],
      { ...cfg, model: shared.model || cfg.model },
      `${system}${SHARED_AI_ARTIFACT_ONLY_RULE}`,
      history,
      signal,
      handlers,
    );
  } catch (err) {
    if ((err as Error).name === 'AbortError') return;
    handlers.onError(err instanceof Error ? err : new Error(String(err)));
  }
}
