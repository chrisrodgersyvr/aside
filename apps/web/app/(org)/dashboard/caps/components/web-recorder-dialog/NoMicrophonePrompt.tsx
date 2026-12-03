import { useEffect, useRef } from "react";
import { ghostButton, limeButton } from "./ui-buttons";

export const NoMicrophonePrompt = ({
	isRequesting,
	onTurnOnMicrophone,
	onRecordWithout,
}: {
	isRequesting: boolean;
	onTurnOnMicrophone: () => void;
	onRecordWithout: () => void;
}) => {
	const turnOnButtonRef = useRef<HTMLButtonElement>(null);

	useEffect(() => {
		turnOnButtonRef.current?.focus();
	}, []);

	return (
		<div className="flex w-full flex-col gap-4 sm:w-auto sm:flex-row sm:items-center sm:gap-6">
			<div role="alert" className="sm:max-w-[240px]">
				<p className="aside-display text-[20px] leading-6">
					Record without a microphone?
				</p>
				<p className="mt-1 text-[14px] leading-5 text-[#EEF5E4]/70">
					Your voice will not be recorded.
				</p>
			</div>
			<div className="flex flex-col gap-2 sm:flex-row">
				<button
					ref={turnOnButtonRef}
					type="button"
					disabled={isRequesting}
					onClick={onTurnOnMicrophone}
					className={limeButton}
				>
					Turn on microphone
				</button>
				<button
					type="button"
					disabled={isRequesting}
					onClick={onRecordWithout}
					className={`${ghostButton} h-14`}
				>
					Record without
				</button>
			</div>
		</div>
	);
};
