import type { Metadata } from "next";
import { RecordVideoPage } from "./RecordVideoPage";

export const metadata: Metadata = {
	title: "Record",
};

export default function RecordVideoRoute() {
	return <RecordVideoPage />;
}
