import { Panel } from "#/components/dashboard/blocks";
import { OptionSelect } from "#/components/dashboard/option-select";
import { useApply } from "#/components/dashboard/use-apply";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "#/components/ui/table";
import { formatClock } from "#/lib/format";
import { formatMinutes } from "#/lib/live-class-status";
import {
	type LiveClassDetail,
	linkParticipant,
	type Participant,
} from "#/lib/live-classes";

const KIND_LABEL: Record<Participant["kind"], string> = {
	signed_in: "Google account",
	anonymous: "Guest",
	phone: "Phone",
};

/* Everyone Google Meet saw in the room. Students are matched by the name
   they joined with; anyone it couldn't place is linked here by hand. Shown
   only once a sync has found someone. */
export function ParticipantsPanel({ live: c }: { live: LiveClassDetail }) {
	if (!c.participants.length) return null;
	return (
		<Panel
			title="In the meeting"
			description="Everyone Google Meet saw. Students are matched by the name they joined with; link anyone it couldn't place."
		>
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>Joined as</TableHead>
						<TableHead className="hidden text-right sm:table-cell">
							Time in
						</TableHead>
						<TableHead>Student</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{c.participants.map((p) => (
						<TableRow key={p.id}>
							<TableCell className="whitespace-normal">
								<span className="flex flex-col">
									<span className="font-medium">{p.display_name}</span>
									<span className="text-xs text-muted-foreground">
										{KIND_LABEL[p.kind]}
										{p.first_joined_at
											? ` · ${formatClock(p.first_joined_at)}`
											: ""}
										{p.last_left_at ? `–${formatClock(p.last_left_at)}` : ""}
									</span>
								</span>
							</TableCell>
							<TableCell className="hidden text-right tabular-nums sm:table-cell">
								{formatMinutes(p.minutes)}
							</TableCell>
							<TableCell>
								<LinkSelect live={c} participant={p} />
							</TableCell>
						</TableRow>
					))}
				</TableBody>
			</Table>
		</Panel>
	);
}

const NOBODY = "none";

function LinkSelect({
	live: c,
	participant: p,
}: {
	live: LiveClassDetail;
	participant: Participant;
}) {
	const apply = useApply();
	return (
		<OptionSelect
			options={[
				{ label: "Not a student", value: NOBODY },
				...c.roster.map((r) => ({ label: r.full_name, value: r.enrolment_id })),
			]}
			value={p.enrolment_id ?? NOBODY}
			onChange={(v) => {
				const enrolment = v && v !== NOBODY ? v : null;
				if (enrolment === p.enrolment_id) return;
				apply(
					linkParticipant({ data: { id: p.id, enrolment } }),
					enrolment ? "Linked" : "Unlinked",
				);
			}}
			label={`Who ${p.display_name} is`}
			size="sm"
			className="max-w-48"
		/>
	);
}
