import { Suspense } from "react";
import { headers } from "next/headers";
import { connection } from "next/server";

// ✏️ Change this to your name:
const MY_NAME = "Santybayev Rauan";

export default function Home() {
  return (
    <main style={{ maxWidth: 640, margin: "0 auto", padding: "64px 24px", fontFamily: "system-ui, sans-serif", lineHeight: 1.5 }}>
      <p style={{ color: "#64748b", margin: 0 }}>Dynamic page · rendered on every request</p>
      <h1 style={{ fontSize: 40, margin: "8px 0 32px" }}>Hi, I’m {MY_NAME} 👋</h1>

      {/* Everything inside Suspense is built fresh for each request */}
      <Suspense fallback={<p>Loading…</p>}>
        <RequestInfo />
      </Suspense>

      <p style={{ marginTop: 32 }}>
        Reload the page and the time changes. Then open <a href="/api/time">/api/time</a>.
      </p>
    </main>
  );
}

async function RequestInfo() {
  // Wait for a real request: everything below runs fresh for each visitor.
  await connection();
  const h = await headers();

  // Who served this page? Each host leaves its own clues.
  let servedBy = "your laptop (localhost)";
  if (process.env.VERCEL) {
    servedBy = `Vercel, data center ${process.env.VERCEL_REGION ?? ""}`.trim();
  } else if (h.get("cf-ray")) {
    servedBy = "your laptop, through a Cloudflare tunnel";
  }

  const country = h.get("x-vercel-ip-country") ?? h.get("cf-ipcountry");
  const time = new Date().toLocaleTimeString("en-GB", { timeZone: "Europe/Warsaw" });

  // Read on the server only. The browser never sees the variable itself.
  const message = process.env.SECRET_MESSAGE;

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Row label="Server time (Warsaw)" value={time} />
      <Row label="Served by" value={servedBy} />
      {country && <Row label="Your country (as the server sees it)" value={country} />}
      <Row label="SECRET_MESSAGE" value={message ?? "not set yet"} />
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ border: "2px solid #cbd5e1", borderRadius: 12, padding: "12px 16px" }}>
      <div style={{ fontSize: 14, color: "#64748b" }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 600 }}>{value}</div>
    </div>
  );
}