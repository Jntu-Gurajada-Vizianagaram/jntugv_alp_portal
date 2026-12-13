import { useSyncExternalStore } from "react";

const KEY = "jntugv-academic-year";

export const ACADEMIC_YEARS = [
  "2021-22",
  "2022-23",
  "2023-24",
  "2024-25",
  "2025-26",
  "2026-27",
];

const DEFAULT_YEAR = "2025-26";

const listeners = new Set<() => void>();
function emit() { listeners.forEach((l) => l()); }

function getSnapshot(): string {
  if (typeof window === "undefined") return DEFAULT_YEAR;
  return localStorage.getItem(KEY) || DEFAULT_YEAR;
}
function getServerSnapshot(): string { return DEFAULT_YEAR; }

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) cb(); };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function setAcademicYear(year: string) {
  localStorage.setItem(KEY, year);
  emit();
}

export function useAcademicYear(): [string, (y: string) => void] {
  const year = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return [year, setAcademicYear];
}
