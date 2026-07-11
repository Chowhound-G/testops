CREATE TABLE `projects` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`environment` text DEFAULT 'Production' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE `test_runs` (
	`key` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`display_id` text NOT NULL,
	`branch` text NOT NULL,
	`commit_message` text NOT NULL,
	`status` text NOT NULL,
	`passed` integer NOT NULL,
	`failed` integer NOT NULL,
	`skipped` integer NOT NULL,
	`duration_ms` integer NOT NULL,
	`started_at` text NOT NULL,
	`browser` text NOT NULL,
	`source_file` text,
	`failures_json` text DEFAULT '[]' NOT NULL,
	`flaky_tests_json` text DEFAULT '[]' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `test_runs_project_started_idx` ON `test_runs` (`project_id`,`started_at`);