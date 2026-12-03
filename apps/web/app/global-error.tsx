"use client";

export default function GlobalError({ reset }: { reset: () => void }) {
	return (
		<html lang="en">
			<head>
				<title>Something went wrong - Aside</title>
			</head>
			<body
				style={{
					margin: 0,
					minHeight: "100vh",
					display: "flex",
					flexDirection: "column",
					justifyContent: "center",
					gap: 24,
					padding: "0 24px",
					background: "#0d2a1b",
					color: "#eef5e4",
					fontFamily:
						"'Hanken Grotesk', ui-sans-serif, system-ui, -apple-system, sans-serif",
				}}
			>
				<div style={{ maxWidth: 480, margin: "0 auto", width: "100%" }}>
					<p
						style={{
							margin: "0 0 32px",
							fontSize: 40,
							fontWeight: 800,
							letterSpacing: "-0.05em",
							lineHeight: 1,
						}}
					>
						aside
					</p>
					<h1
						style={{
							margin: "0 0 12px",
							fontSize: 48,
							lineHeight: "48px",
							fontWeight: 800,
							letterSpacing: "-0.04em",
						}}
					>
						Something went wrong.
					</h1>
					<p style={{ margin: "0 0 32px", fontSize: 16, lineHeight: "24px" }}>
						Nothing you recorded was lost. Try again, and if it keeps happening,
						reload the page.
					</p>
					<button
						type="button"
						onClick={reset}
						style={{
							height: 56,
							padding: "0 32px",
							border: 0,
							borderRadius: 9999,
							background: "#c6f26e",
							color: "#0d2a1b",
							fontSize: 16,
							fontWeight: 700,
							cursor: "pointer",
						}}
					>
						Try again
					</button>
				</div>
			</body>
		</html>
	);
}
