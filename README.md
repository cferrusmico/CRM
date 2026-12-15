# CRM

A simple CRM for companies, commercial opportunities, and tasks. The interface is plain HTML, CSS, and JavaScript. The table definitions are in [sql/schema.sql](sql/schema.sql). The app still stores records in this browser. A European directory of padel businesses comes later.

**Status:** the frontend runs in the browser with fictional data. Edits stay in this browser. The SQL schema is written and is not connected. Nothing is deployed.

Requirements live in [PRD.md](PRD.md). Rules for coding agents live in [AGENTS.md](AGENTS.md).

## Stack

| Layer | Choice |
| --- | --- |
| Pages | HTML |
| Presentation | CSS |
| Behavior | Vanilla JavaScript |
| Database (not connected) | Supabase, which is hosted Postgres |
| Schema | SQL in [sql/schema.sql](sql/schema.sql). Run it in the Supabase SQL editor. |
| Source control | GitHub |
| Hosting (later) | Vercel |

React, TypeScript, and other frameworks are intentionally out of the project at this stage. There is no build step.

## How to open the app

Open [index.html](index.html) in a browser, or serve the folder with any static server. There is nothing to compile.

The page loads several scripts with ordinary `<script>` tags, in this order: shared data, the store, each screen, then navigation. That works when you open the file directly. A JavaScript module (`type="module"`) would not, which is why the project does not use modules yet.

Edits are saved in this browser under the key `pah-crm-v1`. **Restore sample data** in the sidebar replaces those edits with the original sample. Another browser, or a cleared site storage, starts from the sample again.

## Folder map

Files that exist now:

| Path | Purpose |
| --- | --- |
| [index.html](index.html) | App shell: sidebar and the empty main area each screen fills. |
| [css/main.css](css/main.css) | Layout, color, KPI cards, tables, forms, and the Kanban board. |
| [js/data.js](js/data.js) | Sample records, the stage, contact-channel, and company-type lists, and shared helpers (dates and escaping text). |
| [js/store.js](js/store.js) | The only module that reads and writes records. It keeps them in memory and mirrors them to `localStorage`. |
| [js/app.js](js/app.js) | Sidebar navigation. Shows one screen and redraws it when the store changes. |
| [js/import-file.js](js/import-file.js) | Reads a CSV, Excel, or text PDF into a table of headers and rows. It does not save anything. |
| [js/views/dashboard.js](js/views/dashboard.js) | Four KPI cards calculated by the store. |
| [js/views/clients.js](js/views/clients.js) | Client table, search, filters, and the add, edit, and delete form. |
| [js/views/pipeline.js](js/views/pipeline.js) | Kanban columns, drag-and-drop ordering, the contact tag, and the add and edit form. |
| [js/views/calendar.js](js/views/calendar.js) | Day, week, and month calendar for meetings, calls, and tasks. |
| [js/views/import.js](js/views/import.js) | File import preview and the button that sends checked rows to Clients. |
| [js/vendor/xlsx.full.min.js](js/vendor/xlsx.full.min.js) | SheetJS 0.18.5. Reads `.xlsx` and `.xls` files in the browser. Apache-2.0. |
| [js/vendor/pdf.min.js](js/vendor/pdf.min.js) | PDF.js. Reads text from a PDF so a text table can become rows. |
| [js/vendor/pdf.worker.min.js](js/vendor/pdf.worker.min.js) | Background worker used by PDF.js. |
| [sql/schema.sql](sql/schema.sql) | Creates the companies, opportunities, and tasks tables, loads the fictional sample, and turns on Row Level Security with no policies yet. The app does not call it. |
| [.gitignore](.gitignore) | Keeps `.env`, `.DS_Store`, and local Supabase temp folders out of git. |
| [PRD.md](PRD.md) | What the product is, which records and screens it has, and the phase order. |
| [AGENTS.md](AGENTS.md) | How an agent should work in this repo: stack, phase gate, security, testing. |
| [README.md](README.md) | This file. How to navigate the project. |

## How the browser will get its data

The screens never talk to a database themselves. They ask `js/store.js` for records. That single module is what changes when the project moves from practice data to Supabase.

```mermaid
flowchart LR
  browser[Browser_HTML_CSS_JS]
  mock[Fictional_data_then_localStorage]
  supabase[Supabase_later]
  postgres[Postgres_and_RLS]
  browser --> mock
  browser -.-> supabase
  supabase -.-> postgres
```

The solid arrow is what the app does now. A screen asks the store for records. The store reads and writes `localStorage`. There is no server.

The dotted arrows are the connection, and that has not started. [sql/schema.sql](sql/schema.sql) already defines the three tables. The page will later call Supabase with the public anon key, and that change stays inside `js/store.js`. Row Level Security is already on, with no policies, so the anon key cannot read or write rows. The policies that allow a signed-in user come with login. The service role key stays off the frontend and out of git, because it bypasses those rules.

## Roadmap

Do not start the next item without approval. Authentication and Row Level Security come before real business data or a public deploy.

1. Project structure and documentation. Done.
2. Frontend with fictional data. Done. Records stay in this browser.
3. Database in Supabase. The schema is written in [sql/schema.sql](sql/schema.sql). Create a Supabase project and run that file once in the SQL editor. The app still uses this browser. Login is still later.
4. Connect the frontend to Supabase.
5. CRUD operations against the database.
6. Authentication and database security.
7. Finish the remaining CRM behavior.
8. European padel business database, in the same Supabase project. Not started.
9. Automated collection and daily updates. Not started.

## What the frontend does

1. **App shell.** Sidebar links for Dashboard, Clients, Pipeline, Calendar, and Import. Pale sky-blue page, white cards, Plus Jakarta Sans, and one sky-blue accent. On a narrow screen the sidebar becomes a top bar. There is no router library.
2. **Fictional data.** Eight sample clients, seven opportunities, and six calendar entries. The store copies them into `localStorage` on the first visit. A saved copy that still has Lead deals drops those deals once, and the clients stay. An older task that only has a due date becomes a task from 09:00 to 10:00 on that date. Screens call `listCompanies`, `saveCompany`, and the other store functions. They never touch `localStorage` themselves.
3. **Dashboard.** Total clients. Active opportunities (stage is not Won or Lost). Count of Won. Incomplete tasks due today or within the next six days (seven dates in all). That card opens the calendar. Meetings and calls are not counted.
4. **Clients.** Table, search on name, contact, email, and city, and a filter on every column. Text filters keep rows that contain what you type. Type and Pipeline are dropdowns. Click a client's name, contact, email, phone, country, city, type, website, or notes cell to change it. A Pipeline column shows In pipeline or Not in pipeline. Add to pipeline creates a Lead titled with the client's name. A form can still add and edit. Delete asks for confirmation. If the client has opportunities or calendar entries, the confirmation says those will be deleted too, and the store removes them so no record points at a missing client.
5. **Pipeline.** One column per stage: Lead, Contact, B2B registration pending, Registered, Won, Lost. A card shows the title, the client, email, phone, and how they were contacted (Call, WhatsApp, SMS, Email, Web form, or Instagram). The website is only inside Edit. A three-dot menu in the corner offers Edit and Delete. Choosing New client in that window creates the client together with the deal, or reuses a client of the same name. Drag a card to any slot in a column, including higher or lower in the same column. On a phone, change the stage inside Edit, because browser drag-and-drop is unreliable there.
6. **Calendar.** Day, week, and month. The week starts on Monday. **+** adds a meeting, call, or task with a description, an optional client, a date, a start time, an end time, and notes. On the day and week grids, a light blue slot follows the pointer, and clicking or dragging that slot opens the same form with those times filled in. A task can be marked done. An entry stays on one day. Click an entry to edit or delete it.
7. **Import.** Import your own client database. Choose CSV, Excel or PDF file. The sheet stays on this page as a table, one row per client. Nothing is saved until **Send to Clients**, which creates a client when that name is new and does not create a pipeline card. A header such as email, correo, phone number, teléfono, website, or sitio web fills that column. A Notes line in the same shape fills an empty column too, including contacts already saved. Other columns and ordinary sentences stay in Notes. The page stays on Import. A CSV can use commas or semicolons. Excel files are read with SheetJS. A PDF becomes a table only when it contains real text in columns; a scanned PDF shows a message instead. Open the app from the local server to read PDFs. The file is not stored.

Text typed into the app is escaped before it is inserted as HTML, so a client's name cannot become markup.

## What is not in this repository yet

No connection from the app to Supabase, no login, no Row Level Security policies, no project URL or keys, no Vercel deployment, and no importer or daily job for European padel businesses. The Import screen only reads a file you choose. [sql/schema.sql](sql/schema.sql) defines the tables and turns Row Level Security on without policies, so the public anon key cannot read them. The Supabase table editor can still show the sample rows, because that screen bypasses the lock.
