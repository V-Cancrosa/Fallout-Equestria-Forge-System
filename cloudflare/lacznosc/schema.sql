-- Łącznościówka: propozycje tłumaczeń systemu od odwiedzających stronę.
-- Baza D1 "foe-tlumaczenia". Klucz = angielski tekst z lang/pl.mjs (jak w kodzie).
CREATE TABLE IF NOT EXISTS suggestions (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  lang    TEXT NOT NULL,
  skey    TEXT NOT NULL,
  text    TEXT NOT NULL,
  votes   INTEGER NOT NULL DEFAULT 0,
  hidden  INTEGER NOT NULL DEFAULT 0,
  ip      TEXT NOT NULL,
  created TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (lang, skey, text)
);
CREATE INDEX IF NOT EXISTS sug_lang_key ON suggestions (lang, skey);
CREATE TABLE IF NOT EXISTS votes (
  sid INTEGER NOT NULL,
  ip  TEXT NOT NULL,
  PRIMARY KEY (sid, ip)
);
CREATE TABLE IF NOT EXISTS quota (
  ip  TEXT NOT NULL,
  day TEXT NOT NULL,
  n   INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (ip, day)
);
