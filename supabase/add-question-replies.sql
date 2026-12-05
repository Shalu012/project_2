alter table public.questions
  add column if not exists reply text,
  add column if not exists replied_at timestamptz;
