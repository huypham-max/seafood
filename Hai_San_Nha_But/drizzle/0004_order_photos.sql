CREATE TABLE IF NOT EXISTS order_photos (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  image BLOB NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS order_photos_by_order ON order_photos(order_id, created_at);
