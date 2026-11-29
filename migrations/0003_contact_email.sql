INSERT INTO settings (key, value) VALUES ('contact_email', 'austinedearan@gmail.com')
  ON CONFLICT(key) DO NOTHING;
