import { useNavigate } from "@tanstack/react-router";
import { Trash2Icon } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "#/components/dashboard/confirm-dialog";
import { useApply } from "#/components/dashboard/use-apply";
import { Button } from "#/components/ui/button";
import { deleteStudent, type StudentDetail } from "#/lib/students";

/* Deletes the student outright, after saying exactly what goes with them.
   Meant for a mistake; a student who has paid is refused by the database
   and should be withdrawn instead. */
export function DeleteStudentButton({
	student: s,
}: {
	student: StudentDetail;
}) {
	const apply = useApply();
	const navigate = useNavigate();
	const [open, setOpen] = useState(false);
	const [pending, setPending] = useState(false);

	async function remove() {
		setPending(true);
		const ok = await apply(
			deleteStudent({ data: s.id }),
			`${s.full_name} deleted`,
		);
		setPending(false);
		setOpen(false);
		if (ok) await navigate({ to: "/students" });
	}

	return (
		<>
			<Button variant="outline" size="sm" onClick={() => setOpen(true)}>
				<Trash2Icon data-icon="inline-start" />
				Delete
			</Button>
			<ConfirmDialog
				open={open}
				onOpenChange={setOpen}
				title={`Delete ${s.full_name}?`}
				description="Their enrolments, unpaid invoices, assessments, uploaded files and portal login are deleted with them. This can't be undone. Their application is kept. A student who has paid can't be deleted: set their status to Withdrawn instead."
				cancelLabel="Keep student"
				confirmLabel="Delete student"
				pending={pending}
				onConfirm={remove}
			/>
		</>
	);
}
