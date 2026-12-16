import { authenticated } from "aws-studio/runtime/auth";
import { jsonResponse } from "aws-studio/runtime/http";

/**
 * How many days of completed work the velocity report averages over.
 *
 * DEMO BUG (intentional): zero. The handler logs the bad value and throws
 * inline on every invocation, so the failure and its logs show up in Sightline.
 * The live fix is to set this to 14.
 */
const REPORT_WINDOW_DAYS = 14;

const COMPLETED_POINTS = [5, 8, 3, 13, 8, 5, 2, 8];

/** `POST /demo/broken` — a velocity report that fails until it is fixed live. */
export const lambdaHandler = authenticated(async (_event, session) => {
  console.info("demo-broken: building velocity report", {
    user: session.payload.sub,
    windowDays: REPORT_WINDOW_DAYS,
    samples: COMPLETED_POINTS.length,
  });

  if (REPORT_WINDOW_DAYS <= 0) {
    console.error(
      "demo-broken: REPORT_WINDOW_DAYS must be a positive number of days",
      {
        windowDays: REPORT_WINDOW_DAYS,
      },
    );
    throw new Error(
      `Velocity report failed: REPORT_WINDOW_DAYS is ${REPORT_WINDOW_DAYS}, cannot average over an empty window.`,
    );
  }

  const totalPoints = COMPLETED_POINTS.reduce((sum, points) => sum + points, 0);
  const report = {
    windowDays: REPORT_WINDOW_DAYS,
    totalPoints,
    pointsPerDay: Number((totalPoints / REPORT_WINDOW_DAYS).toFixed(2)),
  };
  console.info("demo-broken: velocity report ready", report);
  return jsonResponse(200, { ok: true, report });
});
