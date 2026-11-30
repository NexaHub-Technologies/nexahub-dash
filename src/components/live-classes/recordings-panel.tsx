import { ExternalLinkIcon, FileTextIcon, VideoIcon } from "lucide-react";
import { Panel, PanelEmpty } from "#/components/dashboard/blocks";
import { useApply } from "#/components/dashboard/use-apply";
import { Button } from "#/components/ui/button";
import { formatClock } from "#/lib/format";
import {
	type LiveClassDetail,
	type Recording,
	shareRecording,
} from "#/lib/live-classes";

const LABEL: Record<Recording["kind"], string> = {
	recording: "Recording",
	transcript: "Transcript",
};

/* What Meet recorded, each with a switch to show it to the course's
   students in their portals. */
export function RecordingsPanel({ live: c }: { live: LiveClassDetail }) {
	return (
		<Panel
			title="Recordings"
			description="Shared ones appear in students' portals. Students also need access to the file in Google Drive."
		>
			{c.recordings.length ? (
				<ul className="flex flex-col divide-y">
					{c.recordings.map((r) => (
						<RecordingRow key={r.id} recording={r} />
					))}
				</ul>
			) : (
				<PanelEmpty Icon={VideoIcon}>
					{c.synced_at
						? "Meet made no recording or transcript."
						: "Recordings show here after a sync."}
				</PanelEmpty>
			)}
		</Panel>
	);
}

function RecordingRow({ recording: r }: { recording: Recording }) {
	const apply = useApply();
	const Icon = r.kind === "recording" ? VideoIcon : FileTextIcon;
	return (
		<li className="flex items-center gap-3 py-2.5">
			<Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
			<span className="flex min-w-0 flex-1 flex-col text-sm">
				{r.url ? (
					<a
						href={r.url}
						target="_blank"
						rel="noreferrer"
						className="inline-flex items-center gap-1 font-medium hover:underline"
					>
						{LABEL[r.kind]}
						<ExternalLinkIcon aria-hidden className="size-3" />
					</a>
				) : (
					<span className="font-medium">{LABEL[r.kind]}</span>
				)}
				<span className="text-xs text-muted-foreground">
					{r.started_at ? formatClock(r.started_at) : "Processing"}
				</span>
			</span>
			<Button
				variant={r.shared ? "secondary" : "outline"}
				size="sm"
				disabled={!r.url}
				onClick={() =>
					apply(
						shareRecording({ data: { id: r.id, shared: !r.shared } }),
						r.shared ? "Hidden from students" : "Shared with students",
					)
				}
			>
				{r.shared ? "Shared" : "Share"}
			</Button>
		</li>
	);
}
