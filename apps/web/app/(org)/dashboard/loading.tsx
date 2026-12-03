export default function Loading() {
	return (
		<output
			aria-label="Loading"
			className="flex flex-col flex-1 gap-10 px-4 animate-pulse sm:px-12"
		>
			<div className="rounded-3xl h-[260px] bg-[var(--aside-row-on)] sm:h-[366px]" />
			<div className="flex flex-col gap-4">
				<div className="w-40 h-8 rounded-full bg-[var(--aside-row-on)]" />
				<div className="h-24 bg-white rounded-3xl" />
				<div className="h-24 bg-white rounded-3xl" />
			</div>
		</output>
	);
}
