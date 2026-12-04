// A made-up screen recording for the Library hero: a small project board in a
// browser window. A cursor ticks a task, scrolls a little, then shares an
// update, on a 10 s loop. Pure CSS (`.aside-fake-rec` in globals.css),
// decorative, and still under reduced motion. Every name here is invented:
// no real brands or people.

type Status = "Done" | "In review" | "Next";

const TASKS: { name: string; owner: string; due: string; status: Status }[] = [
	{
		name: "Final pricing page copy",
		owner: "Maya",
		due: "Mar 4",
		status: "Done",
	},
	{
		name: "Onboarding email sequence",
		owner: "Theo",
		due: "Mar 6",
		status: "In review",
	},
	{
		name: "Record the product walkthrough",
		owner: "Priya",
		due: "Mar 7",
		status: "Next",
	},
	{
		name: "Update help center articles",
		owner: "Sam",
		due: "Mar 9",
		status: "Next",
	},
	{
		name: "Launch day checklist",
		owner: "Maya",
		due: "Mar 11",
		status: "In review",
	},
	{
		name: "Partner newsletter draft",
		owner: "Theo",
		due: "Mar 12",
		status: "Next",
	},
];

const STATS = [
	{ label: "Tasks done", value: "18 / 26" },
	{ label: "Days to launch", value: "9" },
	{ label: "Sign-ups this week", value: "1,284" },
];

const NAV = ["Home", "Spring launch", "Roadmap", "Team", "Settings"];

const pill = (status: Status) =>
	status === "Done"
		? "afr-pill-done"
		: status === "In review"
			? "afr-pill-review"
			: "afr-pill-next";

export function FakeRecording() {
	return (
		<div aria-hidden className="aside-fake-rec">
			<div className="afr-chrome">
				<span />
				<span />
				<span />
				<span className="afr-address">board.example.app/spring-launch</span>
			</div>
			<div className="afr-body">
				<div className="afr-side">
					<span className="afr-logo">N</span>
					{NAV.map((item) => (
						<span
							key={item}
							className={
								item === "Spring launch" ? "afr-nav afr-nav-on" : "afr-nav"
							}
						>
							{item}
						</span>
					))}
				</div>
				<div className="afr-main">
					<div className="afr-scroll">
						<div className="afr-head">
							<div className="afr-titles">
								<span className="afr-h1">Spring launch</span>
								<span className="afr-sub">Launch on March 13 · 6 people</span>
							</div>
							<span className="afr-button">Share update</span>
						</div>
						<div className="afr-cards">
							{STATS.map((stat) => (
								<div key={stat.label} className="afr-card">
									<span className="afr-card-label">{stat.label}</span>
									<span className="afr-card-number">{stat.value}</span>
								</div>
							))}
						</div>
						<div className="afr-table">
							{TASKS.map((task, index) => (
								<div
									key={task.name}
									className={index === 2 ? "afr-row afr-row-target" : "afr-row"}
								>
									<span
										className={
											task.status === "Done"
												? "afr-check afr-check-on"
												: "afr-check"
										}
									/>
									<span className="afr-task">{task.name}</span>
									<span className="afr-owner">{task.owner}</span>
									<span className="afr-due">{task.due}</span>
									<span className={`afr-pill ${pill(task.status)}`}>
										{task.status}
									</span>
								</div>
							))}
						</div>
					</div>
					<div className="afr-toast">
						<span className="afr-toast-dot" />
						Update sent
					</div>
				</div>
			</div>
			<svg className="afr-cursor" viewBox="0 0 16 20" width="16" height="20">
				<title>Cursor</title>
				<path
					d="M1 1v15.5l4.2-4.1 2.7 6.3 2.6-1.1-2.7-6.2h5.9z"
					fill="#111"
					stroke="#fff"
					strokeWidth="1.2"
					strokeLinejoin="round"
				/>
			</svg>
			<span className="afr-click" />
		</div>
	);
}
