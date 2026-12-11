# PAH CRM — Product requirements

## Purpose

PAH CRM is a small web application for managing companies, commercial opportunities, and tasks.

The long-term goal is an automatically updated European database of padel clubs, retailers, and distributors. That database will live in the same Supabase project as the CRM and will let the operator add a business into the CRM without copying its details into a second record. It is out of scope until the CRM itself works.

This document is the source of truth for what to build, and in what order.

## Who it is for

One operator, who is also learning full-stack development. The first usable version runs in the browser with fictional data. Real business data and a public deployment wait until authentication and Row Level Security are in place.

## Success for the first usable CRM

The operator can:

- Read dashboard totals calculated from the current records.
- Add, edit, delete, search, and filter companies.
- Move an opportunity from stage to stage and see pipeline value change.
- Add tasks linked to a company, and mark them complete.

## Technology

Allowed now:

- HTML
- CSS
- Vanilla JavaScript

Allowed only in a later, approved phase:

- Supabase
- SQL
- GitHub
- Vercel

Not used at this stage: React, TypeScript, CSS frameworks, router libraries, and build tools.

## Records

### Company

| Field | Notes |
| --- | --- |
| id | Stable identifier |
| name | Company name |
| contact name | Person at the company |
| email | |
| phone | |
| country | |
| city | |
| company type | Club, Retailer, Distributor, or Other |
| website | |
| notes | Free text |

Company types match the future padel database (clubs, retailers, distributors) plus Other for anything else. Choosing them now avoids a rename later.

### Opportunity

The pipeline and the dashboard need this record, even though the original field list focused on companies and tasks.

| Field | Notes |
| --- | --- |
| id | Stable identifier |
| title | Short name of the deal |
| company | Relation to one company |
| value | Amount in EUR |
| stage | One of the pipeline stages below |

Stages, in order:

1. New
2. Contacted
3. Qualified
4. Proposal
5. Negotiation
6. Won
7. Lost

An opportunity is **active** when its stage is neither Won nor Lost. **Pipeline value** is the sum of `value` for active opportunities. **Won opportunities** is the count of records in Won.

### Task

| Field | Notes |
| --- | --- |
| id | Stable identifier |
| description | What to do |
| company | Relation to one company |
| due date | Calendar date |
| completed | Yes or no |

An **upcoming** task is incomplete and due within the next 7 days, including today. A task due before today and still incomplete is **overdue**.

## Screens

### Dashboard

Five figures, all derived from the records above:

- Total companies
- Active opportunities
- Pipeline value (EUR)
- Won opportunities
- Upcoming tasks

### Companies

- Table of the company fields.
- Search across name, contact name, email, and city.
- Filters for country and company type.
- Add, edit, and delete. Delete asks for confirmation.

### Pipeline

A Kanban board with one column per stage. Each card shows the title, the company name, and the value in EUR. The operator can drag a card onto any column, or move it to the previous or next stage with the buttons. Cards inside a column stay sorted by value.

### Tasks

A list showing description, related company, due date, and completion. The operator can filter by open, done, or overdue, and can toggle completion.

## How the pieces communicate

Two stages, on purpose:

1. **Next phase.** The browser holds fictional companies, opportunities, and tasks. Creating, editing, and deleting update that data and a copy in `localStorage`, so a refresh keeps the changes. There is no server.
2. **Later phase.** The same screens call Supabase. The page sends the public anon key. Postgres stores the rows. Row Level Security decides which rows the signed-in user may read or write. There is no separate custom server in the current plan.

The service role key bypasses Row Level Security. It must never be placed in frontend code or committed to git.

The CRM and the future padel database share one Supabase project. Tables will be related so a business can be linked to a CRM company instead of duplicated. Those tables are not designed in this phase.

## Non-goals until a later approved phase

- Connecting Supabase, writing SQL, or turning on authentication
- Row Level Security policies
- Importing companies from external databases
- Searching a live European business directory
- Discovering new businesses automatically
- A daily update job
- Deploying to Vercel
- Loading real business data

## Roadmap

Each phase waits for explicit approval before the next one starts.

1. Project structure and documentation. Done.
2. Frontend with fictional data. Done. Add, edit, and delete persist in the browser.
3. Database in Supabase.
4. Connect the frontend to Supabase.
5. CRUD operations against the database.
6. Authentication and database security. Required before real business data or a public deploy.
7. Finish the remaining CRM behavior.
8. European padel business database, in the same Supabase project.
9. Automated collection and daily updates.

## Approval rule

Do not start the next phase without the project owner's approval. Do not load real business data, and do not deploy the app publicly, before authentication and Row Level Security are in place.
