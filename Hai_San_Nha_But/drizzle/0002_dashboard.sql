CREATE TABLE IF NOT EXISTS catalog_items (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  category INTEGER NOT NULL,
  price INTEGER NOT NULL,
  available INTEGER NOT NULL,
  archived INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS customer_notes (phone TEXT PRIMARY KEY, note TEXT NOT NULL);
