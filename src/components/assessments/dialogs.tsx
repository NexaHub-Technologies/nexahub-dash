import { useNavigate } from "@tanstack/react-router";
import { PencilIcon, PlusIcon, UserPlusIcon } from "lucide-react";
import { useState } from "react";
import { CourseField } from "#/components/dashboard/course-select";
import {
	CheckboxField,
	InputField,
	SelectField,
	TextareaField,
} from "#/components/dashboard/fields";
import { FileList, UploadButton } from "#/components/dashboard/files";
import { FormDialog } from "#/components/dashboard/form-dialog";
import { useApply } from "#/components/dashboard/use-apply";
import { Button } from "#/components/ui/button";
import { toast } from "#/components/ui/toast";
import {
	type AssessmentKind,
	GRADE_LABEL,
	GRADES,
	type Grade,
	isGrade,
	isKind,
	KIND_LABEL,
} from "#/lib/assessment-status";
import {
	type AssessmentDetail,
	type AssignmentRow,
	assignStudents,
	createAssessment,
	deleteFile,
	finishUpload,
	markAssignment,
	startUpload,
	updateAssessment,
} from "#/lib/assessments";
import { STATUS_LABEL } from "#/lib/status";

/* The assessment actions: typing a piece of work into a course's track,
   changing it, assigning it, and marking one student's work. The database
   decides what is allowed (a grade outside the four, a student from
   another course) and its reason is shown when it refuses. */

const KINDS: { label: string; value: AssessmentKind }[] = [
	{ label: KIND_LABEL.project, value: "project" },
	{ label: KIND_LABEL.exercise, value: "exercise" },
];

const GRADE_OPTIONS = [
	{ label: "Not graded yet", value: "" },
	...GRADES.map((v) => ({ label: GRADE_LABEL[v], value: v as string })),
];

function KindField({
	value,
	onChange,
}: {
	value: AssessmentKind;
	onChange: (k: AssessmentKind) => void;
}) {
	return (
		<SelectField
			id="as-kind"
			label="Type"
			options={KINDS}
			value={value}
			onChange={(v) => onChange(isKind(v) ? v : "project")}
		/>
	);
}

function TitleBrief({
	title = "",
	brief = "",
}: {
	title?: string;
	brief?: string;
}) {
	return (
		<>
			<InputField
				id="as-title"
				name="title"
				label="Title"
				defaultValue={title}
				required
				maxLength={160}
			/>
			<TextareaField
				id="as-brief"
				name="brief"
				label="Brief"
				defaultValue={brief}
				maxLength={5000}
				rows={5}
				description="What the student has to do. They see it once the work is open to them. Files are added after saving."
			/>
		</>
	);
}

/* Types a new project or exercise into a course's track, then opens it so
   files can be added. */
export function NewAssessmentButton({
	courses,
	course,
}: {
	courses: { slug: string; title: string }[];
	course?: string;
}) {
	const navigate = useNavigate();
	const [slug, setSlug] = useState(course ?? "");
	const [kind, setKind] = useState<AssessmentKind>("project");

	async function onSubmit(f: FormData) {
		const r = await createAssessment({
			data: {
				course: slug,
				kind,
				title: f.get("title"),
				brief: f.get("brief"),
				assign: f.get("assign") === "on",
			},
		});
		if (!r.ok) {
			toast.add({ title: "Not added", description: r.message, type: "error" });
			return false;
		}
		toast.add({
			title: `${KIND_LABEL[kind]} added`,
			description: r.note,
			type: "success",
		});
		await navigate({ to: "/assessments/$id", params: { id: r.data.id } });
		return true;
	}

	return (
		<FormDialog
			trigger={
				<Button>
					<PlusIcon data-icon="inline-start" />
					New assessment
				</Button>
			}
			title="New assessment"
			description="A project or exercise on a course's track."
			submitLabel="Add"
			submitDisabled={!slug}
			onSubmit={onSubmit}
		>
			<CourseField
				id="as-course"
				courses={courses}
				value={slug}
				onChange={setSlug}
			/>
			<KindField value={kind} onChange={setKind} />
			<TitleBrief />
			<CheckboxField
				name="assign"
				defaultChecked
				label="Assign to everyone active on the course now"
				hint={
					kind === "project"
						? "A project starts locked: students see its title until you open it."
						: "An exercise is open to students straight away."
				}
			/>
		</FormDialog>
	);
}

export function EditAssessmentButton({
	assessment: a,
}: {
	assessment: AssessmentDetail;
}) {
	const apply = useApply();
	const [kind, setKind] = useState<AssessmentKind>(a.kind);

	return (
		<FormDialog
			trigger={
				<Button variant="outline" size="sm">
					<PencilIcon data-icon="inline-start" />
					Edit
				</Button>
			}
			title="Edit assessment"
			description={a.course}
			submitLabel="Save"
			onSubmit={(f) =>
				apply(
					updateAssessment({
						data: {
							id: a.id,
							kind,
							title: f.get("title"),
							brief: f.get("brief"),
							position: Number(f.get("position")),
						},
					}),
					"Assessment saved",
				)
			}
		>
			<KindField value={kind} onChange={setKind} />
			<TitleBrief title={a.title} brief={a.brief} />
			<InputField
				id="as-position"
				name="position"
				label="Order on the track"
				type="number"
				inputMode="numeric"
				min={0}
				max={9999}
				step={1}
				required
				defaultValue={a.position}
				description="Lower numbers come first in the course's list."
			/>
		</FormDialog>
	);
}

/* Gives the work to students on the course who don't have it yet. */
export function AssignButton({
	assessment: a,
}: {
	assessment: AssessmentDetail;
}) {
	const apply = useApply();

	return (
		<FormDialog
			trigger={
				<Button variant="outline" size="sm" disabled={!a.unassigned.length}>
					<UserPlusIcon data-icon="inline-start" />
					Assign students
				</Button>
			}
			title={`Assign “${a.title}”`}
			description={`Students on ${a.course} who don't have it yet.`}
			submitLabel="Assign"
			onSubmit={(f) =>
				apply(
					assignStudents({
						data: {
							assessmentId: a.id,
							enrolmentIds: f.getAll("enrolment"),
							open: f.get("open") === "on",
							dueOn: f.get("dueOn"),
						},
					}),
					"Assigned",
				)
			}
		>
			<fieldset className="flex max-h-64 flex-col gap-2 overflow-y-auto rounded-lg border p-3">
				<legend className="sr-only">Students</legend>
				{a.unassigned.map((u) => (
					<label
						key={u.enrolment_id}
						className="flex items-center gap-2 text-sm"
					>
						<input
							type="checkbox"
							name="enrolment"
							value={u.enrolment_id}
							defaultChecked={u.status === "active"}
							className="size-4 accent-primary"
						/>
						<span className="flex-1">{u.full_name}</span>
						<span className="text-xs text-muted-foreground">
							{STATUS_LABEL[u.status]}
						</span>
					</label>
				))}
			</fieldset>
			<InputField
				id="assign-due"
				name="dueOn"
				label="Due date (optional)"
				type="date"
			/>
			<CheckboxField
				name="open"
				defaultChecked={a.kind === "exercise"}
				label="Open it to them now"
				hint="Left unticked, it is locked: they see the title only until you open it."
			/>
		</FormDialog>
	);
}

/* One student's work: what they uploaded, the grade and feedback, the due
   date, and files added for them or handed back. */
export function MarkDialog({
	assessment: a,
	assignment: g,
	open,
	onOpenChange,
}: {
	assessment: AssessmentDetail;
	assignment: AssignmentRow;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	const apply = useApply();
	const [grade, setGrade] = useState<Grade | null>(g.grade);

	return (
		<FormDialog
			open={open}
			onOpenChange={onOpenChange}
			title={g.full_name}
			description={a.title}
			submitLabel="Save"
			cancelLabel="Close"
			onSubmit={(f) =>
				apply(
					markAssignment({
						data: {
							id: g.id,
							grade,
							feedback: f.get("feedback"),
							dueOn: f.get("dueOn"),
						},
					}),
					`Saved for ${g.full_name}`,
				)
			}
		>
			<div className="flex flex-col gap-2">
				<div className="flex items-center justify-between gap-3">
					<span className="text-sm font-medium">Their files</span>
					<UploadButton
						label="Add a file"
						start={(file) =>
							startUpload({
								data: { target: "submission", id: g.id, ...file },
							})
						}
						finish={(file) =>
							finishUpload({
								data: { target: "submission", id: g.id, ...file },
							})
						}
					/>
				</div>
				<FileList
					empty="Nothing uploaded yet."
					files={g.files.map((f) => ({
						...f,
						note: f.staff ? `added by ${f.staff}` : "uploaded by student",
						href: `/files/submission/${f.id}`,
						onRemove: () =>
							apply(
								deleteFile({ data: { target: "submission", id: f.id } }),
								"File removed",
							),
					}))}
				/>
			</div>
			<div className="grid gap-4 sm:grid-cols-2">
				<SelectField
					id="mark-grade"
					label="Grade"
					options={GRADE_OPTIONS}
					value={grade ?? ""}
					onChange={(v) => setGrade(isGrade(v) ? v : null)}
				/>
				<InputField
					id="mark-due"
					name="dueOn"
					label="Due date"
					type="date"
					defaultValue={g.due_on ?? ""}
				/>
			</div>
			<TextareaField
				id="mark-feedback"
				name="feedback"
				label="Feedback"
				defaultValue={g.feedback ?? ""}
				maxLength={4000}
				rows={4}
				description="The student sees the grade and feedback in their portal."
			/>
		</FormDialog>
	);
}
