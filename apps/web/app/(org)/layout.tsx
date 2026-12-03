import type { PropsWithChildren } from "react";
import { AppProviders } from "../Layout/AppProviders";

export const dynamic = "force-dynamic";

export default function Layout(props: PropsWithChildren) {
	return <AppProviders>{props.children}</AppProviders>;
}
