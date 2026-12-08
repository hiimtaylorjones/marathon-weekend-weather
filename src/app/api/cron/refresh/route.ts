import { revalidatePath, revalidateTag } from "next/cache";
import { FORECAST_TAG } from "@/lib/forecast";

/**
 * Called once a day by Vercel Cron (see vercel.json). Marks the cached forecast stale so the
 * next visit fetches a fresh one from the National Weather Service.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  revalidateTag(FORECAST_TAG, "max");
  revalidatePath("/");
  return Response.json({ revalidated: true, at: new Date().toISOString() });
}
