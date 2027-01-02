// Canonical grade list, same as the rest of the app (SectionManagementPage etc.) — used
// to group the Dashboard's per-grade rows regardless of how a grade is spelled in the
// imported roster (the fee-status Excel may use "PKG", "1", "Grade 1", etc.)
export const GRADES = [
  'Pre-KG', 'LKG', 'UKG',
  'Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5',
  'Grade 6', 'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10',
];

const ALIASES: Record<string, string> = {
  prekg: 'Pre-KG', pkg: 'Pre-KG', nursery: 'Pre-KG',
  lkg: 'LKG', ukg: 'UKG',
};

export function normalizeGrade(raw: string | null | undefined): string {
  if (!raw) return 'Unspecified';
  const clean = String(raw).trim();
  const key = clean.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (ALIASES[key]) return ALIASES[key];
  const numMatch = key.match(/^g(?:rade)?0*(\d{1,2})$/) || key.match(/^0*(\d{1,2})$/);
  if (numMatch) {
    const n = Number(numMatch[1]);
    if (n >= 1 && n <= 10) return `Grade ${n}`;
  }
  return GRADES.includes(clean) ? clean : clean || 'Unspecified';
}
