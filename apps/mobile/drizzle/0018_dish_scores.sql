CREATE TABLE `dish_score` (
	`id` text PRIMARY KEY NOT NULL,
	`location_id` text NOT NULL,
	`dish` text NOT NULL,
	`liked` integer NOT NULL,
	`total` integer NOT NULL
);
