import { useNavigate } from "@tanstack/react-router";
import { PencilIcon, VideoIcon } from "lucide-react";
import { useState } from "react";
import {
	CourseField,
	type CourseOption,
} from "#/components/dashboard/course-select";
import {
	InputField,
	SelectField,
	TextareaField,
} from "#/components/dashboard/fields";
import { FormDialog } from "#/components/dashboard/form-dialog";
import { useApply } from "#/components/dashboard/use-apply";
import { Button } from "#/components/ui/button";
import { toast } from "#/components/ui/toast";
import {
	formatMinutes,
	isoToLagos,
	lengthMinutes,
} from "#/lib/live-class-status";
import {
	type LiveClassDetail,
	scheduleLiveClass,
	updateLiveClass,
} from "#/lib/live-classes";

/* Scheduling a live class and changing one. Times are typed in Lagos time.
   Saving a new class asks Google Meet for its room first, so it takes a
   moment; Meet's refusal, or the database's, is shown when either says no. */

const LENGTHS = [30, 45, 60, 90, 120, 150, 180, 240];

/* the lengths offered, plus the class's own if it is an odd one */
const lengthOptions = (current: string) =>
	[...new Set([...LENGTHS, Number(current)].filter((m) => m > 0))]
		.sort((a, b) => a - b)
		.map((m) => ({ label: formatMinutes(m), value: String(m) }));

/* what both forms send, read off the form */
const fields = (f: FormData, minutes: string) => ({
	title: f.get("title"),
	agenda: f.get("agenda"),
	date: f.get("date"),
	time: f.get("time"),
	minutes: Number(minutes),
});

function ClassFields({
	title = "",
	agenda = "",
	date = "",
	time = "",
	length,
	onLength,
}: {
	title?: string;
	agenda?: string;
	date?: string;
	time?: string;
	length: string;
	onLength: (v: string) => void;
}) {
	return (
		<>
			<InputField
				id="lc-title"
				name="title"
				label="Title"
				defaultValue={title}
				required
				maxLength={160}
				placeholder="Week 3: Functions"
			/>
			<div className="grid gap-4 sm:grid-cols-3">
				<InputField
					id="lc-date"
					name="date"
					label="Date"
					type="date"
					defaultValue={date}
					required
				/>
				<InputField
					id="lc-time"
					name="time"
					label="Starts"
					type="time"
					defaultValue={time}
					required
				/>
				<SelectField
					id="lc-length"
					label="Length"
					options={lengthOptions(length)}
					value={length}
					onChange={onLength}
				/>
			</div>
			<TextareaField
				id="lc-agenda"
				name="agenda"
				label="What it covers"
				defaultValue={agenda}
				maxLength={4000}
				rows={4}
				description="Students see this with the class. Times are Lagos time (WAT)."
			/>
		</>
	);
}

export function ScheduleClassButton({
	courses,
	course,
	disabled,
}: {
	courses: CourseOption[];
	course?: string;
	disabled?: boolean;
}) {
	const navigate = useNavigate();
	const [slug, setSlug] = useState(course ?? "");
	const [length, setLength] = useState("60");

	async function onSubmit(f: FormData) {
		const r = await scheduleLiveClass({
			data: { course: slug, ...fields(f, length) },
		});
		if (!r.ok) {
			toast.add({
				title: "Not scheduled",
				description: r.message,
				type: "error",
			});
			return false;
		}
		toast.add({
			title: "Class scheduled",
			description: "Its Google Meet link is ready.",
			type: "success",
		});
		await navigate({ to: "/live-classes/$id", params: { id: r.data.id } });
		return true;
	}

	return (
		<FormDialog
			trigger={
				<Button disabled={disabled}>
					<VideoIcon data-icon="inline-start" />
					Schedule class
				</Button>
			}
			title="Schedule a live class"
			description="A Google Meet room is made for it. Everyone active on the course sees it in their portal and can join from 15 minutes before."
			submitLabel="Schedule"
			submitDisabled={!slug}
			onSubmit={onSubmit}
		>
			<CourseField
				id="lc-course"
				courses={courses}
				value={slug}
				onChange={setSlug}
			/>
			<ClassFields length={length} onLength={setLength} />
		</FormDialog>
	);
}

export function EditClassButton({ live: c }: { live: LiveClassDetail }) {
	const apply = useApply();
	const [length, setLength] = useState(String(lengthMinutes(c)));
	const { date, time } = isoToLagos(c.starts_at);

	return (
		<FormDialog
			trigger={
				<Button variant="outline" size="sm" disabled={c.cancelled}>
					<PencilIcon data-icon="inline-start" />
					Edit
				</Button>
			}
			title="Edit live class"
			description={`${c.course}. The Meet link stays the same.`}
			submitLabel="Save"
			onSubmit={(f) =>
				apply(
					updateLiveClass({ data: { id: c.id, ...fields(f, length) } }),
					"Class saved",
				)
			}
		>
			<ClassFields
				title={c.title}
				agenda={c.agenda}
				date={date}
				time={time}
				length={length}
				onLength={setLength}
			/>
		</FormDialog>
	);
}
