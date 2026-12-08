CREATE TABLE `note_yjs_state` (
	`note_id` text PRIMARY KEY NOT NULL,
	`state` blob NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`note_id`) REFERENCES `notes`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `notes` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`content` text NOT NULL,
	`format` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE INDEX `notes_updated_at_idx` ON `notes` (`updated_at`);--> statement-breakpoint
CREATE INDEX `notes_deleted_at_idx` ON `notes` (`deleted_at`);--> statement-breakpoint
CREATE VIRTUAL TABLE `notes_fts` USING fts5(
	`title`,
	`content`,
	content='notes',
	content_rowid='rowid',
	tokenize='trigram'
);--> statement-breakpoint
CREATE TRIGGER `notes_fts_after_insert`
AFTER INSERT ON `notes`
BEGIN
	INSERT INTO `notes_fts` (`rowid`, `title`, `content`)
	VALUES (new.`rowid`, new.`title`, new.`content`);
END;--> statement-breakpoint
CREATE TRIGGER `notes_fts_after_delete`
AFTER DELETE ON `notes`
BEGIN
	INSERT INTO `notes_fts` (`notes_fts`, `rowid`, `title`, `content`)
	VALUES ('delete', old.`rowid`, old.`title`, old.`content`);
END;--> statement-breakpoint
CREATE TRIGGER `notes_fts_after_update`
AFTER UPDATE OF `title`, `content` ON `notes`
BEGIN
	INSERT INTO `notes_fts` (`notes_fts`, `rowid`, `title`, `content`)
	VALUES ('delete', old.`rowid`, old.`title`, old.`content`);
	INSERT INTO `notes_fts` (`rowid`, `title`, `content`)
	VALUES (new.`rowid`, new.`title`, new.`content`);
END;
