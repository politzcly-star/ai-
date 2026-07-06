import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const agentPath = path.resolve(__dirname, '../../apps/daemon/dist/ppt-agent.js');

const CASES = [
  {
    name: 'investor pitch',
    prompt: 'Create a 10-slide investor pitch deck for Taolong AI, tech style, orange brand color.',
    scenario: 'pitch',
  },
  {
    name: 'operator training',
    prompt: 'Create a 10-slide operator training deck for Taolong AI workflow adoption.',
    scenario: 'training',
  },
  {
    name: 'franchise partner',
    prompt: 'Create a 10-slide franchise partner introduction deck for Taolong AI.',
    scenario: 'franchise',
  },
  {
    name: 'annual review',
    prompt: 'Create a 10-slide annual business review deck for Taolong AI operations.',
    scenario: 'annual',
  },
];

function countMatches(text, regex) {
  return Array.from(text.matchAll(regex)).length;
}

function uniqueValues(values) {
  return [...new Set(values.filter(Boolean))];
}

function assertCase(condition, message, failures) {
  if (!condition) failures.push(message);
}

function narrativeSignature(delivery) {
  return delivery.spec.slides
    .map((slide) => `${slide.type}:${slide.contentStrategy?.role ?? ''}:${slide.contentStrategy?.decisionQuestion ?? ''}`)
    .join('|');
}

function visibleNoise(delivery) {
  return /```|\{\s*"slides"|tool_call|stack trace|Traceback|TypeError|SyntaxError/i.test([
    delivery.message,
    delivery.previewHtml,
    ...delivery.spec.slides.flatMap((slide) => [
      slide.title,
      slide.subtitle ?? '',
      slide.contentStrategy?.message ?? '',
      slide.contentStrategy?.evidence ?? '',
      slide.contentStrategy?.takeaway ?? '',
      ...(slide.bullets ?? []),
    ]),
  ].join('\n'));
}

async function main() {
  if (!fs.existsSync(agentPath)) {
    throw new Error(`Missing ${agentPath}. Build apps/daemon first so dist/ppt-agent.js exists.`);
  }
  const mod = await import(pathToFileURL(agentPath).href);
  if (typeof mod.createPptAgentDelivery !== 'function') {
    throw new Error('dist/ppt-agent.js does not export createPptAgentDelivery');
  }

  const failures = [];
  const summaries = [];
  for (const item of CASES) {
    const delivery = await mod.createPptAgentDelivery({
      prompt: item.prompt,
      projectName: 'Taolong AI',
    });
    const html = delivery.previewHtml;
    const slideCount = delivery.spec.slides.length;
    const strategyComplete = delivery.spec.slides.filter((slide) => (
      slide.contentStrategy?.role
      && slide.contentStrategy?.decisionQuestion
      && slide.contentStrategy?.message
      && slide.contentStrategy?.evidence
      && slide.contentStrategy?.takeaway
    )).length;
    const phase111Markers = countMatches(html, /data-content-phase="phase111"/g);
    const narrativeStrips = countMatches(html, /class="narrative-strip"/g);
    const strategyMarkers = countMatches(html, /data-content-strategy="message-evidence-takeaway"/g);
    const roles = uniqueValues(delivery.spec.slides.map((slide) => slide.contentStrategy?.role));
    const questions = uniqueValues(delivery.spec.slides.map((slide) => slide.contentStrategy?.decisionQuestion));

    assertCase(delivery.spec.scenario === item.scenario, `${item.name}: scenario mismatch ${delivery.spec.scenario}`, failures);
    assertCase(slideCount === 10, `${item.name}: expected 10 slides, got ${slideCount}`, failures);
    assertCase((delivery.checks?.narrativeQualityScore ?? 0) >= 78, `${item.name}: narrativeQualityScore too weak (${delivery.checks?.narrativeQualityScore ?? 'missing'})`, failures);
    assertCase(strategyComplete === slideCount, `${item.name}: incomplete contentStrategy (${strategyComplete}/${slideCount})`, failures);
    assertCase(phase111Markers >= slideCount, `${item.name}: missing phase111 markers (${phase111Markers}/${slideCount})`, failures);
    assertCase(narrativeStrips >= slideCount, `${item.name}: missing narrative strips (${narrativeStrips}/${slideCount})`, failures);
    assertCase(strategyMarkers >= slideCount, `${item.name}: missing message/evidence/takeaway markers (${strategyMarkers}/${slideCount})`, failures);
    assertCase(roles.length >= 5, `${item.name}: role variety too low (${roles.length})`, failures);
    assertCase(questions.length >= 3, `${item.name}: decision-question variety too low (${questions.length})`, failures);
    assertCase(!visibleNoise(delivery), `${item.name}: visible JSON/tool/error noise detected`, failures);

    summaries.push({
      name: item.name,
      scenario: delivery.spec.scenario,
      templatePack: delivery.spec.templatePack?.id,
      narrativeQualityScore: delivery.checks?.narrativeQualityScore,
      roles: roles.slice(0, 6),
      questions: questions.slice(0, 4),
      signature: narrativeSignature(delivery),
    });
  }

  const signatures = summaries.map((summary) => summary.signature);
  assertCase(new Set(signatures).size === signatures.length, 'narrative signatures are not unique across scenarios', failures);
  const scenarioQuestions = summaries.map((summary) => summary.questions.join('|'));
  assertCase(new Set(scenarioQuestions).size === scenarioQuestions.length, 'decision-question sets are not unique across scenarios', failures);

  if (failures.length) {
    console.error(JSON.stringify({ failures, summaries }, null, 2));
    process.exitCode = 1;
    return;
  }
  console.log(JSON.stringify({ summaries: summaries.map(({ signature, ...rest }) => rest) }, null, 2));
  console.log(`ppt-agent content strategy smoke passed ${CASES.length}/${CASES.length} cases`);
}

main().catch((error) => {
  console.error(error?.stack || error?.message || error);
  process.exitCode = 1;
});
