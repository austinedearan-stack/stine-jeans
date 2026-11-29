UPDATE products SET hip_flat_cm = NULL, updated_at = datetime('now') WHERE hip_flat_cm IS NOT NULL;
