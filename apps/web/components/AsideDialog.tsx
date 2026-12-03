"use client";

import * as Dialog from "@radix-ui/react-dialog";
import clsx from "clsx";
import { X } from "lucide-react";
import type { ReactNode } from "react";

export function AsideDialog({
	open,
	onOpenChange,
	title,
	description,
	children,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	title: string;
	description?: string;
	children: ReactNode;
}) {
	return (
		<Dialog.Root open={open} onOpenChange={onOpenChange}>
			<Dialog.Portal>
				<Dialog.Overlay className="fixed inset-0 z-50 bg-[#0D2A1B]/60 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
				<Dialog.Content
					className={clsx(
						"flex fixed z-50 flex-col bg-white text-[var(--aside-green)] outline-none",
						"inset-x-0 bottom-0 max-h-[92dvh] rounded-t-3xl data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom",
						"sm:inset-auto sm:top-1/2 sm:left-1/2 sm:w-[28rem] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:data-[state=open]:zoom-in-95 sm:data-[state=open]:slide-in-from-bottom-0 sm:data-[state=open]:fade-in-0",
					)}
				>
					<div
						aria-hidden
						className="mx-auto mt-2.5 w-10 h-1 rounded-full bg-[#0D2A1B]/15 sm:hidden"
					/>
					<header className="flex gap-4 justify-between items-start px-6 pt-5 pb-4 sm:px-8 sm:pt-7">
						<div className="min-w-0">
							<Dialog.Title className="aside-display text-[28px] leading-8 sm:text-[32px] sm:leading-9">
								{title}
							</Dialog.Title>
							{description ? (
								<Dialog.Description className="mt-1 text-sm leading-5 text-[var(--aside-ink-soft)]">
									{description}
								</Dialog.Description>
							) : (
								<Dialog.Description className="sr-only">
									{title}
								</Dialog.Description>
							)}
						</div>
						<Dialog.Close
							aria-label="Close"
							className="flex shrink-0 justify-center items-center -mt-1 -mr-2 rounded-full size-11 hover:bg-[var(--aside-field)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aside-green)]"
						>
							<X className="size-5" />
						</Dialog.Close>
					</header>
					<div className="overflow-y-auto flex-1 px-6 pt-2 pb-6 sm:px-8 sm:pb-8">
						{children}
					</div>
				</Dialog.Content>
			</Dialog.Portal>
		</Dialog.Root>
	);
}
