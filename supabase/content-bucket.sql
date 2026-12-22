-- Private storage bucket for paid content (course pages and package files).
-- Only the server (service role) reads it; learners never get a direct link.
insert into storage.buckets (id, name, public)
values ('content', 'content', false)
on conflict (id) do update set public = false;

select id, name, public from storage.buckets where id = 'content';
