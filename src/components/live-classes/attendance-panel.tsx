import { Link } from "@tanstack/react-router";
import { RefreshCwIcon, UsersIcon } from "lucide-react";
import { useState } from "react";
import { Panel, PanelEmpty } from "#/components/dashboard/blocks";
import { TonePill } from "#/components/dashboard/status-badge";
import { useApply } from "#/components/dashboard/use-apply";
import { Button } from "#/components/ui/button";
import { Spinner } from "#/components/ui/spinner";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "#/components/ui/table";
import { timeAgo } from "#/lib/format";
import {
	attended,
	formatMinutes,
	lengthMinutes,
} from "#/lib/live-class-status";
import { type LiveClassDetail, syncLiveClass } from "#/lib/live-classes";
import { STATUS_LABEL } from "#/lib/status";

/* Who on the course came to the class and for how long, with the button
   that pulls the figures in from Meet. Present means in for at least half
   the class. */
export function AttendancePanel({
	live: c,
	started,
}: {
	live: LiveClassDetail;
	/* has the class begun (so there may be something to sync)? */
	started: boolean;
}) {
	const apply = useApply();
	const [syncing, setSyncing] = useState(false);

	async function sync() {
		setSyncing(true);
		await apply(syncLiveClass({ data: c.id }), "Synced from Google Meet");
		setSyncing(false);
	}

	return (
		<Panel
			title="Attendance"
			description={
				c.synced_at
					? `Synced from Meet ${timeAgo(c.synced_at)}. Present means in for at least half the class.`
					: started
						? "Sync from Meet to see who came."
						: "Who came shows here once the class has started."
			}
			action={
				<Button
					variant="outline"
					size="sm"
					disabled={!started || c.cancelled || syncing}
					onClick={sync}
				>
					{syncing ? (
						<Spinner data-icon="inline-start" />
					) : (
						<RefreshCwIcon data-icon="inline-start" />
					)}
					Sync from Meet
				</Button>
			}
		>
			{c.roster.length ? (
				<Roster live={c} />
			) : (
				<PanelEmpty Icon={UsersIcon}>
					Nobody is active on this course yet.
				</PanelEmpty>
			)}
		</Panel>
	);
}

function Roster({ live: c }: { live: LiveClassDetail }) {
	const length = lengthMinutes(c);
	return (
		<Table>
			<TableHeader>
				<TableRow>
					<TableHead>Student</TableHead>
					<TableHead className="hidden text-right sm:table-cell">
						Time in
					</TableHead>
					<TableHead className="text-right">Attendance</TableHead>
				</TableRow>
			</TableHeader>
			<TableBody>
				{c.roster.map((r) => (
					<TableRow key={r.enrolment_id}>
						<TableCell className="whitespace-normal">
							<Link
								to="/students/$id"
								params={{ id: r.student_id }}
								className="flex flex-col"
							>
								<span className="font-medium hover:underline">
									{r.full_name}
								</span>
								{r.status !== "active" ? (
									<span className="text-xs text-muted-foreground">
										{STATUS_LABEL[r.status]}
									</span>
								) : null}
							</Link>
						</TableCell>
						<TableCell className="hidden text-right tabular-nums sm:table-cell">
							{r.minutes === null ? "—" : formatMinutes(r.minutes)}
						</TableCell>
						<TableCell className="text-right">
							{!c.synced_at ? (
								<span className="text-muted-foreground">—</span>
							) : attended(r.minutes, length) ? (
								<TonePill tone="success">Present</TonePill>
							) : r.minutes ? (
								<TonePill tone="warning">Partly</TonePill>
							) : (
								<TonePill tone="danger">Absent</TonePill>
							)}
						</TableCell>
					</TableRow>
				))}
			</TableBody>
		</Table>
	);
}
