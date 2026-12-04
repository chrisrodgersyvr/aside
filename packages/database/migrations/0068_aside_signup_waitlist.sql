ALTER TABLE `users` ADD `signupSource` varchar(16);--> statement-breakpoint
CREATE INDEX `signup_source_idx` ON `users` (`signupSource`);--> statement-breakpoint
CREATE TABLE `aside_waitlist` (
	`id` varchar(15) NOT NULL,
	`email` varchar(255) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`invitedAt` timestamp,
	CONSTRAINT `aside_waitlist_id` PRIMARY KEY(`id`),
	CONSTRAINT `aside_waitlist_email_idx` UNIQUE(`email`)
);
