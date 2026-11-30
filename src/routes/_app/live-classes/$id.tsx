import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { BanIcon, PhoneOffIcon } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "#/components/dashboard/confirm-dialog";
import { BackButton, PageHeader } from "#/components/dashboard/page-header";
import { TonePill } from "#/components/dashboard/status-badge";
import { useApply } from "#/components/dashboard/use-apply";
import { AttendancePanel } from "#/components/live-classes/attendance-panel";
import { EditClassButton } from "#/components/live-classes/dialogs";
import { MeetPanel } from "#/components/live-classes/meet-panel";
import { ParticipantsPanel } from "#/components/live-classes/participants-panel";
import { RecordingsPanel } from "#/components/live-classes/recordings-panel";
import { Button } from "#/components/ui/button";
import { formatWhen } from "#/lib/format";
import {
	CLASS_LABEL,
	CLASS_TONE,
	classState,
	formatMinutes,
	lengthMinutes,
} from "#/lib/live-class-status";
import {
	cancelLiveClass,
	endLiveClass,
	getLiveClass,
} from "#/lib/live-classes";

export const Route = createFileRoute("/_app/live-classes/$id")({
	beforeLoad: ({ context }) => {
		if (context.staff.role !== "admin") throw redirect({ to: "/" });
	},
	loader: async ({ params }) => {
		const c = await getLiveClass({ data: params.id });
		if (!c) throw notFound();
		return c;
	},
	component: LiveClassPage,
});

/* One live class: its Meet room, who on the course came and for how long,
   everyone Meet saw in the room (to match a nickname to a student by hand),
   and the recordings to share with the class. */
function LiveClassPage() {
	const c = Route.useLoaderData();
	const apply = useApply();
	const [confirm, setConfirm] = useState<"cancel" | "end" | null>(null);
	const state = classState(c);
	const ending = confirm === "end";

	return (
		<div className="page-opening is-bleed flex flex-col gap-5">
			<PageHeader
				title={c.title}
				meta={
					<>
						{c.course} · {formatWhen(c.starts_at)} ·{" "}
						{formatMinutes(lengthMinutes(c))}
						<TonePill tone={CLASS_TONE[state]}>{CLASS_LABEL[state]}</TonePill>
					</>
				}
				actions={
					<>
						<BackButton
							to="/live-classes"
							search={{
								course: c.course_slug,
								...(state === "ended" ? { past: true } : {}),
							}}
						>
							All classes
						</BackButton>
						<EditClassButton live={c} />
						{state === "live" ? (
							<Button
								variant="outline"
								size="sm"
								onClick={() => setConfirm("end")}
							>
								<PhoneOffIcon data-icon="inline-start" />
								End meeting
							</Button>
						) : null}
						{state === "upcoming" || state === "open" ? (
							<Button
								variant="outline"
								size="sm"
								onClick={() => setConfirm("cancel")}
							>
								<BanIcon data-icon="inline-start" />
								Cancel class
							</Button>
						) : null}
					</>
				}
			/>

			<div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
				<div className="flex min-w-0 flex-col gap-5">
					<AttendancePanel
						live={c}
						started={state === "live" || state === "ended"}
					/>
					<ParticipantsPanel live={c} />
				</div>
				<div className="flex min-w-0 flex-col gap-5">
					<MeetPanel live={c} />
					<RecordingsPanel live={c} />
				</div>
			</div>

			<ConfirmDialog
				open={confirm !== null}
				onOpenChange={(o) => !o && setConfirm(null)}
				title={
					ending ? "End the meeting for everyone?" : `Cancel “${c.title}”?`
				}
				description={
					ending
						? "Everyone still in the Meet room is sent out. They can rejoin with the link until the class's end time."
						: "Students see it as cancelled and lose the link, and the Meet room is locked. This can't be undone; schedule a new class instead."
				}
				cancelLabel="Go back"
				confirmLabel={ending ? "End meeting" : "Cancel class"}
				onConfirm={async () => {
					await apply(
						ending
							? endLiveClass({ data: c.id })
							: cancelLiveClass({ data: c.id }),
						ending ? "Meeting ended" : "Class cancelled",
					);
					setConfirm(null);
				}}
			/>
		</div>
	);
}
