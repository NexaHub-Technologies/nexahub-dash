import { Panel } from "#/components/dashboard/blocks";
import { FileList, UploadButton } from "#/components/dashboard/files";
import { useApply } from "#/components/dashboard/use-apply";
import {
	type AssessmentDetail,
	deleteFile,
	finishUpload,
	startUpload,
} from "#/lib/assessments";

/* The written brief and the files that go with it. */
export function BriefPanel({
	assessment: a,
}: {
	assessment: AssessmentDetail;
}) {
	const apply = useApply();
	return (
		<Panel
			title="Brief"
			action={
				<UploadButton
					label="Add files"
					start={(file) =>
						startUpload({ data: { target: "brief", id: a.id, ...file } })
					}
					finish={(file) =>
						finishUpload({ data: { target: "brief", id: a.id, ...file } })
					}
				/>
			}
		>
			{a.brief ? (
				<p className="text-sm break-words whitespace-pre-wrap">{a.brief}</p>
			) : (
				<p className="text-sm text-muted-foreground">
					No written brief. Add one with Edit.
				</p>
			)}
			<FileList
				empty="No files yet. Students download these once the work is open to them."
				files={a.files.map((f) => ({
					...f,
					href: `/files/brief/${f.id}`,
					onRemove: () =>
						apply(
							deleteFile({ data: { target: "brief", id: f.id } }),
							"File removed",
						),
				}))}
			/>
		</Panel>
	);
}
