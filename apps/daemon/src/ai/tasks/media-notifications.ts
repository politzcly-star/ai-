import { createNotification, type SqliteDb } from '../../db.js';

export function triggerRenderCompleteNotification(
  db: SqliteDb,
  userId: string,
  projectName: string,
  taskId: string,
): void {
  try {
    createNotification(
      db,
      userId,
      'render_complete',
      'Media generation complete',
      `${projectName} media generation finished successfully.`,
      { projectName, taskId },
    );
  } catch (err) {
    console.error(`[notifications] render_complete failed: ${(err as Error).message}`);
  }
}

export function triggerRenderFailedNotification(
  db: SqliteDb,
  userId: string,
  projectName: string,
  message: string,
): void {
  try {
    createNotification(
      db,
      userId,
      'render_failed',
      'Media generation failed',
      `${projectName} media generation failed: ${message}`,
      { projectName, message },
    );
  } catch (err) {
    console.error(`[notifications] render_failed failed: ${(err as Error).message}`);
  }
}

export function triggerLowPointsNotification(
  db: SqliteDb,
  userId: string,
  pointsBalance: number,
): void {
  try {
    createNotification(
      db,
      userId,
      'points_low',
      'Points balance is low',
      `Your points balance is ${pointsBalance}.`,
      { pointsBalance },
    );
  } catch (err) {
    console.error(`[notifications] points_low failed: ${(err as Error).message}`);
  }
}
