import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { DownloadIcon } from "lucide-react";
import { BackButton, PageHeader } from "#/components/dashboard/page-header";
import { StatusBadge } from "#/components/dashboard/status-badge";
import { ApplicationAnswersCard } from "#/components/students/application-answers-card";
import { CourseworkCard } from "#/components/students/coursework-card";
import { DeleteStudentButton } from "#/components/students/delete-student-button";
import { DetailsCard } from "#/components/students/details-card";
import { EnrolmentsCard } from "#/components/students/enrolments-card";
import { FeesCard } from "#/components/students/fees-card";
import { LoginCard } from "#/components/students/login-card";
import { StatusHistoryCard } from "#/components/students/status-history-card";
import { Button } from "#/components/ui/button";
import { getStudentCoursework } from "#/lib/assessments";
import { formatDate } from "#/lib/format";
import { getStudent } from "#/lib/students";

export const Route = createFileRoute("/_app/students/$id")({
	beforeLoad: ({ context }) => {
		if (context.staff.role !== "admin") throw redirect({ to: "/" });
	},
	loader: async ({ params }) => {
		const [student, coursework] = await Promise.all([
			getStudent({ data: params.id }),
			getStudentCoursework({ data: params.id }),
		]);
		if (!student) throw notFound();
		return { student, coursework };
	},
	component: StudentPage,
});

/* One student's registry record: their courses, coursework, fees and
   history on the left; their details, portal login and application on the
   right. */
function StudentPage() {
	const { student: s, coursework } = Route.useLoaderData();

	return (
		<div className="page-opening is-bleed flex flex-col gap-5">
			<PageHeader
				title={s.full_name}
				meta={
					<>
						{s.enrolments.map((e) => (
							<StatusBadge key={e.id} status={e.status} />
						))}
						<span>Student since {formatDate(s.created_at)}</span>
					</>
				}
				actions={
					<>
						<BackButton to="/students">All students</BackButton>
						<Button
							variant="outline"
							size="sm"
							nativeButton={false}
							render={
								// a file download, not a page: the browser fetches it directly
								// biome-ignore lint/a11y/useAnchorContent: Base UI renders the button's icon and label inside this link
								<a
									href={`/students/${s.id}/record.pdf`}
									download
									aria-label="Download PDF record"
								/>
							}
						>
							<DownloadIcon data-icon="inline-start" />
							Download PDF
						</Button>
						<DeleteStudentButton student={s} />
					</>
				}
			/>

			<div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
				<div className="flex min-w-0 flex-col gap-5">
					<EnrolmentsCard student={s} />
					<CourseworkCard coursework={coursework} />
					<FeesCard student={s} />
					<StatusHistoryCard student={s} />
				</div>
				<div className="flex min-w-0 flex-col gap-5">
					<DetailsCard student={s} />
					<LoginCard student={s} coursework={coursework} />
					{s.application ? (
						<ApplicationAnswersCard application={s.application} />
					) : null}
				</div>
			</div>
		</div>
	);
}
