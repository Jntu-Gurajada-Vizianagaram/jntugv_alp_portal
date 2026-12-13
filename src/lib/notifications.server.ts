import { createServerFn } from "@tanstack/react-start";
import { sql } from "./db";
import { getAuthenticatedUser, requireAuth } from "./authSession.server";

export type NotificationCategory = "FEE_DEMAND" | "PAYMENT" | "CIRCULAR" | "ALERT";

export interface NotificationItem {
  id: number;
  collegeCode: string | null;
  title: string;
  message: string;
  category: NotificationCategory;
  link?: string | null;
  isRead: boolean;
  createdAt: string;
}

export const getNotificationsServer = createServerFn({ method: "GET" }).handler(async () => {
  const user = getAuthenticatedUser();

  let rows;
  if (!user) {
    // Unauthenticated public visitors only see university general circulars
    rows = await sql`
      SELECT id, college_code, title, message, category, link, is_read, created_at
      FROM notifications
      WHERE college_code IS NULL
      ORDER BY created_at DESC
      LIMIT 15
    `;
  } else if (user.role === "SUPER_ADMIN") {
    // Super admin sees all notifications across colleges and broadcasts
    rows = await sql`
      SELECT id, college_code, title, message, category, link, is_read, created_at
      FROM notifications
      ORDER BY created_at DESC
      LIMIT 40
    `;
  } else {
    // College Admin sees notifications specific to their college OR university broadcasts
    const collegeCodeParam = user.collegeCode ?? null;
    rows = await sql`
      SELECT id, college_code, title, message, category, link, is_read, created_at
      FROM notifications
      WHERE college_code = ${collegeCodeParam} OR college_code IS NULL
      ORDER BY created_at DESC
      LIMIT 30
    `;
  }

  return rows.map((r) => ({
    id: r.id,
    collegeCode: r.college_code,
    title: r.title,
    message: r.message,
    category: r.category as NotificationCategory,
    link: r.link,
    isRead: Boolean(r.is_read),
    createdAt: r.created_at ? (r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at)) : new Date().toISOString(),
  })) as NotificationItem[];
});

export const markNotificationAsReadServer = createServerFn({ method: "POST" })
  .validator((d: { id: number }) => d)
  .handler(async ({ data: { id } }) => {
    const user = requireAuth();
    if (user.role === "SUPER_ADMIN") {
      await sql`UPDATE notifications SET is_read = TRUE WHERE id = ${id}`;
    } else {
      await sql`
        UPDATE notifications SET is_read = TRUE
        WHERE id = ${id} AND (college_code = ${user.collegeCode ?? null} OR college_code IS NULL)
      `;
    }
    return { success: true };
  });

export const markAllNotificationsAsReadServer = createServerFn({ method: "POST" }).handler(async () => {
  const user = getAuthenticatedUser();
  if (!user) {
    await sql`UPDATE notifications SET is_read = TRUE WHERE college_code IS NULL`;
    return { success: true };
  }

  if (user.role === "SUPER_ADMIN") {
    await sql`UPDATE notifications SET is_read = TRUE`;
  } else {
    const collegeCodeParam = user.collegeCode ?? null;
    await sql`
      UPDATE notifications 
      SET is_read = TRUE 
      WHERE college_code = ${collegeCodeParam} OR college_code IS NULL
    `;
  }
  return { success: true };
});

export const createNotificationServer = createServerFn({ method: "POST" })
  .validator((d: {
    collegeCode?: string | null;
    title: string;
    message: string;
    category?: NotificationCategory;
    link?: string;
  }) => d)
  .handler(async ({ data: { collegeCode, title, message, category = "FEE_DEMAND", link } }) => {
    // Only authenticated users (superadmin or college admin) can emit notifications
    const user = requireAuth();

    // If college admin, they can only notify their own college or report to superadmin
    const targetCollege = (user.role === "SUPER_ADMIN" ? collegeCode : user.collegeCode) ?? null;

    const [created] = await sql`
      INSERT INTO notifications (college_code, title, message, category, link, is_read)
      VALUES (${targetCollege}, ${title.trim()}, ${message.trim()}, ${category}, ${link || null}, FALSE)
      RETURNING id, college_code, title, message, category, link, is_read, created_at
    `;

    return {
      success: true,
      notification: {
        id: created.id,
        collegeCode: created.college_code,
        title: created.title,
        message: created.message,
        category: created.category as NotificationCategory,
        link: created.link,
        isRead: Boolean(created.is_read),
        createdAt: created.created_at,
      },
    };
  });
