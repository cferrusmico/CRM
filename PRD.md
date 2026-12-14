# CRM — Product requirements

## Purpose

CRM is a small web application for managing companies, commercial opportunities, and tasks.

The long-term goal is an automatically updated European database of padel clubs, retailers, and distributors. That database will live in the same Supabase project as the CRM and will let the operator add a business into the CRM without copying its details into a second record. It is out of scope until the CRM itself works.

This document is the source of truth for what to build, and in what order.

## Who it is for

One operator, who is also learning full-stack development. The first usable version runs in the browser with fictional data. Real business data and a public deployment wait until authentication and Row Level Security are in place.

## Success for the first usable CRM

The operator can:

- Read dashboard totals calculated from the current records.
- Add, edit, delete, search, and filter companies.
- Move an opportunity between stages and reorder it inside a column.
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
| channel | How the operator contacted them: Call, WhatsApp, SMS, Email, Web form, or Instagram. Empty until chosen |
| stage | One of the pipeline stages below |
| position | Order inside the stage. 0 is the top of the column |

Stages, in order:

1. Lead
2. Contact
3. B2B registration pending
4. Registered
5. Won
6. Lost

An opportunity is **active** when its stage is neither Won nor Lost. **Won opportunities** is the count of records in Won.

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

Four figures, all derived from the records above:

- Total companies
- Active opportunities
- Won opportunities
- Upcoming tasks

### Companies

- Table of the company fields, plus a Pipeline column. In pipeline means the company has at least one opportunity. Not in pipeline means it has none.
- Search across name, contact name, email, and city.
- A filter on every column. Text columns match what you type. Type and Pipeline are lists.
- Click a cell to change that value. Enter or leaving the cell saves it. Escape restores the previous value. The Pipeline cell is not edited.
- Add, edit, and delete. Delete asks for confirmation.
- Add to pipeline creates a Lead titled with the company name. The button is hidden once the company has a deal.

### Pipeline

A Kanban board with one column per stage. Each card shows the title, the company name, the company's email and phone, and a tag for how the operator contacted them. A three-dot menu in the corner offers Edit and Delete. The edit window holds the title, company, stage, email, phone, link, and contact channel, in that order, plus Delete. Choosing New company in that list shows the company name, contact name, country, city, type, and notes, and saving creates the company with the deal. A company with the same name is reused. The website is only in that window. Email, phone, and link are saved on the company. Dragging a card chooses the column and the slot inside it, including a higher or lower place in the same column. The stage is changed inside Edit.

### Tasks

A list showing description, related company, due date, and completion. The operator can filter by open, done, or overdue, and can toggle completion.

### Import

The operator chooses a CSV, Excel, or PDF file. The sheet stays on the Import page as a table: the first row is the column names, and each following row is one client. Nothing is saved, and the Companies page does not open, until the operator presses **Send to Companies**. After that the Import page stays open and reports how many companies were added.

Checked rows become companies. They do not become pipeline cards. A column named company, club, client, or name is used as the company name. Contact, email, phone, country, city, website, and type fill those fields when the header matches, including common variants such as email address, correo, phone number, teléfono, website link, and sitio web. Every other column is kept in the company notes. A Notes line with that same label, or a line that is only an email, a web address, or a phone number, is moved into the matching column when that column is empty. A sentence stays in Notes. A column that already has a value is not replaced.

A CSV is read by the app. Commas and semicolons both work, so an Excel “Save As CSV” file from a European computer works. A real `.xlsx` or `.xls` file is read by a local copy of SheetJS. A PDF is read by a local copy of PDF.js, and only when the page contains real text laid out in columns. A scanned PDF has no text to read, and the screen says so. The PDF reader needs the page to be opened from a local server, not as a `file://` page.

Sending the same client again does not create a second company. The file itself is not stored.

This is not the later import from an external European business database. That import stays out of scope.

## How the pieces communicate

Two stages, on purpose:

1. **Now.** The browser holds fictional companies, opportunities, and tasks. Creating, editing, and deleting update that data and a copy in `localStorage`, so a refresh keeps the changes. [sql/schema.sql](sql/schema.sql) defines the same records in Postgres. The screens do not call it yet.
2. **Later phase.** The same screens call Supabase. The page sends the public anon key. Postgres stores the rows. Row Level Security is already enabled on the tables, with no policies, so the anon key cannot read or write until login adds those policies. There is no separate custom server in the current plan.

The service role key bypasses Row Level Security. It must never be placed in frontend code or committed to git.

The CRM and the future padel database share one Supabase project. Tables will be related so a business can be linked to a CRM company instead of duplicated. Those tables are not designed in this phase.

## Non-goals until a later approved phase

- Connecting the frontend to Supabase, or turning on authentication
- Row Level Security policies. The tables enable the lock. The rules that let a signed-in user through come with login.
- Importing companies from an external European business database
- Searching a live European business directory
- Discovering new businesses automatically
- A daily update job
- Deploying to Vercel
- Loading real business data

## Roadmap

Each phase waits for explicit approval before the next one starts.

1. Project structure and documentation. Done.
2. Frontend with fictional data. Done. Add, edit, and delete persist in the browser.
3. Database in Supabase. Schema written in [sql/schema.sql](sql/schema.sql). Run that file once in the Supabase SQL editor. The app is not connected, and login is still later.
4. Connect the frontend to Supabase.
5. CRUD operations against the database.
6. Authentication and database security. Required before real business data or a public deploy.
7. Finish the remaining CRM behavior.
8. European padel business database, in the same Supabase project.
9. Automated collection and daily updates.

## Approval rule

Do not start the next phase without the project owner's approval. Do not load real business data, and do not deploy the app publicly, before authentication and Row Level Security are in place.
