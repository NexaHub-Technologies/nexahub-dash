import { Field, FieldLabel } from "#/components/ui/field";
import { OptionSelect } from "./option-select";

export type CourseOption = { slug: string; title: string };

const toOptions = (courses: CourseOption[]) =>
	courses.map((c) => ({ label: c.title, value: c.slug }));

/* The "All courses" filter at the top of a list page. "" means all. */
export function CourseFilter({
	courses,
	value,
	onChange,
	name,
}: {
	courses: CourseOption[];
	value?: string;
	onChange?: (slug: string) => void;
	/* set to leave the value to a GET form instead of onChange */
	name?: string;
}) {
	const options = [{ label: "All courses", value: "" }, ...toOptions(courses)];
	return (
		<OptionSelect
			options={options}
			{...(name
				? { name, defaultValue: value ?? "" }
				: { value: value ?? "", onChange })}
			label="Course"
			className="max-w-56"
		/>
	);
}

/* The course a new piece of work or class belongs to, in a form. */
export function CourseField({
	id,
	courses,
	value,
	onChange,
}: {
	id: string;
	courses: CourseOption[];
	value: string;
	onChange: (slug: string) => void;
}) {
	return (
		<Field>
			<FieldLabel htmlFor={id}>Course</FieldLabel>
			<OptionSelect
				id={id}
				options={toOptions(courses)}
				value={value}
				onChange={onChange}
				placeholder="Choose a course"
			/>
		</Field>
	);
}
