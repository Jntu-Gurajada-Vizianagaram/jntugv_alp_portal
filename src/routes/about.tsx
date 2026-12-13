import { createFileRoute } from "@tanstack/react-router";
import { Code2, Github, GraduationCap, Linkedin, Users } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { pageSeo } from "@/lib/seo";

export const Route = createFileRoute("/about")({
  head: () =>
    pageSeo({
      title: "About the Team | Academic Ledger Portal (ALP)",
      description: "The developers and faculty mentor behind the JNTU-GV Academic Ledger Portal.",
      path: "/about",
    }),
  component: AboutPage,
});

type Gender = "female" | "male";

const DEVELOPERS: { name: string; gender: Gender; github?: string; linkedin?: string }[] = [
  { name: "Kundum Pravallika", gender: "female", github: "https://github.com/VALLI-0114" },
  { name: "Shaik Asma", gender: "female", github: "https://github.com/asma507" },
  {
    name: "Mankala Likhith Kumar",
    gender: "male",
    github: "https://github.com/EmptyEch0",
    linkedin: "https://www.linkedin.com/in/likhithmankala/",
  },
];

function Avatar({ gender }: { gender: Gender }) {
  const female = gender === "female";
  return (
    <svg viewBox="0 0 96 96" className="h-24 w-24" role="img" aria-label={female ? "Female avatar" : "Male avatar"}>
      <circle cx="48" cy="48" r="48" fill={female ? "#fce7f3" : "#dbeafe"} />
      {female && <path d="M24 46c0-20 10-30 24-30s24 10 24 30v30H24z" fill="#3f2a20" />}
      <path d="M18 92c2-18 14-26 30-26s28 8 30 26z" fill={female ? "#db2777" : "#2563eb"} />
      <rect x="42" y="56" width="12" height="12" rx="4" fill="#c68a63" />
      <circle cx="48" cy="42" r="17" fill="#d9a07a" />
      {female ? (
        <path d="M31 40c0-12 7-19 17-19s17 7 17 19c-6-2-12-7-14-12-4 6-11 10-20 12z" fill="#3f2a20" />
      ) : (
        <path d="M31 40c-1-13 7-21 17-21s18 8 17 21c-2-6-5-9-8-10-6 3-14 3-22 1-2 2-3 5-4 9z" fill="#1f1611" />
      )}
      <circle cx="42" cy="44" r="1.8" fill="#1f1611" />
      <circle cx="54" cy="44" r="1.8" fill="#1f1611" />
      <path d="M43 51q5 4 10 0" stroke="#7c3f2a" strokeWidth="1.8" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function AboutPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6 space-y-8">
        <div>
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-blue-600">
            <Users className="h-3.5 w-3.5" /> About the Team
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">The People Behind ALP</h1>
          <p className="mt-1 text-sm text-slate-500">
            The Academic Ledger Portal was designed and developed for JNTU Gurajada Vizianagaram by the team below.
          </p>
        </div>

        <section>
          <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate-500">
            <GraduationCap className="h-4 w-4 text-blue-600" /> Mentor
          </h2>
          <div className="mt-3 flex flex-col items-center gap-5 rounded-2xl border border-blue-100 bg-white p-6 sm:flex-row">
            <img
              src="/mentor-g-jayasuma.png"
              alt="Dr. G. Jayasuma"
              className="h-32 w-32 shrink-0 rounded-full object-cover object-top ring-4 ring-blue-100"
            />
            <div className="text-center sm:text-left">
              <div className="text-xl font-bold text-blue-950">Dr. G. Jayasuma</div>
              <div className="text-sm font-semibold text-blue-700">Project Mentor</div>
              <p className="mt-2 text-sm text-slate-600">Guided the team through the design and development of the portal.</p>
            </div>
          </div>
        </section>

        <section>
          <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate-500">
            <Code2 className="h-4 w-4 text-blue-600" /> Developers
          </h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-3">
            {DEVELOPERS.map((d) => (
              <div key={d.name} className="flex flex-col items-center gap-3 rounded-2xl border border-blue-100 bg-white p-6 text-center">
                <Avatar gender={d.gender} />
                <div>
                  <div className="font-bold text-blue-950">{d.name}</div>
                  <div className="text-xs font-semibold text-blue-700">Developer</div>
                </div>
                {(d.github || d.linkedin) && (
                  <div className="flex gap-2">
                    {d.github && (
                      <a href={d.github} target="_blank" rel="noopener noreferrer" aria-label={`${d.name} on GitHub`}
                        className="rounded-full border border-blue-100 p-2 text-slate-700 hover:bg-blue-50 hover:text-blue-700">
                        <Github className="h-4 w-4" />
                      </a>
                    )}
                    {d.linkedin && (
                      <a href={d.linkedin} target="_blank" rel="noopener noreferrer" aria-label={`${d.name} on LinkedIn`}
                        className="rounded-full border border-blue-100 p-2 text-slate-700 hover:bg-blue-50 hover:text-blue-700">
                        <Linkedin className="h-4 w-4" />
                      </a>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
