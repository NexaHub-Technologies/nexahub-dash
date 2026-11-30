import { useNavigate, useRouter } from "@tanstack/react-router";
import { CheckIcon } from "lucide-react";
import { useState } from "react";
import { InputField, NairaField } from "#/components/dashboard/fields";
import { FormDialog } from "#/components/dashboard/form-dialog";
import { Button } from "#/components/ui/button";
import { toast } from "#/components/ui/toast";
import { type ApplicationDetail, approveApplication } from "#/lib/applications";
import { formatNaira, parseNaira, todayInLagos } from "#/lib/format";

/* Approves an application: enrols the applicant in the course, invoices the
   fee (suggested for the way they asked to learn) and opens their registry
   record. */
export function ApproveDialog({
	application: a,
}: {
	application: ApplicationDetail;
}) {
	const navigate = useNavigate();
	const router = useRouter();
	const [feeError, setFeeError] = useState<string | null>(null);
	const today = todayInLagos();

	async function onSubmit(form: FormData) {
		const feeKobo = parseNaira(String(form.get("fee") ?? ""));
		if (feeKobo === null) {
			setFeeError(
				"Enter the fee in naira, e.g. 120,000 (0 for a free course).",
			);
			return false;
		}
		setFeeError(null);
		const r = await approveApplication({
			data: {
				id: a.id,
				feeKobo,
				startsOn: String(form.get("startsOn") ?? ""),
				dueOn: String(form.get("dueOn") ?? ""),
			},
		});
		if (!r.ok) {
			toast.add({
				title: "Not approved",
				description: r.message,
				type: "error",
			});
			return false;
		}
		toast.add({
			title: `${a.full_name} is enrolled`,
			description:
				feeKobo > 0
					? "They're awaiting payment; record it on their registry page."
					: "The course is free, so they're active now.",
			type: "success",
		});
		await navigate({ to: "/students/$id", params: { id: r.data.studentId } });
		// the overview's "to review" figure has changed
		await router.invalidate({ filter: (m) => m.routeId === "/_app" });
		return true;
	}

	return (
		<FormDialog
			trigger={
				<Button>
					<CheckIcon data-icon="inline-start" />
					Approve
				</Button>
			}
			title={`Approve ${a.full_name}`}
			description={`Enrols them in ${a.course} and invoices the fee.`}
			submitLabel="Approve and enrol"
			onSubmit={onSubmit}
		>
			<NairaField
				id="approve-fee"
				name="fee"
				label="Fee (₦)"
				defaultKobo={a.course_fee_kobo}
				error={feeError}
				description={
					a.course_fee_kobo
						? `The ${a.course_fee_way} fee is ${formatNaira(a.course_fee_kobo)}; change it for a discount.`
						: "This course has no fee on record; enter it."
				}
			/>
			<InputField
				id="approve-start"
				name="startsOn"
				label="Starts on"
				type="date"
				defaultValue={today}
				required
			/>
			<InputField
				id="approve-due"
				name="dueOn"
				label="Payment due"
				type="date"
				defaultValue={today}
			/>
		</FormDialog>
	);
}
