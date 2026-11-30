import { PencilIcon } from "lucide-react";
import { DetailList } from "#/components/dashboard/detail-list";
import { InputField, TextareaField } from "#/components/dashboard/fields";
import { FormDialog } from "#/components/dashboard/form-dialog";
import { useApply } from "#/components/dashboard/use-apply";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardAction,
	CardContent,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { formatDate } from "#/lib/format";
import { type StudentDetail, updateStudent } from "#/lib/students";

/* The student's contact and personal details, and the form to correct them. */
export function DetailsCard({ student: s }: { student: StudentDetail }) {
	return (
		<Card>
			<CardHeader>
				<CardTitle>Details</CardTitle>
				<CardAction>
					<EditDetailsButton student={s} />
				</CardAction>
			</CardHeader>
			<CardContent>
				<DetailList
					rows={[
						["Email", s.email],
						["Phone", s.phone],
						["Gender", s.gender],
						["Employment", s.employment],
						[
							"Date of birth",
							s.date_of_birth ? formatDate(s.date_of_birth) : null,
						],
						["Address", s.address],
					]}
				/>
			</CardContent>
		</Card>
	);
}

function EditDetailsButton({ student: s }: { student: StudentDetail }) {
	const apply = useApply();
	return (
		<FormDialog
			trigger={
				<Button variant="ghost" size="sm">
					<PencilIcon data-icon="inline-start" />
					Edit
				</Button>
			}
			title={`Edit ${s.full_name}'s details`}
			description="Changes are kept in the audit log."
			submitLabel="Save"
			onSubmit={(f) =>
				apply(
					updateStudent({
						data: {
							id: s.id,
							full_name: f.get("full_name"),
							email: f.get("email"),
							phone: f.get("phone"),
							gender: f.get("gender"),
							employment: f.get("employment"),
							address: f.get("address"),
							date_of_birth: f.get("date_of_birth"),
						},
					}),
					"Details saved",
				)
			}
		>
			<InputField
				id="st-name"
				name="full_name"
				label="Full name"
				defaultValue={s.full_name}
				required
				maxLength={120}
			/>
			<InputField
				id="st-email"
				name="email"
				label="Email"
				type="email"
				defaultValue={s.email}
				required
			/>
			<InputField
				id="st-phone"
				name="phone"
				label="Phone"
				type="tel"
				defaultValue={s.phone ?? ""}
				maxLength={40}
			/>
			<div className="grid gap-4 sm:grid-cols-2">
				<InputField
					id="st-gender"
					name="gender"
					label="Gender"
					defaultValue={s.gender ?? ""}
					maxLength={40}
				/>
				<InputField
					id="st-employment"
					name="employment"
					label="Employment"
					defaultValue={s.employment ?? ""}
					maxLength={40}
				/>
			</div>
			<InputField
				id="st-dob"
				name="date_of_birth"
				label="Date of birth"
				type="date"
				defaultValue={s.date_of_birth ?? ""}
			/>
			<TextareaField
				id="st-address"
				name="address"
				label="Address"
				defaultValue={s.address ?? ""}
				maxLength={300}
			/>
		</FormDialog>
	);
}
