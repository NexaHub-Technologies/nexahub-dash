import { type ReactElement, type ReactNode, useState } from "react";
import { Button } from "#/components/ui/button";
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "#/components/ui/dialog";
import { FieldGroup } from "#/components/ui/field";
import { Spinner } from "#/components/ui/spinner";

/* A dialog holding one form: a title and a line under it, the fields, then
   Cancel and the submit button. `onSubmit` gets the form's data; the button
   spins while it runs, and the dialog closes when it resolves true.

   Opened by `trigger`, or by its owner through `open`/`onOpenChange` (for a
   dialog started from a menu). */
export function FormDialog({
	trigger,
	open,
	onOpenChange,
	title,
	description,
	submitLabel,
	cancelLabel = "Cancel",
	submitDisabled = false,
	onSubmit,
	children,
}: {
	trigger?: ReactElement;
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
	title: ReactNode;
	description?: ReactNode;
	submitLabel: ReactNode;
	cancelLabel?: ReactNode;
	submitDisabled?: boolean;
	onSubmit: (form: FormData) => Promise<boolean | undefined>;
	children: ReactNode;
}) {
	const [ownOpen, setOwnOpen] = useState(false);
	const [pending, setPending] = useState(false);
	const isOpen = open ?? ownOpen;
	const setOpen = onOpenChange ?? setOwnOpen;

	async function submit(ev: React.FormEvent<HTMLFormElement>) {
		ev.preventDefault();
		setPending(true);
		try {
			if (await onSubmit(new FormData(ev.currentTarget))) setOpen(false);
		} finally {
			setPending(false);
		}
	}

	return (
		<Dialog open={isOpen} onOpenChange={setOpen}>
			{trigger ? <DialogTrigger render={trigger} /> : null}
			<DialogContent>
				<form onSubmit={submit} className="flex flex-col gap-6">
					<DialogHeader>
						<DialogTitle>{title}</DialogTitle>
						{description ? (
							<DialogDescription>{description}</DialogDescription>
						) : null}
					</DialogHeader>
					<FieldGroup>{children}</FieldGroup>
					<DialogFooter>
						<DialogClose
							render={<Button variant="ghost">{cancelLabel}</Button>}
						/>
						<Button type="submit" disabled={pending || submitDisabled}>
							{pending && <Spinner data-icon="inline-start" />}
							{submitLabel}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
