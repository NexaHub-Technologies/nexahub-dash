import { randomUUID } from "node:crypto";
import { createServerFn } from "@tanstack/react-start";
import { sql } from "kysely";
import type { AssessmentKind, Grade } from "./assessment-status";
import { requireStudent } from "./auth";
import { withStaff } from "./db.server";
import {
	keyName,
	sizeProblem,
	type UploadTicket,
	uploadRequest,
} from "./files";
import { neonAuth } from "./neon-auth.server";
import { type Outcome, refusal } from "./outcome";
import { iso, isoOrNull, uuid } from "./parse";
import { removeStored, signUpload, storedSize } from "./storage.server";

/* The student portal: a student's own projects and exercises. Everything
   here goes through the database's my_* functions, which start from the
   signed-in student's own row, so there is no id a student could change to
   reach someone else's work. A locked piece of work comes back with its
   title and nothing more. */

export type MyWork = {
	id: string;
	course: string;
	kind: AssessmentKind;
	title: string;
	brief: string | null;
	locked: boolean;
	due_on: string | null;
	grade: Grade | null;
	feedback: string | null;
	marked_at: string | null;
	submitted_at: string | null;
};

export type MyFile = {
	id: string;
	/* the brief's, the student's own upload, or one staff added */
	source: "brief" | "mine" | "staff";
	name: string;
	size_bytes: number;
	created_at: string;
};

const toWork = (r: Record<string, unknown>): MyWork => ({
	id: String(r.id),
	course: String(r.course),
	kind: r.kind as AssessmentKind,
	title: String(r.title),
	brief: (r.brief as string | null) ?? null,
	locked: Boolean(r.locked),
	due_on: (r.due_on as string | null) ?? null,
	grade: (r.grade as Grade | null) ?? null,
	feedback: (r.feedback as string | null) ?? null,
	marked_at: isoOrNull(r.marked_at),
	submitted_at: isoOrNull(r.submitted_at),
});

const WORK = sql`id, course, kind::text, title, brief, locked,
	due_on::text, grade::text, feedback, marked_at, submitted_at`;

export const listMyWork = createServerFn({ method: "GET" }).handler(
	async (): Promise<MyWork[]> => {
		const student = await requireStudent();
		const { rows } = await withStaff(student.auth_id, (db) =>
			sql<
				Record<string, unknown>
			>`select ${WORK} from public.my_assignments()`.execute(db),
		);
		return rows.map(toWork);
	},
);

export const getMyWork = createServerFn({ method: "GET" })
	.validator((id: unknown) => uuid(id))
	.handler(
		async ({ data: id }): Promise<{ work: MyWork; files: MyFile[] } | null> => {
			const student = await requireStudent();
			if (!id) return null;
			return withStaff(student.auth_id, async (db) => {
				const { rows } = await sql<Record<string, unknown>>`
					select ${WORK} from public.my_assignments() where id = ${id}`.execute(
					db,
				);
				const work = rows[0];
				if (!work) return null;
				const { rows: files } = await sql<Record<string, unknown>>`
					select id, source, name, size_bytes, created_at
					from public.my_assignment_files(${id}::uuid)`.execute(db);
				return {
					work: toWork(work),
					files: files.map((f) => ({
						id: String(f.id),
						source: f.source as MyFile["source"],
						name: String(f.name),
						size_bytes: Number(f.size_bytes),
						created_at: iso(f.created_at),
					})),
				};
			});
		},
	);

const folder = (assignment: string) => `submissions/${assignment}/`;

/* Signs a link for one file of the student's work. Only for work that is
   theirs, open and not yet marked; the database checks the same again when
   the upload is recorded. */
export const startSubmission = createServerFn({ method: "POST" })
	.validator(uploadRequest)
	.handler(async ({ data }): Promise<Outcome<UploadTicket>> => {
		const problem = sizeProblem(data.size);
		if (problem) return { ok: false, message: problem };
		try {
			const student = await requireStudent();
			const { rows } = await withStaff(student.auth_id, (db) =>
				sql<{ locked: boolean; grade: string | null }>`
					select locked, grade::text from public.my_assignments() where id = ${data.id}`.execute(
					db,
				),
			);
			const work = rows[0];
			if (!work || work.locked) {
				return { ok: false, message: "This work isn't open to you." };
			}
			if (work.grade !== null) {
				return {
					ok: false,
					message: "This work has been graded. Ask your tutor to reopen it.",
				};
			}
			const key = `${folder(data.id)}${randomUUID()}/${keyName(data.name)}`;
			return {
				ok: true,
				data: { ...(await signUpload(key, data.type)), key },
			};
		} catch (e) {
			return refusal(e);
		}
	});

export const finishSubmission = createServerFn({ method: "POST" })
	.validator((d: unknown) => ({
		...uploadRequest(d),
		key: String((d as { key?: unknown })?.key ?? ""),
	}))
	.handler(async ({ data }): Promise<Outcome> => {
		if (!data.id || !data.key.startsWith(folder(data.id))) {
			return { ok: false, message: "That upload doesn't belong here." };
		}
		try {
			const student = await requireStudent();
			const size = await storedSize(data.key);
			if (!size) {
				return { ok: false, message: "The file didn't arrive. Try again." };
			}
			await withStaff(student.auth_id, (db) =>
				sql`select public.my_submit_file(${data.id}::uuid, ${data.name}, ${data.key},
					${size}, ${data.type})`.execute(db),
			);
			return { ok: true };
		} catch (e) {
			return refusal(e);
		}
	});

export const removeSubmission = createServerFn({ method: "POST" })
	.validator((id: unknown) => uuid(id))
	.handler(async ({ data: id }): Promise<Outcome> => {
		try {
			const student = await requireStudent();
			const { rows } = await withStaff(student.auth_id, (db) =>
				sql<{
					key: string;
				}>`select public.my_remove_file(${id}::uuid) as key`.execute(db),
			);
			if (rows[0]?.key) await removeStored([rows[0].key]);
			return { ok: true };
		} catch (e) {
			return refusal(e);
		}
	});

/* The student swaps the password the admin gave them for their own. Neon
   Auth checks the current one and signs their other devices out. */
export const changeMyPassword = createServerFn({ method: "POST" })
	.validator((d: unknown) => {
		const o = (d ?? {}) as Record<string, unknown>;
		return { current: String(o.current ?? ""), next: String(o.next ?? "") };
	})
	.handler(async ({ data }): Promise<Outcome> => {
		if (data.next.length < 10) {
			return {
				ok: false,
				message: "Use at least 10 characters for the new password.",
			};
		}
		if (data.next === data.current) {
			return { ok: false, message: "Choose a different password." };
		}
		try {
			await requireStudent();
			const { error } = await neonAuth().changePassword({
				currentPassword: data.current,
				newPassword: data.next,
				revokeOtherSessions: true,
			});
			if (error) {
				if (error.status === 400 || error.status === 401) {
					return {
						ok: false,
						message: "That isn't your current password.",
					};
				}
				console.error("password change failed:", error.status, error.message);
				return {
					ok: false,
					message: "Could not change the password. Try again shortly.",
				};
			}
			return { ok: true };
		} catch (e) {
			return refusal(e);
		}
	});

export type MyLiveClass = {
	id: string;
	course: string;
	title: string;
	agenda: string;
	starts_at: string;
	ends_at: string;
	cancelled: boolean;
	/* null once cancelled */
	meet_url: string | null;
	/* how long they were in it, once the class has been synced */
	minutes: number | null;
	synced: boolean;
	recordings: {
		kind: "recording" | "transcript";
		url: string;
		started_at: string | null;
	}[];
};

/* The live classes of the courses the student is active on, from the last
   60 days on, soonest first. */
export const listMyLiveClasses = createServerFn({ method: "GET" }).handler(
	async (): Promise<MyLiveClass[]> => {
		const student = await requireStudent();
		const { rows } = await withStaff(student.auth_id, (db) =>
			sql<Record<string, unknown>>`
				select id, course, title, agenda, starts_at, ends_at, cancelled,
					meet_url, minutes, synced, recordings
				from public.my_live_classes()`.execute(db),
		);
		return rows.map((r) => ({
			id: String(r.id),
			course: String(r.course),
			title: String(r.title),
			agenda: String(r.agenda ?? ""),
			starts_at: iso(r.starts_at),
			ends_at: iso(r.ends_at),
			cancelled: Boolean(r.cancelled),
			meet_url: (r.meet_url as string | null) ?? null,
			minutes: r.minutes === null ? null : Number(r.minutes),
			synced: Boolean(r.synced),
			recordings: (r.recordings as MyLiveClass["recordings"]) ?? [],
		}));
	},
);
