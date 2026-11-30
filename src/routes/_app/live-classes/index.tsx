import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { VideoIcon } from "lucide-react";
import { CourseFilter } from "#/components/dashboard/course-select";
import { EmptyState } from "#/components/dashboard/empty-state";
import { LinkTabs } from "#/components/dashboard/link-tabs";
import { Section } from "#/components/dashboard/section";
import { TonePill } from "#/components/dashboard/status-badge";
import { ScheduleClassButton } from "#/components/live-classes/dialogs";
import { Alert, AlertDescription, AlertTitle } from "#/components/ui/alert";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "#/components/ui/table";
import { formatCount, formatWhen } from "#/lib/format";
import {
	CLASS_LABEL,
	CLASS_TONE,
	classState,
	formatMinutes,
	lengthMinutes,
} from "#/lib/live-class-status";
import { type LiveClassRow, listLiveClasses } from "#/lib/live-classes";

type Search = { course?: string; past?: true };

export const Route = createFileRoute("/_app/live-classes/")({
	beforeLoad: ({ context }) => {
		if (context.staff.role !== "admin") throw redirect({ to: "/" });
	},
	validateSearch: (s: Record<string, unknown>): Search => ({
		...(typeof s.course === "string" && s.course ? { course: s.course } : {}),
		...(s.past === true || s.past === "true" ? { past: true as const } : {}),
	}),
	loaderDeps: ({ search }) => search,
	loader: ({ deps }) =>
		listLiveClasses({ data: { course: deps.course, past: deps.past } }),
	component: LiveClasses,
});

/* The timetable of live lessons on Google Meet: what's coming up, soonest
   first, and what has been held, latest first, with how many of the
   course's students came. */
function LiveClasses() {
	const { rows, courses, connected } = Route.useLoaderData();
	const search = Route.useSearch();
	const navigate = Route.useNavigate();

	return (
		<Section
			title="Live classes"
			description="Lessons taught on Google Meet. Schedule a class and everyone active on the course gets the link in their portal; afterwards, pull in who came and any recording."
			toolbar={
				<>
					<CourseFilter
						courses={courses}
						value={search.course}
						onChange={(v) =>
							navigate({
								search: (s) => ({
									...s,
									course: v ? String(v) : undefined,
								}),
							})
						}
					/>
					<ScheduleClassButton
						courses={courses}
						course={search.course}
						disabled={!connected}
					/>
				</>
			}
		>
			{connected ? null : (
				<Alert>
					<VideoIcon />
					<AlertTitle>Google Meet isn't connected</AlertTitle>
					<AlertDescription>
						Classes can't be scheduled until the server has the GOOGLE_MEET_*
						settings for the host account (see .env.example).
					</AlertDescription>
				</Alert>
			)}
			<LinkTabs
				label="Classes"
				tabs={[
					{
						key: "upcoming",
						label: "Upcoming",
						to: "/live-classes",
						search: { course: search.course },
						active: !search.past,
					},
					{
						key: "past",
						label: "Held",
						to: "/live-classes",
						search: { course: search.course, past: "true" },
						active: Boolean(search.past),
					},
				]}
			/>
			{rows.length ? (
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>Class</TableHead>
							<TableHead className="hidden md:table-cell">When</TableHead>
							<TableHead>Status</TableHead>
							<TableHead className="hidden text-right sm:table-cell">
								{search.past ? "Came" : "Students"}
							</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{rows.map((c) => (
							<ClassRow key={c.id} live={c} past={Boolean(search.past)} />
						))}
					</TableBody>
				</Table>
			) : (
				<EmptyState
					Icon={VideoIcon}
					title={search.past ? "No classes held yet" : "Nothing scheduled"}
				>
					{search.past
						? "Classes appear here once they have ended."
						: "Schedule a course's next lesson with Schedule class."}
				</EmptyState>
			)}
		</Section>
	);
}

function ClassRow({ live: c, past }: { live: LiveClassRow; past: boolean }) {
	const state = classState(c);
	return (
		<TableRow>
			<TableCell className="whitespace-normal">
				<Link
					to="/live-classes/$id"
					params={{ id: c.id }}
					className="flex flex-col"
				>
					<span className="font-medium hover:underline">{c.title}</span>
					<span className="text-xs text-muted-foreground">
						{c.course}
						<span className="md:hidden"> · {formatWhen(c.starts_at)}</span>
					</span>
				</Link>
			</TableCell>
			<TableCell className="hidden md:table-cell">
				<span className="flex flex-col">
					{formatWhen(c.starts_at)}
					<span className="text-xs text-muted-foreground">
						{formatMinutes(lengthMinutes(c))}
					</span>
				</span>
			</TableCell>
			<TableCell>
				<TonePill tone={CLASS_TONE[state]}>{CLASS_LABEL[state]}</TonePill>
			</TableCell>
			<TableCell className="hidden text-right tabular-nums sm:table-cell">
				{past ? (
					c.synced_at ? (
						`${formatCount(c.attended)} of ${formatCount(c.students)}`
					) : (
						<span className="text-muted-foreground">Not synced</span>
					)
				) : (
					formatCount(c.students)
				)}
			</TableCell>
		</TableRow>
	);
}
