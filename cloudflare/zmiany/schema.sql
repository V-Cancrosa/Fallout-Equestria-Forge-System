-- Baza D1 „foe-zmiany”: zgłoszenia zmian w zasadach od autorów i współtwórców podręcznika.
-- Wdrożenie: wykonaj ten plik w bazie (Cloudflare → D1 → foe-zmiany → Console albo API /query).
CREATE TABLE IF NOT EXISTS submissions (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  book        TEXT NOT NULL,              -- core1 | core2 | book2 | system | other
  version     TEXT NOT NULL DEFAULT '',   -- np. 1.23, 2.01
  kind        TEXT NOT NULL,              -- errata | rule | balance | item | creature | changelog | other
  location    TEXT NOT NULL DEFAULT '',   -- rozdział / strona
  title       TEXT NOT NULL,
  before_text TEXT NOT NULL DEFAULT '',
  after_text  TEXT NOT NULL DEFAULT '',
  details     TEXT NOT NULL DEFAULT '',   -- uzasadnienie, cała lista zmian, uwagi
  link        TEXT NOT NULL DEFAULT '',
  author      TEXT NOT NULL DEFAULT '',   -- podpis widoczny publicznie (opcjonalny)
  contact     TEXT NOT NULL DEFAULT '',   -- kontakt widoczny tylko w panelu (opcjonalny)
  ip_hash     TEXT NOT NULL DEFAULT '',   -- skrót adresu, tylko do limitu zgłoszeń
  status      TEXT NOT NULL DEFAULT 'new',-- new | accepted | in_system | rejected
  note        TEXT NOT NULL DEFAULT ''    -- publiczna odpowiedź opiekunów
);
CREATE INDEX IF NOT EXISTS idx_submissions_status ON submissions(status);
CREATE INDEX IF NOT EXISTS idx_submissions_ip ON submissions(ip_hash, created_at);
