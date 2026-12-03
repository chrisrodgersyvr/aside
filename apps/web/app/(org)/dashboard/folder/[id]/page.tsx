import { redirect } from "next/navigation";

export default async function FolderPage(
	props: PageProps<"/dashboard/folder/[id]">,
) {
	const { id } = await props.params;
	redirect(`/dashboard/caps?folder=${encodeURIComponent(id)}`);
}
