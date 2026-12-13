import { createFileRoute, Link } from "@tanstack/react-router";
import { Download, LifeBuoy, Mail, Phone } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { downloadIntakeTemplate } from "@/components/BulkIntakeImport";
import { useAcademicYear } from "@/lib/academicYear";
import { pageSeo } from "@/lib/seo";

export const Route = createFileRoute("/help")({
  head: () =>
    pageSeo({
      title: "Help & FAQ | Academic Ledger Portal (ALP)",
      description: "How to log in, reset a forgotten password, enter intake data, bulk upload Excel and upload payment challans on the JNTU-GV Academic Ledger Portal.",
      path: "/help",
    }),
  component: HelpPage,
});

const SUPPORT_EMAIL = "admin@jntugv.edu.in";

const FAQ: { q: string; a: React.ReactNode }[] = [
  {
    q: "How do I open the portal?",
    a: <>Open the portal address in Chrome, Edge or Firefox on a computer. Click <b>Portal Login</b> at the top-right of the home page.</>,
  },
  {
    q: "What is my User ID and password?",
    a: <>Your User ID is your <b>college code</b> exactly as issued by the University (for example <code>JNTUV-021</code>). The initial password is shared by the University Directorate. On your first sign-in you must set a new password of at least 8 characters, and you cannot use the default one again.</>,
  },
  {
    q: "I forgot my password / OTP. What do I do?",
    a: <>The portal does not use OTPs; sign-in is by User ID and password only. If you forgot your password, click <b>Forgot password?</b> on the login page, enter your college code and registered email, and submit. The University Directorate is notified and will issue a temporary password, which you must change at your next sign-in. For urgent help email <a className="text-blue-700 underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</>,
  },
  {
    q: "My account says it is locked.",
    a: <>After 5 wrong password attempts the account is locked for 15 minutes. Wait and try again, or ask the University Directorate to unlock it.</>,
  },
  {
    q: "How do I change my password?",
    a: <>After signing in, click the <b>Password</b> button in the top bar, enter your current password and the new one twice, and save.</>,
  },
  {
    q: "How do I enter intake and admitted student numbers?",
    a: <>Sign in, click <b>My College</b>, choose the Academic Year (AY) from the top bar, then click <b>Edit</b>. Fill in intake and joined numbers for each branch, click <b>Save</b>, add a short note describing the change and click <b>Confirm Save</b>. Each academic year is saved separately.</>,
  },
  {
    q: "How do I bulk upload intake data from Excel?",
    a: <>On your college page click <b>Bulk import intake</b>, then <b>Template</b> to download the sample file (or use the button below). Keep the column headings as they are: <code>academic_year, level, course, intake, joined</code>. Level is <code>UG</code> or <code>PG</code>, and course names must match the branch names shown on your college page. Upload the file, check the preview for errors highlighted in red, then import.</>,
  },
  {
    q: "Who enters the fee amounts? How do I pay?",
    a: <>Fee demand, collection and dues are maintained by the University and shown on your college page. After paying at the bank, click <b>Upload Challan</b>, enter the amount, date, transaction/UTR reference and bank, attach the stamped challan or counterfoil (PDF, JPG or PNG, up to 5 MB) and submit. The University verifies it against the bank statement and then credits it to your ledger. You will get a notification when it is verified or rejected.</>,
  },
  {
    q: "How do I download my fee demand statement?",
    a: <>On your college page use <b>Demand Notice</b> or <b>Export PDF</b> to download the statement for the selected academic year.</>,
  },
  {
    q: "I see the wrong year's numbers or current intake in an older academic year.",
    a: <>First select the correct year using the <b>AY</b> dropdown in the top bar. If an older academic year (e.g. 2021-22) shows your current intake by default, click <b>Edit</b> under Academic Progression, update the intake numbers for each branch to match your approved AICTE order for that year, and click <b>Save</b>. Each academic year stores its own approved intake separately.</>,
  },
  {
    q: "Why does the portal calculate fees per student when PG Affiliation is section-wise?",
    a: <>Under JNTU-GV regulations, <b>Affiliation Fees for PG programs (M.Tech, MBA, MCA) are assessed on a per-course / per-section basis</b> (e.g. per specialization or per 60-seat section), NOT per student. In contrast, <b>University Common Services (UCS) fees</b> are statutory fees calculated on a per-student enrolled basis. The interactive calculator estimates per-student UCS fees, while your certified section-wise Affiliation fees appear in the <b>Fees on Record</b> ledger table.</>,
  },
];

function HelpPage() {
  const [year] = useAcademicYear();
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 space-y-6">
        <div>
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-blue-600">
            <LifeBuoy className="h-3.5 w-3.5" /> Help Centre
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Frequently Asked Questions</h1>
          <p className="mt-1 text-sm text-slate-500">Quick answers for college users of the Academic Ledger Portal.</p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => downloadIntakeTemplate(year)}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Download className="h-4 w-4" /> Download bulk upload template
          </button>
          <Link to="/login" className="inline-flex items-center rounded-lg border border-blue-200 bg-white px-4 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-50">
            Go to Login
          </Link>
        </div>

        <Accordion type="single" collapsible className="rounded-2xl border border-blue-100 bg-white px-5">
          {FAQ.map((f, i) => (
            <AccordionItem key={i} value={`q${i}`} className={i === FAQ.length - 1 ? "border-b-0" : ""}>
              <AccordionTrigger className="font-semibold">{f.q}</AccordionTrigger>
              <AccordionContent className="text-sm leading-relaxed text-slate-700">{f.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>

        <p className="flex items-center gap-2 text-sm text-slate-600">
          <Mail className="h-4 w-4 text-blue-600" /> Still stuck? Email{" "}
          <a className="font-semibold text-blue-700 underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
        </p>
        <p className="flex items-center gap-2 text-sm text-slate-600">
          <Phone className="h-4 w-4 text-blue-600" /> If you face any problems, contact{" "}
          <a className="font-semibold text-blue-700 underline" href="tel:+919392995909">9392995909</a>
        </p>
      </main>
    </div>
  );
}
