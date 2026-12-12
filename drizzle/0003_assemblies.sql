CREATE TABLE "assemblies" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" varchar(120) NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "assemblies_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "assembly_translations" (
	"assembly_id" integer NOT NULL,
	"locale" varchar(5) NOT NULL,
	"name" varchar(200) NOT NULL,
	CONSTRAINT "assembly_translations_assembly_id_locale_pk" PRIMARY KEY("assembly_id","locale")
);
--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "assembly_id" integer;--> statement-breakpoint
ALTER TABLE "assembly_translations" ADD CONSTRAINT "assembly_translations_assembly_id_assemblies_id_fk" FOREIGN KEY ("assembly_id") REFERENCES "public"."assemblies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_assembly_id_assemblies_id_fk" FOREIGN KEY ("assembly_id") REFERENCES "public"."assemblies"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "products_assembly_idx" ON "products" USING btree ("assembly_id");