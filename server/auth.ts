import argon2 from "argon2";
import { containsBlockedTerm } from "../src/core/game.ts";

export const SESSION_COOKIE = "warbaridade_session";
export const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

export type FieldErrors = Partial<Record<"nickname" | "password" | "villageName", string>>;

export function normalizeNickname(nickname: string): string {
  return nickname.trim().toLowerCase();
}

export function validateNickname(raw: string): string | null {
  const nickname = raw.trim();
  if (!/^[A-Za-z0-9_]{3,16}$/.test(nickname)) {
    return "Nickname de 3 a 16 caracteres: letras, números ou underscore.";
  }
  if (containsBlockedTerm(nickname)) {
    return "Esse nickname não pode ser usado, chefe.";
  }
  return null;
}

export function validatePassword(password: string): string | null {
  if (password.length < 8) return "A senha precisa de pelo menos 8 caracteres.";
  if (password.length > 128) return "A senha pode ter no máximo 128 caracteres.";
  return null;
}

export function validateCredentials(nickname: unknown, password: unknown): FieldErrors {
  const fields: FieldErrors = {};
  if (typeof nickname !== "string") fields.nickname = "Digite um nickname.";
  else {
    const error = validateNickname(nickname);
    if (error) fields.nickname = error;
  }
  if (typeof password !== "string") fields.password = "Digite uma senha.";
  else {
    const error = validatePassword(password);
    if (error) fields.password = error;
  }
  return fields;
}

// Argon2id via pacote `argon2` (formato PHC, o mesmo do antigo Bun.password):
// roda no Bun local e na função Node da Vercel sem trocar as senhas já salvas.
export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, { type: argon2.argon2id });
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

export function createSessionToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export async function hashSessionToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function parseCookies(request: Request): Map<string, string> {
  const cookies = new Map<string, string>();
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    // O token é base64url (sem %): nada de decodeURIComponent num cookie do cliente.
    if (name && rest.length) cookies.set(name, rest.join("="));
  }
  return cookies;
}

function cookieSameSite(request: Request): "Lax" | "Strict" | "None" {
  const configured = process.env.SESSION_COOKIE_SAMESITE?.trim();
  if (configured === "None" || configured === "Lax" || configured === "Strict") return configured;
  // Default: produção (front Vercel em outro site) = None; dev local = Lax.
  return process.env.NODE_ENV === "production" ? "None" : "Lax";
}

function isSecureRequest(request: Request): boolean {
  if (cookieSameSite(request) === "None") return true;
  const proto = request.headers.get("x-forwarded-proto")?.split(",").at(-1)?.trim();
  return proto === "https" || new URL(request.url).protocol === "https:" || process.env.NODE_ENV === "production";
}

export function sessionCookie(request: Request, token: string): string {
  const parts = [
    `${SESSION_COOKIE}=${token}`,
    "HttpOnly",
    "Path=/",
    `SameSite=${cookieSameSite(request)}`,
    `Max-Age=${SESSION_MAX_AGE_SECONDS}`,
  ];
  if (isSecureRequest(request)) parts.push("Secure");
  return parts.join("; ");
}

export function clearSessionCookie(request: Request): string {
  const parts = [
    `${SESSION_COOKIE}=`,
    "HttpOnly",
    "Path=/",
    `SameSite=${cookieSameSite(request)}`,
    "Max-Age=0",
  ];
  if (isSecureRequest(request)) parts.push("Secure");
  return parts.join("; ");
}
