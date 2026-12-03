"use client";

import { SourceNotice } from "@/components/SourceNotice";
import { WebRecorderDialog } from "../components/web-recorder-dialog/web-recorder-dialog";

export const RecordVideoPage = () => (
	<main className="flex flex-col flex-1 px-4 sm:px-12">
		<WebRecorderDialog variant="page" />
		<SourceNotice className="pt-16 pb-10 mt-auto text-[var(--aside-muted)]" />
	</main>
);
