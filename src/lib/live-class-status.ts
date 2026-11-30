/* Where a live class stands, and the small rules both the console and the
   portal follow: the Meet link opens a little before the start, and times
   are typed in Lagos time (WAT, UTC+1, no daylight saving). */

export type ClassState = "cancelled" | "upcoming" | "open" | "live" | "ended";

/* how early the link lets students in */
export const JOIN_EARLY_MINUTES = 15;

export const CLASS_LABEL: Record<ClassState, string> = {
	cancelled: "Cancelled",
	upcoming: "Upcoming",
	open: "Starting soon",
	live: "Live now",
	ended: "Ended",
};

export const CLASS_TONE = {
	cancelled: "neutral",
	upcoming: "info",
	open: "warning",
	live: "success",
	ended: "neutral",
} as const satisfies Record<ClassState, string>;

export function classState(
	c: { starts_at: string; ends_at: string; cancelled: boolean },
	now = Date.now(),
): ClassState {
	if (c.cancelled) return "cancelled";
	const start = new Date(c.starts_at).getTime();
	const end = new Date(c.ends_at).getTime();
	if (now >= end) return "ended";
	if (now >= start) return "live";
	if (now >= start - JOIN_EARLY_MINUTES * 60_000) return "open";
	return "upcoming";
}

/* can a student use the link now? */
export const canJoin = (s: ClassState) => s === "open" || s === "live";

/* a date ("2026-12-01") and a clock time ("14:30") typed in Lagos, as an
   instant; null when either isn't one */
export function lagosToIso(date: string, time: string): string | null {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
		return null;
	}
	const d = new Date(`${date}T${time}:00+01:00`);
	return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/* an instant as the Lagos date and time a form field shows */
export function isoToLagos(iso: string): { date: string; time: string } {
	const lagos = new Date(new Date(iso).getTime() + 60 * 60_000).toISOString();
	return { date: lagos.slice(0, 10), time: lagos.slice(11, 16) };
}

/* "45 min", "1 hr 30 min", "2 hrs" */
export function formatMinutes(total: number) {
	const h = Math.floor(total / 60);
	const m = total % 60;
	if (!h) return `${m} min`;
	const hours = `${h} hr${h === 1 ? "" : "s"}`;
	return m ? `${hours} ${m} min` : hours;
}

/* Present when they were in for at least half the class. */
export function attended(minutes: number | null, length: number) {
	return minutes !== null && minutes * 2 >= length;
}

export const lengthMinutes = (c: { starts_at: string; ends_at: string }) =>
	Math.round(
		(new Date(c.ends_at).getTime() - new Date(c.starts_at).getTime()) / 60_000,
	);
