import "react";

declare module "react" {
	// biome-ignore lint/correctness/noUnusedVariables: generic must match the React declaration
	interface TdHTMLAttributes<T> {
		bgcolor?: string;
	}
	// biome-ignore lint/correctness/noUnusedVariables: generic must match the React declaration
	interface TableHTMLAttributes<T> {
		bgcolor?: string;
	}
}
