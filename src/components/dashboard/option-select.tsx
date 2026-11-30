import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";

export type Option<T extends string = string> = { label: string; value: T };

/* A drop-down of plain options: the Select, its trigger and its list in one,
   which is all most of the console's selects need. Controlled with
   `value`/`onChange`, or left to a form with `name`/`defaultValue`. */
export function OptionSelect<T extends string>({
	options,
	value,
	defaultValue,
	onChange,
	name,
	id,
	label,
	placeholder,
	size,
	className,
	disabled,
}: {
	options: Option<T>[];
	value?: T;
	defaultValue?: T;
	onChange?: (value: T) => void;
	name?: string;
	id?: string;
	/* for screen readers, when no visible label points at `id` */
	label?: string;
	placeholder?: string;
	size?: "sm" | "default";
	className?: string;
	disabled?: boolean;
}) {
	return (
		<Select
			items={options}
			value={value}
			defaultValue={defaultValue}
			name={name}
			disabled={disabled}
			onValueChange={(v) => onChange?.(String(v ?? "") as T)}
		>
			<SelectTrigger
				id={id}
				aria-label={label}
				size={size}
				className={className}
			>
				<SelectValue placeholder={placeholder} />
			</SelectTrigger>
			<SelectContent>
				<SelectGroup>
					{options.map((o) => (
						<SelectItem key={o.value} value={o.value}>
							{o.label}
						</SelectItem>
					))}
				</SelectGroup>
			</SelectContent>
		</Select>
	);
}
