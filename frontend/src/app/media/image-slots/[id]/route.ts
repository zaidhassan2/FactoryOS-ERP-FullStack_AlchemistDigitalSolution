import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { IMAGE_SLOTS } from "@/data/imageSlots";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

async function resolveSlotFile(id: string): Promise<string | null> {
  const slot = IMAGE_SLOTS.find((entry) => entry.id === id);
  if (!slot) return null;
  return path.join(process.cwd(), "public", "images", "slots", slot.fileName);
}

export async function HEAD(_request: Request, context: RouteContext): Promise<Response> {
  const { id } = await context.params;
  const filePath = await resolveSlotFile(id);
  if (!filePath) return new Response(null, { status: 404 });
  try {
    const info = await stat(filePath);
    if (!info.isFile()) {
      return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
    }
    return new Response(null, {
      status: 200,
      headers: {
        "content-type": "image/png",
        "content-length": String(info.size),
        "cache-control": "no-store",
      },
    });
  } catch {
    return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
  }
}

export async function GET(_request: Request, context: RouteContext): Promise<Response> {
  const { id } = await context.params;
  const filePath = await resolveSlotFile(id);
  if (!filePath) return new Response(null, { status: 404 });
  try {
    const data = await readFile(filePath);
    return new Response(new Uint8Array(data), {
      status: 200,
      headers: {
        "content-type": "image/png",
        "cache-control": "no-cache",
      },
    });
  } catch {
    return new Response(null, { status: 204 });
  }
}
