import { Link } from "@tanstack/react-router";
import { GradeBadge, TonePill } from "#/components/dashboard/status-badge";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "#/components/ui/table";
import {
	KIND_LABEL,
	WORK_LABEL,
	WORK_TONE,
	workState,
} from "#/lib/assessment-status";
import type { StudentCoursework } from "#/lib/assessments";
import { formatDate } from "#/lib/format";

/* The projects and exercises assigned to the student, across their courses.
   Each links to the assessment, where it is opened, marked and its files
   are. */
export function CourseworkCard({
	coursework,
}: {
	coursework: StudentCoursework;
}) {
	const work = coursework.assignments;
	return (
		<Card>
			<CardHeader>
				<CardTitle>Assessments</CardTitle>
				<CardDescription>
					{work.length
						? "Projects and exercises assigned to them."
						: "Nothing assigned yet. Work is assigned from Assessments."}
				</CardDescription>
			</CardHeader>
			{work.length ? (
				<CardContent>
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>Work</TableHead>
								<TableHead>Status</TableHead>
								<TableHead className="text-right">Grade</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{work.map((w) => {
								const state = workState(w);
								return (
									<TableRow key={w.id}>
										<TableCell className="whitespace-normal">
											<Link
												to="/assessments/$id"
												params={{ id: w.assessment_id }}
												className="flex flex-col"
											>
												<span className="font-medium hover:underline">
													{w.title}
												</span>
												<span className="text-xs text-muted-foreground">
													{KIND_LABEL[w.kind]} · {w.course}
													{w.due_on ? ` · due ${formatDate(w.due_on)}` : ""}
												</span>
											</Link>
										</TableCell>
										<TableCell>
											<TonePill tone={WORK_TONE[state]}>
												{WORK_LABEL[state]}
											</TonePill>
										</TableCell>
										<TableCell className="text-right">
											<GradeBadge grade={w.grade} />
										</TableCell>
									</TableRow>
								);
							})}
						</TableBody>
					</Table>
				</CardContent>
			) : null}
		</Card>
	);
}
