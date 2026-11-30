import { createServerFn } from "@tanstack/react-start";
import { sql } from "kysely";
import { requireStaff } from "./auth";
import { withStaff } from "./db.server";
import { lagosToIso } from "./live-class-status";
import {
	createSpace,
	endConference,
	lockSpace,
	MeetError,
	meetConfigured,
	readSpaceActivity,
} from "./meet.server";
import { type Outcome, refusal } from "./outcome";
import { iso, isoOrNull, uuid } from "./parse";
import type { EnrolmentStatus } from "./status";

/* Live classes as the admin runs them: scheduling one (which makes its
   Google Meet space), moving or cancelling it, ending the meeting, and
   afterwards pulling attendance and recordings back from Meet. Admins only:
   row-level security returns nothing to anyone else. Students reach their
   classes through the portal (portal.ts). */

export type LiveClassRow = {
	id: string;
	course_slug: string;
	course: string;
	title: string;
	starts_at: string;
	ends_at: string;
	cancelled: boolean;
	meet_url: string;
	synced_at: string | null;
	/* matched students who were in it, once synced */
	attended: number;
	/* active students on the course */
	students: number;
};

export type Participant = {
	id: string;
	display_name: string;
	kind: "signed_in" | "anonymous" | "phone";
	minutes: number;
	first_joined_at: string | null;
	last_left_at: string | null;
	enrolment_id: string | null;
	student: string | null;
	matched_by: "name" | "admin" | null;
};

export type RosterRow = {
	enrolment_id: string;
	student_id: string;
	full_name: string;
	status: EnrolmentStatus;
	/* minutes in the class, null when not seen */
	minutes: number | null;
};

export type Recording = {
	id: string;
	kind: "recording" | "transcript";
	url: string | null;
	started_at: string | null;
	shared: boolean;
};

export type LiveClassDetail = LiveClassRow & {
	agenda: string;
	meet_space: string;
	meet_code: string | null;
	participants: Participant[];
	roster: RosterRow[];
	recordings: Recording[];
};

const text = (v: unknown, max: number) =>
	String(v ?? "")
		.trim()
		.slice(0, max);
const ADMIN_ONLY = "Only an admin can manage live classes.";

/* A Meet failure is shown as Meet's own trouble; the rest as the
   database's refusal. */
const failed = (e: unknown): { ok: false; message: string } =>
	e instanceof MeetError ? { ok: false, message: e.message } : refusal(e);

const toRow = (r: Record<string, unknown>): LiveClassRow => ({
	id: String(r.id),
	course_slug: String(r.course_slug),
	course: String(r.course),
	title: String(r.title),
	starts_at: iso(r.starts_at),
	ends_at: iso(r.ends_at),
	cancelled: Boolean(r.cancelled),
	meet_url: String(r.meet_url),
	synced_at: isoOrNull(r.synced_at),
	attended: Number(r.attended ?? 0),
	students: Number(r.students ?? 0),
});

const ROW = sql`c.id, c.course_slug, coalesce(co.title, c.course_slug) as course,
	c.title, c.starts_at, c.ends_at, c.cancelled_at is not null as cancelled,
	c.meet_url, c.synced_at,
	(select count(distinct p.enrolment_id) from public.live_class_participants p
		where p.live_class_id = c.id and p.enrolment_id is not null) as attended,
	(select count(*) from public.enrolments e
		where e.course_slug = c.course_slug and e.status = 'active') as students`;

export const listLiveClasses = createServerFn({ method: "GET" })
	.validator((d: unknown) => {
		const o = (d ?? {}) as Record<string, unknown>;
		return {
			course: typeof o.course === "string" ? o.course : "",
			past: o.past === true,
		};
	})
	.handler(async ({ data }) => {
		const staff = await requireStaff();
		return withStaff(staff.id, async (db) => {
			const { rows } = await sql<Record<string, unknown>>`
				select ${ROW}
				from public.live_classes c
				left join public.courses co on co.slug = c.course_slug
				where ${data.course ? sql`c.course_slug = ${data.course}` : sql`true`}
					and ${data.past ? sql`c.ends_at <= now()` : sql`c.ends_at > now()`}
				order by c.starts_at ${data.past ? sql`desc` : sql`asc`}
				limit 200`.execute(db);
			const courses = await db
				.selectFrom("courses")
				.select(["slug", "title"])
				.orderBy("title")
				.execute();
			return { rows: rows.map(toRow), courses, connected: meetConfigured() };
		});
	});

export const getLiveClass = createServerFn({ method: "GET" })
	.validator((id: unknown) => uuid(id))
	.handler(async ({ data: id }): Promise<LiveClassDetail | null> => {
		const staff = await requireStaff();
		if (!id) return null;
		return withStaff(staff.id, async (db) => {
			const { rows } = await sql<Record<string, unknown>>`
				select ${ROW}, c.agenda, c.meet_space, c.meet_code
				from public.live_classes c
				left join public.courses co on co.slug = c.course_slug
				where c.id = ${id}`.execute(db);
			const c = rows[0];
			if (!c) return null;

			const participants = await db
				.selectFrom("live_class_participants as p")
				.leftJoin("enrolments as e", "e.id", "p.enrolment_id")
				.leftJoin("students as s", "s.id", "e.student_id")
				.select([
					"p.id",
					"p.display_name",
					"p.kind",
					"p.minutes",
					"p.first_joined_at",
					"p.last_left_at",
					"p.enrolment_id",
					"p.matched_by",
					"s.full_name as student",
				])
				.where("p.live_class_id", "=", id)
				.orderBy("p.minutes", "desc")
				.execute();

			const roster = await db
				.selectFrom("enrolments as e")
				.innerJoin("students as s", "s.id", "e.student_id")
				.select([
					"e.id as enrolment_id",
					"s.id as student_id",
					"s.full_name",
					"e.status",
					sql<
						number | null
					>`(select sum(p.minutes)::int from public.live_class_participants p
						where p.live_class_id = ${id} and p.enrolment_id = e.id)`.as(
						"minutes",
					),
				])
				.where("e.course_slug", "=", String(c.course_slug))
				.where((w) =>
					w.or([
						w("e.status", "=", "active"),
						w.exists(
							w
								.selectFrom("live_class_participants as p")
								.select("p.id")
								.where("p.live_class_id", "=", id)
								.whereRef("p.enrolment_id", "=", "e.id"),
						),
					]),
				)
				.orderBy("s.full_name")
				.execute();

			const recordings = await db
				.selectFrom("live_class_recordings")
				.select(["id", "kind", "url", "started_at", "shared"])
				.where("live_class_id", "=", id)
				.orderBy("kind")
				.orderBy("started_at")
				.execute();

			return {
				...toRow(c),
				agenda: String(c.agenda ?? ""),
				meet_space: String(c.meet_space),
				meet_code: (c.meet_code as string | null) ?? null,
				participants: participants.map((p) => ({
					id: p.id,
					display_name: p.display_name,
					kind: p.kind as Participant["kind"],
					minutes: p.minutes,
					first_joined_at: isoOrNull(p.first_joined_at),
					last_left_at: isoOrNull(p.last_left_at),
					enrolment_id: p.enrolment_id,
					student: p.student,
					matched_by: p.matched_by as Participant["matched_by"],
				})),
				roster: roster.map((r) => ({
					enrolment_id: r.enrolment_id,
					student_id: r.student_id,
					full_name: r.full_name,
					status: r.status as EnrolmentStatus,
					minutes: r.minutes === null ? null : Number(r.minutes),
				})),
				recordings: recordings.map((r) => ({
					id: r.id,
					kind: r.kind as Recording["kind"],
					url: r.url,
					started_at: isoOrNull(r.started_at),
					shared: r.shared,
				})),
			};
		});
	});

/* what the schedule form sends: a course (on a new class), the words, and a
   Lagos date, start time and length */
function scheduleInput(d: unknown) {
	const o = (d ?? {}) as Record<string, unknown>;
	const minutes = Math.round(Number(o.minutes));
	const starts = lagosToIso(String(o.date ?? ""), String(o.time ?? ""));
	return {
		id: uuid(o.id),
		course: text(o.course, 200),
		title: text(o.title, 160),
		agenda: text(o.agenda, 4000),
		starts_at: starts,
		ends_at:
			starts && minutes > 0
				? new Date(new Date(starts).getTime() + minutes * 60_000).toISOString()
				: null,
		minutes,
	};
}

function timeProblem(d: ReturnType<typeof scheduleInput>) {
	if (!d.title) return "Give the class a title.";
	if (!d.starts_at) return "Pick a date and start time.";
	if (!(d.minutes >= 15 && d.minutes <= 480)) {
		return "A class lasts between 15 minutes and 8 hours.";
	}
	return null;
}

/* Schedules a class: Meet makes the room first, then the class is saved
   with its link. Should saving fail, the room is simply never used. */
export const scheduleLiveClass = createServerFn({ method: "POST" })
	.validator(scheduleInput)
	.handler(async ({ data }): Promise<Outcome<{ id: string }>> => {
		const problem = timeProblem(data);
		if (problem) return { ok: false, message: problem };
		if (!data.course) return { ok: false, message: "Choose a course." };
		if (new Date(String(data.starts_at)).getTime() < Date.now() - 60 * 60_000) {
			return { ok: false, message: "That time has already passed." };
		}
		try {
			const staff = await requireStaff();
			if (staff.role !== "admin") return { ok: false, message: ADMIN_ONLY };
			const space = await createSpace();
			const row = await withStaff(staff.id, (db) =>
				db
					.insertInto("live_classes")
					.values({
						course_slug: data.course,
						title: data.title,
						agenda: data.agenda,
						starts_at: String(data.starts_at),
						ends_at: String(data.ends_at),
						meet_space: space.name,
						meet_url: space.url,
						meet_code: space.code,
					})
					.returning("id")
					.executeTakeFirstOrThrow(),
			);
			return { ok: true, data: { id: row.id } };
		} catch (e) {
			return failed(e);
		}
	});

/* Changes a class's words or moves it; the Meet link stays the same. */
export const updateLiveClass = createServerFn({ method: "POST" })
	.validator(scheduleInput)
	.handler(async ({ data }): Promise<Outcome> => {
		if (!data.id) return { ok: false, message: "No such class." };
		const problem = timeProblem(data);
		if (problem) return { ok: false, message: problem };
		try {
			const staff = await requireStaff();
			const r = await withStaff(staff.id, (db) =>
				db
					.updateTable("live_classes")
					.set({
						title: data.title,
						agenda: data.agenda,
						starts_at: String(data.starts_at),
						ends_at: String(data.ends_at),
					})
					.where("id", "=", data.id)
					.executeTakeFirst(),
			);
			if (!r.numUpdatedRows) return { ok: false, message: ADMIN_ONLY };
			return { ok: true };
		} catch (e) {
			return failed(e);
		}
	});

/* Calls a class off: it stays on the timetable marked cancelled, students
   lose the link, and the Meet room is locked so the old link lets nobody in. */
export const cancelLiveClass = createServerFn({ method: "POST" })
	.validator((id: unknown) => uuid(id))
	.handler(async ({ data: id }): Promise<Outcome> => {
		try {
			const staff = await requireStaff();
			const row = await withStaff(staff.id, (db) =>
				db
					.updateTable("live_classes")
					.set({ cancelled_at: sql`now()` })
					.where("id", "=", id)
					.where("cancelled_at", "is", null)
					.returning("meet_space")
					.executeTakeFirst(),
			);
			if (!row) {
				return {
					ok: false,
					message: "This class is already cancelled, or isn't yours to change.",
				};
			}
			try {
				await lockSpace(row.meet_space);
			} catch (e) {
				return {
					ok: true,
					note: `Students no longer see the link, but the Meet room is still open: ${(e as Error).message}`,
				};
			}
			return { ok: true };
		} catch (e) {
			return failed(e);
		}
	});

/* Ends the meeting now, for everyone in it. */
export const endLiveClass = createServerFn({ method: "POST" })
	.validator((id: unknown) => uuid(id))
	.handler(async ({ data: id }): Promise<Outcome> => {
		try {
			const staff = await requireStaff();
			const row = await withStaff(staff.id, (db) =>
				db
					.selectFrom("live_classes")
					.select("meet_space")
					.where("id", "=", id)
					.executeTakeFirst(),
			);
			if (!row) return { ok: false, message: ADMIN_ONLY };
			await endConference(row.meet_space);
			return { ok: true };
		} catch (e) {
			return failed(e);
		}
	});

/* Reads who came and for how long, and any recordings, from Meet, and files
   them. Safe to run as often as wanted: each run brings the figures up to
   date and keeps any link the admin made by hand. */
export const syncLiveClass = createServerFn({ method: "POST" })
	.validator((id: unknown) => uuid(id))
	.handler(async ({ data: id }): Promise<Outcome> => {
		try {
			const staff = await requireStaff();
			const row = await withStaff(staff.id, (db) =>
				db
					.selectFrom("live_classes")
					.select("meet_space")
					.where("id", "=", id)
					.executeTakeFirst(),
			);
			if (!row) return { ok: false, message: ADMIN_ONLY };
			const activity = await readSpaceActivity(row.meet_space);
			/* sent as text and cast: a parameter typed jsonb is JSON-encoded
			   again by postgres.js, turning the list into one JSON string */
			const { rows } = await withStaff(staff.id, (db) =>
				sql<{ unmatched: number }>`
					select public.record_live_class_sync(${id}::uuid,
						${JSON.stringify(activity.participants)}::text::jsonb,
						${JSON.stringify(activity.recordings)}::text::jsonb) as unmatched`.execute(
					db,
				),
			);
			const unmatched = Number(rows[0]?.unmatched ?? 0);
			const people = activity.participants.length;
			return {
				ok: true,
				note: people
					? `${people} ${people === 1 ? "person" : "people"} joined${
							unmatched ? `; ${unmatched} to match by hand` : ""
						}.`
					: "Nobody has joined this class's meeting yet.",
			};
		} catch (e) {
			return failed(e);
		}
	});

/* Says which student a Meet participant was, or clears it. */
export const linkParticipant = createServerFn({ method: "POST" })
	.validator((d: unknown) => {
		const o = (d ?? {}) as Record<string, unknown>;
		return { id: uuid(o.id), enrolment: uuid(o.enrolment) || null };
	})
	.handler(async ({ data }): Promise<Outcome> => {
		try {
			const staff = await requireStaff();
			const r = await withStaff(staff.id, (db) =>
				db
					.updateTable("live_class_participants")
					.set({
						enrolment_id: data.enrolment,
						matched_by: data.enrolment ? "admin" : null,
					})
					.where("id", "=", data.id)
					.executeTakeFirst(),
			);
			if (!r.numUpdatedRows) return { ok: false, message: ADMIN_ONLY };
			return { ok: true };
		} catch (e) {
			return failed(e);
		}
	});

/* Shows a recording or transcript to the course's students, or hides it. */
export const shareRecording = createServerFn({ method: "POST" })
	.validator((d: unknown) => {
		const o = (d ?? {}) as Record<string, unknown>;
		return { id: uuid(o.id), shared: o.shared === true };
	})
	.handler(async ({ data }): Promise<Outcome> => {
		try {
			const staff = await requireStaff();
			const r = await withStaff(staff.id, (db) =>
				db
					.updateTable("live_class_recordings")
					.set({ shared: data.shared })
					.where("id", "=", data.id)
					.executeTakeFirst(),
			);
			if (!r.numUpdatedRows) return { ok: false, message: ADMIN_ONLY };
			return { ok: true };
		} catch (e) {
			return failed(e);
		}
	});
