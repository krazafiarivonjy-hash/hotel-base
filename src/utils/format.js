export const fmtAr = (n) => {
  if (n == null || isNaN(n)) return '0 Ar';
  return new Intl.NumberFormat('fr-FR').format(Math.round(n)) + ' Ar';
};

export const fmtDate = (d) => {
  if (!d) return '';
  const date = d instanceof Date ? d : new Date(d);
  return date.toLocaleDateString('fr-FR');
};

export const fmtDateTime = (d) => {
  if (!d) return '';
  const date = d instanceof Date ? d : new Date(d);
  return date.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
};

export const toISODate = (d) => {
  const date = d instanceof Date ? d : new Date(d);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export const nightsBetween = (ci, co) => {
  if (!ci || !co) return 0;
  const a = new Date(ci); a.setHours(12, 0, 0, 0);
  const b = new Date(co); b.setHours(12, 0, 0, 0);
  return Math.max(0, Math.round((b - a) / 86400000));
};

export const today = () => toISODate(new Date());
export const addDays = (iso, n) => {
  const d = new Date(iso);
  d.setDate(d.getDate() + n);
  return toISODate(d);
};

export const monthKey = (d) => {
  const date = d instanceof Date ? d : new Date(d);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
};

export const datesOverlap = (aStart, aEnd, bStart, bEnd) => {
  return new Date(aStart) < new Date(bEnd) && new Date(bStart) < new Date(aEnd);
};

// Pluralization française : 0/1 → singulier, ≥2 → pluriel (s par défaut, ou forme irrégulière).
export const pl = (n, s, p) => `${n} ${n === 1 || n === 0 ? s : (p || s + 's')}`;
