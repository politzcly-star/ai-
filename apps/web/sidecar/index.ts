import { APP_KEYS, TAOLONG_SIDECAR_CONTRACT } from "@taolong/sidecar-proto";
import { bootstrapSidecarRuntime } from "@taolong/sidecar";
import { readProcessStamp } from "@taolong/platform";

import { startWebSidecar } from "./server.js";

async function main(): Promise<void> {
  const stamp = readProcessStamp(process.argv.slice(2), TAOLONG_SIDECAR_CONTRACT);
  if (stamp == null) throw new Error("sidecar stamp is required");

  const runtime = bootstrapSidecarRuntime(stamp, process.env, {
    app: APP_KEYS.WEB,
    contract: TAOLONG_SIDECAR_CONTRACT,
  });
  const server = await startWebSidecar(runtime);

  process.stdout.write(`${JSON.stringify(await server.status(), null, 2)}\n`);
  await server.waitUntilStopped();
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.stack || error.message : String(error));
  process.exit(1);
});
