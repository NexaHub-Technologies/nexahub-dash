import {
	createFileRoute,
	Link,
	notFound,
	redirect,
} from "@tanstack/react-router";
import { CheckIcon, XIcon } from "lucide-react";
import { ApplicationBadge } from "#/components/applications/application-badge";
import { ApproveDialog } from "#/components/applications/approve-dialog";
import { DeclineDialog } from "#/components/applications/decline-dialog";
import { DetailList } from "#/components/dashboard/detail-list";
import { BackButton, PageHeader } from "#/components/dashboard/page-header";
import { Alert, AlertDescription, AlertTitle } from "#/components/ui/alert";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { type ApplicationDetail, getApplication } from "#/lib/applications";
import { formatDate, timeAgo, yesNo } from "#/lib/format";

export const Route = createFileRoute("/_app/applications/$id")({
	beforeLoad: ({ context }) => {
		if (context.staff.role !== "admin") throw redirect({ to: "/" });
	},
	loader: async ({ params }) => {
		const a = await getApplication({ data: params.id });
		if (!a) throw notFound();
		return a;
	},
	component: ApplicationPage,
});

/* what the applicant told us, grouped as the website's form asks it; an
   optional answer left blank is left out */
function answerSections(a: ApplicationDetail) {
	const optional = (label: string, v: string): [string, string][] =>
		v ? [[label, v]] : [];
	return [
		{
			title: "Personal details",
			rows: [
				["Full name", a.full_name],
				["Email", a.email],
				["Phone", a.phone],
				["Gender", a.gender],
				["Employment", a.employment],
			],
		},
		{
			title: "Course",
			rows: [
				["Course", a.course],
				["Training mode", a.mode],
			],
		},
		{
			title: "Background",
			rows: [
				["Has experience", yesNo(a.has_experience)],
				...optional("Experience", a.experience_detail),
				["Has a laptop", yesNo(a.has_laptop)],
				["Heard about us from", a.heard_from],
			],
		},
		{
			title: "Commitment",
			rows: [
				["Can commit to the schedule", yesNo(a.can_commit)],
				["Updates by email and SMS", yesNo(a.notify_consent)],
				...optional("Comments", a.comments),
			],
		},
	] satisfies { title: string; rows: [string, string][] }[];
}

/* One application: approve or decline it while it is new, or see how it
   was settled; then everything the applicant filled in. */
function ApplicationPage() {
	const a = Route.useLoaderData();

	return (
		<div className="page-opening is-bleed flex flex-col gap-5">
			<PageHeader
				title={a.full_name}
				badge={<ApplicationBadge status={a.status} />}
				meta={`Applied for ${a.course} · ${timeAgo(a.created_at)}`}
				actions={<BackButton to="/applications">All applications</BackButton>}
			/>

			{a.status === "new" ? (
				<Card>
					<CardHeader>
						<CardTitle>Review</CardTitle>
						<CardDescription>
							Approving enrols {a.full_name.split(" ")[0]} in {a.course} and
							invoices the fee. They become active once they pay.
						</CardDescription>
					</CardHeader>
					<CardContent className="flex flex-wrap gap-2">
						<ApproveDialog application={a} />
						<DeclineDialog application={a} />
					</CardContent>
				</Card>
			) : (
				<Outcome application={a} />
			)}

			<div className="grid gap-5 lg:grid-cols-2">
				{answerSections(a).map((s) => (
					<Card key={s.title}>
						<CardHeader>
							<CardTitle>{s.title}</CardTitle>
						</CardHeader>
						<CardContent>
							<DetailList rows={s.rows} wide />
						</CardContent>
					</Card>
				))}
			</div>
		</div>
	);
}

/* How a reviewed application was settled, and by whom. */
function Outcome({ application: a }: { application: ApplicationDetail }) {
	return (
		<Alert>
			{a.status === "approved" ? <CheckIcon /> : <XIcon />}
			<AlertTitle className="capitalize">
				{a.status}
				{a.reviewer ? ` by ${a.reviewer}` : ""}
				{a.reviewed_at ? `, ${formatDate(a.reviewed_at)}` : ""}
			</AlertTitle>
			<AlertDescription>
				{a.status === "declined" ? (
					a.decline_reason || "No reason given."
				) : a.student_id ? (
					<Link
						to="/students/$id"
						params={{ id: a.student_id }}
						className="underline underline-offset-4"
					>
						Open their registry record
					</Link>
				) : (
					"Enrolled."
				)}
			</AlertDescription>
		</Alert>
	);
}
