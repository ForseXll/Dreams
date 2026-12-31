ALTER TABLE "main"."items" ADD COLUMN "cloudinary_asset_id" text;--> statement-breakpoint
ALTER TABLE "main"."cart_items" ADD CONSTRAINT "cart_items_user_item_unique" UNIQUE("user_id","item_id");--> statement-breakpoint
ALTER TABLE "main"."items" ADD CONSTRAINT "items_owner_cloudinary_unique" UNIQUE("user_id","cloudinary_asset_id");