import { useState } from "react";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";
import { Settings, Users, UserMinus, ArrowRightLeft, UserCheck, X, Plus, Trash2, Layers } from "lucide-react";
import { getBranchSections, type Branch, type YearMetrics, type SectionMetrics } from "@/lib/collegeStore";

interface AcademicProgressionProps {
  branches: Branch[];
  originalBranches?: Branch[];
  editing: boolean;
  setBranch: (idx: number, patch: Partial<Branch>) => void;
  removeBranch: (idx: number) => void;
  ugRate: number;
  pgRate: number;
}

export function AcademicProgression({ branches, originalBranches, editing, setBranch, removeBranch, ugRate, pgRate }: AcademicProgressionProps) {
  const [manageDrawer, setManageDrawer] = useState<{ branchIdx: number; yearKey: "y1" | "y2" | "y3" | "y4" } | null>(null);
  const [extraBatches, setExtraBatches] = useState<Record<number, number>>({});

  function getBranchYearKeys(b: Branch, idx: number): ("y1" | "y2" | "y3" | "y4")[] {
    if (b.level === "UG") return ["y1", "y2", "y3", "y4"];
    const pd = (b.progression_data || {}) as any;
    const requestedCount = extraBatches[idx] || (
      ((pd.y4 && pd.y4.active !== undefined) || (b as any).joined_y4 > 0) ? 4 :
      ((pd.y3 && pd.y3.active !== undefined) || (b as any).joined_y3 > 0) ? 3 : 2
    );
    if (requestedCount >= 4) return ["y1", "y2", "y3", "y4"];
    if (requestedCount === 3) return ["y1", "y2", "y3"];
    return ["y1", "y2"];
  }

  function handleInlineActiveChange(branchIdx: number, yearKey: "y1" | "y2" | "y3" | "y4", val: number) {
    const branch = branches[branchIdx];
    const pd = (branch.progression_data || {}) as Record<string, any>;
    const safeVal = isNaN(val) ? 0 : Math.max(0, val);

    const defaultActive = (branch as any)[`joined_${yearKey}`] !== undefined && (branch as any)[`joined_${yearKey}`] !== null
      ? Number((branch as any)[`joined_${yearKey}`])
      : (branch.joined !== undefined && branch.joined !== null ? Number(branch.joined) : 0);

    const existingYearData = pd[yearKey] || {
      active: defaultActive,
      detained: 0,
      dropout: 0,
      lateral: 0,
      transfer: 0,
      other: 0,
    };

    const newYearData = { ...existingYearData, active: safeVal };
    const newPd = { ...pd, [yearKey]: newYearData };

    const yKeys: ("y1" | "y2" | "y3" | "y4")[] = ["y1", "y2", "y3", "y4"];
    let newTotal = 0;
    yKeys.forEach((yk) => {
      const ym = yk === yearKey ? newYearData : (newPd[yk] || {});
      const leg = yk === yearKey ? safeVal : ((branch as any)[`joined_${yk}`] || 0);
      newTotal += (ym.active !== undefined ? ym.active : leg) + (ym.lateral || 0);
    });

    setBranch(branchIdx, {
      progression_data: newPd as any,
      [`joined_${yearKey}`]: safeVal,
      joined: newTotal,
      isUpdated: true,
    });
  }

  function addBatchToBranch(branchIdx: number) {
    const branch = branches[branchIdx];
    const currentKeys = getBranchYearKeys(branch, branchIdx);
    if (currentKeys.length >= 4) return;
    const nextCount = currentKeys.length + 1;
    setExtraBatches({ ...extraBatches, [branchIdx]: nextCount });
    const nextKey = currentKeys.length === 2 ? "y3" : "y4";
    const pd = (branch.progression_data || {}) as any;
    const newPd = {
      ...pd,
      [nextKey]: {
        prevStudents: 0,
        active: 0,
        detained: 0,
        dropout: 0,
        lateral: 0,
        transfer: 0,
        other: 0,
      },
    };
    setBranch(branchIdx, {
      progression_data: newPd as any,
      [`joined_${nextKey}`]: 0,
      isUpdated: true,
    });
  }

  function removeBatchFromBranch(branchIdx: number, yearKey: "y3" | "y4") {
    const branch = branches[branchIdx];
    const pd = { ...((branch.progression_data || {}) as any) };
    delete pd[yearKey];
    const patch: any = {
      progression_data: pd,
      [`joined_${yearKey}`]: 0,
      isUpdated: true,
    };
    const currentKeys = getBranchYearKeys(branch, branchIdx);
    setExtraBatches({ ...extraBatches, [branchIdx]: Math.max(2, currentKeys.length - 1) });
    const yKeys: ("y1" | "y2" | "y3" | "y4")[] = ["y1", "y2", "y3", "y4"];
    let newTotal = 0;
    yKeys.forEach((yk) => {
      if (yk !== yearKey && pd[yk]) {
        newTotal += (pd[yk].active || 0) + (pd[yk].lateral || 0);
      }
    });
    patch.joined = newTotal;
    setBranch(branchIdx, patch);
  }

  function handleUpdateSection(branchIdx: number, secIdx: number, patch: Partial<SectionMetrics>) {
    const branch = branches[branchIdx];
    const sections = getBranchSections(branch);
    const updated = sections.map((s, i) => (i === secIdx ? { ...s, ...patch } : s));
    const newIntake = updated.reduce((sum, s) => sum + (Number(s.intake) || 0), 0);
    const newJoined = updated.reduce((sum, s) => sum + (Number(s.joined) || 0), 0);

    const pd = (branch.progression_data || {}) as Record<string, any>;
    const newPd = {
      ...pd,
      sections: updated,
      y1: { ...(pd.y1 || {}), active: newJoined },
    };

    setBranch(branchIdx, {
      sections: updated,
      intake: newIntake || branch.intake,
      joined: newJoined,
      progression_data: newPd as any,
      isUpdated: true,
    });
  }

  function handleAddSection(branchIdx: number) {
    const branch = branches[branchIdx];
    const sections = getBranchSections(branch);
    const letters = ["A", "B", "C", "D", "E", "F"];
    const nextLetter = letters[sections.length] || `${sections.length + 1}`;
    const newSec: SectionMetrics = {
      name: `Section ${nextLetter} (Section ${sections.length + 1})`,
      intake: 60,
      joined: 60,
    };
    const updated = [...sections, newSec];
    const newIntake = updated.reduce((sum, s) => sum + (Number(s.intake) || 0), 0);
    const newJoined = updated.reduce((sum, s) => sum + (Number(s.joined) || 0), 0);

    const pd = (branch.progression_data || {}) as Record<string, any>;
    const newPd = {
      ...pd,
      sections: updated,
      y1: { ...(pd.y1 || {}), active: newJoined },
    };

    setBranch(branchIdx, {
      sections: updated,
      intake: newIntake || branch.intake,
      joined: newJoined,
      progression_data: newPd as any,
      isUpdated: true,
    });
  }

  function handleRemoveSection(branchIdx: number, secIdx: number) {
    const branch = branches[branchIdx];
    const sections = getBranchSections(branch);
    if (sections.length <= 1) return;
    const updated = sections.filter((_, i) => i !== secIdx);
    const newIntake = updated.reduce((sum, s) => sum + (Number(s.intake) || 0), 0);
    const newJoined = updated.reduce((sum, s) => sum + (Number(s.joined) || 0), 0);

    const pd = (branch.progression_data || {}) as Record<string, any>;
    const newPd = {
      ...pd,
      sections: updated,
      y1: { ...(pd.y1 || {}), active: newJoined },
    };

    setBranch(branchIdx, {
      sections: updated,
      intake: newIntake || branch.intake,
      joined: newJoined,
      progression_data: newPd as any,
      isUpdated: true,
    });
  }

  function calcYearActive(pd: any, y: string, branch?: Branch) {
    if (pd && pd[y]) {
      const m = pd[y];
      return (m.active || 0) + (m.lateral || 0);
    }
    if (branch) {
      const legacy = (branch as any)[`joined_${y}`];
      if (legacy !== undefined && legacy !== null) return Number(legacy);
      if (y === "y1" && branch.joined !== undefined) return Number(branch.joined);
    }
    return 0;
  }

  function calcBranchTotal(b: Branch) {
    const pd = b.progression_data;
    if (!pd) {
      const legacyTotal = (b.joined_y1 || 0) + (b.joined_y2 || 0) + (b.joined_y3 || 0) + (b.joined_y4 || 0);
      return legacyTotal > 0 ? legacyTotal : (b.joined || 0);
    }
    return calcYearActive(pd, "y1", b) + calcYearActive(pd, "y2", b) + calcYearActive(pd, "y3", b) + calcYearActive(pd, "y4", b);
  }

  function handleMetricsChange(field: keyof YearMetrics, val: number) {
    if (!manageDrawer) return;
    const { branchIdx, yearKey } = manageDrawer;
    const branch = branches[branchIdx];
    const pd = (branch.progression_data || {}) as Record<string, any>;

    const safeVal = isNaN(val) ? 0 : Math.max(0, val);

    const defaultActive = (branch as any)[`joined_${yearKey}`] !== undefined && (branch as any)[`joined_${yearKey}`] !== null
      ? Number((branch as any)[`joined_${yearKey}`])
      : (branch.joined !== undefined && branch.joined !== null ? Number(branch.joined) : 0);

    const existingYearData = pd[yearKey] || {
      active: defaultActive,
      detained: 0,
      dropout: 0,
      lateral: 0,
      transfer: 0,
      other: 0,
    };

    const newYearData = { ...existingYearData, [field]: safeVal };
    const newPd = { ...pd, [yearKey]: newYearData };
    setBranch(branchIdx, { progression_data: newPd as any });
  }

  const renderDrawer = () => {
    if (!manageDrawer) return null;
    const { branchIdx, yearKey } = manageDrawer;
    const branch = branches[branchIdx];
    const pd = (branch.progression_data || {}) as Record<string, any>;
    
    const defaultActive = (branch as any)[`joined_${yearKey}`] !== undefined && (branch as any)[`joined_${yearKey}`] !== null
      ? Number((branch as any)[`joined_${yearKey}`])
      : (branch.joined !== undefined && branch.joined !== null ? Number(branch.joined) : 0);

    const metrics: YearMetrics = pd[yearKey] || {
      active: defaultActive,
      detained: 0,
      dropout: 0,
      lateral: 0,
      transfer: 0,
      other: 0,
    };

    // Get original metrics for comparison
    const matchedOrig = originalBranches?.find(
      (ob) => ob.course.trim().toLowerCase() === branch.course.trim().toLowerCase()
    );
    const origPd = (matchedOrig?.progression_data || {}) as Record<string, any>;
    const origMetrics: YearMetrics = origPd[yearKey] || {
      active: (matchedOrig as any)?.[`joined_${yearKey}`] !== undefined 
        ? Number((matchedOrig as any)[`joined_${yearKey}`]) 
        : defaultActive,
      detained: 0,
      dropout: 0,
      lateral: 0,
      transfer: 0,
      other: 0,
    };

    return (
      <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm" onClick={() => setManageDrawer(null)}>
        <div className="w-[400px] bg-card p-6 shadow-2xl h-full overflow-y-auto animate-in slide-in-from-right" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center justify-between border-b pb-4 mb-4">
            <h3 className="text-lg font-semibold">Manage {yearKey.toUpperCase()} - {branch.course}</h3>
            <button onClick={() => setManageDrawer(null)} className="rounded p-1 hover:bg-accent"><X className="h-5 w-5" /></button>
          </div>
          
          <div className="flex flex-col gap-4">
            {(Object.keys(metrics) as Array<keyof YearMetrics>).map((k) => {
              if (yearKey === "y1" && k !== "active") return null;
              const label = k === "active" ? (yearKey === "y1" ? "Joined" : "Promoted") : k === "prevStudents" ? "Pv. Stu" : k;
              const isMetricChanged = editing && matchedOrig && Number(metrics[k] || 0) !== Number(origMetrics[k] || 0);

              return (
                <label key={k} className="flex flex-col gap-1">
                  <span className="text-sm font-medium capitalize text-muted-foreground">{label} Students</span>
                  <input 
                    type="number" 
                    min={0}
                    value={metrics[k] || 0}
                    onChange={(e) => handleMetricsChange(k, Number(e.target.value))}
                    disabled={!editing || k === "prevStudents"}
                    className={`rounded-md border bg-background px-3 py-2 text-sm disabled:opacity-50 transition ${
                      isMetricChanged ? "bg-emerald-50 dark:bg-emerald-950/20 border-emerald-500 text-emerald-900 dark:text-emerald-100 font-semibold" : ""
                    }`}
                  />
                </label>
              );
            })}
          </div>
          <div className="mt-6 border-t pt-4">
            <div className="flex justify-between font-semibold text-lg mb-6">
              <span>Calculated Active:</span>
              <span>{calcYearActive(pd, yearKey)}</span>
            </div>
            {editing && (
              <button 
                onClick={() => setManageDrawer(null)}
                className="w-full rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm hover:bg-primary/90 transition-colors"
              >
                Done
              </button>
            )}
            {editing && (
              <p className="text-center text-xs text-muted-foreground">
                Kept as a draft. Use <strong>Save to Database</strong> at the bottom of the page to store permanently.
              </p>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderLevel = (lvl: "UG" | "PG") => {
    const items = branches.map((b, idx) => ({ b, idx })).filter(({ b }) => b.level === lvl);
    if (items.length === 0 && !editing) return null;

    const defaultRate = lvl === "UG" ? ugRate : (pgRate || 30000);
    const subJoined = items.reduce((s, { b }) => s + calcBranchTotal(b), 0);
    const courseFeeTotal = lvl === "PG"
      ? items.reduce((s, { b }) => s + getBranchSections(b).length * (b.rate ?? defaultRate), 0)
      : subJoined * defaultRate;

    // Calculate Summary Stats
    let totPromoted = 0, totDetained = 0, totDropout = 0, totLateral = 0;
    items.forEach(({ b }) => {
      const pd = b.progression_data;
      if (pd) {
        const yKeys: ("y1" | "y2" | "y3" | "y4")[] = ["y1", "y2", "y3", "y4"];
        yKeys.forEach((y) => {
          const m = pd[y];
          if (m) {
            totPromoted += m.active || 0;
            totDetained += m.detained || 0;
            totDropout += m.dropout || 0;
            totLateral += m.lateral || 0;
          }
        });
      } else {
        totPromoted += calcBranchTotal(b); // fallback legacy
      }
    });

    return (
      <div key={lvl} className="mt-8">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-4">
          <h3 className="text-xl font-bold">{lvl === "UG" ? "Undergraduate Courses" : "Postgraduate Courses"}</h3>
        </div>

        {/* Summary Cards */}
        <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-5">
          <div className="rounded-xl border bg-card p-4 shadow-sm">
            <div className="text-xs font-medium text-muted-foreground mb-1 flex items-center gap-1"><Users className="h-3 w-3" /> Active</div>
            <div className="text-2xl font-bold">{subJoined}</div>
          </div>
          <div className="rounded-xl border bg-card p-4 shadow-sm">
            <div className="text-xs font-medium text-muted-foreground mb-1 flex items-center gap-1"><UserCheck className="h-3 w-3 text-green-500" /> Promoted</div>
            <div className="text-2xl font-bold">{totPromoted}</div>
          </div>
          <div className="rounded-xl border bg-card p-4 shadow-sm">
            <div className="text-xs font-medium text-muted-foreground mb-1 flex items-center gap-1"><UserMinus className="h-3 w-3 text-red-500" /> Detained</div>
            <div className="text-2xl font-bold">{totDetained}</div>
          </div>
          <div className="rounded-xl border bg-card p-4 shadow-sm">
            <div className="text-xs font-medium text-muted-foreground mb-1 flex items-center gap-1"><UserMinus className="h-3 w-3 text-orange-500" /> Dropouts</div>
            <div className="text-2xl font-bold">{totDropout}</div>
          </div>
          <div className="rounded-xl border bg-card p-4 shadow-sm">
            <div className="text-xs font-medium text-muted-foreground mb-1 flex items-center gap-1"><ArrowRightLeft className="h-3 w-3 text-blue-500" /> Lateral</div>
            <div className="text-2xl font-bold">{totLateral}</div>
          </div>
        </div>

        <Accordion type="multiple" className="w-full space-y-3">
          {items.map(({ b, idx }) => {
            const total = calcBranchTotal(b);
            
            // Compare for highlighting
            const matchedOrig = originalBranches?.find(
              (ob) => ob.course.trim().toLowerCase() === b.course.trim().toLowerCase()
            );
            const isCourseChanged = editing && (!matchedOrig || b.course !== matchedOrig.course);
            const isIntakeChanged = editing && (!matchedOrig || Number(b.intake) !== Number(matchedOrig.intake));

            return (
              <AccordionItem 
                key={idx} 
                value={`branch-${idx}`} 
                className={`rounded-lg border px-4 shadow-sm transition ${
                  b.isUpdated ? "bg-emerald-500/10 border-emerald-500/40 dark:bg-emerald-950/20" : "bg-card border-border"
                }`}
              >
                <AccordionTrigger className="hover:no-underline py-4">
                  <div className="flex w-full items-center justify-between pr-4">
                    <div className="flex items-center gap-3 flex-1 flex-wrap">
                      {editing ? (
                        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                          <input 
                            value={b.course} 
                            onChange={(e) => setBranch(idx, { course: e.target.value })}
                            className={`rounded border bg-background px-2 py-1 text-sm font-semibold transition ${
                              isCourseChanged ? "bg-emerald-50 dark:bg-emerald-950/20 border-emerald-500 text-emerald-900 dark:text-emerald-100" : ""
                            }`}
                            placeholder="Course Name"
                          />
                          <input 
                            type="number"
                            value={b.intake} 
                            onChange={(e) => setBranch(idx, { intake: Number(e.target.value) })}
                            className={`w-20 rounded border bg-background px-2 py-1 text-sm font-semibold transition ${
                              isIntakeChanged ? "bg-emerald-50 dark:bg-emerald-950/20 border-emerald-500 text-emerald-900 dark:text-emerald-100" : ""
                            }`}
                            placeholder="Intake"
                          />
                        </div>
                      ) : (
                        <div className="font-semibold text-base flex items-center gap-2">
                          <span>{b.course} (Intake: {b.intake})</span>
                          {b.isUpdated && (
                            <span className="inline-flex items-center rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                              Updated
                            </span>
                          )}
                        </div>
                      )}
                      <div className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                        {total} Students
                      </div>
                    </div>
                    {editing && (
                      <button onClick={(e) => { e.stopPropagation(); removeBranch(idx); }} className="text-muted-foreground hover:text-destructive">
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </AccordionTrigger>
                <AccordionContent>
                  {lvl === "PG" && (
                    <div className="mb-4 rounded-xl border border-blue-200/80 bg-blue-50/30 dark:bg-blue-950/10 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2">
                          <Layers className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                            Course Sections Breakdown ({getBranchSections(b).length} Section{getBranchSections(b).length > 1 ? "s" : ""})
                          </h4>
                          <span className="rounded-full bg-blue-100 dark:bg-blue-900/50 px-2 py-0.5 text-[10px] font-semibold text-blue-700 dark:text-blue-300">
                            e.g. 120 intake = Section A & B (60 each)
                          </span>
                        </div>
                        {editing && (
                          <button
                            type="button"
                            onClick={() => handleAddSection(idx)}
                            className="inline-flex items-center gap-1 rounded-md border border-dashed border-blue-400 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-50 transition shadow-2xs"
                          >
                            <Plus className="h-3 w-3" /> Add Section
                          </button>
                        )}
                      </div>

                      <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3">
                        {getBranchSections(b).map((sec, sIdx, arr) => (
                          <div
                            key={sIdx}
                            className="rounded-lg border border-slate-200 bg-white dark:bg-slate-900 p-3 shadow-2xs transition hover:border-blue-300"
                          >
                            <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-slate-100 dark:border-slate-800">
                              {editing ? (
                                <input
                                  type="text"
                                  value={sec.name}
                                  onChange={(e) => handleUpdateSection(idx, sIdx, { name: e.target.value })}
                                  className="w-36 rounded border border-slate-200 bg-background px-1.5 py-0.5 text-xs font-bold text-slate-900 dark:text-slate-100 focus:border-primary focus:outline-none"
                                />
                              ) : (
                                <span className="font-bold text-xs text-slate-900 dark:text-slate-100">{sec.name}</span>
                              )}
                              {editing && arr.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveSection(idx, sIdx)}
                                  className="text-slate-400 hover:text-destructive p-0.5 rounded transition"
                                  title={`Remove ${sec.name}`}
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                            <div className="grid grid-cols-2 gap-2 text-xs">
                              <div>
                                <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold block mb-0.5">Intake</span>
                                {editing ? (
                                  <input
                                    type="number"
                                    min={0}
                                    value={sec.intake ?? 0}
                                    onChange={(e) => handleUpdateSection(idx, sIdx, { intake: Math.max(0, Number(e.target.value)) })}
                                    className="w-full rounded border bg-background px-1.5 py-0.5 text-right font-semibold tabular-nums text-xs"
                                  />
                                ) : (
                                  <span className="font-semibold tabular-nums text-foreground">{sec.intake}</span>
                                )}
                              </div>
                              <div>
                                <span className="text-[10px] uppercase tracking-wider text-blue-700 dark:text-blue-300 font-semibold block mb-0.5">Joined</span>
                                {editing ? (
                                  <input
                                    type="number"
                                    min={0}
                                    value={sec.joined ?? 0}
                                    onChange={(e) => handleUpdateSection(idx, sIdx, { joined: Math.max(0, Number(e.target.value)) })}
                                    className="w-full rounded border border-blue-400 bg-blue-50/50 dark:bg-blue-950/30 px-1.5 py-0.5 text-right font-bold text-blue-900 dark:text-blue-100 tabular-nums text-xs"
                                  />
                                ) : (
                                  <span className="font-bold tabular-nums text-blue-700 dark:text-blue-300">{sec.joined}</span>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="overflow-x-auto rounded-md border mt-2">
                    <div className="flex flex-wrap items-center justify-between border-b bg-secondary/30 px-4 py-2.5">
                      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                        {lvl === "PG" ? `Postgraduate Batches (${getBranchYearKeys(b, idx).length} Batches)` : "Annual Progression"}
                      </span>
                      {editing && lvl === "PG" && getBranchYearKeys(b, idx).length < 4 && (
                        <button
                          type="button"
                          onClick={() => addBatchToBranch(idx)}
                          className="inline-flex items-center gap-1 rounded-md border border-dashed border-primary/50 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary/20 transition shadow-2xs"
                          title="Add next batch year (e.g. Year 3 for MCA or Pharma.D)"
                        >
                          <Plus className="h-3 w-3" /> Add Batch ({getBranchYearKeys(b, idx).length === 2 ? "Y3" : "Y4"})
                        </button>
                      )}
                    </div>
                    <table className="w-full text-sm">
                      <thead className="bg-secondary/50 text-left text-xs uppercase tracking-wider text-muted-foreground">
                        <tr>
                          <th className="px-4 py-3 font-semibold">Year / Batch</th>
                          <th className="px-3 py-3 text-right">Pv. Stu</th>
                          <th className="px-3 py-3 text-right">Promoted / Joined</th>
                          <th className="px-3 py-3 text-right">Detained</th>
                          <th className="px-3 py-3 text-right">Dropout</th>
                          <th className="px-3 py-3 text-right">Lateral</th>
                          <th className="px-3 py-3 text-right">Transfer</th>
                          <th className="px-3 py-3 text-right">Other</th>
                          <th className="px-4 py-3 text-right font-bold">Active</th>
                          <th className="px-4 py-3 text-center">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {getBranchYearKeys(b, idx).map((y) => {
                          const pd = b.progression_data || {};
                          const m: YearMetrics = pd[y as keyof typeof pd] || { active: (b as any)[`joined_${y}`] || 0, detained: 0, dropout: 0, lateral: 0, transfer: 0, other: 0 };
                          
                          // Compare row cells
                          const origPd = (matchedOrig?.progression_data || {}) as Record<string, any>;
                          const origMetrics: YearMetrics = origPd[y] || {
                            active: (matchedOrig as any)?.[`joined_${y}`] || 0,
                            detained: 0,
                            dropout: 0,
                            lateral: 0,
                            transfer: 0,
                            other: 0,
                          };

                          const cellHighlightClass = (k: keyof YearMetrics) => {
                            const changed = editing && matchedOrig && Number(m[k] || 0) !== Number(origMetrics[k] || 0);
                            return changed ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold" : "";
                          };

                          return (
                            <tr key={y} className="hover:bg-accent/30">
                              <td className="px-4 py-3 font-medium">
                                <div className="flex items-center gap-1.5">
                                  <span>{y.toUpperCase()}</span>
                                  {lvl === "PG" && (
                                    <span className="text-[10px] text-muted-foreground font-normal">
                                      ({y === "y1" ? "1st Yr Batch" : y === "y2" ? "2nd Yr Batch" : y === "y3" ? "3rd Yr Batch" : "4th Yr Batch"})
                                    </span>
                                  )}
                                  {editing && lvl === "PG" && (y === "y3" || y === "y4") && (
                                    <button
                                      type="button"
                                      onClick={() => removeBatchFromBranch(idx, y as any)}
                                      className="ml-1 text-muted-foreground hover:text-destructive p-0.5 rounded"
                                      title="Remove this added batch"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                </div>
                              </td>
                              <td className={`px-3 py-3 text-right tabular-nums text-muted-foreground ${cellHighlightClass("prevStudents")}`}>
                                {y === "y1" ? "-" : m.prevStudents || 0}
                              </td>
                              <td className={`px-3 py-3 text-right tabular-nums ${cellHighlightClass("active")}`}>
                                {editing ? (
                                  <input
                                    type="number"
                                    min={0}
                                    value={m.active || 0}
                                    onChange={(e) => handleInlineActiveChange(idx, y as any, Number(e.target.value))}
                                    className="w-20 rounded border bg-background px-2 py-1 text-right text-xs tabular-nums font-semibold focus:border-primary focus:outline-none"
                                  />
                                ) : (
                                  m.active || 0
                                )}
                              </td>
                              <td className={`px-3 py-3 text-right tabular-nums text-red-500 ${cellHighlightClass("detained")}`}>
                                {y === "y1" ? "-" : m.detained || 0}
                              </td>
                              <td className={`px-3 py-3 text-right tabular-nums text-orange-500 ${cellHighlightClass("dropout")}`}>
                                {y === "y1" ? "-" : m.dropout || 0}
                              </td>
                              <td className={`px-3 py-3 text-right tabular-nums text-blue-500 ${cellHighlightClass("lateral")}`}>
                                {y === "y1" ? "-" : m.lateral || 0}
                              </td>
                              <td className={`px-3 py-3 text-right tabular-nums ${cellHighlightClass("transfer")}`}>
                                {y === "y1" ? "-" : m.transfer || 0}
                              </td>
                              <td className={`px-3 py-3 text-right tabular-nums ${cellHighlightClass("other")}`}>
                                {y === "y1" ? "-" : m.other || 0}
                              </td>
                              <td className="px-4 py-3 text-right tabular-nums font-bold text-primary">{calcYearActive(pd, y)}</td>
                              <td className="px-4 py-3 text-center">
                                <button 
                                  onClick={() => setManageDrawer({ branchIdx: idx, yearKey: y as any })}
                                  className="inline-flex items-center gap-1 rounded-md border bg-background px-2.5 py-1.5 text-xs font-medium hover:bg-accent"
                                >
                                  <Settings className="h-3.5 w-3.5" /> {editing ? "Manage Details" : "View"}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {renderLevel("UG")}
      {renderLevel("PG")}
      {renderDrawer()}
    </div>
  );
}
