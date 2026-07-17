import type { DashboardRequest } from './definition.js';

const SIMULATED_DATA = '\u6a21\u62df\u6570\u636e';
const DASHBOARD = '\u4eea\u8868\u76d8';

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character] ?? character);
}

/** Deterministic, local-only fixture; it never invokes a provider or network. */
export function renderDashboardFixture(request: DashboardRequest): string {
  const name = escapeHtml(request.projectName || '\u4e1a\u52a1\u6982\u89c8');
  const brief = escapeHtml(request.brief || '\u6838\u5fc3\u7ecf\u8425\u6307\u6807\u6982\u89c8');
  const yuan = '\u00a5';
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${name} · ${SIMULATED_DATA}${DASHBOARD}</title>
  <style>
    :root{font-family:Inter,"PingFang SC","Microsoft YaHei",sans-serif;background:#f6f8fc;color:#172033}*{box-sizing:border-box}body{margin:0;padding:28px}.shell{max-width:1120px;margin:auto}.top{display:flex;justify-content:space-between;gap:16px;align-items:flex-start;margin-bottom:22px}.eyebrow{display:inline-flex;background:#e8efff;color:#2d5ad7;padding:5px 10px;border-radius:999px;font-size:13px;font-weight:700}.brief{color:#65708a;margin:8px 0 0;max-width:700px}.filter{border:1px solid #d6ddeb;border-radius:9px;background:#fff;padding:9px 12px;color:#25304a;font:inherit}.kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}.card,.panel{background:#fff;border:1px solid #e4e8f1;border-radius:16px;box-shadow:0 7px 24px rgba(26,39,70,.05)}.card{padding:18px}.label{font-size:13px;color:#73809b}.value{font-size:28px;font-weight:750;margin:9px 0 5px}.delta{font-size:13px;color:#14805e}.grid{display:grid;grid-template-columns:1.55fr 1fr;gap:16px;margin-top:16px}.panel{padding:20px}.panel h2{font-size:16px;margin:0 0 14px}.chart{width:100%;height:255px}.legend{display:flex;gap:14px;flex-wrap:wrap;color:#65708a;font-size:13px}.dot{width:9px;height:9px;border-radius:50%;display:inline-block;margin-right:5px}.bars{display:grid;gap:15px;margin-top:12px}.bar-row{display:grid;grid-template-columns:84px 1fr 44px;gap:8px;align-items:center;font-size:13px}.track{height:9px;border-radius:9px;background:#edf0f6;overflow:hidden}.bar{height:100%;border-radius:9px;background:#5b7cfa}.note{margin-top:16px;color:#74809a;font-size:12px}.table{margin-top:16px;width:100%;border-collapse:collapse;font-size:13px}.table th,.table td{text-align:left;padding:10px 6px;border-bottom:1px solid #edf0f5}.table th{color:#78849d;font-weight:600}@media(max-width:700px){body{padding:16px}.top,.grid{display:block}.filter{margin-top:14px;width:100%}.kpis{grid-template-columns:1fr;gap:10px}.panel{margin-top:10px}.chart{height:220px}}
  </style>
</head>
<body>
  <main class="shell" data-dashboard="simulated">
    <header class="top"><div><span class="eyebrow">${SIMULATED_DATA} · Dashboard Beta</span><h1>${name}</h1><p class="brief">${brief}</p></div><label><span class="label">\u67e5\u770b\u5468\u671f</span><select class="filter" data-dashboard-filter aria-label="\u67e5\u770b\u5468\u671f"><option value="quarter">\u672c\u5b63\u5ea6</option><option value="month">\u672c\u6708</option></select></label></header>
    <section class="kpis" aria-label="\u5173\u952e\u6307\u6807"><article class="card" data-dashboard-kpi><div class="label">\u7d2f\u8ba1\u8425\u6536</div><div class="value" data-kpi-revenue>${yuan}1,284,000</div><div class="delta" data-kpi-revenue-delta>\u8f83\u4e0a\u671f +12.4%</div></article><article class="card" data-dashboard-kpi><div class="label">\u65b0\u589e\u5ba2\u6237</div><div class="value" data-kpi-customers>2,486</div><div class="delta" data-kpi-customers-delta>\u8f83\u4e0a\u671f +8.1%</div></article><article class="card" data-dashboard-kpi><div class="label">\u8f6c\u5316\u7387</div><div class="value" data-kpi-conversion>18.6%</div><div class="delta" data-kpi-conversion-delta>\u8f83\u4e0a\u671f +2.3%</div></article></section>
    <section class="grid"><article class="panel"><h2>\u8425\u6536\u8d8b\u52bf</h2><svg class="chart" data-dashboard-trend viewBox="0 0 640 255" role="img" aria-label="\u8425\u6536\u8d8b\u52bf\u56fe"><defs><linearGradient id="fill" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#5b7cfa" stop-opacity=".28"/><stop offset="1" stop-color="#5b7cfa" stop-opacity="0"/></linearGradient></defs><path d="M25 212H620M25 155H620M25 98H620M25 41H620" stroke="#e8ecf5"/><path data-trend-area fill="url(#fill)" d="M25 202 L124 172 L223 183 L322 123 L421 139 L520 72 L620 45 L620 225 L25 225Z"/><path data-trend-line fill="none" stroke="#4f6ff0" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" d="M25 202 L124 172 L223 183 L322 123 L421 139 L520 72 L620 45"/></svg><div class="legend"><span><i class="dot" style="background:#4f6ff0"></i>${SIMULATED_DATA}\u8425\u6536</span><span data-period-label>\u672c\u5b63\u5ea6</span></div></article>
    <article class="panel"><h2>\u6e20\u9053\u5360\u6bd4</h2><div class="bars" data-dashboard-category><div class="bar-row"><span>\u81ea\u7136\u641c\u7d22</span><div class="track"><div class="bar" style="width:42%"></div></div><strong>42%</strong></div><div class="bar-row"><span>\u4ed8\u8d39\u63a8\u5e7f</span><div class="track"><div class="bar" style="width:31%;background:#7f95fa"></div></div><strong>31%</strong></div><div class="bar-row"><span>\u5ba2\u6237\u63a8\u8350</span><div class="track"><div class="bar" style="width:18%;background:#a5b4fc"></div></div><strong>18%</strong></div><div class="bar-row"><span>\u5176\u4ed6</span><div class="track"><div class="bar" style="width:9%;background:#c7d2fe"></div></div><strong>9%</strong></div></div><p class="note">\u6240\u6709\u6570\u503c\u5747\u4e3a\u751f\u6210\u65f6\u5185\u5d4c\u7684${SIMULATED_DATA}\u3002</p></article></section>
    <section class="panel"><h2>\u8fd1\u671f\u8868\u73b0</h2><table class="table"><thead><tr><th>\u65e5\u671f</th><th>\u8ba2\u5355</th><th>\u8425\u6536</th><th>\u8f6c\u5316\u7387</th></tr></thead><tbody data-dashboard-table><tr><td>6\u670824\u65e5</td><td>318</td><td>${yuan}86,200</td><td>18.9%</td></tr><tr><td>6\u670817\u65e5</td><td>291</td><td>${yuan}77,400</td><td>17.8%</td></tr><tr><td>6\u670810\u65e5</td><td>274</td><td>${yuan}72,600</td><td>18.2%</td></tr></tbody></table></section>
  </main>
  <script>
    const views={quarter:{revenue:'${yuan}1,284,000',revenueDelta:'\u8f83\u4e0a\u671f +12.4%',customers:'2,486',customersDelta:'\u8f83\u4e0a\u671f +8.1%',conversion:'18.6%',conversionDelta:'\u8f83\u4e0a\u671f +2.3%',period:'\u672c\u5b63\u5ea6',line:'M25 202 L124 172 L223 183 L322 123 L421 139 L520 72 L620 45',area:'M25 202 L124 172 L223 183 L322 123 L421 139 L520 72 L620 45 L620 225 L25 225Z'},month:{revenue:'${yuan}426,000',revenueDelta:'\u8f83\u4e0a\u671f +6.8%',customers:'816',customersDelta:'\u8f83\u4e0a\u671f +4.2%',conversion:'19.4%',conversionDelta:'\u8f83\u4e0a\u671f +1.1%',period:'\u672c\u6708',line:'M25 185 L124 164 L223 177 L322 142 L421 151 L520 96 L620 83',area:'M25 185 L124 164 L223 177 L322 142 L421 151 L520 96 L620 83 L620 225 L25 225Z'}};
    document.querySelector('[data-dashboard-filter]').addEventListener('change',event=>{const v=views[event.target.value];document.querySelector('[data-kpi-revenue]').textContent=v.revenue;document.querySelector('[data-kpi-revenue-delta]').textContent=v.revenueDelta;document.querySelector('[data-kpi-customers]').textContent=v.customers;document.querySelector('[data-kpi-customers-delta]').textContent=v.customersDelta;document.querySelector('[data-kpi-conversion]').textContent=v.conversion;document.querySelector('[data-kpi-conversion-delta]').textContent=v.conversionDelta;document.querySelector('[data-period-label]').textContent=v.period;document.querySelector('[data-trend-line]').setAttribute('d',v.line);document.querySelector('[data-trend-area]').setAttribute('d',v.area);});
  </script>
</body>
</html>`;
}
