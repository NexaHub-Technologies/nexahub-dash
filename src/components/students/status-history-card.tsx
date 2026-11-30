import { StatusBadge } from "#/components/dashboard/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { formatDate } from "#/lib/format";
import { isStatus } from "#/lib/status";
import type { StudentDetail } from "#/lib/students";

/* Every change of the student's status on a course, oldest first, from the
   audit log. */
export function StatusHistoryCard({ student: s }: { student: StudentDetail }) {
	const courseTitle = (slug: string) =>
		s.enrolments.find((e) => e.course_slug === slug)?.course ?? slug;

	return (
		<Card>
			<CardHeader>
				<CardTitle>Status history</CardTitle>
			</CardHeader>
			<CardContent>
				{s.history.length ? (
					<ol className="flex flex-col gap-3 text-sm">
						{s.history.map((h) => (
							<li
								key={`${h.enrolment_id}-${h.at}-${h.to_status}`}
								className="flex flex-wrap items-center gap-2"
							>
								<span className="w-28 shrink-0 text-muted-foreground">
									{formatDate(h.at)}
								</span>
								<span className="text-muted-foreground">
									{courseTitle(h.course_slug)}:
								</span>
								{h.from_status && isStatus(h.from_status) ? (
									<>
										<StatusBadge status={h.from_status} />
										<span aria-hidden>→</span>
									</>
								) : (
									<span className="text-muted-foreground">enrolled as</span>
								)}
								{isStatus(h.to_status) ? (
									<StatusBadge status={h.to_status} />
								) : (
									h.to_status
								)}
								{h.actor_name ? (
									<span className="text-muted-foreground">
										by {h.actor_name}
									</span>
								) : null}
							</li>
						))}
					</ol>
				) : (
					<p className="text-sm text-muted-foreground">No changes yet.</p>
				)}
			</CardContent>
		</Card>
	);
}
