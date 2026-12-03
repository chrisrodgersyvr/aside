// Every user-facing product name and brand link comes from here, so the
// brand can be swapped with environment values instead of code edits.
export const PRODUCT_NAME = process.env.NEXT_PUBLIC_PRODUCT_NAME || "Aside";

// AGPL-3.0 section 13: people who use this service over a network must be
// offered its source. Point this at the public repository of this fork.
export const SOURCE_URL =
	process.env.NEXT_PUBLIC_SOURCE_URL || "https://github.com/CapSoftware/Cap";

export const PRODUCT_TAGLINE = "Send video walkthroughs to anyone with a link.";
