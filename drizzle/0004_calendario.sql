ALTER TABLE "tasks" ADD COLUMN "planned_date" date;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "start_time" time;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "duration_minutes" integer;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "kind" text DEFAULT 'task' NOT NULL;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "source_group_id" text;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "source_group_color" text;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_kind_check" CHECK ("tasks"."kind" in ('task', 'milestone'));--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_planned_date_check" CHECK ("tasks"."source" <> 'manual' or "tasks"."planned_date" is null);--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_time_check" CHECK (("tasks"."start_time" is null) = ("tasks"."duration_minutes" is null) and ("tasks"."start_time" is null or coalesce("tasks"."planned_date", "tasks"."due_date") is not null));--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_duration_check" CHECK ("tasks"."duration_minutes" between 15 and 1440);