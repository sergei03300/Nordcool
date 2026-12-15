import { type NextRequest } from "next/server";
import { runTool, ToolError } from "@/lib/agent/shop-tools";
import { agentSecret, verifyAgentToken } from "@/lib/agent/token";

// Shop tools for the chat assistant. Only the assistant service calls this, with a token it signs with AGENT_SECRET.
export async function POST(req: NextRequest, ctx: RouteContext<"/api/agent/[tool]">) {
  const secret = agentSecret();
  if (!secret) return Response.json({ error: "assistant disabled" }, { status: 404 });
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const claims = verifyAgentToken(token, secret, "shop");
  if (!claims) return Response.json({ error: "unauthorized" }, { status: 401 });
  const { tool } = await ctx.params;
  let args: Record<string, unknown> = {};
  try {
    const body = await req.json();
    if (body && typeof body === "object") args = body;
  } catch {}
  try {
    return Response.json(await runTool(tool, args, claims, secret), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof ToolError) return Response.json({ error: e.message }, { status: 400 });
    console.error("agent tool failed", tool, e);
    return Response.json({ error: "internal error" }, { status: 500 });
  }
}
