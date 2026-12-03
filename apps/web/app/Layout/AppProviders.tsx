import { buildEnv } from "@cap/env";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import type { PropsWithChildren } from "react";
import { SonnerToaster } from "@/components/SonnerToastProvider";
import { runPromise } from "@/lib/server";
import { PublicEnvContext } from "@/utils/public-env";
import { AuthContextProvider } from "./AuthContext";
import { resolveCurrentUser } from "./current-user";
import { ReactQueryProvider, SessionProvider } from "./providers";

export async function AppProviders({ children }: PropsWithChildren) {
	return (
		<TooltipPrimitive.Provider>
			<AuthContextProvider user={runPromise(resolveCurrentUser)}>
				<SessionProvider>
					<PublicEnvContext value={{ webUrl: buildEnv.NEXT_PUBLIC_WEB_URL }}>
						<ReactQueryProvider>
							<SonnerToaster />
							{children}
						</ReactQueryProvider>
					</PublicEnvContext>
				</SessionProvider>
			</AuthContextProvider>
		</TooltipPrimitive.Provider>
	);
}
