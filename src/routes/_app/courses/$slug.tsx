import { createFileRoute, notFound } from "@tanstack/react-router";
import {
	CheckCircle2Icon,
	GraduationCapIcon,
	InboxIcon,
	WalletIcon,
} from "lucide-react";
import { ApplicationBadge } from "#/components/applications/application-badge";
import {
	ListRow,
	Panel,
	PanelEmpty,
	StatCard,
} from "#/components/dashboard/blocks";
import { BackButton } from "#/components/dashboard/page-header";
import { StatusBadge } from "#/components/dashboard/status-badge";
import { Avatar, AvatarFallback } from "#/components/ui/avatar";
import { getCourseMetrics } from "#/lib/catalogue";
import { formatCount, formatDate, initials, timeAgo } from "#/lib/format";

export const Route = createFileRoute("/_app/courses/$slug")({
	loader: async ({ params }) => {
		const course = await getCourseMetrics({ data: params.slug });
		if (!course) throw notFound();
		return course;
	},
	component: Course,
});

function Course() {
	const c = Route.useLoaderData();
	const { staff } = Route.useRouteContext();
	const isAdmin = staff.role === "admin";

	return (
		<div className="page-opening is-bleed flex flex-col gap-5">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<h1 className="text-2xl font-bold">{c.title}</h1>
				<BackButton to="/courses">All courses</BackButton>
			</div>

			<div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
				{isAdmin ? (
					<StatCard
						label="Applicants"
						value={formatCount(c.applicants)}
						Icon={InboxIcon}
						tone="brand"
						footer={`${formatCount(c.waiting)} waiting · ${formatCount(c.approved)} approved`}
					/>
				) : null}
				<StatCard
					label="Active students"
					value={formatCount(c.activeStudents)}
					Icon={GraduationCapIcon}
					tone="success"
				/>
				<StatCard
					label="Completed"
					value={formatCount(c.completed)}
					Icon={CheckCircle2Icon}
					tone="neutral"
				/>
				<StatCard
					label="Awaiting payment"
					value={formatCount(c.awaitingPayment)}
					Icon={WalletIcon}
					tone="warning"
				/>
			</div>

			<div className="grid items-start gap-6 xl:grid-cols-2">
				{isAdmin ? (
					<Panel title="Latest applicants">
						{c.recentApplicants.length ? (
							<ul className="flex flex-col">
								{c.recentApplicants.map((a) => (
									<ListRow
										key={a.id}
										leading={
											<Avatar className="size-9">
												<AvatarFallback>{initials(a.full_name)}</AvatarFallback>
											</Avatar>
										}
										title={a.full_name}
										trailing={
											<>
												<ApplicationBadge status={a.status} />
												<span>{timeAgo(a.created_at)}</span>
											</>
										}
									/>
								))}
							</ul>
						) : (
							<PanelEmpty Icon={InboxIcon}>No applications yet.</PanelEmpty>
						)}
					</Panel>
				) : null}

				<Panel
					title="Students on this course"
					to={isAdmin ? "/students" : undefined}
					search={{ course: c.slug }}
				>
					{c.students.length ? (
						<ul className="flex flex-col">
							{c.students.map((st) => (
								<ListRow
									key={st.id}
									leading={
										<Avatar className="size-9">
											<AvatarFallback>{initials(st.full_name)}</AvatarFallback>
										</Avatar>
									}
									title={st.full_name}
									subtitle={
										st.starts_on
											? `Started ${formatDate(st.starts_on)}`
											: undefined
									}
									trailing={<StatusBadge status={st.status} />}
									to={isAdmin ? `/students/${st.id}` : undefined}
								/>
							))}
						</ul>
					) : (
						<PanelEmpty Icon={GraduationCapIcon}>
							Nobody is enrolled yet. Approving an application enrols the
							student here.
						</PanelEmpty>
					)}
				</Panel>
			</div>
		</div>
	);
}
