import type { ReactNode } from "react";
import { cn } from "#/lib/utils";

/* Labelled facts, one under another: "Email / ada@…". A blank value shows
   as a dash. `wide` puts label and value side by side on wider screens. */
export function DetailList({
	rows,
	wide = false,
	className,
}: {
	rows: [string, ReactNode][];
	wide?: boolean;
	className?: string;
}) {
	return (
		<dl className={cn("grid gap-3 text-sm", className)}>
			{rows.map(([label, value]) => {
				const blank = value === null || value === undefined || value === "";
				return (
					<div
						key={label}
						className={cn("grid gap-0.5", wide && "sm:grid-cols-[12rem_1fr]")}
					>
						<dt className="text-muted-foreground">{label}</dt>
						<dd
							className={cn(
								"whitespace-pre-wrap break-words",
								blank && "text-muted-foreground",
							)}
						>
							{blank ? "—" : value}
						</dd>
					</div>
				);
			})}
		</dl>
	);
}
