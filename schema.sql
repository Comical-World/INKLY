-- SQL Schema Setup for INKLY

-- 1. Profiles Table (extends auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text,
  username text,
  email text,
  avatar_url text,
  avatar_letter text,
  theme text default 'minimal',
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- 2. Notes Table
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade not null,
  kind text not null check (kind in ('note', 'voice', 'capsule')),
  title text not null,
  body text,
  tags text[] default '{}',
  meta text,
  created_at timestamp with time zone default timezone('utc'::text, now()),
  updated_at timestamp with time zone default timezone('utc'::text, now())
);

-- 3. Diary Entries Table
create table if not exists public.diary_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade not null,
  entry_date date default current_date,
  time_logged time without time zone default current_time,
  mood text not null check (mood in ('Quiet', 'Serene', 'Active', 'Weary')),
  body text[] default '{}',
  location text,
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- 4. Moments Table
create table if not exists public.moments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade not null,
  title text not null,
  caption text,
  location text,
  latitude numeric,
  longitude numeric,
  image_url text,
  taken_at timestamp with time zone default timezone('utc'::text, now()),
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- 5. Notifications Settings Table
create table if not exists public.notifications_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade not null,
  diary_reminder boolean default true,
  diary_reminder_time time without time zone default '21:00'::time,
  note_reminders boolean default true,
  capsule_unlocks boolean default true,
  past_self_messages boolean default false,
  anniversary_memories boolean default true
);

-- Enable Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.notes enable row level security;
alter table public.diary_entries enable row level security;
alter table public.moments enable row level security;
alter table public.notifications_settings enable row level security;

-- Row Level Security Policies
create policy "Users can view own profile" on public.profiles for select using (auth.uid() = id);
create policy "Users can update own profile" on public.profiles for update using (auth.uid() = id);

create policy "Users can perform all actions on own notes" on public.notes for all using (auth.uid() = user_id);
create policy "Users can perform all actions on own diary entries" on public.diary_entries for all using (auth.uid() = user_id);
create policy "Users can perform all actions on own moments" on public.moments for all using (auth.uid() = user_id);
create policy "Users can perform all actions on own notification settings" on public.notifications_settings for all using (auth.uid() = user_id);

-- Trigger to create a profile and default notification settings when a user signs up
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, full_name, username, email, avatar_letter, theme)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', 'Eliza Wren'),
    coalesce(new.raw_user_meta_data->>'username', ''),
    coalesce(new.email, ''),
    coalesce(substring(new.raw_user_meta_data->>'full_name' from 1 for 1), 'E'),
    'minimal'
  );

  insert into public.notifications_settings (user_id)
  values (new.id);

  return new;
end;
$$ language plpgsql security definer;

-- Recreate trigger
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
