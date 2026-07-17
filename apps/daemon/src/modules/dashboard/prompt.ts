export function dashboardPromptContract(brief: string): string {
  return [
    'Create one self-contained dashboard HTML artifact using simulated data only.',
    'It must contain three KPI cards, a trend visualization, a category/share visualization,',
    'a working filter or switch, and a prominent simulated-data label.',
    'Do not use URLs, remote scripts, CDN assets, APIs, uploads, connectors, or real data sources.',
    `User requirement: ${brief.trim()}`,
  ].join(' ');
}
