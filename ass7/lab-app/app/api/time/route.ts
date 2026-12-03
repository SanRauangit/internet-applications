import { connection } from "next/server";

// A tiny API: returns JSON instead of a page.
export async function GET() {
  await connection(); // run on every request, not once at build time
  return Response.json({
    time: new Date().toISOString(),
    servedBy: process.env.VERCEL ? "vercel" : "laptop",
    region: process.env.VERCEL_REGION ?? null,
  });
}