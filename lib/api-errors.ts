import { NextResponse } from "next/server";

/**
 * Turn database errors into clear admin-facing messages instead of a generic 500.
 * - duplicate key (e.g. slug already used)      -> 409
 * - schema validation (missing/invalid fields)  -> 400
 * - bad ids / casts                              -> 400
 */
export function dbErrorResponse(error: unknown, fallback: string): NextResponse {
  const e = error as { code?: number; name?: string; keyValue?: Record<string, unknown>; errors?: Record<string, { message?: string }>; message?: string };

  if (e?.code === 11000) {
    const field = Object.keys(e.keyValue || {})[0] || "value";
    const value = e.keyValue?.[field];
    return NextResponse.json(
      { error: `Another record already uses this ${field}${value ? `: "${value}"` : ""}. Choose a different ${field}.` },
      { status: 409 },
    );
  }
  if (e?.name === "ValidationError") {
    const details = Object.values(e.errors || {})
      .map((x) => x?.message)
      .filter(Boolean)
      .join("; ");
    return NextResponse.json({ error: details || "Some fields are invalid." }, { status: 400 });
  }
  if (e?.name === "CastError") {
    return NextResponse.json({ error: e.message || "Invalid value." }, { status: 400 });
  }
  return NextResponse.json({ error: fallback }, { status: 500 });
}
