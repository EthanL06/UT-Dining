CREATE TABLE `personal_notifications` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`redirect_url` text,
	`kind` text NOT NULL,
	`sent_at` text NOT NULL
);
