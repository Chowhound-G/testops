CREATE TABLE `bugs` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`run_key` text NOT NULL,
	`title` text NOT NULL,
	`status` text DEFAULT 'Open' NOT NULL,
	`priority` text DEFAULT 'High' NOT NULL,
	`error` text DEFAULT '' NOT NULL,
	`file` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`run_key`) REFERENCES `test_runs`(`key`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `bugs_project_status_idx` ON `bugs` (`project_id`,`status`);--> statement-breakpoint
CREATE UNIQUE INDEX `bugs_run_title_unique` ON `bugs` (`project_id`,`run_key`,`title`);