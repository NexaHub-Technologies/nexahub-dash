/* Reading values that arrive from a request or come back from the database.
   Every server function validates its input with these, so the checks are
   written once and mean the same thing everywhere. */

export const UUID =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/* a calendar date as a date input sends it, "2026-12-01" */
export const DATE = /^\d{4}-\d{2}-\d{2}$/;

/* the value when it is a uuid, otherwise "" (which matches no row) */
export const uuid = (v: unknown) =>
	UUID.test(String(v ?? "")) ? String(v) : "";

/* the value when it is a yyyy-mm-dd date, otherwise null */
export const dateOrNull = (v: unknown) =>
	DATE.test(String(v ?? "")) ? String(v) : null;

/* a timestamp from the database as an ISO string */
export const iso = (d: unknown) => new Date(d as string).toISOString();

/* the same, for a column that may be null */
export const isoOrNull = (d: unknown) => (d ? iso(d) : null);

/* a date column (which the driver may hand back as a Date) as "2026-12-01" */
export const dateText = (d: unknown) =>
	d instanceof Date ? d.toISOString().slice(0, 10) : d ? String(d) : null;
