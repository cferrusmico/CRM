# CRM

A simple CRM for companies, commercial opportunities, and tasks. Each signed-in client has a private workspace. The interface is plain HTML, CSS, and JavaScript. Supabase stores the accounts and the records. A European directory of padel businesses comes later.

**Status:** sign-in, workspaces, and Row Level Security are in the app. Create a Supabase project, run [sql/schema.sql](sql/schema.sql) once, and put the publishable key in `js/config.js`. Nothing is deployed.

Requirements live in [PRD.md](PRD.md). Rules for coding agents live in [AGENTS.md](AGENTS.md).

## Stack

| Layer | Choice |
| --- | --- |
| Pages | HTML |
| Presentation | CSS |
| Behavior | Vanilla JavaScript |
| Database | Supabase, which is hosted Postgres. The app calls it when `js/config.js` is filled in. |
| Schema | SQL in [sql/schema.sql](sql/schema.sql). Run it once in the SQL editor of a new project. |
| Source control | GitHub |
| Hosting (later) | Vercel |

React, TypeScript, and other frameworks are intentionally out of the project at this stage. There is no build step.

## How to open the app

Serve the folder with any static server. There is nothing to compile. Open the page from that server, for example `http://localhost:8000`. A `file://` page cannot finish email confirmation or password recovery, and it cannot read a PDF.

```bash
python3 -m http.server 8000
```

The page loads ordinary `<script>` tags, not JavaScript modules. That keeps the project free of a build step.

A new workspace starts empty. The fictional sample stays in [js/data.js](js/data.js) and is not copied into the workspace. An older `pah-crm-v1` copy in the browser is left in place and is not read.

## Supabase setup

The development project is `https://kmpavtggjhqgbixrtczw.supabase.co`. The app reads it from gitignored [js/config.js](js/config.js), which holds the project URL and the publishable key. That key is public by design. Hiding it does not protect the rows. Row Level Security does. The service-role key stays in the Supabase dashboard. It bypasses Row Level Security, so it must not go in `js/config.js`, in the frontend, in git, or in Vercel. Turn on multi-factor authentication for the Supabase account that owns this project. That login, and the service-role key, can see every workspace.

Email sign-in is enabled on this project, and email confirmation is required. Signup stays open while the app is only on `http://localhost:8000`. Anyone who can open a public address could create their own empty workspace, and they still could not read this one. Before a public URL, turn signups off in Authentication, or accept one empty workspace per stranger. [sql/schema.sql](sql/schema.sql) has been applied once. The six tables exist, and a visitor using the publishable key cannot read them. Do not run that file again. Do not turn Row Level Security off.

The same script creates trigger `on_auth_user_verified` on `auth.users`. It creates the profile, workspace, and owner membership when an email is confirmed. Do not drop it. If it is ever missing, add only that trigger from the script. One confirmed account has opened an empty workspace.

Still set by hand in the Supabase dashboard, before a confirmation or password email can return to the app:

1. Set the Site URL to the address you open, such as `http://localhost:8000`.
2. Add Redirect URLs for `http://localhost:8000/**` only, plus `http://127.0.0.1:8000/**` if you open that host. The redirect must match the address in the browser. Do not allow every address. When a public URL exists, add that name only.

Another machine can copy [js/config.example.js](js/config.example.js) to `js/config.js` and fill in the same URL and publishable key. The README does not contain the key.

Vercel is not connected. This site has no build step, so a deploy would need the same publishable key available to the static page. When a public URL exists, add only that name to the Site URL and Redirect URLs, and turn signups off unless a stranger's empty workspace is acceptable. Do not put the service-role key in Vercel.

Sign-up asks for a full name, a company name, an email, and a password. Confirming the email creates a profile, a workspace named after the company, and an owner membership. That happens in the database, in one transaction. The browser cannot choose another user's id or insert a membership itself. Any member of a workspace can read, change, and delete all of its clients, opportunities, and tasks. The app does not invite teammates. Add that only after deciding that full access for every member is acceptable.

If `js/config.js` is missing, the page explains that the project URL and publishable key are missing. It does not show CRM records.

## Folder map

Files that exist now:

| Path | Purpose |
| --- | --- |
| [index.html](index.html) | App shell: sidebar, the top-right account card, and the empty main area each screen fills. |
| [css/main.css](css/main.css) | Layout, color, KPI cards, tables, forms, and the Kanban board. |
| [js/config.example.js](js/config.example.js) | Placeholder for the Supabase URL and publishable key. Copy it to `js/config.js`. |
| [js/config.js](js/config.js) | Local URL and publishable key. Gitignored. Never put the service-role key here. |
| [js/data.js](js/data.js) | Sample records, the stage, contact-channel, and company-type lists, and shared helpers (dates and escaping text). |
| [js/store.js](js/store.js) | The only module that reads and writes CRM records. Screens call it. It keeps an in-memory copy and saves that copy to the signed-in workspace. |
| [js/auth.js](js/auth.js) | Supabase client, sign-in session, sign-up, password recovery, sign-out, and the account name. |
| [js/app.js](js/app.js) | Sidebar navigation and the top-right account menu. Shows one screen and redraws it when the store changes. The CRM stays hidden until there is a session. |
| [js/import-file.js](js/import-file.js) | Reads a CSV, Excel, or text PDF into a table of headers and rows. It does not save anything. |
| [js/views/dashboard.js](js/views/dashboard.js) | Four KPI cards calculated by the store. |
| [js/views/clients.js](js/views/clients.js) | Client table, search, filters, and the add, edit, and delete form. |
| [js/views/pipeline.js](js/views/pipeline.js) | Kanban columns, drag-and-drop ordering, the contact tag, and the add and edit form. |
| [js/views/calendar.js](js/views/calendar.js) | Day, week, and month calendar for meetings, calls, and tasks. |
| [js/views/import.js](js/views/import.js) | File import preview and the button that sends checked rows to Clients. |
| [js/views/auth.js](js/views/auth.js) | Sign-in, sign-up, forgot password, and the new-password card. |
| [js/views/account.js](js/views/account.js) | Account settings form shown in the top-right card: name, email, and workspace name. |
| [js/vendor/supabase.js](js/vendor/supabase.js) | Supabase JS 2.120.1, browser build. Creates the client. MIT. |
| [js/vendor/xlsx.full.min.js](js/vendor/xlsx.full.min.js) | SheetJS 0.18.5. Reads `.xlsx` and `.xls` files in the browser. Apache-2.0. |
| [js/vendor/pdf.min.js](js/vendor/pdf.min.js) | PDF.js. Reads text from a PDF so a text table can become rows. |
| [js/vendor/pdf.worker.min.js](js/vendor/pdf.worker.min.js) | Background worker used by PDF.js. |
| [sql/schema.sql](sql/schema.sql) | Creates profiles, workspaces, memberships, and the CRM tables. Turns on Row Level Security and the policies. Creates the workspace when an email is confirmed. Run it once in a new project. |
| [.gitignore](.gitignore) | Keeps `.env`, `js/config.js`, `.DS_Store`, and local Supabase temp folders out of git. |
| [PRD.md](PRD.md) | What the product is, which records and screens it has, and the phase order. |
| [AGENTS.md](AGENTS.md) | How an agent should work in this repo: stack, phase gate, security, testing. |
| [README.md](README.md) | This file. How to navigate the project. |

## How the browser will get its data

The screens never talk to Supabase themselves. They ask `js/store.js` for records. That module keeps an in-memory copy and writes it to the signed-in workspace.

```mermaid
flowchart LR
  screens[CRM_screens]
  store[js_store]
  auth[js_auth]
  client[Supabase_JS_publishable_key]
  gotrue[Supabase_Auth]
  postgres[Postgres_and_RLS]
  screens --> store
  auth --> client
  store --> client
  client --> gotrue
  client --> postgres
```

The browser sends the publishable key. Supabase Auth checks the session. Postgres checks Row Level Security and returns only rows in a workspace the user belongs to. A visitor, and a user from another workspace, gets nothing back. That is true for the screens and for a direct request with the same key.

## Roadmap

Do not start the next item without approval. Real business data and a public deploy wait until the SQL in this repo has been applied to the Supabase project.

1. Project structure and documentation. Done.
2. Frontend with fictional data. Done.
3. Database in Supabase. [sql/schema.sql](sql/schema.sql) is the script for a new project. Run it once in the SQL editor.
4. Connect the frontend to Supabase. Done in [js/store.js](js/store.js) and [js/auth.js](js/auth.js).
5. CRUD operations against the database. Done. The same store functions save the signed-in workspace.
6. Authentication and database security. Done. Email sign-in, a private workspace, and Row Level Security.
7. Finish the remaining CRM behavior.
8. European padel business database, in the same Supabase project. Not started.
9. Automated collection and daily updates. Not started.

## What the frontend does

1. **App shell.** Sign-in sits on its own card until there is a session. After that, the sidebar links to Dashboard, Clients, Pipeline, Calendar, and Import. The top-right corner shows the person's name and company. Clicking that card opens account settings in a second card in the same corner, with Save and Sign out on the left of that card. It does not replace the current page. Light gray page, white cards, Nunito, and a green accent. On a narrow screen the sidebar becomes a top bar and the account card stays at the top right of the content. There is no router library.
2. **Workspace data.** A confirmed sign-up gets an empty workspace. Eight sample clients, seven opportunities, and six calendar entries stay in [js/data.js](js/data.js) and are not copied into the workspace. Screens call `listCompanies`, `saveCompany`, and the other store functions. They never talk to Supabase themselves.
3. **Dashboard.** Total clients. Active opportunities (stage is not Won or Lost). Count of Won. Incomplete tasks due today or within the next six days (seven dates in all). That card opens the calendar. Meetings and calls are not counted.
4. **Clients.** Table, search on name, contact, email, and city, and a filter on every column. Text filters keep rows that contain what you type. Type and Pipeline are dropdowns. Click a client's name, contact, email, phone, country, city, type, website, or notes cell to change it. A Pipeline column shows In pipeline or Not in pipeline. Add to pipeline creates a Lead titled with the client's name. A form can still add and edit. Delete asks for confirmation. If the client has opportunities or calendar entries, the confirmation says those will be deleted too, and the store removes them so no record points at a missing client.
5. **Pipeline.** One column per stage: Lead, Contact, B2B registration pending, Registered, Won, Lost. A card shows the title, the client, email, phone, and how they were contacted (Call, WhatsApp, SMS, Email, Web form, or Instagram). The website is only inside Edit. A three-dot menu in the corner offers Edit and Delete. Choosing New client in that window creates the client together with the deal, or reuses a client of the same name. Drag a card to any slot in a column, including higher or lower in the same column. On a phone, change the stage inside Edit, because browser drag-and-drop is unreliable there.
6. **Calendar.** Day, week, and month. The week starts on Monday. **+** adds a meeting, call, or task with a description, an optional client, a date, a start time, an end time, and notes. On the day and week grids, a light blue slot follows the pointer, and clicking or dragging that slot opens the same form with those times filled in. A task can be marked done. An entry stays on one day. Click an entry to edit or delete it.
7. **Import.** Import your own client database. Choose CSV, Excel or PDF file. The sheet stays on this page as a table, one row per client. Nothing is saved until **Send to Clients**, which creates a client when that name is new and does not create a pipeline card. A header such as email, correo, phone number, teléfono, website, or sitio web fills that column. A Notes line in the same shape fills an empty column too, including contacts already saved. Other columns and ordinary sentences stay in Notes. The page stays on Import. A CSV can use commas or semicolons. Excel files are read with SheetJS. A PDF becomes a table only when it contains real text in columns; a scanned PDF shows a message instead. Open the app from the local server to read PDFs. The file is not stored.

Text typed into the app is escaped before it is inserted as HTML, so a client's name cannot become markup.

## What is not in this repository yet

No Supabase project URL or keys are committed. `js/config.js` is gitignored. The service-role key is not in the repo. There is no Vercel deployment, no team invitations, no billing, and no importer or daily job for European padel businesses. The Import screen only reads a file you choose. The Supabase table editor can still show every workspace, because that screen bypasses Row Level Security. The publishable key cannot.
