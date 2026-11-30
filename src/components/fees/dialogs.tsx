import {
	BanIcon,
	MessageCircleIcon,
	MoreHorizontalIcon,
	PencilIcon,
	PlusIcon,
	WalletIcon,
} from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "#/components/dashboard/confirm-dialog";
import {
	InputField,
	NairaField,
	SelectField,
} from "#/components/dashboard/fields";
import { FormDialog } from "#/components/dashboard/form-dialog";
import { useApply } from "#/components/dashboard/use-apply";
import { Button } from "#/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import { createInvoice, updateInvoice, voidInvoice } from "#/lib/fees";
import {
	formatDate,
	formatNaira,
	parseNaira,
	todayInLagos,
} from "#/lib/format";
import { whatsappLink } from "#/lib/invoice";
import { recordPayment } from "#/lib/students";

/* The fee actions, shared by the Fees section and a student's page:
   recording a payment, adding or changing an invoice, voiding one, and a
   WhatsApp reminder. The database decides what is allowed (an invoice with
   payments can't be voided, an amount can't drop below what was paid) and
   its reason is shown when it refuses. */

export type FeeInvoice = {
	id: string;
	description: string;
	amount_kobo: number;
	paid_kobo: number;
	balance_kobo: number;
	due_on: string;
	status: string;
};

const METHODS = [
	{ label: "Bank transfer", value: "transfer" },
	{ label: "Cash", value: "cash" },
] as const satisfies { label: string; value: string }[];

export function PaymentDialog({
	invoice,
	studentName,
}: {
	invoice: FeeInvoice;
	studentName: string;
}) {
	const apply = useApply();
	const [method, setMethod] = useState<"transfer" | "cash">("transfer");
	const [amountError, setAmountError] = useState<string | null>(null);
	const balance = Math.max(invoice.balance_kobo, 0);

	async function onSubmit(form: FormData) {
		const amountKobo = parseNaira(String(form.get("amount") ?? ""));
		if (!amountKobo) {
			setAmountError("Enter the amount paid in naira, e.g. 50,000.");
			return false;
		}
		setAmountError(null);
		return apply(
			recordPayment({
				data: {
					invoiceId: invoice.id,
					amountKobo,
					method,
					reference: String(form.get("reference") ?? ""),
					paidOn: String(form.get("paidOn") ?? ""),
				},
			}),
			`${formatNaira(amountKobo)} recorded for ${studentName}`,
		);
	}

	return (
		<FormDialog
			trigger={
				<Button variant="outline" size="sm">
					<WalletIcon data-icon="inline-start" />
					{/* an icon alone on a phone; the label is still announced */}
					<span className="sr-only sm:not-sr-only">Record payment</span>
				</Button>
			}
			title="Record a payment"
			description={`${studentName} · ${invoice.description} · ${formatNaira(balance)} outstanding`}
			submitLabel="Record payment"
			onSubmit={onSubmit}
		>
			<NairaField id="pay-amount" defaultKobo={balance} error={amountError} />
			<SelectField
				id="pay-method"
				label="Method"
				options={[...METHODS]}
				value={method}
				onChange={(v) => setMethod(v === "cash" ? "cash" : "transfer")}
			/>
			<InputField
				id="pay-reference"
				name="reference"
				label="Reference"
				required
				maxLength={120}
				description="The transfer reference or receipt number. Each one can be recorded once."
			/>
			<InputField
				id="pay-date"
				name="paidOn"
				label="Paid on"
				type="date"
				defaultValue={todayInLagos()}
				required
			/>
		</FormDialog>
	);
}

/* Adds an invoice to one of a student's courses, or changes one. */
export function InvoiceDialog({
	invoice,
	enrolments,
	open,
	onOpenChange,
	trigger,
}: {
	invoice?: FeeInvoice;
	enrolments?: { id: string; course: string }[];
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
	trigger?: React.ReactElement;
}) {
	const apply = useApply();
	const [amountError, setAmountError] = useState<string | null>(null);
	const [enrolmentId, setEnrolmentId] = useState(enrolments?.[0]?.id ?? "");
	const editing = Boolean(invoice);

	async function onSubmit(form: FormData) {
		const amountKobo = parseNaira(String(form.get("amount") ?? ""));
		if (!amountKobo) {
			setAmountError("Enter the amount in naira, e.g. 50,000.");
			return false;
		}
		setAmountError(null);
		const fields = {
			description: String(form.get("description") ?? ""),
			amountKobo,
			dueOn: String(form.get("dueOn") ?? ""),
		};
		return apply(
			invoice
				? updateInvoice({ data: { invoiceId: invoice.id, ...fields } })
				: createInvoice({ data: { enrolmentId, ...fields } }),
			invoice
				? "Invoice updated"
				: `Invoice for ${formatNaira(amountKobo)} added`,
		);
	}

	return (
		<FormDialog
			trigger={trigger}
			open={open}
			onOpenChange={onOpenChange}
			title={editing ? "Change invoice" : "Add an invoice"}
			description={
				invoice && invoice.paid_kobo > 0
					? `${formatNaira(invoice.paid_kobo)} has been paid, so the amount can't go below that.`
					: editing
						? "Change what it is for, the amount or when it is due."
						: "A second instalment, an extra, or a fee that wasn't invoiced on approval."
			}
			submitLabel={editing ? "Save" : "Add invoice"}
			onSubmit={onSubmit}
		>
			{!editing && enrolments && enrolments.length > 1 ? (
				<SelectField
					id="invoice-course"
					label="Course"
					options={enrolments.map((e) => ({ label: e.course, value: e.id }))}
					value={enrolmentId}
					onChange={setEnrolmentId}
				/>
			) : null}
			<InputField
				id="invoice-description"
				name="description"
				label="For"
				required
				maxLength={200}
				defaultValue={invoice?.description}
				placeholder="Second instalment"
			/>
			<NairaField
				id="invoice-amount"
				defaultKobo={invoice?.amount_kobo ?? 0}
				error={amountError}
			/>
			<InputField
				id="invoice-due"
				name="dueOn"
				label="Due on"
				type="date"
				required
				defaultValue={invoice?.due_on ?? todayInLagos()}
			/>
		</FormDialog>
	);
}

export function AddInvoiceButton({
	enrolments,
}: {
	enrolments: { id: string; course: string }[];
}) {
	if (!enrolments.length) return null;
	return (
		<InvoiceDialog
			enrolments={enrolments}
			trigger={
				<Button variant="outline" size="sm">
					<PlusIcon data-icon="inline-start" />
					Add invoice
				</Button>
			}
		/>
	);
}

/* what the reminder says; the admin can still edit it in WhatsApp */
export function reminderText(
	studentName: string,
	invoice: FeeInvoice,
	course: string,
) {
	const first = studentName.split(/\s+/)[0];
	return `Hello ${first}, this is NexaHubTech. A reminder that ${formatNaira(
		Math.max(invoice.balance_kobo, 0),
	)} is outstanding for ${invoice.description} (${course}), due ${formatDate(
		invoice.due_on,
	)}. If you've already paid, please send us the transfer reference. Thank you.`;
}

/* Record payment, plus a menu of the rest: change, remind, void. */
export function InvoiceActions({
	invoice,
	studentName,
	phone,
	course,
}: {
	invoice: FeeInvoice;
	studentName: string;
	phone: string | null;
	course: string;
}) {
	const apply = useApply();
	const [editing, setEditing] = useState(false);
	const [voiding, setVoiding] = useState(false);
	const [pending, setPending] = useState(false);
	const owed = invoice.status === "open" && invoice.balance_kobo > 0;
	const reminder = owed
		? whatsappLink(phone, reminderText(studentName, invoice, course))
		: null;
	if (invoice.status === "void") return null;

	return (
		<div className="flex items-center justify-end gap-1">
			{owed ? (
				<PaymentDialog invoice={invoice} studentName={studentName} />
			) : null}
			<DropdownMenu>
				<DropdownMenuTrigger
					render={
						<Button
							variant="ghost"
							size="icon-sm"
							aria-label={`More for ${invoice.description}, ${studentName}`}
						>
							<MoreHorizontalIcon />
						</Button>
					}
				/>
				<DropdownMenuContent align="end">
					<DropdownMenuGroup>
						<DropdownMenuItem onClick={() => setEditing(true)}>
							<PencilIcon />
							Change invoice
						</DropdownMenuItem>
						{reminder ? (
							<DropdownMenuItem
								onClick={() =>
									window.open(reminder, "_blank", "noopener,noreferrer")
								}
							>
								<MessageCircleIcon />
								Remind on WhatsApp
							</DropdownMenuItem>
						) : null}
					</DropdownMenuGroup>
					{invoice.paid_kobo === 0 ? (
						<>
							<DropdownMenuSeparator />
							<DropdownMenuGroup>
								<DropdownMenuItem
									variant="destructive"
									onClick={() => setVoiding(true)}
								>
									<BanIcon />
									Void invoice
								</DropdownMenuItem>
							</DropdownMenuGroup>
						</>
					) : null}
				</DropdownMenuContent>
			</DropdownMenu>

			<InvoiceDialog
				invoice={invoice}
				open={editing}
				onOpenChange={setEditing}
			/>
			<ConfirmDialog
				open={voiding}
				onOpenChange={setVoiding}
				title="Void this invoice?"
				description={`${invoice.description} for ${formatNaira(invoice.amount_kobo)} (${studentName}) will no longer be owed and can't take payments. This can't be undone; add a new invoice if it is needed again.`}
				cancelLabel="Keep it"
				confirmLabel="Void invoice"
				pending={pending}
				onConfirm={async () => {
					setPending(true);
					const ok = await apply(
						voidInvoice({ data: invoice.id }),
						"Invoice voided",
					);
					setPending(false);
					if (ok) setVoiding(false);
				}}
			/>
		</div>
	);
}
