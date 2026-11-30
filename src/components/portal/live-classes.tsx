import { CalendarClockIcon, FileTextIcon, VideoIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { TonePill } from "#/components/dashboard/status-badge";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { formatWhen } from "#/lib/format";
import {
	CLASS_LABEL,
	CLASS_TONE,
	canJoin,
	classState,
	formatMinutes,
	JOIN_EARLY_MINUTES,
	lengthMinutes,
} from "#/lib/live-class-status";
import type { MyLiveClass } from "#/lib/portal";

/* A student's live classes in the portal: the next ones with a Join button
   that wakes up 15 minutes before the start, then the recent ones with how
   long they were in and any recording their tutor shared. The clock ticks
   every 30 seconds so the button opens without a reload. */

const RECENT = 5;

function useNow(every = 30_000) {
	const [now, setNow] = useState(() => Date.now());
	useEffect(() => {
		const t = setInterval(() => setNow(Date.now()), every);
		return () => clearInterval(t);
	}, [every]);
	return now;
}

export function MyLiveClasses({ classes }: { classes: MyLiveClass[] }) {
	const now = useNow();
	if (!classes.length) return null;

	const coming = classes.filter((c) => new Date(c.ends_at).getTime() > now);
	const held = classes
		.filter((c) => new Date(c.ends_at).getTime() <= now && !c.cancelled)
		.reverse()
		.slice(0, RECENT);

	return (
		<section className="flex flex-col gap-2">
			<h2 className="text-lg font-bold">Live classes</h2>
			<Card className="gap-0 py-0">
				<ul className="flex flex-col divide-y">
					{coming.length ? (
						coming.map((c) => <ClassRow key={c.id} live={c} now={now} />)
					) : (
						<li className="flex items-center gap-3 px-4 py-3.5 text-sm text-muted-foreground">
							<CalendarClockIcon aria-hidden className="size-4 shrink-0" />
							No classes scheduled. Your tutor will add the next one here.
						</li>
					)}
				</ul>
			</Card>
			{held.length ? (
				<>
					<h3 className="mt-2 text-sm font-semibold text-muted-foreground">
						Recent classes
					</h3>
					<Card className="gap-0 py-0">
						<ul className="flex flex-col divide-y">
							{held.map((c) => (
								<ClassRow key={c.id} live={c} now={now} />
							))}
						</ul>
					</Card>
				</>
			) : null}
		</section>
	);
}

function ClassRow({ live: c, now }: { live: MyLiveClass; now: number }) {
	const state = classState(c, now);
	const open = canJoin(state) && c.meet_url;
	return (
		<li className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:gap-3">
			<span className="flex min-w-0 flex-1 flex-col gap-1">
				<span className="truncate font-medium">{c.title}</span>
				<span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
					{c.course} · {formatWhen(c.starts_at)} ·{" "}
					{formatMinutes(lengthMinutes(c))}
					<TonePill tone={CLASS_TONE[state]}>{CLASS_LABEL[state]}</TonePill>
					{state === "ended" && c.synced
						? c.minutes
							? `You were in for ${formatMinutes(c.minutes)}`
							: "You weren't seen in this class"
						: null}
				</span>
				{c.agenda && state !== "ended" ? (
					<span className="line-clamp-2 text-xs text-muted-foreground">
						{c.agenda}
					</span>
				) : null}
				{c.recordings.length ? (
					<span className="flex flex-wrap gap-3 text-xs">
						{c.recordings.map((r) => (
							<a
								key={r.url}
								href={r.url}
								target="_blank"
								rel="noreferrer"
								className="inline-flex items-center gap-1 font-medium underline-offset-4 hover:underline"
							>
								{r.kind === "recording" ? (
									<VideoIcon aria-hidden className="size-3.5" />
								) : (
									<FileTextIcon aria-hidden className="size-3.5" />
								)}
								{r.kind === "recording" ? "Watch recording" : "Read transcript"}
							</a>
						))}
					</span>
				) : null}
			</span>
			{state === "upcoming" ? (
				<span className="text-xs text-muted-foreground sm:text-right">
					Opens {JOIN_EARLY_MINUTES} min before
				</span>
			) : null}
			{open ? (
				<Button
					size="sm"
					nativeButton={false}
					render={
						// biome-ignore lint/a11y/useAnchorContent: Base UI renders the button's icon and label inside this link
						<a href={c.meet_url ?? ""} target="_blank" rel="noreferrer" />
					}
				>
					<VideoIcon data-icon="inline-start" />
					Join class
				</Button>
			) : null}
		</li>
	);
}
