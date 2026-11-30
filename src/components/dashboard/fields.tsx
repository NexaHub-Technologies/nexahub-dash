import type { ComponentProps, ReactNode } from "react";
import { Field, FieldDescription, FieldLabel } from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import { Textarea } from "#/components/ui/textarea";
import { formatNaira } from "#/lib/format";
import { type Option, OptionSelect } from "./option-select";

/* The labelled form fields the console's dialogs are built from. Each takes
   an `id` (which ties the label to the control) and passes everything else
   to the control. A `description` sits under the control; with `error` set
   the field is marked invalid and the error replaces it. */

type Extra = {
	id: string;
	label: ReactNode;
	description?: ReactNode;
	error?: string | null;
};

function Wrap({
	id,
	label,
	description,
	error,
	children,
}: Extra & { children: ReactNode }) {
	const note = error ?? description;
	return (
		<Field data-invalid={error ? true : undefined}>
			<FieldLabel htmlFor={id}>{label}</FieldLabel>
			{children}
			{note ? <FieldDescription>{note}</FieldDescription> : null}
		</Field>
	);
}

export function InputField({
	id,
	label,
	description,
	error,
	...input
}: Extra & ComponentProps<typeof Input>) {
	return (
		<Wrap id={id} label={label} description={description} error={error}>
			<Input id={id} aria-invalid={error ? true : undefined} {...input} />
		</Wrap>
	);
}

export function TextareaField({
	id,
	label,
	description,
	error,
	...textarea
}: Extra & ComponentProps<typeof Textarea>) {
	return (
		<Wrap id={id} label={label} description={description} error={error}>
			<Textarea id={id} {...textarea} />
		</Wrap>
	);
}

export function SelectField<T extends string>({
	id,
	label,
	description,
	options,
	value,
	onChange,
	placeholder,
}: Omit<Extra, "error"> & {
	options: Option<T>[];
	value: T;
	onChange: (v: T) => void;
	placeholder?: string;
}) {
	return (
		<Wrap id={id} label={label} description={description}>
			<OptionSelect
				id={id}
				options={options}
				value={value}
				onChange={onChange}
				placeholder={placeholder}
			/>
		</Wrap>
	);
}

/* kobo as the plain figure a naira box is prefilled with ("75,000") */
export const nairaField = (kobo: number) =>
	kobo > 0 ? formatNaira(kobo).replace(/[^\d,.]/g, "") : "";

/* An amount in naira, read back with parseNaira() on submit. */
export function NairaField({
	id,
	name = "amount",
	label = "Amount (₦)",
	defaultKobo,
	description,
	error,
}: {
	id: string;
	name?: string;
	label?: ReactNode;
	defaultKobo: number;
	description?: ReactNode;
	error?: string | null;
}) {
	return (
		<InputField
			id={id}
			name={name}
			label={label}
			inputMode="decimal"
			required
			defaultValue={nairaField(defaultKobo)}
			description={description}
			error={error}
		/>
	);
}

/* A tick box with its label and, under it, what ticking it means. */
export function CheckboxField({
	name,
	defaultChecked,
	label,
	hint,
}: {
	name: string;
	defaultChecked?: boolean;
	label: ReactNode;
	hint?: ReactNode;
}) {
	return (
		<label className="flex items-start gap-2 text-sm">
			<input
				type="checkbox"
				name={name}
				defaultChecked={defaultChecked}
				className="mt-0.5 size-4 accent-primary"
			/>
			<span>
				{label}
				{hint ? (
					<span className="block text-xs text-muted-foreground">{hint}</span>
				) : null}
			</span>
		</label>
	);
}
