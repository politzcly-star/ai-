import React, { useEffect, useMemo, useState } from 'react';
import type { PptDesignRunResponse, PptWorkflowEvent } from '../api/ppt-studio';

export interface PptGenerationWorkspaceState {
  ticketId: string;
  run: PptDesignRunResponse | null;
  status: 'starting' | 'running' | 'completed' | 'failed' | 'cancelled' | 'interrupted';
  events: PptWorkflowEvent[];
  startedAt: number;
  lastHeartbeatAt: number | null;
  errorCode?: string;
}

export function PptGenerationWorkspace({ state }: { state: PptGenerationWorkspaceState }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (isTerminal(state.status)) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [state.status]);
  const elapsed = Math.max(0, Math.floor((now - state.startedAt) / 1000));
  const stage = state.events.at(-1)?.stage ?? (state.status === 'starting' ? 'created' : state.status);
  const live = state.lastHeartbeatAt !== null && now - state.lastHeartbeatAt < 45_000;
  const statusText = useMemo(() => stageLabel(stage), [stage]);
  return <section className={`ppt-generation-workspace is-${state.status}`} aria-label="PPT 生成工作台" data-testid="ppt-generation-workspace">
    <header className="ppt-generation-workspace__head"><div><p>PPT PRODUCTION RUN</p><h2>{terminalTitle(state.status)}</h2></div><span className="ppt-generation-workspace__elapsed">{formatElapsed(elapsed)}</span></header>
    <div className="ppt-generation-workspace__meta"><span><i className={live ? 'is-live' : ''} />{isTerminal(state.status) ? '运行已结束' : live ? '服务连接正常' : '正在建立服务连接'}</span><span>通常需要 3–8 分钟，高复杂度内容可能更久</span></div>
    <div className="ppt-generation-workspace__stage" aria-live="polite"><small>当前真实阶段</small><strong>{statusText}</strong>{state.errorCode ? <code>{state.errorCode}</code> : null}</div>
    <div className="ppt-generation-workspace__canvas" aria-label="页面结构占位，不代表最终内容">{Array.from({ length: 6 }, (_, index) => <div className="ppt-generation-workspace__slide" key={index}><span>{String(index + 1).padStart(2, '0')}</span><i /><b /><b /><em /></div>)}</div>
    <footer>页面骨架仅表示生成任务已接收，不展示虚构内容或进度百分比。</footer>
  </section>;
}

function isTerminal(status: PptGenerationWorkspaceState['status']): boolean { return status === 'completed' || status === 'failed' || status === 'cancelled' || status === 'interrupted'; }
function formatElapsed(seconds: number): string { return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`; }
function terminalTitle(status: PptGenerationWorkspaceState['status']): string { return ({ completed: '演示文稿已生成', failed: '本次生成未完成', cancelled: '本次生成已取消', interrupted: '生成连接已中断' } as Record<string, string>)[status] ?? '正在生成演示文稿'; }
function stageLabel(stage: string): string { return ({ created: '任务已创建', brief_analyzed: '正在解析简报', outline_planned: '大纲规划完成', slides_planned: '页面结构规划完成', rendered: '演示文稿已渲染', quality_checked: '质量检查完成', persisted: '文件已安全保存', completed: '全部完成', failed: '生成失败', cancelled: '已取消', interrupted: '运行中断' } as Record<string, string>)[stage] ?? stage; }
