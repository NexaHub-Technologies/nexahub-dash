import { Badge } from "#/components/ui/badge";
import type { ApplicationStatus } from "#/lib/applications";

const VARIANT: Record<
	ApplicationStatus,
	"secondary" | "outline" | "destructive"
> = { new: "secondary", approved: "outline", declined: "destructive" };

/* Where an application stands: new, approved or declined. */
export function ApplicationBadge({ status }: { status: string }) {
	return (
		<Badge
			variant={VARIANT[status as ApplicationStatus] ?? "outline"}
			className="capitalize"
		>
			{status}
		</Badge>
	);
}
