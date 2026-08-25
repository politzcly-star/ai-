import type http from 'node:http';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { hashToken } from '../../../src/auth.js';
import { closeDatabase, consumePointsTracked, createSession, createUser, getDb, getProject, getReservationSettlement, insertProject, settleReservedPoints, updateProject } from '../../../src/db.js';
import { writeConfig } from '../../../src/media-config.js';
import { getMediaTask, insertMediaTask, updateMediaTask } from '../../../src/media-tasks.js';
import { filterPendingSettlementArtifacts, startServer } from '../../../src/server.js';

type Started = { url: string; server: http.Server };

describe('Route B Video Beta', () => {
  let server: http.Server | null = null;
  let mediaConfigDir = '';

  beforeEach(async () => {
    mediaConfigDir = await mkdtemp(path.join(tmpdir(), 'od-video-config-'));
    vi.stubEnv('OD_MEDIA_CONFIG_DIR', mediaConfigDir);
    vi.stubEnv('OD_JINSHA_API_KEY', 'test-jinsha-key');
  });

  afterEach(async () => {
    if (server) await new Promise<void>((resolve) => server?.close(() => resolve()));
    server = null;
    closeDatabase();
    vi.unstubAllEnvs();
    await rm(mediaConfigDir, { recursive: true, force: true });
  });

  function seed(metadata: Record<string, unknown> = {}) {
    const userId = `video-user-${randomUUID()}`;
    const projectId = `video-project-${randomUUID()}`;
    const token = `video-token-${randomUUID()}`;
    const now = Date.now();
    createUser(getDb(), { id: userId, email: `${userId}@example.test`, passwordHash: 'h', displayName: 'Video user' });
    getDb().prepare('UPDATE users SET points_balance = 500 WHERE id = ?').run(userId);
    createSession(getDb(), { id: `session-${randomUUID()}`, userId, tokenHash: hashToken(token), expiresAt: now + 60_000 });
    insertProject(getDb(), { id: projectId, userId, name: 'Video Beta', createdAt: now, updatedAt: now, metadata: { kind: 'video', videoModel: 'happyhorse-1.1-t2v', videoBetaContractVersion: 2, videoAspect: '16:9', videoLength: 5, ...metadata } });
    return { userId, projectId, token };
  }

  function request(started: Started, projectId: string, token: string, body: Record<string, unknown>) {
    return fetch(`${started.url}/api/projects/${projectId}/media/generate`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  }

  function validBody(clientRequestId = 'video:req-0001') {
    return { surface: 'video', model: 'happyhorse-1.1-t2v', resolution: '720p', prompt: 'A blue geometric product reveal.', aspect: '16:9', length: 5, clientRequestId };
  }

  async function wait(started: Started, taskId: string, token: string) {
    const response = await fetch(`${started.url}/api/media/tasks/${taskId}/wait`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ timeoutMs: 25 }) });
    return response.json();
  }

  function transactionCount(userId: string, kind: 'consume' | 'refund') {
    return Number((getDb().prepare('SELECT COUNT(*) AS count FROM point_transactions WHERE user_id = ? AND kind = ?').get(userId, kind) as { count: number }).count);
  }

  function deferred<T>() {
    let resolve!: (value: T) => void;
    let reject!: (reason?: unknown) => void;
    const promise = new Promise<T>((resolvePromise, rejectPromise) => {
      resolve = resolvePromise;
      reject = rejectPromise;
    });
    return { promise, resolve, reject };
  }

  function consumedPoints(userId: string) {
    return Number((getDb().prepare("SELECT amount FROM point_transactions WHERE user_id = ? AND kind = 'consume' ORDER BY created_at DESC LIMIT 1").get(userId) as { amount: number }).amount);
  }

  function reservationSettlement(userId: string, points = 460) {
    const reservation = getDb().prepare(
      "SELECT id FROM point_transactions WHERE user_id = ? AND kind = 'consume' AND amount = ? ORDER BY created_at ASC LIMIT 1",
    ).get(userId, -points) as { id: string } | undefined;
    return reservation ? getReservationSettlement(getDb(), userId, reservation.id) : null;
  }

  async function writeRecoverableVideo(projectId: string, name = 'seedance.mp4') {
    const dataRoot = path.resolve(process.cwd(), process.env.OD_DATA_DIR || '.od');
    const target = path.join(dataRoot, 'projects', projectId, name);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, Buffer.from([0, 0, 0, 16, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d, 0, 0, 0, 0]));
    return name;
  }

  function requestKey(body: { model: string; resolution: string; aspect: string; length: number; prompt: string }) {
    return createHash('sha256').update(JSON.stringify([
      body.model, body.resolution, body.aspect, body.length, body.prompt,
    ])).digest('hex');
  }

  it('accepts only the frozen HappyHorse model and publishes a real succeeded artifact contract', async () => {
    const generator = vi.fn(async () => ({ name: 'generated-video.mp4', size: 1024, mime: 'video/mp4', model: 'happyhorse-1.1-t2v', surface: 'video', providerId: 'jinsha', providerRequestId: 'upstream-video-1', providerNote: 'fixture real-provider-shaped result' })) as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const fixture = seed();

    const accepted = await request(started, fixture.projectId, fixture.token, validBody());
    expect(accepted.status).toBe(202);
    const body = await accepted.json() as { taskId: string; video: { resolution: string; expectedProviderCostUsd: number } };
    expect(body.video).toEqual(expect.objectContaining({ resolution: '720p', expectedProviderCostUsd: 0.7, reservationPoints: 51 }));
    expect(generator).toHaveBeenCalledWith(expect.objectContaining({ prompt: 'A blue geometric product reveal.', requireRealVideo: true, length: 5, model: 'happyhorse-1.1-t2v' }));
    await expect(wait(started, body.taskId, fixture.token)).resolves.toMatchObject({ status: 'succeeded', file: { mime: 'video/mp4', size: 1024, providerRequestId: 'upstream-video-1' }, billing: { points: 51 }, video: { providerId: 'jinsha', modelId: 'happyhorse-1.1-t2v', providerRequestId: 'upstream-video-1', expectedProviderCostUsd: 0.7, reservationPoints: 51 } });
    expect(getDb().prepare('SELECT file_json AS fileJson FROM media_tasks WHERE id = ?').get(body.taskId)).toMatchObject({
      fileJson: expect.stringContaining('"providerRequestId":"upstream-video-1"'),
    });
    expect(transactionCount(fixture.userId, 'consume')).toBe(1);
    expect(transactionCount(fixture.userId, 'refund')).toBe(0);
  });

  it.each([[5, 51], [10, 101], [15, 152]] as const)('reserves the frozen %ss schedule (%s points)', async (length, points) => {
    const generator = vi.fn(async () => ({ name: 'generated-video.mp4', size: 1024, mime: 'video/mp4', model: 'happyhorse-1.1-t2v', surface: 'video', providerId: 'jinsha', providerNote: 'fixture result' })) as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const fixture = seed();

    const accepted = await request(started, fixture.projectId, fixture.token, { ...validBody(`video:points-${length}-0001`), length });
    expect(accepted.status).toBe(202);
    const body = await accepted.json() as { taskId: string; billing: { points: number }; video: { reservationPoints: number } };
    expect(body.billing.points).toBe(points);
    expect(body.video.reservationPoints).toBe(points);
    await expect(wait(started, body.taskId, fixture.token)).resolves.toMatchObject({ status: 'succeeded', billing: { points, state: 'charged' } });
    expect(consumedPoints(fixture.userId)).toBe(-points);
  });

  it('settles Seedance V3 from authenticated token usage and refunds the unused reservation exactly once', async () => {
    const generator = vi.fn(async () => ({
      name: 'seedance.mp4', size: 1024, mime: 'video/mp4', model: 'doubao-seedance-2.0', surface: 'video', providerId: 'jinsha', providerRequestId: 'seedance-upstream-1', providerUsageTotalTokens: 2_000,
    })) as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const fixture = seed({ videoModel: 'doubao-seedance-2.0', videoBetaContractVersion: 3, videoLength: 15 });
    const body = { surface: 'video', model: 'doubao-seedance-2.0', resolution: '720p', prompt: 'A bright city at dawn.', aspect: '16:9', length: 15, clientRequestId: 'video:seedance-refund-0001' };

    const accepted = await request(started, fixture.projectId, fixture.token, body);
    expect(accepted.status).toBe(202);
    const payload = await accepted.json() as { taskId: string; billing: { points: number }; video: { reservationPoints: number; pricing: string } };
    expect(payload.billing.points).toBe(460);
    expect(payload.video).toMatchObject({ reservationPoints: 460, pricing: 'usage-cny' });
    await expect(wait(started, payload.taskId, fixture.token)).resolves.toMatchObject({
      status: 'succeeded', billing: { state: 'charged', points: 1 }, video: { usageTokens: 2_000, actualPoints: 1, settlement: 'settled' },
    });
    await expect(wait(started, payload.taskId, fixture.token)).resolves.toMatchObject({ billing: { points: 1 }, video: { actualPoints: 1 } });
    expect(transactionCount(fixture.userId, 'consume')).toBe(1);
    expect(transactionCount(fixture.userId, 'refund')).toBe(1);
    expect(Number((getDb().prepare("SELECT amount FROM point_transactions WHERE user_id = ? AND kind = 'refund'").get(fixture.userId) as { amount: number }).amount)).toBe(459);
    expect(reservationSettlement(fixture.userId)).toMatchObject({ state: 'settled', reservedPoints: 460, actualPoints: 1 });
  });

  it('safely supplements Seedance usage above the reservation when the user has balance', async () => {
    const generator = vi.fn(async () => ({
      name: 'seedance.mp4', size: 1024, mime: 'video/mp4', model: 'doubao-seedance-2.0', surface: 'video', providerId: 'jinsha', providerUsageTotalTokens: 1_000_001,
    })) as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const fixture = seed({ videoModel: 'doubao-seedance-2.0', videoBetaContractVersion: 3, videoLength: 15 });
    const response = await request(started, fixture.projectId, fixture.token, { surface: 'video', model: 'doubao-seedance-2.0', resolution: '720p', prompt: 'A bright city at dawn.', aspect: '16:9', length: 15, clientRequestId: 'video:seedance-supplement-0001' });
    const { taskId } = await response.json() as { taskId: string };
    await expect(wait(started, taskId, fixture.token)).resolves.toMatchObject({ status: 'succeeded', billing: { points: 461 }, video: { actualPoints: 461, settlement: 'settled' } });
    expect(transactionCount(fixture.userId, 'consume')).toBe(2);
    expect(transactionCount(fixture.userId, 'refund')).toBe(0);
    expect(reservationSettlement(fixture.userId)).toMatchObject({ state: 'settled', reservedPoints: 460, actualPoints: 461 });
  });

  it('does not refund or duplicate-charge an insufficient Seedance supplement', async () => {
    const generator = vi.fn(async () => ({
      name: 'seedance.mp4', size: 1024, mime: 'video/mp4', model: 'doubao-seedance-2.0', surface: 'video', providerId: 'jinsha', providerUsageTotalTokens: 1_000_001,
    })) as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const fixture = seed({ videoModel: 'doubao-seedance-2.0', videoBetaContractVersion: 3, videoLength: 15 });
    getDb().prepare('UPDATE users SET points_balance = 460 WHERE id = ?').run(fixture.userId);
    const response = await request(started, fixture.projectId, fixture.token, { surface: 'video', model: 'doubao-seedance-2.0', resolution: '720p', prompt: 'A bright city at dawn.', aspect: '16:9', length: 15, clientRequestId: 'video:seedance-insufficient-settlement-0001' });
    const { taskId } = await response.json() as { taskId: string };
    await expect(wait(started, taskId, fixture.token)).resolves.toMatchObject({
      status: 'failed', error: { code: 'VIDEO_USAGE_SETTLEMENT_INSUFFICIENT_POINTS' }, billing: { state: 'charged', points: 460 }, video: { actualPoints: 461, settlement: 'supplement_required' },
    });
    await expect(wait(started, taskId, fixture.token)).resolves.toMatchObject({ status: 'failed', video: { settlement: 'supplement_required' } });
    expect(transactionCount(fixture.userId, 'consume')).toBe(1);
    expect(transactionCount(fixture.userId, 'refund')).toBe(0);
    expect(reservationSettlement(fixture.userId)).toMatchObject({ state: 'supplement_required', reservedPoints: 460, actualPoints: 461 });
  });

  it('recovers a persisted Seedance artifact after recharge without a second provider call', async () => {
    const generator = vi.fn(async () => ({
      name: 'seedance.mp4', size: 16, mime: 'video/mp4', model: 'doubao-seedance-2.0', surface: 'video', providerId: 'jinsha', providerUsageTotalTokens: 1_000_001,
    })) as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const fixture = seed({ videoModel: 'doubao-seedance-2.0', videoBetaContractVersion: 3, videoLength: 15 });
    getDb().prepare('UPDATE users SET points_balance = 460 WHERE id = ?').run(fixture.userId);
    const body = { surface: 'video', model: 'doubao-seedance-2.0', resolution: '720p', prompt: 'A bright city at dawn.', aspect: '16:9', length: 15, clientRequestId: 'video:seedance-recover-0001' };
    const accepted = await request(started, fixture.projectId, fixture.token, body);
    const { taskId } = await accepted.json() as { taskId: string };
    await expect(wait(started, taskId, fixture.token)).resolves.toMatchObject({ status: 'failed', video: { settlement: 'supplement_required' } });
    await writeRecoverableVideo(fixture.projectId);
    expect(filterPendingSettlementArtifacts(getDb(), fixture.projectId, fixture.userId, [
      { path: 'seedance.mp4' }, { path: 'safe-note.txt' },
    ])).toEqual([{ path: 'safe-note.txt' }]);
    const listed = await fetch(`${started.url}/api/projects/${fixture.projectId}/files`, { headers: { authorization: `Bearer ${fixture.token}` } });
    expect(await listed.json()).toMatchObject({ files: [] });
    const blocked = await fetch(`${started.url}/api/projects/${fixture.projectId}/files/seedance.mp4`, { headers: { authorization: `Bearer ${fixture.token}` } });
    expect(blocked.status).toBe(409);
    const insufficient = await request(started, fixture.projectId, fixture.token, body);
    expect(insufficient.status).toBe(402);
    expect(generator).toHaveBeenCalledTimes(1);
    expect(transactionCount(fixture.userId, 'consume')).toBe(1);
    getDb().prepare('UPDATE users SET points_balance = 1 WHERE id = ?').run(fixture.userId);
    const recovered = await request(started, fixture.projectId, fixture.token, body);
    expect(recovered.status).toBe(202);
    await expect(recovered.json()).resolves.toMatchObject({ status: 'succeeded', file: { name: 'seedance.mp4' }, billing: { state: 'charged', points: 461 }, video: { settlement: 'settled', recoveryReason: 'settled_after_recharge' } });
    expect(generator).toHaveBeenCalledTimes(1);
    expect(transactionCount(fixture.userId, 'consume')).toBe(2);
    expect(reservationSettlement(fixture.userId)).toMatchObject({ state: 'settled', actualPoints: 461 });
  });

  it('does not let a changed request borrow an unsettled Seedance artifact', async () => {
    const generator = vi.fn(async () => ({
      name: 'seedance.mp4', size: 16, mime: 'video/mp4', model: 'doubao-seedance-2.0', surface: 'video', providerId: 'jinsha', providerUsageTotalTokens: 1_000_001,
    })) as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const fixture = seed({ videoModel: 'doubao-seedance-2.0', videoBetaContractVersion: 3, videoLength: 15 });
    getDb().prepare('UPDATE users SET points_balance = 460 WHERE id = ?').run(fixture.userId);
    const body = { surface: 'video', model: 'doubao-seedance-2.0', resolution: '720p', prompt: 'A bright city at dawn.', aspect: '16:9', length: 15, clientRequestId: 'video:seedance-mismatch-0001' };
    const accepted = await request(started, fixture.projectId, fixture.token, body);
    const { taskId } = await accepted.json() as { taskId: string };
    await expect(wait(started, taskId, fixture.token)).resolves.toMatchObject({ status: 'failed', video: { settlement: 'supplement_required' } });
    await writeRecoverableVideo(fixture.projectId);
    getDb().prepare('UPDATE users SET points_balance = 1 WHERE id = ?').run(fixture.userId);
    const mismatch = await request(started, fixture.projectId, fixture.token, { ...body, prompt: 'A different prompt.' });
    expect(mismatch.status).toBe(409);
    await expect(mismatch.json()).resolves.toMatchObject({ error: { code: 'VIDEO_SETTLEMENT_RECOVERY_PARAMETERS_MISMATCH' } });
    expect(generator).toHaveBeenCalledTimes(1);
    expect(transactionCount(fixture.userId, 'consume')).toBe(1);
  });

  it('does not charge a recovery when the persisted Seedance artifact is missing', async () => {
    const generator = vi.fn(async () => ({
      name: 'seedance.mp4', size: 16, mime: 'video/mp4', model: 'doubao-seedance-2.0', surface: 'video', providerId: 'jinsha', providerUsageTotalTokens: 1_000_001,
    })) as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const fixture = seed({ videoModel: 'doubao-seedance-2.0', videoBetaContractVersion: 3, videoLength: 15 });
    getDb().prepare('UPDATE users SET points_balance = 460 WHERE id = ?').run(fixture.userId);
    const body = { surface: 'video', model: 'doubao-seedance-2.0', resolution: '720p', prompt: 'A bright city at dawn.', aspect: '16:9', length: 15, clientRequestId: 'video:seedance-missing-0001' };
    const accepted = await request(started, fixture.projectId, fixture.token, body);
    const { taskId } = await accepted.json() as { taskId: string };
    await expect(wait(started, taskId, fixture.token)).resolves.toMatchObject({ status: 'failed', video: { settlement: 'supplement_required' } });
    getDb().prepare('UPDATE users SET points_balance = 1 WHERE id = ?').run(fixture.userId);
    const missing = await request(started, fixture.projectId, fixture.token, body);
    expect(missing.status).toBe(409);
    await expect(missing.json()).resolves.toMatchObject({ error: { code: 'VIDEO_SETTLEMENT_ARTIFACT_UNAVAILABLE' } });
    expect(generator).toHaveBeenCalledTimes(1);
    expect(transactionCount(fixture.userId, 'consume')).toBe(1);
    expect(reservationSettlement(fixture.userId)).toMatchObject({ state: 'supplement_required', actualPoints: 461 });
  });

  it('repairs a failed project completion write on an exact settled request retry without provider or ledger replay', async () => {
    let rejectFirstSummary = true;
    const projectUpdater = vi.fn((...args: Parameters<typeof updateProject>) => {
      const patch = args[3];
      if (rejectFirstSummary && patch.metadata?.videoGeneration?.status === 'succeeded') {
        rejectFirstSummary = false;
        throw new Error('project summary persistence unavailable');
      }
      return updateProject(...args);
    }) as never;
    const generator = vi.fn() as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator, projectUpdater }) as Started;
    server = started.server;
    const fixture = seed({ videoModel: 'doubao-seedance-2.0', videoBetaContractVersion: 3, videoLength: 15 });
    const body = { surface: 'video', model: 'doubao-seedance-2.0', resolution: '720p', prompt: 'A bright city at dawn.', aspect: '16:9', length: 15, clientRequestId: 'video:seedance-summary-repair-0001' };
    const reservation = consumePointsTracked(getDb(), fixture.userId, 460, 'Seedance reservation');
    if (!reservation.ok) throw new Error('fixture must fund reservation');
    expect(settleReservedPoints(getDb(), fixture.userId, reservation.txId, 460, 461, { mediaTaskId: 'summary-repair-task' }))
      .toMatchObject({ ok: true, settledPoints: 461 });
    insertMediaTask(getDb(), {
      id: 'summary-repair-task', projectId: fixture.projectId, status: 'done', surface: 'video', model: 'doubao-seedance-2.0',
      file: { name: 'seedance.mp4', size: 16, mime: 'video/mp4' },
      metadata: {
        clientRequestId: body.clientRequestId,
        billing: { state: 'charged', points: 461, consumeTxId: reservation.txId, userId: fixture.userId },
        video: {
          providerId: 'jinsha', modelId: 'doubao-seedance-2.0', resolution: '720p', durationSec: 15,
          pricing: 'usage-cny', reservationPoints: 460, usageTokens: 1_000_001, actualPoints: 461,
          settlement: 'settled', requestKey: requestKey(body),
        },
      },
    });
    const consumesBefore = transactionCount(fixture.userId, 'consume');
    const first = await request(started, fixture.projectId, fixture.token, body);
    expect(first.status).toBe(400);
    expect(getMediaTask(getDb(), 'summary-repair-task')).toMatchObject({ status: 'done', metadata: { video: { settlement: 'settled' } } });
    expect(getProject(getDb(), fixture.projectId, fixture.userId)?.metadata?.videoGeneration?.status).not.toBe('succeeded');
    const second = await request(started, fixture.projectId, fixture.token, body);
    expect(second.status).toBe(202);
    await expect(second.json()).resolves.toMatchObject({ status: 'succeeded', video: { settlement: 'settled' } });
    expect(getProject(getDb(), fixture.projectId, fixture.userId)?.metadata?.videoGeneration)
      .toMatchObject({ status: 'succeeded', taskId: 'summary-repair-task', artifact: 'seedance.mp4' });
    expect(generator).not.toHaveBeenCalled();
    expect(transactionCount(fixture.userId, 'consume')).toBe(consumesBefore);
    expect(reservationSettlement(fixture.userId)).toMatchObject({ state: 'settled', actualPoints: 461 });
  });

  it('writes an exact-equal reservation marker without a zero-value transaction and rejects conflicts', async () => {
    const started = await startServer({ port: 0, returnServer: true }) as Started;
    server = started.server;
    const fixture = seed();
    const reservation = consumePointsTracked(getDb(), fixture.userId, 460, 'Seedance reservation');
    if (!reservation.ok) throw new Error('fixture must fund reservation');
    expect(settleReservedPoints(getDb(), fixture.userId, reservation.txId, 460, 460, { mediaTaskId: 'settlement-test' }))
      .toMatchObject({ ok: true, settledPoints: 460 });
    expect(getReservationSettlement(getDb(), fixture.userId, reservation.txId))
      .toMatchObject({ state: 'settled', reservedPoints: 460, actualPoints: 460 });
    expect(settleReservedPoints(getDb(), fixture.userId, reservation.txId, 460, 460, { mediaTaskId: 'settlement-test' }))
      .toMatchObject({ ok: true, settledPoints: 460 });
    expect(() => settleReservedPoints(getDb(), fixture.userId, reservation.txId, 460, 461, { mediaTaskId: 'settlement-test' }))
      .toThrow(/conflicts with the recorded authoritative amount/);
    expect(transactionCount(fixture.userId, 'consume')).toBe(1);
    expect(transactionCount(fixture.userId, 'refund')).toBe(0);
  });

  it('rejects insufficient points before creating a task or invoking Jinsha', async () => {
    const generator = vi.fn() as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const fixture = seed();
    getDb().prepare('UPDATE users SET points_balance = 50 WHERE id = ?').run(fixture.userId);

    const response = await request(started, fixture.projectId, fixture.token, validBody('video:insufficient-0001'));
    await expect(response.json()).resolves.toMatchObject({ error: { code: 'INSUFFICIENT_POINTS' } });
    expect(response.status).toBe(402);
    expect(generator).not.toHaveBeenCalled();
    expect(transactionCount(fixture.userId, 'consume')).toBe(0);
  });

  it('uses a newly stored Video Beta prompt only when the HTTP prompt is absent', async () => {
    const generator = vi.fn(async () => ({ name: 'generated-video.mp4', size: 1024, mime: 'video/mp4', model: 'happyhorse-1.1-t2v', surface: 'video', providerId: 'jinsha', providerNote: 'fixture real-provider-shaped result' })) as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const fixture = seed({ videoBetaContractVersion: 2, videoPrompt: 'A stored blue geometric product reveal.' });
    const { prompt: _prompt, ...requestWithoutPrompt } = validBody('video:metadata-0001');

    const accepted = await request(started, fixture.projectId, fixture.token, requestWithoutPrompt);
    expect(accepted.status).toBe(202);
    const { taskId } = await accepted.json() as { taskId: string };
    expect(generator).toHaveBeenCalledWith(expect.objectContaining({ prompt: 'A stored blue geometric product reveal.' }));
    await expect(wait(started, taskId, fixture.token)).resolves.toMatchObject({ status: 'succeeded' });
  });

  it('gives an explicit HTTP prompt precedence over stored Video Beta metadata', async () => {
    const generator = vi.fn(async () => ({ name: 'generated-video.mp4', size: 1024, mime: 'video/mp4', model: 'happyhorse-1.1-t2v', surface: 'video', providerId: 'jinsha', providerNote: 'fixture real-provider-shaped result' })) as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const fixture = seed({ videoBetaContractVersion: 2, videoPrompt: 'Stored prompt must not win.' });

    const accepted = await request(started, fixture.projectId, fixture.token, { ...validBody('video:explicit-0001'), prompt: 'Explicit request prompt wins.' });
    expect(accepted.status).toBe(202);
    expect(generator).toHaveBeenCalledWith(expect.objectContaining({ prompt: 'Explicit request prompt wins.' }));
  });

  it('rejects an explicit empty prompt even when new metadata has a fallback', async () => {
    const generator = vi.fn() as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const fixture = seed({ videoBetaContractVersion: 2, videoPrompt: 'Stored fallback must not replace explicit emptiness.' });

    const response = await request(started, fixture.projectId, fixture.token, { ...validBody('video:empty-0001'), prompt: '' });
    expect(response.status).toBe(400);
    expect(transactionCount(fixture.userId, 'consume')).toBe(0);
    expect(transactionCount(fixture.userId, 'refund')).toBe(0);
    expect(getDb().prepare('SELECT COUNT(*) AS count FROM media_tasks WHERE project_id = ?').get(fixture.projectId)).toMatchObject({ count: 0 });
    expect(generator).not.toHaveBeenCalled();
  });

  it('keeps a legacy V1 project read-only without provider or billing activity', async () => {
    const generator = vi.fn() as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const fixture = seed({ videoBetaContractVersion: 1, videoModel: 'grok-imagine-video', videoPrompt: 'Historical metadata is read-only.' });
    const response = await request(started, fixture.projectId, fixture.token, validBody('video:legacy-0001'));
    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toMatchObject({ error: { code: 'LEGACY_VIDEO_BETA_READ_ONLY' } });
    expect(transactionCount(fixture.userId, 'consume')).toBe(0);
    expect(transactionCount(fixture.userId, 'refund')).toBe(0);
    expect(getDb().prepare('SELECT COUNT(*) AS count FROM media_tasks WHERE project_id = ?').get(fixture.projectId)).toMatchObject({ count: 0 });
    expect(generator).not.toHaveBeenCalled();
  });

  it('rejects unlisted models before creating a task or charging points', async () => {
    const generator = vi.fn() as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const fixture = seed();

    const response = await request(started, fixture.projectId, fixture.token, { ...validBody(), model: 'doubao-seedance-2-0-260128' });
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({ error: { code: 'INVALID_VIDEO_BETA_REQUEST' } });
    expect(transactionCount(fixture.userId, 'consume')).toBe(0);
    expect(generator).not.toHaveBeenCalled();
  });

  it('rejects a selected-model mismatch before creating a task or charging points', async () => {
    const generator = vi.fn() as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const fixture = seed();

    const response = await request(started, fixture.projectId, fixture.token, {
      ...validBody('video:model-mismatch-0001'),
      model: 'doubao-seedance-2.0',
      length: 15,
    });
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({ error: { code: 'INVALID_VIDEO_BETA_REQUEST' } });
    expect(transactionCount(fixture.userId, 'consume')).toBe(0);
    expect(generator).not.toHaveBeenCalled();
  });

  it('rejects forged image, audio, frame, resolution, and extension inputs before provider or billing', async () => {
    const generator = vi.fn() as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const fixture = seed();

    for (const forged of [
      { image: 'reference.png' },
      { audio: true },
      { firstFrame: 'first.png' },
      { lastFrame: 'last.png' },
      { resolution: '1080p' },
      { aspect: '4:3' },
      { length: 30 },
      { template: 'promo' },
    ]) {
      const response = await request(started, fixture.projectId, fixture.token, { ...validBody(), ...forged });
      expect(response.status).toBe(400);
      await expect(response.json()).resolves.toMatchObject({ error: { code: 'INVALID_VIDEO_BETA_REQUEST' } });
    }
    expect(transactionCount(fixture.userId, 'consume')).toBe(0);
    expect(transactionCount(fixture.userId, 'refund')).toBe(0);
    expect(getDb().prepare('SELECT COUNT(*) AS count FROM media_tasks WHERE project_id = ?').get(fixture.projectId)).toMatchObject({ count: 0 });
    expect(generator).not.toHaveBeenCalled();
  });

  it('fails closed before task creation, billing, or provider startup when Jinsha is not configured', async () => {
    vi.stubEnv('OD_JINSHA_API_KEY', '');
    await writeConfig(process.cwd(), { providers: { jinsha: { clearApiKey: true } } });
    const generator = vi.fn() as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const fixture = seed();

    const response = await request(started, fixture.projectId, fixture.token, validBody('video:missing-key-0001'));

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({ error: { code: 'VIDEO_PROVIDER_NOT_CONFIGURED' } });
    expect(transactionCount(fixture.userId, 'consume')).toBe(0);
    expect(transactionCount(fixture.userId, 'refund')).toBe(0);
    expect(getDb().prepare('SELECT COUNT(*) AS count FROM media_tasks WHERE project_id = ?').get(fixture.projectId)).toMatchObject({ count: 0 });
    expect(generator).not.toHaveBeenCalled();
  });

  it('fails and refunds exactly once when a provider-shaped result is a stub or empty artifact', async () => {
    const generator = vi.fn(async () => ({ name: 'placeholder.mp4', size: 0, mime: 'video/mp4', model: 'happyhorse-1.1-t2v', surface: 'video', providerId: 'jinsha', usedStubFallback: true })) as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const fixture = seed();

    const accepted = await request(started, fixture.projectId, fixture.token, validBody());
    const { taskId } = await accepted.json() as { taskId: string };
    await expect(wait(started, taskId, fixture.token)).resolves.toMatchObject({ status: 'failed', error: { code: 'VIDEO_REAL_ARTIFACT_REQUIRED' }, billing: { state: 'refunded' } });
    await expect(wait(started, taskId, fixture.token)).resolves.toMatchObject({ status: 'failed', billing: { state: 'refunded' } });
    expect(transactionCount(fixture.userId, 'consume')).toBe(1);
    expect(transactionCount(fixture.userId, 'refund')).toBe(1);
    expect(getDb().prepare('SELECT metadata_json AS metadataJson FROM projects WHERE id = ?').get(fixture.projectId)).toMatchObject({
      metadataJson: expect.stringContaining('"status":"failed"'),
    });
  });

  it('refunds the HappyHorse reservation when the provider rejects the task', async () => {
    const generator = vi.fn(async () => { throw new Error('provider rejected task'); }) as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const fixture = seed();

    const accepted = await request(started, fixture.projectId, fixture.token, validBody('video:provider-failure-0001'));
    const { taskId } = await accepted.json() as { taskId: string };
    await expect(wait(started, taskId, fixture.token)).resolves.toMatchObject({
      status: 'failed', billing: { state: 'refunded', points: 51 }, error: { message: 'provider rejected task' },
    });
    expect(transactionCount(fixture.userId, 'consume')).toBe(1);
    expect(transactionCount(fixture.userId, 'refund')).toBe(1);
  });

  it('refunds exactly once when a running HappyHorse task is cancelled', async () => {
    const generator = vi.fn(({ signal }: { signal: AbortSignal }) => new Promise((_, reject) => {
      signal.addEventListener('abort', () => reject(new DOMException('cancelled', 'AbortError')), { once: true });
    })) as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const fixture = seed();

    const accepted = await request(started, fixture.projectId, fixture.token, validBody('video:cancel-0001'));
    const { taskId } = await accepted.json() as { taskId: string };
    const cancelled = await fetch(`${started.url}/api/media/tasks/${taskId}/cancel`, { method: 'POST', headers: { authorization: `Bearer ${fixture.token}` } });
    expect(cancelled.status).toBe(202);
    await expect(wait(started, taskId, fixture.token)).resolves.toMatchObject({ status: 'failed', error: { code: 'CANCELLED' }, billing: { state: 'refunded', points: 51 } });
    expect(transactionCount(fixture.userId, 'refund')).toBe(1);
  });

  it('returns one active task and one reservation for a duplicate HappyHorse clientRequestId', async () => {
    const pending = deferred<unknown>();
    const generator = vi.fn(() => pending.promise) as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator }) as Started;
    server = started.server;
    const fixture = seed();
    const body = validBody('video:idempotent-0001');

    const first = await request(started, fixture.projectId, fixture.token, body);
    const firstPayload = await first.json() as { taskId: string };
    const second = await request(started, fixture.projectId, fixture.token, body);
    await expect(second.json()).resolves.toMatchObject({ taskId: firstPayload.taskId });
    expect(generator).toHaveBeenCalledTimes(1);
    expect(transactionCount(fixture.userId, 'consume')).toBe(1);

    pending.reject(new Error('test cleanup'));
    await expect(wait(started, firstPayload.taskId, fixture.token)).resolves.toMatchObject({ billing: { state: 'refunded' } });
  });

  it('refunds the HappyHorse reservation if initial task persistence fails', async () => {
    const persister = vi.fn(() => { throw new Error('persistence unavailable'); }) as never;
    const generator = vi.fn() as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator, mediaTaskPersister: persister }) as Started;
    server = started.server;
    const fixture = seed();

    const response = await request(started, fixture.projectId, fixture.token, validBody('video:persist-failure-0001'));
    expect(response.status).toBe(400);
    expect(generator).not.toHaveBeenCalled();
    expect(transactionCount(fixture.userId, 'consume')).toBe(1);
    expect(transactionCount(fixture.userId, 'refund')).toBe(1);
  });

  it.each([
    ['refunds unused Seedance reservation before a completion persistence failure', 2_000, 1, 1, 1],
    ['supplements Seedance usage before a completion persistence failure', 1_000_001, 461, 2, 0],
  ])('%s without a second refund or charge', async (_name, totalTokens, actualPoints, consumes, refunds) => {
    const persister = vi.fn((db: Parameters<typeof updateMediaTask>[0], task: any) => {
      if (task.status === 'done') throw new Error('completion persistence unavailable');
      updateMediaTask(db, task.id, {
        status: task.status, progress: task.progress, file: task.file, metadata: task.metadata,
        error: task.error, startedAt: task.startedAt, endedAt: task.endedAt,
      });
    }) as never;
    const generator = vi.fn(async () => ({
      name: 'seedance.mp4', size: 1024, mime: 'video/mp4', model: 'doubao-seedance-2.0',
      surface: 'video', providerId: 'jinsha', providerUsageTotalTokens: totalTokens,
    })) as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator, mediaTaskPersister: persister }) as Started;
    server = started.server;
    const fixture = seed({ videoModel: 'doubao-seedance-2.0', videoBetaContractVersion: 3, videoLength: 15 });
    const response = await request(started, fixture.projectId, fixture.token, {
      surface: 'video', model: 'doubao-seedance-2.0', resolution: '720p', prompt: 'A bright city at dawn.',
      aspect: '16:9', length: 15, clientRequestId: `video:seedance-persist-${actualPoints}-0001`,
    });
    const { taskId } = await response.json() as { taskId: string };
    await expect(wait(started, taskId, fixture.token)).resolves.toMatchObject({
      status: 'failed', billing: { state: 'charged', points: actualPoints },
      video: { actualPoints, settlement: 'settled', recoveryReason: 'post_settlement_failure' },
      error: { message: 'completion persistence unavailable' },
    });
    expect(transactionCount(fixture.userId, 'consume')).toBe(consumes);
    expect(transactionCount(fixture.userId, 'refund')).toBe(refunds);
    expect(reservationSettlement(fixture.userId)).toMatchObject({ state: 'settled', actualPoints, reservedPoints: 460 });
  });

  it('boot reconciliation preserves a durable Seedance settlement instead of issuing a full refund', async () => {
    const first = await startServer({ port: 0, returnServer: true }) as Started;
    server = first.server;
    const fixture = seed({ videoModel: 'doubao-seedance-2.0', videoBetaContractVersion: 3, videoLength: 15 });
    const reservation = consumePointsTracked(getDb(), fixture.userId, 460, 'Seedance reservation');
    if (!reservation.ok) throw new Error('fixture must fund reservation');
    expect(settleReservedPoints(getDb(), fixture.userId, reservation.txId, 460, 1, { mediaTaskId: 'reconcile-task' }))
      .toMatchObject({ ok: true, settledPoints: 1 });
    insertMediaTask(getDb(), {
      id: 'reconcile-task', projectId: fixture.projectId, status: 'running', surface: 'video', model: 'doubao-seedance-2.0',
      metadata: {
        billing: { state: 'reserved', points: 460, consumeTxId: reservation.txId, userId: fixture.userId },
        video: {
          providerId: 'jinsha', modelId: 'doubao-seedance-2.0', resolution: '720p', durationSec: 15,
          pricing: 'usage-cny', reservationPoints: 460, usageTokens: 2_000, actualPoints: 1, settlement: 'settled',
        },
      },
    });
    await new Promise<void>((resolve) => server?.close(() => resolve()));
    server = null;
    closeDatabase();

    const restarted = await startServer({ port: 0, returnServer: true }) as Started;
    server = restarted.server;
    expect(getMediaTask(getDb(), 'reconcile-task')).toMatchObject({
      status: 'failed',
      metadata: {
        billing: { state: 'charged', points: 1 },
        video: { settlement: 'settled', actualPoints: 1, recoveryReason: 'daemon_restart_after_usage_settlement' },
      },
    });
    expect(transactionCount(fixture.userId, 'consume')).toBe(1);
    expect(transactionCount(fixture.userId, 'refund')).toBe(1);
  });

  it('refunds and persists a failed terminal task when completion persistence fails once', async () => {
    const persister = vi.fn((db: Parameters<typeof updateMediaTask>[0], task: any) => {
      if (task.status === 'done') throw new Error('completion persistence unavailable');
      updateMediaTask(db, task.id, {
        status: task.status,
        progress: task.progress,
        file: task.file,
        metadata: task.metadata,
        error: task.error,
        startedAt: task.startedAt,
        endedAt: task.endedAt,
      });
    }) as never;
    const generator = vi.fn(async () => ({ name: 'generated-video.mp4', size: 1024, mime: 'video/mp4', model: 'happyhorse-1.1-t2v', surface: 'video', providerId: 'jinsha', providerNote: 'fixture result' })) as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator, mediaTaskPersister: persister }) as Started;
    server = started.server;
    const fixture = seed();

    const accepted = await request(started, fixture.projectId, fixture.token, validBody('video:completion-persist-failure-0001'));
    const { taskId } = await accepted.json() as { taskId: string };
    await expect(wait(started, taskId, fixture.token)).resolves.toMatchObject({
      status: 'failed', billing: { state: 'refunded', points: 51 }, error: { message: 'completion persistence unavailable' },
    });
    expect(transactionCount(fixture.userId, 'consume')).toBe(1);
    expect(transactionCount(fixture.userId, 'refund')).toBe(1);
    expect(getDb().prepare('SELECT status, error_json AS errorJson, file_json AS fileJson FROM media_tasks WHERE id = ?').get(taskId)).toMatchObject({
      status: 'failed',
      errorJson: expect.stringContaining('completion persistence unavailable'),
      fileJson: expect.stringContaining('"state":"refunded"'),
    });
  });

  it('refunds once and keeps current waiters terminal when both terminal persistence attempts fail', async () => {
    const attempts: string[] = [];
    const persister = vi.fn((db: Parameters<typeof updateMediaTask>[0], task: any) => {
      attempts.push(task.status);
      if (task.status === 'done' || task.status === 'failed') throw new Error('terminal persistence unavailable');
      updateMediaTask(db, task.id, {
        status: task.status,
        progress: task.progress,
        file: task.file,
        metadata: task.metadata,
        error: task.error,
        startedAt: task.startedAt,
        endedAt: task.endedAt,
      });
    }) as never;
    const generator = vi.fn(async () => ({ name: 'generated-video.mp4', size: 1024, mime: 'video/mp4', model: 'happyhorse-1.1-t2v', surface: 'video', providerId: 'jinsha', providerNote: 'fixture result' })) as never;
    const started = await startServer({ port: 0, returnServer: true, mediaGenerator: generator, mediaTaskPersister: persister }) as Started;
    server = started.server;
    const fixture = seed();

    const accepted = await request(started, fixture.projectId, fixture.token, validBody('video:terminal-persist-failure-0001'));
    const { taskId } = await accepted.json() as { taskId: string };
    await expect(wait(started, taskId, fixture.token)).resolves.toMatchObject({
      status: 'failed', billing: { state: 'refunded', points: 51 }, error: { message: 'terminal persistence unavailable' },
    });
    expect(attempts).toEqual(['queued', 'running', 'done', 'failed']);
    expect(transactionCount(fixture.userId, 'consume')).toBe(1);
    expect(transactionCount(fixture.userId, 'refund')).toBe(1);
    // The existing active row remains for boot reconciliation; no stale
    // terminal state is reported to the current caller and no second refund
    // occurs while storage is unavailable.
    expect(getDb().prepare('SELECT status FROM media_tasks WHERE id = ?').get(taskId)).toMatchObject({ status: 'running' });
  });
});
