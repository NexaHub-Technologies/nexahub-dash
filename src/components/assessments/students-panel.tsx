import { Link } from "@tanstack/react-router";
import {
	LockIcon,
	LockOpenIcon,
	MoreHorizontalIcon,
	Trash2Icon,
	UsersIcon,
} from "lucide-react";
import { useState } from "react";
import { Panel, PanelEmpty } from "#/components/dashboard/blocks";
import { ConfirmDialog } from "#/components/dashboard/confirm-dialog";
import { GradeBadge, TonePill } from "#/components/dashboard/status-badge";
import { useApply } from "#/components/dashboard/use-apply";
import { Button } from "#/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "#/components/ui/table";
import { WORK_LABEL, WORK_TONE, workState } from "#/lib/assessment-status";
import {
	type AssessmentDetail,
	type AssignmentRow,
	removeAssignment,
	setAssignmentsOpen,
} from "#/lib/assessments";
import { formatDate } from "#/lib/format";
import { AssignButton, MarkDialog } from "./dialogs";

/* the student's own uploads, not files staff added for them */
const studentFiles = (g: AssignmentRow) => g.files.filter((f) => !f.staff);

/* Every student the work is assigned to, with the lock, their uploads and
   their grade, and the buttons to open, lock or assign it for many at once. */
export function StudentsPanel({
	assessment: a,
}: {
	assessment: AssessmentDetail;
}) {
	const apply = useApply();
	const locked = a.assignments.filter((g) => g.locked).length;
	const open = a.assignments.length - locked;

	const setAll = (to: boolean) =>
		apply(
			setAssignmentsOpen({ data: { assessmentId: a.id, open: to } }),
			to ? "Opened for everyone" : "Locked for everyone",
		);

	return (
		<Panel
			title="Students"
			description={
				a.assignments.length
					? `${open} open · ${locked} locked`
					: "Not assigned to anyone yet"
			}
			action={
				<div className="flex flex-wrap justify-end gap-2">
					{locked ? (
						<Button variant="outline" size="sm" onClick={() => setAll(true)}>
							<LockOpenIcon data-icon="inline-start" />
							Open for all
						</Button>
					) : null}
					{open ? (
						<Button variant="outline" size="sm" onClick={() => setAll(false)}>
							<LockIcon data-icon="inline-start" />
							Lock all
						</Button>
					) : null}
					<AssignButton assessment={a} />
				</div>
			}
		>
			{a.assignments.length ? (
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>Student</TableHead>
							<TableHead className="hidden sm:table-cell">Due</TableHead>
							<TableHead className="text-right">Grade</TableHead>
							<TableHead className="text-right">
								<span className="sr-only">Actions</span>
							</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{a.assignments.map((g) => (
							<StudentRow key={g.id} assessment={a} assignment={g} />
						))}
					</TableBody>
				</Table>
			) : (
				<PanelEmpty Icon={UsersIcon}>
					{a.unassigned.length
						? "Assign it to students on the course to get started."
						: "Nobody is enrolled on this course yet."}
				</PanelEmpty>
			)}
		</Panel>
	);
}

function StudentRow({
	assessment: a,
	assignment: g,
}: {
	assessment: AssessmentDetail;
	assignment: AssignmentRow;
}) {
	const apply = useApply();
	const [marking, setMarking] = useState(false);
	const [removing, setRemoving] = useState(false);
	const uploads = studentFiles(g).length;
	const state = workState({
		locked: g.locked,
		submitted: uploads > 0,
		grade: g.grade,
	});

	return (
		<TableRow>
			<TableCell className="whitespace-normal">
				<span className="flex flex-col items-start gap-1">
					<Link
						to="/students/$id"
						params={{ id: g.student_id }}
						className="font-medium hover:underline"
					>
						{g.full_name}
					</Link>
					<span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
						<TonePill tone={WORK_TONE[state]}>{WORK_LABEL[state]}</TonePill>
						{uploads
							? `${uploads} ${uploads === 1 ? "file" : "files"} uploaded`
							: null}
					</span>
				</span>
			</TableCell>
			<TableCell className="hidden whitespace-nowrap text-muted-foreground sm:table-cell">
				{g.due_on ? formatDate(g.due_on) : "—"}
			</TableCell>
			<TableCell className="text-right">
				<GradeBadge grade={g.grade} />
			</TableCell>
			<TableCell className="text-right">
				<div className="flex justify-end gap-1">
					<Button variant="outline" size="sm" onClick={() => setMarking(true)}>
						{g.grade === null ? "Grade" : "Review"}
					</Button>
					<DropdownMenu>
						<DropdownMenuTrigger
							render={
								<Button
									variant="ghost"
									size="icon-sm"
									aria-label={`More for ${g.full_name}`}
								>
									<MoreHorizontalIcon />
								</Button>
							}
						/>
						<DropdownMenuContent align="end">
							<DropdownMenuGroup>
								<DropdownMenuItem
									onClick={() =>
										apply(
											setAssignmentsOpen({
												data: {
													assessmentId: a.id,
													assignmentIds: [g.id],
													open: g.locked,
												},
											}),
											g.locked
												? `Opened for ${g.full_name}`
												: `Locked for ${g.full_name}`,
										)
									}
								>
									{g.locked ? <LockOpenIcon /> : <LockIcon />}
									{g.locked ? "Open for this student" : "Lock for this student"}
								</DropdownMenuItem>
							</DropdownMenuGroup>
							<DropdownMenuSeparator />
							<DropdownMenuGroup>
								<DropdownMenuItem
									variant="destructive"
									onClick={() => setRemoving(true)}
								>
									<Trash2Icon />
									Remove from this student
								</DropdownMenuItem>
							</DropdownMenuGroup>
						</DropdownMenuContent>
					</DropdownMenu>
				</div>
				<MarkDialog
					assessment={a}
					assignment={g}
					open={marking}
					onOpenChange={setMarking}
				/>
				<ConfirmDialog
					open={removing}
					onOpenChange={setRemoving}
					title={`Remove this work from ${g.full_name}?`}
					description={`Their uploads and grade for “${a.title}” are deleted. This can't be undone.`}
					cancelLabel="Keep it"
					confirmLabel="Remove"
					onConfirm={async () => {
						if (await apply(removeAssignment({ data: g.id }), "Removed")) {
							setRemoving(false);
						}
					}}
				/>
			</TableCell>
		</TableRow>
	);
}
