CREATE TABLE "surveys" (
	"chain_id" integer NOT NULL,
	"factory_address" text NOT NULL,
	"address" text NOT NULL,
	"creation_tx_hash" text NOT NULL,
	"creator_address" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"target_number" bigint NOT NULL,
	"questions" jsonb NOT NULL,
	"cover_path" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "surveys_chain_id_factory_address_address_pk" PRIMARY KEY("chain_id","factory_address","address"),
	CONSTRAINT "surveys_chain_id_creation_tx_hash_unique" UNIQUE("chain_id","creation_tx_hash")
);
--> statement-breakpoint
ALTER TABLE "surveys" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE public.surveys FROM anon, authenticated;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE public.surveys TO service_role;
--> statement-breakpoint
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('survey-covers', 'survey-covers', true, 3145728, ARRAY['image/jpeg','image/png','image/webp']);
