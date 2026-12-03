"use client";

import { createContext, useContext } from "react";
import type { CurrentUser } from "@/app/Layout/AuthContext";
import type { Organization } from "./dashboard-data";

export type SharedContext = {
	activeOrganization: Organization | null;
	user: CurrentUser;
};

export const DashboardContext = createContext<SharedContext>(
	{} as SharedContext,
);

export const useDashboardContext = () => useContext(DashboardContext);
