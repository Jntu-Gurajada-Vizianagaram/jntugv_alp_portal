import bcrypt from "bcryptjs";
import { createServerFn } from "@tanstack/react-start";
import { sql } from "./db";
import {
  type Role,
  type SessionUser,
  getAuthenticatedUser,
  setAuthCookie,
  clearAuthCookie,
  requireAuth,
} from "./authSession.server";

export type { Role, SessionUser };

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;
const MIN_PASSWORD_LENGTH = 8;

// ─── Server Functions for Authentication ──────────────────────────────────────

export const loginServer = createServerFn({ method: "POST" })
  .validator((d: { username: string; password: string }) => d)
  .handler(async ({ data: { username, password } }) => {
    const cleanUser = username.trim();
    if (!cleanUser || !password) {
      throw new Error("Username and password are required.");
    }

    const [dbUser] = await sql`
      SELECT u.id, u.username, u.password_hash, u.role, u.college_code, u.contact_email,
             u.must_change_password, u.failed_attempts, u.locked_until,
             c.name as college_name, c.email as college_email
      FROM users u
      LEFT JOIN colleges c ON u.college_code = c.code
      WHERE LOWER(u.username) = LOWER(${cleanUser})
    `;

    if (!dbUser) {
      throw new Error("Invalid User ID or Password.");
    }

    // Lockout is stored per account in the DB so it holds across serverless instances.
    if (dbUser.locked_until && new Date(dbUser.locked_until).getTime() > Date.now()) {
      const mins = Math.ceil((new Date(dbUser.locked_until).getTime() - Date.now()) / 60000);
      throw new Error(`Too many failed sign-in attempts. Account locked — try again in ${mins} minute${mins === 1 ? "" : "s"}.`);
    }

    const isMatch = await bcrypt.compare(password, dbUser.password_hash);
    if (!isMatch) {
      // On the Nth failure: lock for LOCKOUT_MINUTES and reset the counter (SET reads pre-update values).
      await sql`
        UPDATE users SET
          failed_attempts = CASE WHEN failed_attempts + 1 >= ${MAX_FAILED_ATTEMPTS} THEN 0 ELSE failed_attempts + 1 END,
          locked_until = CASE WHEN failed_attempts + 1 >= ${MAX_FAILED_ATTEMPTS}
                              THEN NOW() + make_interval(mins => ${LOCKOUT_MINUTES}) ELSE locked_until END
        WHERE id = ${dbUser.id}
      `;
      throw new Error("Invalid User ID or Password.");
    }

    if (dbUser.failed_attempts > 0 || dbUser.locked_until) {
      await sql`UPDATE users SET failed_attempts = 0, locked_until = NULL WHERE id = ${dbUser.id}`;
    }

    const sessionUser: SessionUser = {
      id: dbUser.username,
      role: dbUser.role as Role,
      name: dbUser.role === "SUPER_ADMIN" ? "Super Admin" : (dbUser.college_name || `College ${dbUser.college_code}`),
      collegeCode: dbUser.college_code || undefined,
      email: dbUser.contact_email || dbUser.college_email || undefined,
      mustChangePassword: Boolean(dbUser.must_change_password),
    };

    setAuthCookie(sessionUser);
    return sessionUser;
  });

export const logoutServer = createServerFn({ method: "POST" }).handler(async () => {
  clearAuthCookie();
  return { success: true };
});

export const getCurrentUserServer = createServerFn({ method: "GET" }).handler(async () => {
  return getAuthenticatedUser();
});

export const changePasswordServer = createServerFn({ method: "POST" })
  .validator((d: { currentPassword: string; newPassword: string }) => d)
  .handler(async ({ data: { currentPassword, newPassword } }) => {
    const user = requireAuth(undefined, { allowPendingPasswordChange: true });

    if (!newPassword || newPassword.length < MIN_PASSWORD_LENGTH) {
      throw new Error(`New password must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
    }
    if (newPassword === currentPassword) {
      throw new Error("New password must be different from the current password.");
    }
    if (newPassword.toLowerCase() === `${user.id}123`.toLowerCase() || newPassword === "admin123") {
      throw new Error("Please choose a password other than the default one.");
    }

    const [dbUser] = await sql`
      SELECT id, password_hash FROM users WHERE LOWER(username) = LOWER(${user.id})
    `;

    if (!dbUser) {
      throw new Error("User record not found.");
    }

    const isMatch = await bcrypt.compare(currentPassword, dbUser.password_hash);
    if (!isMatch) {
      throw new Error("Current password entered is incorrect.");
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await sql`
      UPDATE users 
      SET password_hash = ${newHash}, must_change_password = FALSE, updated_at = CURRENT_TIMESTAMP
      WHERE id = ${dbUser.id}
    `;

    // Re-issue the session without the pending-change flag so the user is unblocked immediately.
    if (user.mustChangePassword) setAuthCookie({ ...user, mustChangePassword: false });

    return { success: true, message: "Password updated successfully." };
  });

export const forgotPasswordRequestServer = createServerFn({ method: "POST" })
  .validator((d: { username: string; email?: string }) => d)
  .handler(async ({ data: { username, email } }) => {
    const cleanUser = username.trim();
    const [dbUser] = await sql`
      SELECT u.id, u.username, u.role, u.college_code, u.contact_email,
             c.name as college_name, c.email as college_email
      FROM users u
      LEFT JOIN colleges c ON u.college_code = c.code
      WHERE LOWER(u.username) = LOWER(${cleanUser})
    `;

    if (!dbUser) {
      throw new Error("No institution or user found with that User ID.");
    }

    // Record an audit log for the password reset request so super admin can review and assist
    await sql`
      INSERT INTO audit_logs (college_code, academic_year, user_id, commit_message, changes_payload)
      VALUES (
        ${dbUser.college_code || "JNTUGV"}, 
        'SYSTEM', 
        ${cleanUser}, 
        ${'Password reset requested for user ' + cleanUser + (email ? ' (contact: ' + email + ')' : '')}, 
        ${JSON.stringify({ requestedAt: new Date().toISOString(), email: email || dbUser.contact_email || dbUser.college_email })}
      )
    `;

    return {
      success: true,
      message: `Password reset request registered for ${dbUser.college_name || cleanUser}. The University Directorate has been notified. For immediate reset, contact admin@jntugv.edu.in.`,
    };
  });

export const getCollegeAccountsListServer = createServerFn({ method: "GET" }).handler(async () => {
  requireAuth(["SUPER_ADMIN"]);
  const accounts = await sql`
    SELECT u.username, u.role, u.college_code, u.contact_email, u.updated_at, u.must_change_password,
           u.locked_until, c.name as college_name, c.district
    FROM users u
    LEFT JOIN colleges c ON u.college_code = c.code
    ORDER BY u.role DESC, u.username ASC
  `;
  return accounts.map((a) => ({
    username: a.username,
    role: a.role,
    collegeCode: a.college_code,
    collegeName: a.college_name || "Super Admin",
    district: a.district || "HQ",
    contactEmail: a.contact_email || "—",
    updatedAt: a.updated_at ? (a.updated_at instanceof Date ? a.updated_at.toISOString() : String(a.updated_at)) : null,
    mustChangePassword: Boolean(a.must_change_password),
    lockedUntil: a.locked_until && new Date(a.locked_until).getTime() > Date.now() ? new Date(a.locked_until).toISOString() : null,
  }));
});

// Unambiguous characters only (no 0/O, 1/l/I) so admins can read the password out over the phone.
const TEMP_PASSWORD_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
function generateTempPassword(length = 10): string {
  const out: string[] = [];
  const limit = 256 - (256 % TEMP_PASSWORD_ALPHABET.length); // rejection sampling avoids modulo bias
  while (out.length < length) {
    for (const b of globalThis.crypto.getRandomValues(new Uint8Array(length * 2))) {
      if (b < limit && out.length < length) out.push(TEMP_PASSWORD_ALPHABET[b % TEMP_PASSWORD_ALPHABET.length]);
    }
  }
  return out.join("");
}

/**
 * Super Admin sets a temporary password for any account (auto-generated, or one the admin types).
 * Passwords are stored only as bcrypt hashes, so the temporary one is returned exactly once, here.
 * The user must replace it with their own password at next sign-in.
 */
export const resetUserPasswordServer = createServerFn({ method: "POST" })
  .validator((d: { username: string; newPassword?: string }) => d)
  .handler(async ({ data: { username, newPassword } }) => {
    const admin = requireAuth(["SUPER_ADMIN"]);
    const custom = newPassword?.trim();
    if (custom !== undefined && custom !== "" && custom.length < MIN_PASSWORD_LENGTH) {
      throw new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
    }
    const tempPassword = custom || generateTempPassword();
    const hash = await bcrypt.hash(tempPassword, 10);

    const [updated] = await sql`
      UPDATE users
      SET password_hash = ${hash}, must_change_password = TRUE, failed_attempts = 0, locked_until = NULL,
          updated_at = CURRENT_TIMESTAMP
      WHERE LOWER(username) = LOWER(${username})
      RETURNING username, college_code
    `;
    if (!updated) throw new Error(`No account found for "${username}".`);

    await sql`
      INSERT INTO audit_logs (college_code, academic_year, user_id, commit_message, changes_payload)
      VALUES (${updated.college_code || "JNTUGV"}, 'SYSTEM', ${admin.id},
              ${`Password reset by Super Admin for account ${updated.username}`},
              ${JSON.stringify({ account: updated.username, resetAt: new Date().toISOString(), customPassword: Boolean(custom) })})
    `;

    return { username: updated.username as string, tempPassword };
  });

export const unlockUserServer = createServerFn({ method: "POST" })
  .validator((d: { username: string }) => d)
  .handler(async ({ data: { username } }) => {
    requireAuth(["SUPER_ADMIN"]);
    await sql`UPDATE users SET failed_attempts = 0, locked_until = NULL WHERE LOWER(username) = LOWER(${username})`;
    return { success: true };
  });
