import { toast } from "#/components/ui/toast";

/* Puts text on the clipboard and says so; if the browser won't allow it,
   the text is shown instead so it can be copied by hand. */
export async function copyText(text: string, done = "Copied") {
	try {
		await navigator.clipboard.writeText(text);
		toast.add({ title: done, type: "success" });
	} catch {
		toast.add({ title: "Couldn't copy", description: text, type: "error" });
	}
}
