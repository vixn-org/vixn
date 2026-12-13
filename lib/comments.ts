import { createHash } from "crypto";
import mongoose from "mongoose";

const SALT = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || "vixn-comments";

export const COMMENT_MAX = 500;
export const NAME_MAX = 40;
export const PAGE_SIZE = 20;

/** Links / domains are refused outright: the #1 source of comment spam. */
const LINK_RE =
  /(https?:\/\/|www\.|\b[a-z0-9-]{2,}\.(com|net|org|io|xyz|ru|me|ly|gg|link|site|online|top|info|biz|co|cc|tk|club|vip|fun|live|app|to|in|us|uk)\b|t\.me\/|@[a-z0-9_]{3,}\.)/i;

export function ipHash(ip: string): string {
  return createHash("sha256").update(`${SALT}|c|${ip}`).digest("hex").slice(0, 16);
}

export function isObjectId(v: unknown): v is string {
  return typeof v === "string" && /^[a-f0-9]{24}$/.test(v);
}

/** Strip control/zero-width chars, collapse spaces, max 2 consecutive newlines. */
function tidy(s: string): string {
  return s
    .normalize("NFC")
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F​-‏‪-‮⁠-⁯﻿]/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function cleanName(v: unknown): string {
  const n = tidy(typeof v === "string" ? v : "").replace(/\n/g, " ").slice(0, NAME_MAX).trim();
  return n.length >= 2 && !LINK_RE.test(n) ? n : "Anonymous";
}

export function validateText(v: unknown): { ok: true; text: string } | { ok: false; error: string } {
  const t = tidy(typeof v === "string" ? v : "");
  if (t.length < 2) return { ok: false, error: "Comment is too short." };
  if (t.length > COMMENT_MAX) return { ok: false, error: `Comment is too long (max ${COMMENT_MAX} characters).` };
  if (LINK_RE.test(t)) return { ok: false, error: "Links aren't allowed in comments." };
  if (/(.)\1{9,}/u.test(t)) return { ok: false, error: "Please write a real comment." };
  return { ok: true, text: t };
}

/**
 * Per-IP limit: 5 comments per 10 minutes, 30 per day. Two tiny TTL docs per
 * active commenter; nothing is kept once the window passes.
 */
let rlIndex: Promise<unknown> | null = null;

export async function rateLimited(h: string): Promise<boolean> {
  const col = mongoose.connection.db!.collection<{ _id: string; c: number; exp: Date }>("comment_rl");
  rlIndex ??= col.createIndex({ exp: 1 }, { expireAfterSeconds: 0 }).catch(() => (rlIndex = null));
  await rlIndex;
  const now = Date.now();
  const bump = (id: string, ms: number) =>
    col.findOneAndUpdate(
      { _id: id },
      { $inc: { c: 1 }, $setOnInsert: { exp: new Date(now + ms) } },
      { upsert: true, returnDocument: "after" },
    );
  const [short, day] = await Promise.all([
    bump(`${h}|${Math.floor(now / 600_000)}`, 600_000),
    bump(`${h}|d${Math.floor(now / 86_400_000)}`, 86_400_000),
  ]);
  return (short?.c ?? 0) > 5 || (day?.c ?? 0) > 30;
}

export type PublicComment = { id: string; n: string; t: string; at: string };

export function toPublic(c: { _id: mongoose.Types.ObjectId; n: string; t: string }): PublicComment {
  return { id: String(c._id), n: c.n, t: c.t, at: c._id.getTimestamp().toISOString() };
}
