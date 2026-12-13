import Conf from "../config";
import { authenticatedFetch } from "../utils/authenticatedFetch";

export async function postPlannerChange(
  action: "deleteList" | "invite" | "importPlanner",
  body: object,
) {
  const response = await authenticatedFetch(`${Conf.BACKEND_URL}/planner/${action}`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`Planner request failed (${response.status})`);
}

export async function runPlannerBatch<T>(items: readonly T[], run: (item: T) => Promise<void>) {
  const succeeded: T[] = [];
  const failed: T[] = [];
  for (const item of items) {
    try {
      await run(item);
      succeeded.push(item);
    } catch {
      failed.push(item);
    }
  }
  return { succeeded, failed };
}
