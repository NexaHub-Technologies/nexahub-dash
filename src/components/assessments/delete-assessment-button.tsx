import { useNavigate } from "@tanstack/react-router";
import { Trash2Icon } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "#/components/dashboard/confirm-dialog";
import { useApply } from "#/components/dashboard/use-apply";
import { Button } from "#/components/ui/button";
import { type AssessmentDetail, deleteAssessment } from "#/lib/assessments";

/* Deletes the work, and with it every student's uploads and grade for it. */
export function DeleteAssessmentButton({
	assessment: a,
}: {
	assessment: AssessmentDetail;
}) {
	const apply = useApply();
	const navigate = useNavigate();
	const [open, setOpen] = useState(false);

	return (
		<>
			<Button variant="outline" size="sm" onClick={() => setOpen(true)}>
				<Trash2Icon data-icon="inline-start" />
				Delete
			</Button>
			<ConfirmDialog
				open={open}
				onOpenChange={setOpen}
				title={`Delete “${a.title}”?`}
				description={
					a.assignments.length
						? `It is removed for all ${a.assignments.length} students it is assigned to, with their uploads and grades. This can't be undone.`
						: "Its brief and files are removed. This can't be undone."
				}
				cancelLabel="Keep it"
				confirmLabel="Delete"
				onConfirm={async () => {
					const ok = await apply(
						deleteAssessment({ data: a.id }),
						"Assessment deleted",
					);
					if (ok) {
						await navigate({
							to: "/assessments",
							search: { course: a.course_slug },
						});
					}
				}}
			/>
		</>
	);
}
