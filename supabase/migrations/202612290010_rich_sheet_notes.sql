alter table public.problems add column sheet_note_doc jsonb
  check (sheet_note_doc is null or (sheet_note_doc->>'type' = 'doc' and pg_column_size(sheet_note_doc) <= 160000));
alter table public.patterns add column sheet_note_doc jsonb
  check (sheet_note_doc is null or (sheet_note_doc->>'type' = 'doc' and pg_column_size(sheet_note_doc) <= 160000));
grant update (sheet_note_doc) on public.problems to authenticated;
