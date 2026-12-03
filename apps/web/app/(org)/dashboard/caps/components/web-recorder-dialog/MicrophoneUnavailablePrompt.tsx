import { useEffect, useRef } from "react";
import { ghostButton, limeButton } from "./ui-buttons";

export const MicrophoneUnavailablePrompt = ({
	onRespond,
}: {
	onRespond: (proceed: boolean) => void;
}) => {
	const backButtonRef = useRef<HTMLButtonElement>(null);

	useEffect(() => {
		backButtonRef.current?.focus();
	}, []);

	return (
		<div className="flex w-full flex-col gap-4 sm:w-auto sm:flex-row sm:items-center sm:gap-6">
			<div role="alert" className="sm:max-w-[300px]">
				<p className="aside-display text-[20px] leading-6">
					Microphone unavailable
				</p>
				<p className="mt-1 text-[14px] leading-5 text-[#EEF5E4]/70">
					Recording has not started. Go back to check permissions or pick
					another microphone, or continue without your voice.
				</p>
			</div>
			<div className="flex flex-col gap-2 sm:flex-row">
				<button
					ref={backButtonRef}
					type="button"
					onClick={() => onRespond(false)}
					className={`${ghostButton} h-14`}
				>
					Go back
				</button>
				<button
					type="button"
					onClick={() => onRespond(true)}
					className={limeButton}
				>
					Record without microphone
				</button>
			</div>
		</div>
	);
};
