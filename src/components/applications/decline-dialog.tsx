import { useRouter } from "@tanstack/react-router";
import { XIcon } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "#/components/dashboard/confirm-dialog";
import { TextareaField } from "#/components/dashboard/fields";
import { Button } from "#/components/ui/button";
import { toast } from "#/components/ui/toast";
import { type ApplicationDetail, declineApplication } from "#/lib/applications";

/* Declines an application, with an optional reason kept on record. */
export function DeclineDialog({
	application: a,
}: {
	application: ApplicationDetail;
}) {
	const router = useRouter();
	const [open, setOpen] = useState(false);
	const [reason, setReason] = useState("");

	async function decline() {
		const r = await declineApplication({ data: { id: a.id, reason } });
		if (!r.ok) {
			toast.add({
				title: "Not declined",
				description: r.message,
				type: "error",
			});
			return;
		}
		setOpen(false);
		toast.add({
			title: `${a.full_name}'s application was declined`,
			type: "success",
		});
		await router.invalidate();
	}

	return (
		<>
			<Button variant="outline" onClick={() => setOpen(true)}>
				<XIcon data-icon="inline-start" />
				Decline
			</Button>
			<ConfirmDialog
				open={open}
				onOpenChange={setOpen}
				title={`Decline ${a.full_name}'s application?`}
				description="It stays on record as declined. They aren't told automatically."
				confirmLabel="Decline"
				onConfirm={decline}
			>
				<TextareaField
					id="decline-reason"
					label="Reason (optional)"
					maxLength={500}
					value={reason}
					onChange={(e) => setReason(e.target.value)}
				/>
			</ConfirmDialog>
		</>
	);
}
