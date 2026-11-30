import { ChevronDownIcon } from "lucide-react";
import { DetailList } from "#/components/dashboard/detail-list";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardAction,
	CardContent,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "#/components/ui/collapsible";
import { formatDate, yesNo } from "#/lib/format";
import type { StudentDetail } from "#/lib/students";

/* What the student said when they applied, folded away until asked for. */
export function ApplicationAnswersCard({
	application: a,
}: {
	application: NonNullable<StudentDetail["application"]>;
}) {
	const answers: [string, string | boolean][] = [
		["Applied", formatDate(String(a.applied))],
		["Training mode", a.mode],
		["Has experience", a.has_experience],
		["Experience", a.experience_detail],
		["Has a laptop", a.has_laptop],
		["Heard about us from", a.heard_from],
		["Can commit", a.can_commit],
		["Updates by email and SMS", a.notify_consent],
		["Comments", a.comments],
	];
	const rows = answers
		.filter(([, v]) => v !== "")
		.map(([label, v]): [string, string] => [label, yesNo(v)]);

	return (
		<Card>
			<Collapsible>
				<CardHeader>
					<CardTitle>Application answers</CardTitle>
					<CardAction>
						<CollapsibleTrigger
							render={
								<Button variant="ghost" size="sm" className="group">
									Show
									<ChevronDownIcon
										data-icon="inline-end"
										className="transition-transform group-data-panel-open:rotate-180"
									/>
								</Button>
							}
						/>
					</CardAction>
				</CardHeader>
				<CollapsibleContent>
					<CardContent>
						<DetailList className="pt-4" rows={rows} />
					</CardContent>
				</CollapsibleContent>
			</Collapsible>
		</Card>
	);
}
