-- CRM tables for Supabase.
-- Run this once in the SQL editor of a new project.
-- The browser app does not read these tables yet. It still uses localStorage.
--
-- Postgres names use underscores. The JavaScript store still uses
-- contactName, companyId, and dueDate until the connection phase.
-- Row Level Security is on and there are no policies, so the public anon
-- key cannot read or write rows. Login policies come later.
-- The Supabase table editor can still show the rows, because that screen
-- uses a role that bypasses Row Level Security.

create table companies (
  id text primary key,
  name text not null,
  contact_name text not null default '',
  email text not null default '',
  phone text not null default '',
  country text not null default '',
  city text not null default '',
  type text not null default 'Other',
  website text not null default '',
  notes text not null default '',
  constraint companies_name_not_blank check (length(trim(name)) > 0),
  constraint companies_type_known check (type in ('Club', 'Retailer', 'Distributor', 'Other'))
);

create table opportunities (
  id text primary key,
  title text not null,
  company_id text not null references companies (id) on delete cascade,
  channel text not null default '',
  stage text not null,
  position integer not null default 0,
  constraint opportunities_title_not_blank check (length(trim(title)) > 0),
  constraint opportunities_channel_known check (
    channel = ''
    or channel in ('Call', 'WhatsApp', 'SMS', 'Email', 'Web form', 'Instagram')
  ),
  constraint opportunities_stage_known check (
    stage in (
      'Lead',
      'Contact',
      'B2B registration pending',
      'Registered',
      'Won',
      'Lost'
    )
  ),
  constraint opportunities_position_nonnegative check (position >= 0)
);

create table tasks (
  id text primary key,
  description text not null,
  company_id text references companies (id) on delete cascade,
  kind text not null,
  starts_at timestamp not null,
  ends_at timestamp not null,
  notes text not null default '',
  completed boolean not null default false,
  constraint tasks_description_not_blank check (length(trim(description)) > 0),
  constraint tasks_kind_known check (kind in ('Meeting', 'Call', 'Task')),
  constraint tasks_same_day check ((starts_at)::date = (ends_at)::date),
  constraint tasks_end_after_start check (ends_at > starts_at)
);

create index opportunities_company_id_idx on opportunities (company_id);
create index opportunities_stage_position_idx on opportunities (stage, position);
create index tasks_company_id_idx on tasks (company_id);
create index tasks_starts_at_idx on tasks (starts_at);

alter table companies enable row level security;
alter table opportunities enable row level security;
alter table tasks enable row level security;

-- Fictional sample, the same records as js/data.js.
-- Calendar entries use the same day offsets as that file: today +2, +1, -5, +12, -2, and +6, from 09:00 to 10:00.

insert into companies (
  id, name, contact_name, email, phone, country, city, type, website, notes
) values
  (
    'c1',
    'Costa Padel Club',
    'Maria Costa',
    'maria@costapadel.example',
    '+34 600 111 222',
    'Spain',
    'Barcelona',
    'Club',
    'https://costapadel.example',
    'Two indoor courts. Interested in a lighting upgrade.'
  ),
  (
    'c2',
    'Nordic Padel House',
    'Erik Lind',
    'erik@nordicpadel.example',
    '+46 70 123 456',
    'Sweden',
    'Stockholm',
    'Retailer',
    'https://nordicpadel.example',
    'Buys apparel before the winter season.'
  ),
  (
    'c3',
    'Loire Padel Distribution',
    'Claire Martin',
    'claire@loirepadel.example',
    '+33 6 12 34 56 78',
    'France',
    'Nantes',
    'Distributor',
    'https://loirepadel.example',
    'Covers western France.'
  ),
  (
    'c4',
    'Roma Smash Club',
    'Luca Bianchi',
    'luca@romasmash.example',
    '+39 333 123 4567',
    'Italy',
    'Rome',
    'Club',
    'https://romasmash.example',
    'Looking at a starter kit for new members.'
  ),
  (
    'c5',
    'Rhine Court Retail',
    'Anna Keller',
    'anna@rhinecourt.example',
    '+49 171 234567',
    'Germany',
    'Cologne',
    'Retailer',
    'https://rhinecourt.example',
    'Closed a package of indoor courts.'
  ),
  (
    'c6',
    'Alpine Padel Supply',
    'Jonas Berger',
    'jonas@alpinepadel.example',
    '+43 664 123456',
    'Austria',
    'Innsbruck',
    'Distributor',
    'https://alpinepadel.example',
    'Supplies clubs in the Alps.'
  ),
  (
    'c7',
    'Lisbon Padel Center',
    'Ines Rocha',
    'ines@lisbonpadel.example',
    '+351 91 234 5678',
    'Portugal',
    'Lisbon',
    'Club',
    'https://lisbonpadel.example',
    'Asked for a first call about lighting.'
  ),
  (
    'c8',
    'Padel Media Desk',
    'Sophie de Vries',
    'sophie@padelmedia.example',
    '+31 6 12345678',
    'Netherlands',
    'Amsterdam',
    'Other',
    'https://padelmedia.example',
    'Writes club guides. Not a buyer yet.'
  );

insert into opportunities (id, title, company_id, channel, stage, position) values
  ('o1', 'Lighting upgrade', 'c1', 'Email', 'B2B registration pending', 0),
  ('o2', 'Winter apparel order', 'c2', 'Call', 'Won', 1),
  ('o3', 'Member starter kits', 'c4', 'Web form', 'Registered', 0),
  ('o4', 'Court lighting call', 'c7', 'Call', 'Contact', 0),
  ('o6', 'Indoor court package', 'c5', 'Email', 'Won', 0),
  ('o7', 'Brochure partnership', 'c8', 'SMS', 'Lost', 0),
  ('o8', 'West France wholesale', 'c3', 'WhatsApp', 'Contact', 1);

insert into tasks (id, description, company_id, kind, starts_at, ends_at, notes, completed) values
  ('t1', 'Send the lighting proposal to Maria', 'c1', 'Task', (current_date + 2) + time '09:00', (current_date + 2) + time '10:00', '', false),
  ('t2', 'Confirm the apparel quantities with Erik', 'c2', 'Task', (current_date + 1) + time '09:00', (current_date + 1) + time '10:00', '', false),
  ('t3', 'Follow up with Luca on the starter kits', 'c4', 'Task', (current_date - 5) + time '09:00', (current_date - 5) + time '10:00', '', false),
  ('t4', 'Prepare the Alpine fit-out outline', 'c6', 'Task', (current_date + 12) + time '09:00', (current_date + 12) + time '10:00', '', false),
  ('t5', 'Intro email to Rhine Court', 'c5', 'Task', (current_date - 2) + time '09:00', (current_date - 2) + time '10:00', '', true),
  ('t6', 'Book a visit in Lisbon', 'c7', 'Task', (current_date + 6) + time '09:00', (current_date + 6) + time '10:00', '', false);
