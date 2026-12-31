ALTER TABLE "main"."cart_items" ADD CONSTRAINT "cart_items_user_item_unique" UNIQUE("user_id","item_id");
