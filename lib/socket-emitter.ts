const SOCKET_SERVER_URL =
  process.env.SOCKET_SERVER_URL || "http://localhost:4000";
const SOCKET_INTERNAL_SECRET =
  process.env.SOCKET_INTERNAL_SECRET || "dev-internal-secret";

export async function emitNewJob(
  jobId: string,
  vendorIds?: string[]
): Promise<void> {
  try {
    const res = await fetch(`${SOCKET_SERVER_URL}/internal/emit-job`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-internal-secret": SOCKET_INTERNAL_SECRET,
      },
      body: JSON.stringify({ jobId, vendorIds }),
      signal: AbortSignal.timeout(2000),
    });

    if (!res.ok) {
      console.error(`[SocketEmitter] Failed (${res.status}) for job ${jobId}`);
    }
  } catch (error) {
    // Never fail job creation if the realtime server is down
    console.error("[SocketEmitter] Error emitting job:new:", error);
  }
}
