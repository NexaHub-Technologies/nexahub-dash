import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "#/components/ui/empty";

/* What a list page shows when it has nothing: an icon, a title and a line
   on how things get here. */
export function EmptyState({
	Icon,
	title,
	children,
}: {
	Icon: LucideIcon;
	title: ReactNode;
	children?: ReactNode;
}) {
	return (
		<Empty>
			<EmptyHeader>
				<EmptyMedia variant="icon">
					<Icon />
				</EmptyMedia>
				<EmptyTitle>{title}</EmptyTitle>
				{children ? <EmptyDescription>{children}</EmptyDescription> : null}
			</EmptyHeader>
		</Empty>
	);
}
