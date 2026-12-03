import type { Metadata } from "next";
import { AsideLibraryView } from "./aside-library-data";

export const metadata: Metadata = {
	title: "Library",
};

export default async function CapsPage(props: PageProps<"/dashboard/caps">) {
	return AsideLibraryView({
		searchParams: await props.searchParams,
	});
}
