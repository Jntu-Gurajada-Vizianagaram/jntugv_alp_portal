import { createServerFn } from "@tanstack/react-start";
import { sql } from "./db";
import { requireAuth, assertCanModifyCollege } from "./authSession.server";

export type PaymentStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface PaymentSubmission {
  id: number;
  collegeCode: string;
  collegeName?: string;
  district?: string;
  academicYear: string;
  feeCategory: string;
  feeSno?: number | null;
  amountPaid: number;
  paymentRef: string;
  bankName: string;
  paymentDate: string;
  receiptFilename?: string | null;
  receiptDataUrl?: string | null;
  notes?: string | null;
  status: PaymentStatus;
  rejectionReason?: string | null;
  verifiedBy?: string | null;
  verifiedAt?: string | null;
  createdAt: string;
}

export const submitPaymentProofServer = createServerFn({ method: "POST" })
  .validator((d: {
    collegeCode: string;
    academicYear: string;
    feeCategory: string;
    feeSno?: number | null;
    amountPaid: number;
    paymentRef: string;
    bankName: string;
    paymentDate: string;
    receiptFilename?: string | null;
    receiptDataUrl?: string | null;
    notes?: string | null;
  }) => d)
  .handler(async ({ data }) => {
    const user = requireAuth(["SUPER_ADMIN", "COLLEGE_ADMIN"]);
    assertCanModifyCollege(user, data.collegeCode);

    if (!data.paymentRef?.trim()) {
      throw new Error("Payment reference / UTR number is required.");
    }
    if (!data.bankName?.trim()) {
      throw new Error("Bank name is required.");
    }
    if (!data.amountPaid || Number(data.amountPaid) <= 0) {
      throw new Error("A valid payment amount is required.");
    }
    if (!data.paymentDate) {
      throw new Error("Payment date is required.");
    }

    const feeSnoParam = data.feeSno ?? null;
    const receiptFilenameParam = data.receiptFilename ?? null;
    const receiptDataUrlParam = data.receiptDataUrl ?? null;
    const notesParam = data.notes ?? null;

    const [inserted] = await sql`
      INSERT INTO payment_submissions (
        college_code, academic_year, fee_category, fee_sno, amount_paid,
        payment_ref, bank_name, payment_date, receipt_filename, receipt_data_url,
        notes, status
      )
      VALUES (
        ${data.collegeCode}, ${data.academicYear}, ${data.feeCategory}, ${feeSnoParam}, ${data.amountPaid},
        ${data.paymentRef.trim()}, ${data.bankName.trim()}, ${data.paymentDate}, ${receiptFilenameParam}, ${receiptDataUrlParam},
        ${notesParam}, 'PENDING'
      )
      RETURNING id, created_at
    `;

    // Notify Super Admin (University Accounts) of incoming payment proof
    try {
      await sql`
        INSERT INTO notifications (college_code, title, message, category, link, is_read)
        VALUES (
          NULL,
          ${`New Payment Proof: ${data.collegeCode} (₹${Number(data.amountPaid).toLocaleString("en-IN")})`},
          ${`College ${data.collegeCode} submitted bank challan proof for AY ${data.academicYear} (Ref: ${data.paymentRef}, Bank: ${data.bankName}). Verification pending.`},
          'PAYMENT',
          ${`/college/${data.collegeCode}`},
          FALSE
        )
      `;
    } catch {}

    // Audit log entry
    try {
      await sql`
        INSERT INTO audit_logs (college_code, academic_year, user_id, commit_message, changes_payload)
        VALUES (
          ${data.collegeCode}, 
          ${data.academicYear}, 
          ${user.id}, 
          ${`Submitted payment proof of ₹${Number(data.amountPaid).toLocaleString("en-IN")} (Ref: ${data.paymentRef})`}, 
          ${JSON.stringify({
            submissionId: inserted.id,
            amount: data.amountPaid,
            ref: data.paymentRef,
            bank: data.bankName,
            date: data.paymentDate,
            filename: data.receiptFilename,
          })}
        )
      `;
    } catch {}

    return { success: true, submissionId: inserted.id };
  });

export const getPaymentSubmissionsServer = createServerFn({ method: "GET" })
  .validator((d?: { collegeCode?: string; academicYear?: string; status?: string }) => d)
  .handler(async ({ data }) => {
    const user = requireAuth(["SUPER_ADMIN", "COLLEGE_ADMIN"]);

    // If college admin, always lock to their collegeCode
    const effectiveCode = user.role === "SUPER_ADMIN" ? (data?.collegeCode || null) : user.collegeCode;
    const effectiveYear = data?.academicYear || null;
    const effectiveStatus = data?.status || null;

    let rows;
    if (effectiveCode && effectiveYear && effectiveStatus) {
      rows = await sql`
        SELECT p.*, c.name as college_name, c.district
        FROM payment_submissions p
        LEFT JOIN colleges c ON p.college_code = c.code
        WHERE p.college_code = ${effectiveCode} AND p.academic_year = ${effectiveYear} AND p.status = ${effectiveStatus}
        ORDER BY p.created_at DESC
      `;
    } else if (effectiveCode && effectiveYear) {
      rows = await sql`
        SELECT p.*, c.name as college_name, c.district
        FROM payment_submissions p
        LEFT JOIN colleges c ON p.college_code = c.code
        WHERE p.college_code = ${effectiveCode} AND p.academic_year = ${effectiveYear}
        ORDER BY p.created_at DESC
      `;
    } else if (effectiveCode) {
      rows = await sql`
        SELECT p.*, c.name as college_name, c.district
        FROM payment_submissions p
        LEFT JOIN colleges c ON p.college_code = c.code
        WHERE p.college_code = ${effectiveCode}
        ORDER BY p.created_at DESC
      `;
    } else if (effectiveStatus) {
      rows = await sql`
        SELECT p.*, c.name as college_name, c.district
        FROM payment_submissions p
        LEFT JOIN colleges c ON p.college_code = c.code
        WHERE p.status = ${effectiveStatus}
        ORDER BY p.created_at DESC
      `;
    } else {
      rows = await sql`
        SELECT p.*, c.name as college_name, c.district
        FROM payment_submissions p
        LEFT JOIN colleges c ON p.college_code = c.code
        ORDER BY p.created_at DESC
        LIMIT 100
      `;
    }

    return rows.map((r) => {
      let paymentDateStr = "";
      if (r.payment_date) {
        if (r.payment_date instanceof Date) {
          paymentDateStr = r.payment_date.toISOString().split("T")[0];
        } else {
          paymentDateStr = String(r.payment_date).split("T")[0];
        }
      }

      let verifiedAtStr: string | null = null;
      if (r.verified_at) {
        verifiedAtStr = r.verified_at instanceof Date ? r.verified_at.toISOString() : String(r.verified_at);
      }

      let createdAtStr = "";
      if (r.created_at) {
        createdAtStr = r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at);
      } else {
        createdAtStr = new Date().toISOString();
      }

      return {
        id: r.id,
        collegeCode: r.college_code,
        collegeName: r.college_name || r.college_code,
        district: r.district || "",
        academicYear: r.academic_year,
        feeCategory: r.fee_category,
        feeSno: r.fee_sno,
        amountPaid: Number(r.amount_paid),
        paymentRef: r.payment_ref,
        bankName: r.bank_name,
        paymentDate: paymentDateStr,
        receiptFilename: r.receipt_filename,
        receiptDataUrl: r.receipt_data_url,
        notes: r.notes,
        status: r.status as PaymentStatus,
        rejectionReason: r.rejection_reason,
        verifiedBy: r.verified_by,
        verifiedAt: verifiedAtStr,
        createdAt: createdAtStr,
      };
    }) as PaymentSubmission[];
  });

export const verifyPaymentSubmissionServer = createServerFn({ method: "POST" })
  .validator((d: {
    submissionId: number;
    status: "APPROVED" | "REJECTED";
    rejectionReason?: string;
    autoApplyToLedger?: boolean;
  }) => d)
  .handler(async ({ data: { submissionId, status, rejectionReason, autoApplyToLedger = true } }) => {
    const user = requireAuth(["SUPER_ADMIN"]);

    const [sub] = await sql`SELECT * FROM payment_submissions WHERE id = ${submissionId}`;
    if (!sub) {
      throw new Error("Payment submission record not found.");
    }

    const rejectionReasonParam = rejectionReason?.trim() || null;

    await sql`
      UPDATE payment_submissions
      SET 
        status = ${status},
        rejection_reason = ${rejectionReasonParam},
        verified_by = ${user.id},
        verified_at = CURRENT_TIMESTAMP
      WHERE id = ${submissionId}
    `;

    if (status === "APPROVED") {
      // If autoApplyToLedger is enabled, automatically update the fees ledger table
      if (autoApplyToLedger) {
        const yearFees = await sql`
          SELECT * FROM fees 
          WHERE college_code = ${sub.college_code} 
            AND (academic_year = ${sub.academic_year} OR (academic_year IS NULL AND ${sub.academic_year} = '2025-26'))
          ORDER BY total_due DESC
        `;

        let targetFee = null;
        if (sub.fee_sno) {
          targetFee = yearFees.find((f: any) => f.sno === sub.fee_sno);
        }
        if (!targetFee && sub.fee_category) {
          targetFee = yearFees.find((f: any) => f.category === sub.fee_category && Number(f.total_due) > 0);
        }
        if (!targetFee && yearFees.length > 0) {
          targetFee = yearFees[0];
        }

        if (targetFee) {
          const oldCollection = Number(targetFee.total_collection) || 0;
          const oldDemand = Number(targetFee.total_demand) || 0;
          const newCollection = oldCollection + Number(sub.amount_paid);
          const newDue = Math.max(0, oldDemand - newCollection);

          await sql`
            UPDATE fees
            SET 
              total_collection = ${newCollection},
              total_due = ${newDue},
              date_of_credit = ${sub.payment_date},
              payment_ref = ${sub.payment_ref}
            WHERE id = ${targetFee.id}
          `;
        }
      }

      // Notify the college of approval
      try {
        await sql`
          INSERT INTO notifications (college_code, title, message, category, link, is_read)
          VALUES (
            ${sub.college_code},
            ${`Payment Approved: ₹${Number(sub.amount_paid).toLocaleString("en-IN")}`},
            ${`Your bank payment (Ref: ${sub.payment_ref}, Bank: ${sub.bank_name}) for AY ${sub.academic_year} has been approved and reconciled in the university ledger.`},
            'PAYMENT',
            ${`/college/${sub.college_code}`},
            FALSE
          )
        `;
      } catch {}

      // Audit trail
      try {
        await sql`
          INSERT INTO audit_logs (college_code, academic_year, user_id, commit_message, changes_payload)
          VALUES (
            ${sub.college_code},
            ${sub.academic_year},
            ${user.id},
            ${`Approved payment submission #${submissionId} of ₹${Number(sub.amount_paid).toLocaleString("en-IN")} (Ref: ${sub.payment_ref})`},
            ${JSON.stringify({ submissionId, status: "APPROVED", amount: sub.amount_paid, ref: sub.payment_ref })}
          )
        `;
      } catch {}

    } else {
      // Notify the college of rejection
      try {
        await sql`
          INSERT INTO notifications (college_code, title, message, category, link, is_read)
          VALUES (
            ${sub.college_code},
            ${`Payment Proof Rejected (Ref: ${sub.payment_ref})`},
            ${`Your payment submission of ₹${Number(sub.amount_paid).toLocaleString("en-IN")} was rejected by Accounts section. Reason: ${rejectionReason || "Verification failed"}. Please inspect and re-submit valid counterfoil.`},
            'ALERT',
            ${`/college/${sub.college_code}`},
            FALSE
          )
        `;
      } catch {}

      // Audit trail
      try {
        await sql`
          INSERT INTO audit_logs (college_code, academic_year, user_id, commit_message, changes_payload)
          VALUES (
            ${sub.college_code},
            ${sub.academic_year},
            ${user.id},
            ${`Rejected payment submission #${submissionId} (Ref: ${sub.payment_ref}). Reason: ${rejectionReason || "Unverified"}`},
            ${JSON.stringify({ submissionId, status: "REJECTED", reason: rejectionReason })}
          )
        `;
      } catch {}
    }

    return { success: true };
  });
