import crypto from "node:crypto";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { db } from "../db/db";
import { operators, sessions, trainingRuns, auditLogs } from "../db/schema";
import { eq } from "drizzle-orm";
import {
  hashPassword,
  verifyPassword,
  createSession,
  getSessionOperator,
  deleteSession,
  setSessionCookie,
  getSessionCookie,
  deleteSessionCookie,
  cleanExpiredSessions,
} from "../auth.server";
import { checkRateLimit, LIMITS, getClientIp } from "../rate-limit.server";
import { safeJsonParse } from "../utils";

// Standard session response interface
export interface OperatorSession {
  id?: string;
  callsign: string;
  fullName?: string | null;
  organization?: string | null;
  badgeId: string;
  clearance: string;
  role: string;
  operatorTrack?: string;
  loggedIn: boolean;
  preferences?: Record<string, unknown>;
  sessionExpired?: boolean;
  reason?: string;
}

const CALLSIGN_PREFIXES = [
  "APEX",
  "ATLAS",
  "CIPHER",
  "COBALT",
  "CYBER",
  "DELTA",
  "ECHO",
  "FALCON",
  "GHOST",
  "GRID",
  "HELIX",
  "IRON",
  "KINETIC",
  "NEXUS",
  "NOVA",
  "ONYX",
  "ORION",
  "PHANTOM",
  "PULSE",
  "SCADA",
  "SHADOW",
  "SPECTER",
  "VECTOR",
  "VORTEX",
] as const;

const CALLSIGN_ROOTS = [
  "ARC",
  "BLADE",
  "CORE",
  "DRIFT",
  "EDGE",
  "FLUX",
  "FORGE",
  "GATE",
  "GUARD",
  "LINK",
  "NODE",
  "PRIME",
  "RELAY",
  "SENTRY",
  "SHIELD",
  "SIGNAL",
  "SPARK",
  "SURGE",
  "VALVE",
  "VIPER",
] as const;

function buildHighEntropyCallsign(): string {
  const prefix = CALLSIGN_PREFIXES[crypto.randomInt(CALLSIGN_PREFIXES.length)];
  const root = CALLSIGN_ROOTS[crypto.randomInt(CALLSIGN_ROOTS.length)];
  const suffix = crypto.randomBytes(3).toString("hex").slice(0, 4).toUpperCase();
  // Ensure total length <= 20 chars to satisfy RegisterInput max(20)
  const base = `${prefix}_${root}`;
  const trimmedBase = base.length > 15 ? base.slice(0, 15).replace(/_$/, "") : base;
  return `${trimmedBase}_${suffix}`;
}

export const generateUniqueCallsign = createServerFn({ method: "POST" })
  .validator(
    z
      .object({
        exclude: z.array(z.string()).max(100).optional(),
      })
      .optional(),
  )
  .handler(async ({ data }) => {
    const clientIp = getClientIp();
    const rl = checkRateLimit(`callsign_gen:${clientIp}`, { limit: 30, windowMs: 60_000 });
    if (!rl.allowed) {
      throw new Error("Callsign generation rate limit exceeded. Please wait a moment.");
    }

    const excluded = new Set((data?.exclude ?? []).map((c) => c.trim().toUpperCase()));

    for (let attempt = 0; attempt < 20; attempt++) {
      const candidate = buildHighEntropyCallsign();
      if (excluded.has(candidate)) continue;

      const existing = await db.query.operators.findFirst({
        where: eq(operators.callsign, candidate),
        columns: { id: true },
      });
      if (!existing) {
        return { callsign: candidate };
      }
    }

    // Guaranteed collision-resistant fallback (2^48 space)
    for (let attempt = 0; attempt < 10; attempt++) {
      const fallback = `OP_${crypto.randomBytes(6).toString("hex").toUpperCase()}`;
      if (excluded.has(fallback)) continue;
      const existing = await db.query.operators.findFirst({
        where: eq(operators.callsign, fallback),
        columns: { id: true },
      });
      if (!existing) {
        return { callsign: fallback };
      }
    }

    return { callsign: `OP_${Date.now().toString(36).toUpperCase()}` };
  });

const RegisterInput = z.object({
  callsign: z
    .string()
    .min(3, "Callsign must be at least 3 characters")
    .max(20, "Callsign must be at most 20 characters")
    .regex(
      /^[a-zA-Z0-9_-]+$/,
      "Callsign can only contain letters, numbers, dashes, and underscores",
    ),
  fullName: z
    .string()
    .trim()
    .max(80, "Operator full name must be at most 80 characters")
    .optional()
    .default(""),
  organization: z
    .string()
    .trim()
    .max(100, "Organization must be at most 100 characters")
    .optional()
    .default(""),
  operatorTrack: z.enum(["blue-team", "red-team", "ot-researcher"]).optional().default("blue-team"),
  acceptedTerms: z.boolean().optional().default(true),
  email: z.string().email("Invalid email format"),
  badgeId: z.string().optional(),
  clearance: z.string().optional(),
  password: z
    .string()
    .min(12, "Password sequence key must be at least 12 characters")
    .regex(/[A-Z]/, "Password must include at least one uppercase letter")
    .regex(/[a-z]/, "Password must include at least one lowercase letter")
    .regex(/[0-9]/, "Password must include at least one digit")
    .regex(/[^A-Za-z0-9]/, "Password must include at least one special character"),
});

export const registerOperator = createServerFn({ method: "POST" })
  .validator(RegisterInput)
  .handler(async ({ data }) => {
    await cleanExpiredSessions();
    const clientIp = getClientIp();
    const rl = checkRateLimit(`auth_register:${clientIp}`, LIMITS.auth_register);
    if (!rl.allowed) {
      throw new Error(
        `Rate limit exceeded for registration. Try again after ${new Date(rl.resetAt).toLocaleTimeString()}`,
      );
    }

    const uppercaseCallsign = data.callsign.toUpperCase();
    const existingCallsign = await db.query.operators.findFirst({
      where: eq(operators.callsign, uppercaseCallsign),
    });

    const normalizedEmail = data.email.toLowerCase();
    const existingEmail = await db.query.operators.findFirst({
      where: eq(operators.email, normalizedEmail),
    });

    if (existingCallsign || existingEmail) {
      throw new Error(
        "Registration failed. An account with these credentials cannot be registered. Please verify your credentials or log in.",
      );
    }

    let badgeId = data.badgeId
      ? data.badgeId.toUpperCase()
      : `OP-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

    // Ensure badgeId uniqueness even on random collision
    for (let i = 0; i < 5; i++) {
      const existingBadge = await db.query.operators.findFirst({
        where: eq(operators.badgeId, badgeId),
        columns: { id: true },
      });
      if (!existingBadge) break;
      badgeId = `OP-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    }

    // Server-authoritative clearance assignment: prevent client-side privilege escalation
    // All new registrants start at standard operator tier: "RESTRICTED · OPERATOR LEVEL"
    const clearance = "RESTRICTED · OPERATOR LEVEL";
    const passwordHash = await hashPassword(data.password);
    const newId = crypto.randomUUID();
    const nowIso = new Date().toISOString();

    try {
      await db.insert(operators).values({
        id: newId,
        callsign: uppercaseCallsign,
        fullName: data.fullName,
        organization: data.organization || null,
        email: normalizedEmail,
        badgeId,
        clearance,
        passwordHash,
        role: "operator",
        operatorTrack: data.operatorTrack,
        emailConfirmed: true,
        acceptedTermsAt: nowIso,
        createdAt: nowIso,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.includes("UNIQUE") || msg.includes("SQLITE_CONSTRAINT")) {
        throw new Error(
          "An operator with this callsign or email already exists. Generate a new callsign or sign in.",
        );
      }
      throw err;
    }

    // Create session and set cookie automatically for auto-login
    const token = await createSession(newId);
    setSessionCookie(token);

    // Audit log successful registration
    try {
      await db.insert(auditLogs).values({
        id: crypto.randomUUID(),
        trainingRunId: null,
        operatorId: newId,
        timestamp: nowIso,
        eventType: "register",
        severity: "info",
        details: JSON.stringify({
          callsign: uppercaseCallsign,
          email: normalizedEmail,
          operatorTrack: data.operatorTrack,
          role: "operator",
        }),
      });
    } catch {
      // Audit log error non-fatal
    }

    return {
      success: true,
      operator: {
        id: newId,
        callsign: uppercaseCallsign,
        fullName: data.fullName,
        organization: data.organization || null,
        email: normalizedEmail,
        badgeId,
        clearance,
        role: "operator",
        operatorTrack: data.operatorTrack,
        loggedIn: true,
      },
    };
  });

const LoginInput = z.object({
  email: z.string().min(1, "Email or callsign is required"),
  password: z.string().min(1, "Password is required"),
});

export const loginOperator = createServerFn({ method: "POST" })
  .validator(LoginInput)
  .handler(async ({ data }) => {
    await cleanExpiredSessions();
    const rl = checkRateLimit(`auth_login:${data.email.toLowerCase()}`, LIMITS.auth_login);
    if (!rl.allowed) {
      throw new Error(`Too many failed login attempts. Account temporarily locked.`);
    }

    const searchIdent = data.email.trim().toLowerCase();
    let operator = await db.query.operators.findFirst({
      where: eq(operators.email, searchIdent),
    });

    if (!operator) {
      operator = await db.query.operators.findFirst({
        where: eq(operators.callsign, searchIdent.toUpperCase()),
      });
    }

    if (!operator) {
      throw new Error(
        "Invalid email/callsign or password. Please check your credentials and try again.",
      );
    }

    const valid = await verifyPassword(data.password, operator.passwordHash);
    if (!valid) {
      // Audit log failed login
      try {
        await db.insert(auditLogs).values({
          id: crypto.randomUUID(),
          trainingRunId: null,
          operatorId: operator.id,
          timestamp: new Date().toISOString(),
          eventType: "auth_failed",
          severity: "warn",
          details: JSON.stringify({ callsign: operator.callsign, reason: "invalid_password" }),
        });
      } catch (err) {
        // Audit log error non-fatal
      }
      throw new Error(
        "Invalid email/callsign or password. Please check your credentials and try again.",
      );
    }

    // Check email confirmation status (checked AFTER password verification to prevent enumeration)
    if (operator.emailConfirmed === false) {
      try {
        await db.insert(auditLogs).values({
          id: crypto.randomUUID(),
          trainingRunId: null,
          operatorId: operator.id,
          timestamp: new Date().toISOString(),
          eventType: "auth_unconfirmed",
          severity: "warn",
          details: JSON.stringify({ callsign: operator.callsign, reason: "unconfirmed_email" }),
        });
      } catch (err) {
        // Audit log non-fatal
      }
      throw new Error(
        "Email address has not been confirmed. Please verify your email before logging in or contact administrator.",
      );
    }

    // Create session token and set cookie
    const token = await createSession(operator.id);
    setSessionCookie(token);

    // Audit log successful login
    try {
      await db.insert(auditLogs).values({
        id: crypto.randomUUID(),
        trainingRunId: null,
        operatorId: operator.id,
        timestamp: new Date().toISOString(),
        eventType: "login",
        severity: "info",
        details: JSON.stringify({ callsign: operator.callsign, role: operator.role }),
      });
    } catch (err) {
      // Audit log error non-fatal
    }

    return {
      operator: {
        id: operator.id,
        callsign: operator.callsign,
        email: operator.email || undefined,
        badgeId: operator.badgeId || "OP-0000",
        clearance: operator.clearance || "TS/SCI · RED LEVEL",
        role: operator.role,
        loggedIn: true,
      },
    };
  });

export const getOperatorSession = createServerFn({ method: "GET" }).handler(async () => {
  const token = getSessionCookie();
  const operator = await getSessionOperator(token);

  if (!operator) {
    if (token) {
      deleteSessionCookie();
      return {
        id: undefined,
        callsign: "GUEST OPERATOR",
        badgeId: "OP-0000",
        clearance: "UNCLASSIFIED",
        role: "guest",
        loggedIn: false,
        sessionExpired: true,
        reason: "Your security session has expired due to inactivity. Please sign in again.",
      };
    }
    return {
      id: undefined,
      callsign: "GUEST OPERATOR",
      badgeId: "OP-0000",
      clearance: "UNCLASSIFIED",
      role: "guest",
      loggedIn: false,
      sessionExpired: false,
    };
  }

  return {
    id: operator.id,
    callsign: operator.callsign,
    fullName: operator.fullName,
    organization: operator.organization,
    badgeId: operator.badgeId || "OP-0000",
    clearance: operator.clearance || "TS/SCI · RED LEVEL",
    role: operator.role,
    operatorTrack: operator.operatorTrack || "blue-team",
    loggedIn: true,
    preferences: safeJsonParse<any>(operator.preferencesJson, undefined),
    sessionExpired: false,
  };
});

const PreferencesInput = z.object({
  theme: z.enum(["neon", "amber", "monochrome"]).optional(),
  radarSound: z.boolean().optional(),
  hapticFeedback: z.boolean().optional(),
  defaultSector: z
    .enum(["power", "water", "oil-gas", "manufacturing", "port", "smart-building", "smart-city"])
    .optional(),
  siemAutoExport: z.boolean().optional(),
});

export const updateOperatorPreferences = createServerFn({ method: "POST" })
  .validator(PreferencesInput)
  .handler(async ({ data }) => {
    const token = getSessionCookie();
    const operator = await getSessionOperator(token);
    if (!operator) {
      return { success: false, reason: "unauthorized" };
    }

    const currentPrefs = safeJsonParse<Record<string, any>>(operator.preferencesJson, {});
    const sanitizedPrefs = { ...currentPrefs, ...data };

    await db
      .update(operators)
      .set({ preferencesJson: JSON.stringify(sanitizedPrefs) })
      .where(eq(operators.id, operator.id));

    return { success: true, preferences: sanitizedPrefs };
  });

export const getCurrentOperator = getOperatorSession;

export const logoutOperator = createServerFn({ method: "POST" }).handler(async () => {
  const token = getSessionCookie();
  if (token) {
    await deleteSession(token);
  }
  deleteSessionCookie();
  return { ok: true, success: true };
});

export const deleteOperatorAccount = createServerFn({ method: "POST" }).handler(async () => {
  const token = getSessionCookie();
  const operator = await getSessionOperator(token);

  if (!operator) {
    deleteSessionCookie();
    throw new Error("Unauthorized.");
  }

  // Delete operator (cascades session delete)
  await db.delete(operators).where(eq(operators.id, operator.id));
  deleteSessionCookie();
  return { success: true };
});

export const exportOperatorData = createServerFn({ method: "GET" }).handler(async () => {
  const token = getSessionCookie();
  const operator = await getSessionOperator(token);

  if (!operator) {
    throw new Error("Unauthorized");
  }

  const runs = await db.query.trainingRuns.findMany({
    where: eq(trainingRuns.operatorId, operator.id),
  });

  return {
    operator: {
      callsign: operator.callsign,
      email: operator.email,
      badgeId: operator.badgeId,
      clearance: operator.clearance,
      role: operator.role,
      createdAt: operator.createdAt,
    },
    trainingRuns: runs,
    exportTimestamp: new Date().toISOString(),
    complianceNotice:
      "Exported in accordance with GDPR Article 20, DPDP Section 12, CCPA/CPRA, and PIPEDA.",
  };
});
