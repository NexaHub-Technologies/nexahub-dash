import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { BriefPanel } from "#/components/assessments/brief-panel";
import { DeleteAssessmentButton } from "#/components/assessments/delete-assessment-button";
import { EditAssessmentButton } from "#/components/assessments/dialogs";
import { StudentsPanel } from "#/components/assessments/students-panel";
import { BackButton, PageHeader } from "#/components/dashboard/page-header";
import { KIND_LABEL } from "#/lib/assessment-status";
import { getAssessment } from "#/lib/assessments";

export const Route = createFileRoute("/_app/assessments/$id")({
	beforeLoad: ({ context }) => {
		if (context.staff.role !== "admin") throw redirect({ to: "/" });
	},
	loader: async ({ params }) => {
		const a = await getAssessment({ data: params.id });
		if (!a) throw notFound();
		return a;
	},
	component: AssessmentPage,
});

/* One piece of work: its brief and files, and every student it is assigned
   to, with the lock, their uploads and their grade. */
function AssessmentPage() {
	const a = Route.useLoaderData();

	return (
		<div className="page-opening is-bleed flex flex-col gap-5">
			<PageHeader
				title={a.title}
				meta={`${KIND_LABEL[a.kind]} · ${a.course}`}
				actions={
					<>
						<BackButton to="/assessments" search={{ course: a.course_slug }}>
							All assessments
						</BackButton>
						<EditAssessmentButton assessment={a} />
						<DeleteAssessmentButton assessment={a} />
					</>
				}
			/>

			<div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
				<StudentsPanel assessment={a} />
				<BriefPanel assessment={a} />
			</div>
		</div>
	);
}
