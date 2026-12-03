import type { ReactNode } from "react";

// Sign-in panel: a small looping chat. Pure CSS (`.aside-chat` in globals.css),
// decorative, shown from 1280 x 760 up and static under reduced motion.

const MESSAGES: { side: "a" | "b"; text: ReactNode }[] = [
	{ side: "a", text: "I need to update the boss!" },
	{ side: "b", text: "Isn’t he in Hawaii with his hot wife?" },
	{ side: "a", text: "Ah, shit that’s right…" },
	{
		side: "b",
		text: (
			<>
				Why don’t you send an <b className="aside-chat-brand">Aside</b>?
			</>
		),
	},
];

export function AuthChat() {
	return (
		<div className="aside-chat" aria-hidden="true">
			{MESSAGES.map((message, index) => (
				<div
					key={`${message.side}-${index}`}
					className="aside-chat-row"
					data-side={message.side}
				>
					<span className="aside-chat-bubble aside-chat-typing">
						<i />
						<i />
						<i />
					</span>
					<p className="aside-chat-bubble aside-chat-msg">{message.text}</p>
				</div>
			))}
		</div>
	);
}
