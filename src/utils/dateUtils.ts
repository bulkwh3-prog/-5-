/**
 * Date formatting utilities for Thai Buddhist Era (พ.ศ.)
 */

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoDateParts(dateIso: string): {
  day: number;
  month: number;
  gregorianYear: number;
  buddhistYear: number;
} {
  const parts = dateIso.split('-').map(Number);
  if (parts.length === 3 && !parts.some(Number.isNaN)) {
    const [gregorianYear, month, day] = parts;
    return {
      day,
      month,
      gregorianYear,
      buddhistYear: gregorianYear + 543,
    };
  }
  const now = new Date();
  return {
    day: now.getDate(),
    month: now.getMonth() + 1,
    gregorianYear: now.getFullYear(),
    buddhistYear: now.getFullYear() + 543,
  };
}

/**
 * Formats date strictly matching the F-5S-SDT-02 template:
 * "...24.../...6.../...2569..."
 */
export function formatTemplateBuddhistDate(dateIso: string): string {
  const { day, month, buddhistYear } = parseIsoDateParts(dateIso);
  return `...${day}.../...${month}.../...${buddhistYear}...`;
}

/**
 * Compact Thai date display for lists, filenames, and photo stamps:
 * "03/12/2569"
 */
export function formatCompactThaiDate(dateIso: string): string {
  const { day, month, buddhistYear } = parseIsoDateParts(dateIso);
  const dd = String(day).padStart(2, '0');
  const mm = String(month).padStart(2, '0');
  return `${dd}/${mm}/${buddhistYear}`;
}

/**
 * Safe filename date segment: "2569-12-03"
 */
export function formatFileThaiDate(dateIso: string): string {
  const { day, month, buddhistYear } = parseIsoDateParts(dateIso);
  const dd = String(day).padStart(2, '0');
  const mm = String(month).padStart(2, '0');
  return `${buddhistYear}-${mm}-${dd}`;
}

export function formatTimeStamp(isoString?: string): string {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm} น.`;
}
