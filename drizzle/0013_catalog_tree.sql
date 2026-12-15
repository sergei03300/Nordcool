CREATE TABLE "unit_makes" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" varchar(120) NOT NULL,
	"name" varchar(100) NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "unit_makes_slug_unique" UNIQUE("slug"),
	CONSTRAINT "unit_makes_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "unit_series" (
	"id" serial PRIMARY KEY NOT NULL,
	"make_id" integer NOT NULL,
	"type_id" integer NOT NULL,
	"slug" varchar(120) NOT NULL,
	"name" varchar(120) NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "unit_type_translations" (
	"type_id" integer NOT NULL,
	"locale" varchar(5) NOT NULL,
	"name" varchar(200) NOT NULL,
	CONSTRAINT "unit_type_translations_type_id_locale_pk" PRIMARY KEY("type_id","locale")
);
--> statement-breakpoint
CREATE TABLE "unit_types" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" varchar(120) NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "unit_types_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "assemblies" ADD COLUMN "parent_id" integer;--> statement-breakpoint
ALTER TABLE "equipment_models" ADD COLUMN "series_id" integer;--> statement-breakpoint
ALTER TABLE "equipment_models" ADD COLUMN "slug" varchar(120);--> statement-breakpoint
ALTER TABLE "equipment_models" ADD COLUMN "sort_order" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "unit_series" ADD CONSTRAINT "unit_series_make_id_unit_makes_id_fk" FOREIGN KEY ("make_id") REFERENCES "public"."unit_makes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unit_series" ADD CONSTRAINT "unit_series_type_id_unit_types_id_fk" FOREIGN KEY ("type_id") REFERENCES "public"."unit_types"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unit_type_translations" ADD CONSTRAINT "unit_type_translations_type_id_unit_types_id_fk" FOREIGN KEY ("type_id") REFERENCES "public"."unit_types"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "unit_series_make_slug_idx" ON "unit_series" USING btree ("make_id","slug");--> statement-breakpoint
CREATE INDEX "unit_series_type_idx" ON "unit_series" USING btree ("type_id");--> statement-breakpoint
ALTER TABLE "equipment_models" ADD CONSTRAINT "equipment_models_series_id_unit_series_id_fk" FOREIGN KEY ("series_id") REFERENCES "public"."unit_series"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "assemblies_parent_idx" ON "assemblies" USING btree ("parent_id");--> statement-breakpoint
CREATE UNIQUE INDEX "equipment_models_series_slug_idx" ON "equipment_models" USING btree ("series_id","slug");