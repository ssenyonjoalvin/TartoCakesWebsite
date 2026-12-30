import { createHmac, timingSafeEqual } from "crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { ADMIN_SESSION_COOKIE } from "@/lib/admin-session-cookie";
import { getAuthSecret } from "@/lib/auth-secret";
import {
  canAccess,
  landingPage,
  permissionsFor,
  type Access,
  type Permission,
} from "@/lib/permissions";

export { ADMIN_SESSION_COOKIE };

const SESSION_DAYS = 1;
const SESSION_DAYS_REMEMBERED = 30;

export type AdminSession = Access & {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
};

export async function verifyAdminCredentials(email: string, password: string) {
  const givenEmail = email.trim().toLowerCase();
  if (!givenEmail || !password) return null;

  const user = await prisma.adminUser.findUnique({
    where: { email: givenEmail },
  });
  if (!user || !user.active) return null;
  if (!verifyPassword(password, user.passwordHash)) return null;

  await prisma.adminUser.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  return { id: user.id };
}

function sign(value: string) {
  return createHmac("sha256", getAuthSecret()).update(value).digest("hex");
}

function encodeSessionCookie(sessionId: string) {
  return `${sessionId}.${sign(sessionId)}`;
}

function readSessionCookie(token: string | undefined) {
  if (!token) return null;
  const separator = token.lastIndexOf(".");
  if (separator <= 0) return null;
  const sessionId = token.slice(0, separator);
  const signature = token.slice(separator + 1);
  if (!sessionId || !signature) return null;

  const expected = sign(sessionId);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return sessionId;
}

export function sessionMaxAge(remember: boolean) {
  const days = remember ? SESSION_DAYS_REMEMBERED : SESSION_DAYS;
  return days * 24 * 60 * 60;
}

export function adminSessionCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

export async function createAdminSession(userId: string, remember: boolean) {
  const maxAge = sessionMaxAge(remember);
  const expiresAt = new Date(Date.now() + maxAge * 1000);

  await prisma.adminSession.deleteMany({
    where: { userId, expiresAt: { lt: new Date() } },
  });

  const session = await prisma.adminSession.create({
    data: { userId, expiresAt },
  });

  return {
    token: encodeSessionCookie(session.id),
    maxAge,
  };
}

export async function destroyCurrentAdminSession() {
  const store = await cookies();
  const sessionId = readSessionCookie(store.get(ADMIN_SESSION_COOKIE)?.value);
  if (sessionId) {
    await prisma.adminSession.deleteMany({ where: { id: sessionId } });
  }

  store.set(ADMIN_SESSION_COOKIE, "", {
    ...adminSessionCookieOptions(0),
    expires: new Date(0),
  });
}

export async function destroyUserSessions(userId: string) {
  await prisma.adminSession.deleteMany({ where: { userId } });
}

/**
 * Gate for every admin page. Call it as the FIRST line of the page, before any
 * query, and outside try/catch (redirect() works by throwing).
 *
 * A check in the layout is not enough: Next.js renders the layout and the page
 * separately, so the page's data is still sent even when the layout redirects.
 *
 * Pass the permission the page needs, or "ADMIN" for full admins only. With
 * neither, anyone who is signed in may open it.
 */
export async function requireAdminSession(
  needed?: "ADMIN" | Permission
): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  if (needed && !canAccess(session, needed)) redirect(landingPage(session));
  return session;
}

/**
 * The same gate for server actions. Anyone can call an action directly, so
 * hiding its button is not enough: call this first in every exported action.
 */
export const requireActionAccess = requireAdminSession;

export const getAdminSession = cache(async (): Promise<AdminSession | null> => {
  const store = await cookies();
  const sessionId = readSessionCookie(store.get(ADMIN_SESSION_COOKIE)?.value);
  if (!sessionId) return null;

  const session = await prisma.adminSession.findUnique({
    where: { id: sessionId },
    include: { user: { include: { staffRole: true } } },
  });

  if (!session) return null;

  if (session.expiresAt.getTime() < Date.now()) {
    await prisma.adminSession.deleteMany({ where: { id: session.id } });
    return null;
  }

  if (!session.user.active) {
    await prisma.adminSession.deleteMany({ where: { userId: session.userId } });
    return null;
  }

  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    role: session.user.role,
    permissions: permissionsFor(session.user),
    avatarUrl: session.user.avatarUrl,
  };
});
