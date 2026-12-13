-- 13/12/2026 : couleur par defaut d'une animation = bleu de la charte (le violet #7C2D92 est interdit). Additif, sans DROP, aucune ligne existante modifiee.
ALTER TABLE events ALTER COLUMN couleur SET DEFAULT '#1B3A5C';
