import { AddInvoiceButton, InvoiceActions } from "#/components/fees/dialogs";
import {
	Card,
	CardAction,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "#/components/ui/table";
import { formatDate, formatNaira } from "#/lib/format";
import type { StudentDetail } from "#/lib/students";

const METHOD_LABEL: Record<string, string> = {
	cash: "Cash",
	transfer: "Transfer",
	paystack: "Paystack",
};

/* The student's invoices, with the fee actions on each, and their payments. */
export function FeesCard({ student: s }: { student: StudentDetail }) {
	const owed = s.invoices.reduce(
		(n, i) => n + (i.status === "open" ? Math.max(i.balance_kobo, 0) : 0),
		0,
	);
	const courseOf = (enrolmentId: string) =>
		s.enrolments.find((e) => e.id === enrolmentId)?.course ?? "";

	return (
		<Card>
			<CardHeader>
				<CardTitle>Fees</CardTitle>
				<CardDescription>
					{owed > 0
						? `${formatNaira(owed)} outstanding`
						: "Nothing outstanding"}
				</CardDescription>
				<CardAction>
					<AddInvoiceButton
						enrolments={s.enrolments.map((e) => ({
							id: e.id,
							course: e.course,
						}))}
					/>
				</CardAction>
			</CardHeader>
			<CardContent className="flex flex-col gap-4">
				{s.invoices.length ? (
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>Invoice</TableHead>
								<TableHead className="text-right">Amount</TableHead>
								<TableHead className="text-right">Paid</TableHead>
								<TableHead className="text-right">Balance</TableHead>
								<TableHead className="text-right">
									<span className="sr-only">Actions</span>
								</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{s.invoices.map((i) => (
								<TableRow key={i.id}>
									<TableCell>
										<span className="flex flex-col">
											<span className="font-medium">{i.description}</span>
											<span className="text-xs text-muted-foreground">
												Due {formatDate(i.due_on)} ·{" "}
												{i.status === "void" ? "voided" : i.status}
											</span>
										</span>
									</TableCell>
									<TableCell className="text-right tabular-nums">
										{formatNaira(i.amount_kobo)}
									</TableCell>
									<TableCell className="text-right tabular-nums">
										{formatNaira(i.paid_kobo)}
									</TableCell>
									<TableCell className="text-right tabular-nums">
										{formatNaira(Math.max(i.balance_kobo, 0))}
									</TableCell>
									<TableCell className="text-right">
										<InvoiceActions
											invoice={i}
											studentName={s.full_name}
											phone={s.phone}
											course={courseOf(i.enrolment_id)}
										/>
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				) : (
					<p className="text-sm text-muted-foreground">No invoices.</p>
				)}
				{s.payments.length ? (
					<div className="flex flex-col gap-2">
						<h3 className="text-sm font-semibold">Payments</h3>
						<ul className="flex flex-col divide-y rounded-lg border text-sm">
							{s.payments.map((p) => (
								<li
									key={p.id}
									className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
								>
									<span className="flex flex-col">
										<span className="font-medium tabular-nums">
											{formatNaira(p.amount_kobo)}
										</span>
										<span className="text-xs text-muted-foreground">
											{METHOD_LABEL[p.method] ?? p.method} · {p.reference}
										</span>
									</span>
									<span className="text-xs text-muted-foreground">
										{formatDate(p.paid_at)}
										{p.recorded_by ? ` · ${p.recorded_by}` : ""}
									</span>
								</li>
							))}
						</ul>
					</div>
				) : null}
			</CardContent>
		</Card>
	);
}
