# PAH CRM

A simple CRM for companies, commercial opportunities, and tasks. The interface is plain HTML, CSS, and JavaScript. A database and a European directory of padel businesses come later, after this CRM works.

**Status:** the frontend runs in the browser with fictional data. Edits stay in this browser until a database exists. Supabase is not connected. Nothing is deployed.

Requirements live in [PRD.md](PRD.md). Rules for coding agents live in [AGENTS.md](AGENTS.md).

## Stack

| Layer | Choice |
| --- | --- |
| Pages | HTML |
| Presentation | CSS |
| Behavior | Vanilla JavaScript |
| Database (later) | Supabase, which is hosted Postgres |
| Schema (later) | SQL |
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
| [js/data.js](js/data.js) | Sample records, the stage and company-type lists, and shared helpers (dates, money, escaping text). |
| [js/store.js](js/store.js) | The only module that reads and writes records. It keeps them in memory and mirrors them to `localStorage`. |
| [js/app.js](js/app.js) | Sidebar navigation. Shows one screen and redraws it when the store changes. |
| [js/views/dashboard.js](js/views/dashboard.js) | Five KPI cards calculated by the store. |
| [js/views/companies.js](js/views/companies.js) | Company table, search, filters, and the add, edit, and delete form. |
| [js/views/pipeline.js](js/views/pipeline.js) | Kanban columns, previous and next actions, and the add-opportunity form. |
| [js/views/tasks.js](js/views/tasks.js) | Task list, completion toggle, filter, and the add-task form. |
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

The dotted arrows are later and not started. The page will call Supabase with the public anon key. Postgres will store the rows. Row Level Security will decide what the signed-in user can read or write. The service role key stays off the frontend and out of git, because it bypasses those rules. That change is meant to happen inside `js/store.js`, so the screens can stay as they are.

## Roadmap

Do not start the next item without approval. Authentication and Row Level Security come before real business data or a public deploy.

1. Project structure and documentation. Done.
2. Frontend with fictional data. Done. Records stay in this browser.
3. Database in Supabase.
4. Connect the frontend to Supabase.
5. CRUD operations against the database.
6. Authentication and database security.
7. Finish the remaining CRM behavior.
8. European padel business database, in the same Supabase project. Not started.
9. Automated collection and daily updates. Not started.

## What the frontend does

1. **App shell.** Sidebar links for Dashboard, Companies, Pipeline, and Tasks. Light gray page, white cards, a system font, and one blue accent. On a narrow screen the sidebar becomes a top bar. There is no router library.
2. **Fictional data.** Eight sample companies, eight opportunities, and six tasks. The store copies them into `localStorage` on the first visit. Screens call `listCompanies`, `saveCompany`, and the other store functions. They never touch `localStorage` themselves.
3. **Dashboard.** Total companies. Active opportunities (stage is not Won or Lost). Sum of their value in EUR. Count of Won. Incomplete tasks due today or within the next six days (seven dates in all).
4. **Companies.** Table, search on name, contact, email, and city, filters for country and type (Club, Retailer, Distributor, Other). A form to add and edit. Delete asks for confirmation. If the company has opportunities or tasks, the confirmation says those will be deleted too, and the store removes them so no record points at a missing company.
5. **Pipeline.** One column per stage: New, Contacted, Qualified, Proposal, Negotiation, Won, Lost. A card shows title, company, and value. Drag a card onto any column, or use Previous and Next to move it one stage. You can add or delete an opportunity. On a phone, use the buttons, because browser drag-and-drop is unreliable there.
6. **Tasks.** Description, company name, due date, and a completion checkbox. Filter by open, done, or overdue. You can add or delete a task.

Text typed into the app is escaped before it is inserted as HTML, so a company name cannot become markup.

## What is not in this repository yet

No Supabase project, no SQL, no login, no Row Level Security, no Vercel deployment, and no importer or daily job for European padel businesses.
