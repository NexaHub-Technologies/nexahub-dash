import { CopyIcon, KeyRoundIcon } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "#/components/dashboard/confirm-dialog";
import { copyText } from "#/components/dashboard/copy-text";
import { DetailList } from "#/components/dashboard/detail-list";
import { useApply } from "#/components/dashboard/use-apply";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "#/components/ui/dialog";
import { Spinner } from "#/components/ui/spinner";
import { toast } from "#/components/ui/toast";
import {
	removeStudentLogin,
	type StudentCoursework,
	setStudentLogin,
} from "#/lib/assessments";
import type { StudentDetail } from "#/lib/students";

/* The student's sign-in for the portal. The dashboard sends no email, so a
   new password is shown here once for the admin to pass on by hand. */
export function LoginCard({
	student: s,
	coursework,
}: {
	student: StudentDetail;
	coursework: StudentCoursework;
}) {
	const apply = useApply();
	const [pending, setPending] = useState(false);
	// kept after the dialog closes, so it doesn't blank while fading out
	const [password, setPassword] = useState("");
	const [handover, setHandover] = useState(false);
	const [removing, setRemoving] = useState(false);
	const { hasLogin, loginEmail } = coursework;

	async function issue() {
		setPending(true);
		const r = await setStudentLogin({ data: s.id });
		setPending(false);
		if (!r.ok) {
			toast.add({
				title: "Login not changed",
				description: r.message,
				type: "error",
			});
			return;
		}
		setPassword(r.data.password);
		setHandover(true);
		// reloads the card's state behind the dialog
		await apply(
			Promise.resolve({ ok: true }),
			hasLogin ? "New password set" : "Login created",
		);
	}

	const details = `Sign in at ${typeof window === "undefined" ? "" : window.location.origin}/login\nEmail: ${loginEmail}\nPassword: ${password}`;

	return (
		<Card>
			<CardHeader>
				<CardTitle>Portal login</CardTitle>
				<CardDescription>
					{hasLogin
						? `Signs in as ${loginEmail} to download and upload their work.`
						: "No login yet, so they can't reach their work online."}
				</CardDescription>
			</CardHeader>
			<CardContent className="flex flex-wrap gap-2">
				<Button variant="outline" size="sm" onClick={issue} disabled={pending}>
					{pending ? (
						<Spinner data-icon="inline-start" />
					) : (
						<KeyRoundIcon data-icon="inline-start" />
					)}
					{hasLogin ? "Reset password" : "Create login"}
				</Button>
				{hasLogin ? (
					<Button variant="ghost" size="sm" onClick={() => setRemoving(true)}>
						Remove login
					</Button>
				) : null}
			</CardContent>

			<Dialog open={handover} onOpenChange={setHandover}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Give {s.full_name} these details</DialogTitle>
						<DialogDescription>
							The password is shown this once and can't be shown again. If it is
							lost, reset it. They can change it after signing in.
						</DialogDescription>
					</DialogHeader>
					<DetailList
						className="rounded-lg border p-4"
						rows={[
							[
								"Email",
								<span key="email" className="break-all">
									{loginEmail}
								</span>,
							],
							[
								"Password",
								<span
									key="password"
									className="font-mono text-base font-semibold"
								>
									{password}
								</span>,
							],
						]}
					/>
					<DialogFooter>
						<Button variant="outline" onClick={() => copyText(details)}>
							<CopyIcon data-icon="inline-start" />
							Copy details
						</Button>
						<DialogClose render={<Button>Done</Button>} />
					</DialogFooter>
				</DialogContent>
			</Dialog>

			<ConfirmDialog
				open={removing}
				onOpenChange={setRemoving}
				title={`Remove ${s.full_name}'s login?`}
				description="They are signed out and can't sign back in. Their work and grades are kept, and you can create a new login later."
				cancelLabel="Keep it"
				confirmLabel="Remove"
				onConfirm={async () => {
					if (
						await apply(removeStudentLogin({ data: s.id }), "Login removed")
					) {
						setRemoving(false);
					}
				}}
			/>
		</Card>
	);
}
