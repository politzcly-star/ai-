import { renderDashboardFixture } from '../../apps/daemon/src/modules/dashboard/renderer.ts';
import { validateDashboardHtml } from '../../apps/daemon/src/modules/dashboard/validator.ts';

const html = renderDashboardFixture({
  projectId: 'dashboard-eval',
  projectName: '仪表盘验证',
  brief: '验证自包含模拟数据输出',
});
const result = validateDashboardHtml(html);
if (result.ok === false) throw new Error(result.reason);
if (!html.includes("addEventListener('change'")) throw new Error('Dashboard fixture has no working filter handler');
if (!/<title>[^<]*模拟数据仪表盘<\/title>\s*<style>/i.test(html)) throw new Error('Dashboard fixture title is not structurally parseable');
if (!/<\/head>\s*<body[\s>]/i.test(html) || !/<\/body>\s*<\/html>\s*$/i.test(html)) throw new Error('Dashboard fixture body is not structurally parseable');
if ((html.match(/data-dashboard-kpi/g) ?? []).length !== 3) throw new Error('Dashboard fixture body is missing KPI cards');
console.log('dashboard fixture contract: PASS');
