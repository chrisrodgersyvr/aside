import clsx from "clsx";
import { PRODUCT_NAME, SOURCE_URL } from "@/lib/brand";

// AGPL-3.0 section 13 notice: every page people reach over the network links
// to the source of the version they are using.
export const SourceNotice = ({ className }: { className?: string }) => (
	<p className={clsx("text-sm leading-5", className)}>
		{PRODUCT_NAME} is built on{" "}
		<a
			href="https://github.com/CapSoftware/Cap"
			target="_blank"
			rel="noreferrer"
			className="text-sm leading-5 underline underline-offset-2"
		>
			Cap
		</a>{" "}
		(AGPL-3.0).{" "}
		<a
			href={SOURCE_URL}
			target="_blank"
			rel="noreferrer"
			className="text-sm leading-5 underline underline-offset-2"
		>
			Source code
		</a>
	</p>
);
