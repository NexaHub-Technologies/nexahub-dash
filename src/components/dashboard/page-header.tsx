import { Link } from "@tanstack/react-router";
import { ArrowLeftIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "#/components/ui/button";

/* The top of a detail page: its name, a line under it, and its actions
   (a way back first). */
export function PageHeader({
	title,
	badge,
	meta,
	actions,
}: {
	title: ReactNode;
	/* beside the title */
	badge?: ReactNode;
	/* the line under the title */
	meta?: ReactNode;
	actions?: ReactNode;
}) {
	return (
		<div className="flex flex-wrap items-start justify-between gap-3">
			<div className="flex flex-col gap-1">
				<div className="flex flex-wrap items-center gap-2">
					<h1 className="text-2xl font-bold">{title}</h1>
					{badge}
				</div>
				{meta ? (
					<div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
						{meta}
					</div>
				) : null}
			</div>
			{actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
		</div>
	);
}

/* "← All students": back to the list a detail page came from. */
export function BackButton({
	to,
	search,
	size = "sm",
	className,
	children,
}: {
	to: string;
	search?: Record<string, unknown>;
	size?: "sm" | "default";
	className?: string;
	children: ReactNode;
}) {
	return (
		<Button
			variant="ghost"
			size={size}
			className={className}
			nativeButton={false}
			render={<Link to={to} search={search} />}
		>
			<ArrowLeftIcon data-icon="inline-start" />
			{children}
		</Button>
	);
}
