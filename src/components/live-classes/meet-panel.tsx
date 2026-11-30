import { CopyIcon, VideoIcon } from "lucide-react";
import { Panel } from "#/components/dashboard/blocks";
import { copyText } from "#/components/dashboard/copy-text";
import { Button } from "#/components/ui/button";
import type { LiveClassDetail } from "#/lib/live-classes";

/* The class's Meet room: its link, joining as host, and what it covers. */
export function MeetPanel({ live: c }: { live: LiveClassDetail }) {
	return (
		<Panel title="Google Meet">
			<div className="flex flex-col gap-3 text-sm">
				{c.cancelled ? (
					<p className="text-muted-foreground">
						This class was cancelled. Its Meet room is locked and students no
						longer see the link.
					</p>
				) : (
					<>
						<a
							href={c.meet_url}
							target="_blank"
							rel="noreferrer"
							className="break-all font-medium underline-offset-4 hover:underline"
						>
							{c.meet_url}
						</a>
						<div className="flex flex-wrap gap-2">
							<Button
								size="sm"
								nativeButton={false}
								render={
									// biome-ignore lint/a11y/useAnchorContent: Base UI renders the button's icon and label inside this link
									<a href={c.meet_url} target="_blank" rel="noreferrer" />
								}
							>
								<VideoIcon data-icon="inline-start" />
								Join as host
							</Button>
							<Button
								variant="outline"
								size="sm"
								onClick={() => copyText(c.meet_url, "Link copied")}
							>
								<CopyIcon data-icon="inline-start" />
								Copy link
							</Button>
						</div>
						<p className="text-xs text-muted-foreground">
							Students see the link in their portal from 15 minutes before the
							start.
						</p>
					</>
				)}
				{c.agenda ? (
					<p className="border-t pt-3 break-words whitespace-pre-wrap">
						{c.agenda}
					</p>
				) : null}
			</div>
		</Panel>
	);
}
