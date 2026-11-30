import { useState } from "react";
import { ConfirmDialog } from "#/components/dashboard/confirm-dialog";
import { OptionSelect } from "#/components/dashboard/option-select";
import { useApply } from "#/components/dashboard/use-apply";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { formatDate } from "#/lib/format";
import {
	type EnrolmentStatus,
	isStatus,
	STATUS_LABEL,
	STATUSES,
} from "#/lib/status";
import { type StudentDetail, setEnrolmentStatus } from "#/lib/students";

type Enrolment = StudentDetail["enrolments"][number];

const STATUS_OPTIONS = STATUSES.map((v) => ({
	label: STATUS_LABEL[v],
	value: v,
}));

/* The student's status on each of their courses, changed in place. */
export function EnrolmentsCard({ student: s }: { student: StudentDetail }) {
	return (
		<Card>
			<CardHeader>
				<CardTitle>Courses</CardTitle>
				<CardDescription>
					Their status on each course. Paying the first instalment makes an
					awaiting student active.
				</CardDescription>
			</CardHeader>
			<CardContent className="flex flex-col divide-y">
				{s.enrolments.map((e) => (
					<EnrolmentRow key={e.id} student={s} enrolment={e} />
				))}
			</CardContent>
		</Card>
	);
}

/* Withdrawing or completing asks first; the other statuses apply at once. */
function EnrolmentRow({
	student,
	enrolment: e,
}: {
	student: StudentDetail;
	enrolment: Enrolment;
}) {
	const apply = useApply();
	const [confirm, setConfirm] = useState<EnrolmentStatus | null>(null);

	const change = (status: EnrolmentStatus) =>
		apply(
			setEnrolmentStatus({ data: { enrolmentId: e.id, status } }),
			`${student.full_name} is now ${STATUS_LABEL[status].toLowerCase()} on ${e.course}`,
		);

	return (
		<div className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
			<div className="flex flex-col">
				<span className="font-medium">{e.course}</span>
				<span className="text-xs text-muted-foreground">
					{e.starts_on
						? `Starts ${formatDate(e.starts_on)}`
						: `Enrolled ${formatDate(e.created_at)}`}
				</span>
			</div>
			<OptionSelect
				options={STATUS_OPTIONS}
				value={e.status}
				onChange={(v) => {
					if (!isStatus(v) || v === e.status) return;
					if (v === "withdrawn" || v === "completed") setConfirm(v);
					else change(v);
				}}
				label={`Status on ${e.course}`}
				size="sm"
				className="min-w-44"
			/>
			<ConfirmDialog
				size="sm"
				open={confirm !== null}
				onOpenChange={(o) => !o && setConfirm(null)}
				title={`Mark ${student.full_name} as ${confirm ? STATUS_LABEL[confirm].toLowerCase() : ""}?`}
				description={
					confirm === "withdrawn"
						? `They leave ${e.course}. Their record and payments stay, and you can change this back.`
						: `They finish ${e.course}. You can change this back if it was a mistake.`
				}
				destructive={confirm === "withdrawn"}
				confirmLabel="Confirm"
				onConfirm={() => {
					if (confirm) change(confirm);
					setConfirm(null);
				}}
			/>
		</div>
	);
}
