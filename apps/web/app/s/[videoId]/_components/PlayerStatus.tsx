import type { ReactNode } from "react";

export function PlayerStatus({
	title,
	line,
	progress,
	action,
}: {
	title: string;
	line?: string;
	progress?: number | null;
	action?: ReactNode;
}) {
	const percent =
		progress == null ? null : Math.max(0, Math.min(100, Math.round(progress)));
	return (
		<div className="absolute inset-0 z-20 rounded-2xl overflow-hidden bg-[var(--aside-green)] text-[var(--aside-ink)]">
			<div className="flex justify-center items-center px-6 size-full aside-grain">
				<div className="flex flex-col gap-3 items-center w-full max-w-sm text-center">
					<h2 className="aside-display text-2xl leading-8 text-balance sm:text-[32px] sm:leading-10">
						{title}
					</h2>
					{line && (
						<p className="text-sm leading-6 text-balance text-[#EEF5E4]/70 sm:text-base">
							{line}
						</p>
					)}
					{percent !== null && (
						<div className="flex gap-3 items-center mt-2 w-full max-w-64">
							<div
								role="progressbar"
								aria-label={title}
								aria-valuemin={0}
								aria-valuemax={100}
								aria-valuenow={percent}
								className="overflow-hidden flex-1 h-1.5 rounded-full bg-[#EEF5E4]/15"
							>
								<div
									className="h-full rounded-full transition-[width] duration-300 bg-[var(--aside-lime)]"
									style={{ width: `${percent}%` }}
								/>
							</div>
							<span className="w-10 text-sm font-semibold text-right tabular-nums">
								{percent}%
							</span>
						</div>
					)}
					{action && <div className="mt-2">{action}</div>}
				</div>
			</div>
		</div>
	);
}

export const playerStatusButtonClass =
	"aside-pill inline-flex justify-center items-center px-6 h-11 text-sm font-semibold rounded-full bg-[var(--aside-lime)] text-[var(--aside-green)] hover:brightness-95 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--aside-lime)]";
