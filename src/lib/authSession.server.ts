import crypto from "node:crypto";
import { getCookie, setCookie, deleteCookie } from "@tanstack/react-start/server";
import { sql } from "./db";

const COOKIE_NAME = "jntugv_session";

// No fallback: a default secret in source code lets anyone forge a Super Admin cookie.
function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET environment variable must be set (at least 32 characters).");
  }
  return secret;
}

export type Role = "SUPER_ADMIN" | "COLLEGE_ADMIN";

export type SessionUser = {
  id: string; // username e.g. "superadmin" or "02"
  role: Role;
  name: string; // "Super Admin" or college name
  collegeCode?: string;
  email?: string;
  mustChangePassword?: boolean; // still on the default password; blocked from everything but changing it
};

interface TokenPayload extends SessionUser {
  exp: number; // expiration timestamp in ms
}

export function signToken(payload: TokenPayload): string {
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = crypto.createHmac("sha256", getSessionSecret()).update(data).digest("base64url");
  return `${data}.${signature}`;
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [data, signature] = parts;
    const expected = crypto.createHmac("sha256", getSessionSecret()).update(data).digest("base64url");
    if (signature.length !== expected.length) return null;
    if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
      return null;
    }
    const payload: TokenPayload = JSON.parse(Buffer.from(data, "base64url").toString());
    if (Date.now() > payload.exp) {
      return null; // Expired
    }
    return payload;
  } catch {
    return null;
  }
}

export function getAuthenticatedUser(): SessionUser | null {
  try {
    const raw = getCookie(COOKIE_NAME);
    if (!raw) return null;
    const payload = verifyToken(raw);
    if (!payload) return null;
    return {
      id: payload.id,
      role: payload.role,
      name: payload.name,
      collegeCode: payload.collegeCode,
      email: payload.email,
      mustChangePassword: payload.mustChangePassword,
    };
  } catch {
    return null;
  }
}

export function setAuthCookie(user: SessionUser) {
  const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;
  const token = signToken({
    ...user,
    exp: Date.now() + ONE_WEEK_MS,
  });

  setCookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
  });
}

export function clearAuthCookie() {
  deleteCookie(COOKIE_NAME, { path: "/" });
}

export function requireAuth(allowedRoles?: Role[], { allowPendingPasswordChange = false } = {}): SessionUser {
  const user = getAuthenticatedUser();
  if (!user) {
    const err = new Error("Authentication required. Please sign in.");
    (err as any).statusCode = 401;
    throw err;
  }
  if (user.mustChangePassword && !allowPendingPasswordChange) {
    const err = new Error("Please change your default password before continuing.");
    (err as any).statusCode = 403;
    throw err;
  }
  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    const err = new Error("Access forbidden. Insufficient privileges.");
    (err as any).statusCode = 403;
    throw err;
  }
  return user;
}

export function assertCanModifyCollege(user: SessionUser, targetCollegeCode: string) {
  if (user.role === "SUPER_ADMIN") return; // Superadmin has blanket permission
  if (user.role === "COLLEGE_ADMIN" && user.collegeCode === targetCollegeCode) return;

  const err = new Error(`Forbidden: You are not authorized to modify college ${targetCollegeCode}.`);
  (err as any).statusCode = 403;
  throw err;
}
