import {
	ConferenceRecordsServiceClient,
	type protos,
	SpacesServiceClient,
} from "@google-apps/meet";
import { JWT, OAuth2Client } from "google-auth-library";

/* The one place this app talks to Google Meet, through Google's Meet REST
   API client (@google-apps/meet), over plain HTTPS rather than gRPC so it
   runs in a serverless function.

   Meetings are owned by one Google account, the host. The app acts as that
   account in one of two ways (.env.example):

     * an OAuth refresh token the host granted once (scripts/google-meet-auth.ts):
       GOOGLE_MEET_CLIENT_ID, GOOGLE_MEET_CLIENT_SECRET, GOOGLE_MEET_REFRESH_TOKEN
     * a Workspace service account with domain-wide delegation, acting as the host:
       GOOGLE_MEET_SERVICE_ACCOUNT (its JSON key) and GOOGLE_MEET_HOST (their email)

   The only scope asked for is meetings.space.created: the app can make
   spaces and read, change and end the ones it made, and nothing else in the
   host's account. */

const SCOPES = ["https://www.googleapis.com/auth/meetings.space.created"];

type Meet = {
	spaces: SpacesServiceClient;
	records: ConferenceRecordsServiceClient;
};
let meet: Meet | undefined;

function authClient() {
	const env = process.env;
	if (env.GOOGLE_MEET_SERVICE_ACCOUNT) {
		const key = JSON.parse(env.GOOGLE_MEET_SERVICE_ACCOUNT) as {
			client_email: string;
			private_key: string;
		};
		if (!env.GOOGLE_MEET_HOST) {
			throw new MeetError(
				"GOOGLE_MEET_HOST must name the Workspace user the service account acts as.",
			);
		}
		return new JWT({
			email: key.client_email,
			key: key.private_key,
			scopes: SCOPES,
			subject: env.GOOGLE_MEET_HOST,
		});
	}
	if (
		env.GOOGLE_MEET_CLIENT_ID &&
		env.GOOGLE_MEET_CLIENT_SECRET &&
		env.GOOGLE_MEET_REFRESH_TOKEN
	) {
		const client = new OAuth2Client({
			clientId: env.GOOGLE_MEET_CLIENT_ID,
			clientSecret: env.GOOGLE_MEET_CLIENT_SECRET,
		});
		client.setCredentials({ refresh_token: env.GOOGLE_MEET_REFRESH_TOKEN });
		return client;
	}
	return null;
}

export const meetConfigured = () =>
	Boolean(
		process.env.GOOGLE_MEET_SERVICE_ACCOUNT ||
			process.env.GOOGLE_MEET_REFRESH_TOKEN,
	);

function clients(): Meet {
	if (!meet) {
		const auth = authClient();
		if (!auth) {
			throw new MeetError(
				"Google Meet isn't connected yet. Set the GOOGLE_MEET_* settings (see .env.example).",
			);
		}
		const opts = { authClient: auth, fallback: true } as const;
		meet = {
			spaces: new SpacesServiceClient(opts),
			records: new ConferenceRecordsServiceClient(opts),
		};
	}
	return meet;
}

/* A refusal or failure from Meet, in words fit for the console. */
export class MeetError extends Error {}

/* gRPC status codes, which the REST client reports too */
const GRPC = {
	NOT_FOUND: 5,
	PERMISSION_DENIED: 7,
	FAILED_PRECONDITION: 9,
	UNAUTHENTICATED: 16,
};

async function call<T>(what: string, work: () => Promise<T>): Promise<T> {
	try {
		return await work();
	} catch (e) {
		if (e instanceof MeetError) throw e;
		const code = (e as { code?: number }).code;
		console.error(`Google Meet: ${what} failed:`, e);
		if (code === GRPC.UNAUTHENTICATED || code === GRPC.PERMISSION_DENIED) {
			throw new MeetError(
				"Google Meet refused the app's access. Reconnect the host account (scripts/google-meet-auth.ts).",
			);
		}
		if (code === GRPC.NOT_FOUND) {
			throw new MeetError("Google Meet has no record of that meeting.");
		}
		throw new MeetError(`Google Meet couldn't ${what}. Try again shortly.`);
	}
}

const AccessType = {
	OPEN: "OPEN",
	TRUSTED: "TRUSTED",
	RESTRICTED: "RESTRICTED",
} as const;

/* Who may walk straight in. Students sign in with their own Google
   accounts, outside any Workspace, so by default anyone with the link joins
   without knocking (OPEN). GOOGLE_MEET_ACCESS=TRUSTED makes outsiders ask the
   host to let them in. */
function accessType() {
	return process.env.GOOGLE_MEET_ACCESS === "TRUSTED"
		? AccessType.TRUSTED
		: AccessType.OPEN;
}

export type Space = { name: string; url: string; code: string | null };

/* Makes a new meeting space for a class. Recording and transcripts start
   themselves when GOOGLE_MEET_AUTO_RECORD=on; that needs a Workspace plan
   with Meet recording, so it is off unless asked for. */
export async function createSpace(): Promise<Space> {
	const auto = process.env.GOOGLE_MEET_AUTO_RECORD === "on";
	const config: protos.google.apps.meet.v2.ISpaceConfig = {
		accessType: accessType(),
		entryPointAccess: "ALL",
		...(auto
			? {
					artifactConfig: {
						recordingConfig: { autoRecordingGeneration: "ON" },
						transcriptionConfig: { autoTranscriptionGeneration: "ON" },
					},
				}
			: {}),
	};
	const [space] = await call("make a meeting", () =>
		clients().spaces.createSpace({ space: { config } }),
	);
	if (!space.name || !space.meetingUri) {
		throw new MeetError("Google Meet made a meeting without a link.");
	}
	return {
		name: space.name,
		url: space.meetingUri,
		code: space.meetingCode ?? null,
	};
}

/* Shuts a cancelled class's space: nobody gets in through its link. */
export async function lockSpace(name: string) {
	await call("lock the meeting", () =>
		clients().spaces.updateSpace({
			space: { name, config: { accessType: AccessType.RESTRICTED } },
			updateMask: { paths: ["config.access_type"] },
		}),
	);
}

/* Ends the meeting in progress, if there is one, and sends everyone out. */
export async function endConference(name: string) {
	await call("end the meeting", async () => {
		try {
			await clients().spaces.endActiveConference({ name });
		} catch (e) {
			// nobody in the meeting: nothing to end
			const code = (e as { code?: number }).code;
			if (code === GRPC.NOT_FOUND || code === GRPC.FAILED_PRECONDITION) return;
			throw e;
		}
	});
}

export type MeetParticipant = {
	meet_participant: string;
	display_name: string;
	kind: "signed_in" | "anonymous" | "phone";
	first_joined_at: string | null;
	last_left_at: string | null;
	minutes: number;
};

export type MeetRecording = {
	meet_name: string;
	kind: "recording" | "transcript";
	url: string | null;
	started_at: string | null;
	ended_at: string | null;
};

type Timestamp = protos.google.protobuf.ITimestamp | null | undefined;

export function timestampToIso(t: Timestamp): string | null {
	if (!t?.seconds && !t?.nanos) return null;
	const seconds = Number(t.seconds?.toString() ?? 0);
	return new Date(
		seconds * 1000 + Math.floor((t.nanos ?? 0) / 1e6),
	).toISOString();
}

const ms = (iso: string | null) => (iso ? new Date(iso).getTime() : null);

/* Everything Meet recorded for a space: each conference held in it (a new
   one starts whenever the room fills again after emptying), who was in it
   and for how long, and the recordings and transcripts.

   A signed-in person is one participant across every conference in the
   space, keyed by their Google user; a guest or phone caller is one per
   conference. Minutes are the sum of their sessions, an open session counting
   up to now. */
export async function readSpaceActivity(space: string, now = Date.now()) {
	const { records } = clients();
	const people = new Map<string, MeetParticipant>();
	const recordings: MeetRecording[] = [];

	await call("read the meeting's attendance", async () => {
		for await (const record of records.listConferenceRecordsAsync({
			filter: `space.name = "${space}"`,
		})) {
			if (!record.name) continue;

			for await (const p of records.listParticipantsAsync({
				parent: record.name,
				pageSize: 250,
			})) {
				if (!p.name) continue;
				let minutes = 0;
				for await (const s of records.listParticipantSessionsAsync({
					parent: p.name,
				})) {
					const start = ms(timestampToIso(s.startTime));
					const end = ms(timestampToIso(s.endTime)) ?? now;
					if (start !== null && end > start) minutes += (end - start) / 60_000;
				}
				const key = p.signedinUser?.user ?? p.name;
				const seen = people.get(key);
				const first = timestampToIso(p.earliestStartTime);
				const last = timestampToIso(p.latestEndTime);
				people.set(key, {
					meet_participant: key,
					display_name:
						p.signedinUser?.displayName ??
						p.anonymousUser?.displayName ??
						p.phoneUser?.displayName ??
						seen?.display_name ??
						"Unknown",
					kind: p.signedinUser
						? "signed_in"
						: p.phoneUser
							? "phone"
							: "anonymous",
					first_joined_at: earliest(seen?.first_joined_at ?? null, first),
					last_left_at: latest(seen?.last_left_at ?? null, last),
					minutes: (seen?.minutes ?? 0) + minutes,
				});
			}

			for await (const r of records.listRecordingsAsync({
				parent: record.name,
			})) {
				if (!r.name) continue;
				recordings.push({
					meet_name: r.name,
					kind: "recording",
					url: r.driveDestination?.exportUri ?? null,
					started_at: timestampToIso(r.startTime),
					ended_at: timestampToIso(r.endTime),
				});
			}
			for await (const t of records.listTranscriptsAsync({
				parent: record.name,
			})) {
				if (!t.name) continue;
				recordings.push({
					meet_name: t.name,
					kind: "transcript",
					url: t.docsDestination?.exportUri ?? null,
					started_at: timestampToIso(t.startTime),
					ended_at: timestampToIso(t.endTime),
				});
			}
		}
	});

	return {
		participants: [...people.values()].map((p) => ({
			...p,
			minutes: Math.round(p.minutes),
		})),
		recordings,
	};
}

function earliest(a: string | null, b: string | null) {
	if (!a) return b;
	if (!b) return a;
	return a < b ? a : b;
}
function latest(a: string | null, b: string | null) {
	if (!a) return b;
	if (!b) return a;
	return a > b ? a : b;
}
