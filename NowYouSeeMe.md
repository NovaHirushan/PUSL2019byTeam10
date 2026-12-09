# Yooo, World! Welcome to the 'Pouncers.com': PUSL2019 Term Project by the Team 10 (NSBM+PlymUni'28)

Pouncers.com is a marketplace built for one kind of work: AI. Clients hire **Pouncers** (independent AI engineers) in 2 ways: <br>
+**Claws**: Ready-made AI services, sold as Basic, Standard & Premium packages. <br>
+**Hunts**: Custom projects. A client posts a Hunt, Pouncers send **Proposals** & the client awards one. <br>

Either path becomes an **Engagement**: a fixed-price contract paid through milestones, with funds held in escrow until the client approves the work. Pouncers climb the **Merit Ranks** (Scout, Stalker, Apex Pouncer) as they deliver, clients pay a 5% trust fee & compute passes through with no fee at all. <br>

Here's a small guide to takes you through Pouncers.com. If so, get ready with a coffee & some biscuits: it's about 30 minutes, & most of that is downloads :D



## Table of Contents
1. [Tech Stack](#tech-stack)
2. [About the Database Scope](#about-the-database-scope)
3. [Open the Project](#open-the-project)
4. [Testing Guide](#testing-guide)
5. [Everyday Commands & Troubleshooting](#everyday-commands--troubleshooting)
6. [Project Layout](#project-layout)
7. [Foundations & Special Thanks](#foundations--special-thanks)
8. [Further Clarifications](#further-clarifications)



## Tech Stack
Four programs run side by side & each one has a single job: <br>

| Piece | Job | Runs on |
|---|---|---|
| **MS SQL Server 2022** | System of record: users, Claws, Hunts, Engagements, escrow, double-entry ledger, reviews, disputes | Docker, port `1435` |
| **MongoDB 7** | Chat messages, task-specific AI specs for Hunts, consent-gated behavior events | Docker, port `27018` |
| **Node.js + Express** | The API. Every endpoint calls exactly one stored procedure, view or parameterized query | Your machine, port `8801` |
| **React +Vite** | The website you click around in | Your machine, port `5173` |

Here your browser talks to the website, the website talks to the API & the API talks to the 2 databases inside Docker. <br>
The business rules live inside SQL Server itself (constraints, triggers, UDFs, views & stored procedures), so they hold no matter which app talks to the database.


## About the Database Scope
`(Heads-up for the curious minds reading the report)` :) <br>
Actually, my 1st design was an enterprise-scale beast: **88 SQL tables, 11 MongoDB collections & Redis**, covering multi-currency wallets, tax & invoices, localization, hourly contracts & more. <br>
It was fun on paper, but an EER diagram that size simply doesn't fit in a report anyone could read. So we narrowed it **by operation, not by count** to **40 SQL tables & 3 MongoDB collections** by cutting the breadth that adds no database insight & kept every construct a database course cares about: the specialization hierarchies, weak entities, the recursive AI taxonomy, M:N junctions & the escrow ledger. <br>
Everything I cut would be documented in the report as future expansion, so the narrowing reads as a deliberate decision, not a missing feature ah ;-)


## Here we go...

### 1. Install the tools
| Tool | Get it | Check it |
|---|---|---|
| Git | https://git-scm.com/downloads | `git --version` |
| Node.js LTS (20+) | https://nodejs.org/en/download | `node -v` & `npm -v` |
| Docker Desktop | https://www.docker.com/products/docker-desktop/ | `docker --version` & `docker compose version` |

Windows folks: Docker Desktop needs WSL 2 (https://learn.microsoft.com/windows/wsl/install). Open Docker Desktop & wait for **Engine running** before moving on. <br>
SQL Server wants about 2 GB of RAM, so close the heavy apps if you're on 8 GB or less. <br>
Nice to have: VS Code (https://code.visualstudio.com/), the SQL Server extension for VS Code (https://marketplace.visualstudio.com/items?itemName=ms-mssql.mssql) & MongoDB Compass (https://www.mongodb.com/products/tools/compass).

### 2. Get my codebase
```bash
git clone https://github.com/NovaHirushan/PUSL2019byTeam10.git Pouncers.com
cd Pouncers.com
```
Every command from here runs from this `Pouncers.com` folder unless a step says otherwise.

### 3. Create your `.env`
```bash
cp .env.example .env            # macOS / Linux / Git Bash
Copy-Item .env.example .env     # Windows PowerShell
```
Open `.env` & replace every `ChangeMe` with a password of your own. Generate a strong `JWT_SECRET` via,
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```
Password rules that save you an hour of debugging: <br>
+SQL Server passwords need **8+ characters with uppercase, lowercase, a digit & a symbol**, or the container refuses to start. <br>
+No `$`, `#`, quotes or spaces in any password. <br>
+Letters & digits only for the Mongo password, because it also sits inside `MONGO_URI`.

| Key | What it is |
|---|---|
| `PORT`, `CLIENT_URL` | API port (`8801`) & the website URL the API accepts calls from (`http://localhost:5173`) |
| `JWT_SECRET` | Signs login sessions |
| `MSSQL_HOST`, `MSSQL_PORT`, `MSSQL_DATABASE` | Keep `localhost`, `1435`, `PouncersDB` |
| `MSSQL_SA_PASSWORD` | SQL Server admin password. Docker creates the server with it |
| `MSSQL_API_USER`, `MSSQL_API_PASSWORD` | The limited `ApiRuntime` login the API uses (EXECUTE on procs & SELECT on views only) |
| `MSSQL_REPORT_PASSWORD` | The read-only `ReportReader` login |
| `MONGO_ROOT_USER`, `MONGO_ROOT_PASS`, `MONGO_DB`, `MONGO_URI` | Mongo admin & connection. The URI's user & password **must match** the two keys before it |

### 4. Step into DB
```bash
docker compose up -d --wait
docker compose ps
```
Here, the 1st run downloads about 2GB of images, so give it a few minutes. You should see `PouncersV2Mssql` & `PouncersV2Mongo` as `healthy`. Mongo creates & seeds its collections on its own the 1st time.

### 5. Build the SQL database
One file builds everything: logins, tables, functions, views, procedures, triggers, permissions & demo data.
```bash
docker exec PouncersV2Mssql /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -i /pouncers/pouncers_full.sql
```
Git Bash on Windows: put `MSYS_NO_PATHCONV=1 ` in front of it. <br>
It takes about a minute btw. The last report table should show `NetImbalance .00`, meaning the double-entry ledger balances to the cent.

### 6. Start the API
```bash
cd server
npm install
npm run dev
```
Check http://localhost:8801/api/health. Both `"Mssql":{"Connected":true}` & `"Mongo":{"Connected":true}` should be there.

### 7. Time for preview
In a new terminal:
```bash
cd client
npm install
npm run dev
```
Open http://localhost:5173 & you're in. To point the site at another API, create `client/.env` with `VITE_API_URL=http://your-api-host:8801/api`.


## Testing Guide
Every seeded account uses the same password: **`HailNovaHirushan`** <br>

| Role | Name | Email | What to try |
|---|---|---|---|
| Admin (all) | Nova Hirushan | `nh@staff.pouncers.test` | Approve Claws, review the DLP queue, resolve disputes, activate Pouncers |
| Admin (trust & safety) | John von Neumann | `john.vonneumann@staff.pouncers.test` | DLP incidents & sanctions |
| Admin (finance) | Blaise Pascal | `blaise.pascal@staff.pouncers.test` | Payouts & revenue |
| Manager | Andrew Carnegie | `andrew.carnegie@staff.pouncers.test` | Read-only analytics: revenue & the Hunt funnel |
| Pouncer | Alan Turing | `alan.turing@pouncer.test` | Claws, Proposals, wallet & ledger |
| Pouncer | Geoffrey Hinton | `geoffrey.hinton@pouncer.test` | Another active Pouncer |
| Client | Neil Armstrong | `neil.armstrong@client.test` | Post a Hunt, order a Claw, fund escrow, approve milestones |
| Client | Steve Jobs | `steve.jobs@client.test` | Another client |

Actually, more seeded people follow the same pattern: `first.last@pouncer.test`, `first.last@client.test` & `first.last@staff.pouncers.test`. <br>
Some accounts are suspended or banned on purpose to demo moderation. Kevin Mitnick & Pablo Picasso, for example, can't log in. <br>
New sign-ups start as clients. An admin activates Pouncer profiles, so nobody skips the vetting.

### A 5 minutes tour
1. Log in as **Neil Armstrong**, browse Claws, order a Basic package & fund the escrow. The money is held, not paid.
2. Post a Hunt with a budget & a deadline.
3. Log in as **Alan Turing** & send a Proposal on that Hunt.
4. Back as Neil, accept the Proposal. That creates an Engagement.
5. Chat inside the Engagement & try sending a phone number or an email address. Watch the DLP scanner quarantine it.
6. Log in as **Nova Hirushan** & find the incident waiting in the admin DLP queue.
7. Also, type ' OR 1=1 --` into the login or search box. Every query here is parameterized, so all you'll get is a friendly roast :D



## Everyday Commands & Troubleshooting

| I want to... | Run |
|---|---|
| Start the databases | `docker compose up -d --wait` |
| Stop them (keep data) | `docker compose stop` |
| Reset to the clean demo state | `docker compose down -v`, then steps 4 & 5 again |
| See database logs | `docker compose logs -f mssql` or `docker compose logs -f mongo` |
| Rebuild `pouncers_full.sql` after editing `database/mssql` | `pwsh ./scripts/build-single-sql.ps1` |

SQL & Mongo share IDs, so always reset both together. GUI tools: SQL Server at `localhost,1435` as `sa` (tick "Trust server certificate"); Compass takes your `MONGO_URI`. <br>
No Docker? Run `database/mssql` files 00 to 07, then 09 & 10, in order with `sqlcmd`, passing `-v MSSQL_API_PASSWORD="..." MSSQL_REPORT_PASSWORD="..."`. Then run `init-mongo.js` & `seed-mongo.js` with `mongosh`. In SSMS, turn on **Query > SQLCMD Mode** first.

| Symptom | Fix |
|---|---|
| "Cannot connect to the Docker demon" | Open Docker Desktop & wait for **Engine running** |
| `PouncersV2Mssql` never turns healthy | Stronger `MSSQL_SA_PASSWORD`, then `docker compose down -v` & `up -d --wait`. Give Docker at least 2 GB RAM |
| Port `1435`, `27018`, `8801` or `5173` in use | Stop the other program, or change the port in `docker-compose.yml` & `.env` |
| `'MSSQL_API_PASSWORD' scripting variable not defined` | Run `docker compose up -d --wait` again so the container reads `.env`, then repeat step 5 |
| `Login failed for user 'sa'` | Old volume, old password. `docker compose down -v`, then steps 4 & 5 |
| API: `Login failed for user 'ApiRuntime'` | `MSSQL_API_PASSWORD` doesn't match the build. Fix `.env`, restart Docker, rebuild |
| `/api/health` says Mongo `false` | `MONGO_URI` credentials must match `MONGO_ROOT_USER` & `MONGO_ROOT_PASS`, port `27018` |
| Website loads but every request fails | Is the API up on 8801? Is `CLIENT_URL` exactly `http://localhost:5173`? |
| Demo login fails | Password is `HailNovaHirushan`. Changed the seed? Reset both databases |



## Foundations & Special Thanks
This entire codebase stands on the strong shoulders of some open-source works, courses & docs. <br>
`(Warning: Because course syllabi & online documentation evolve daily in this VUCA world, specific versions or materials may differ slightly at the time of your checking; the exact referred dates are documented alongside each source)` <br>

Base Repository <br>
+**`fiverr-clone` by Zuhed Shaikh (https://github.com/zuhedshaikh95/fiverr-clone)**: the MERN starting point this project was rebuilt on top of. The original Mongo backend was replaced with MS SQL Server, & the UI was redesigned from the ground up. Huge thanks for open-sourcing it :) <br><br>

Images <br>
All Pexels photos are used under the free Pexels License (https://www.pexels.com/license/). <br>
+**Hero slide 1**: "Focused Developer at Dual Monitor Setup" by Zayed Hossain (https://www.pexels.com/photo/36706459/) <br>
+**Hero slide 2**: "Business Meeting with Analytics Display" by Vitaly Gariev (https://www.pexels.com/photo/39190576/) <br>
+**Hero slide 3**: "A Firm Handshake" by Artem Podrez (https://www.pexels.com/photo/5716053/) <br>
+**Hero slide 4**: "Man with Facial Hair Using a Laptop" by Ron Lach (https://www.pexels.com/photo/9222424/) <br>
+**Hero slide 5 & trust section**: "Photo of People Standing While Discussing" by fauxels (https://www.pexels.com/photo/3182772/) <br>
+**Claw & Hunt banners**: Generated with Gemini Hydrogen <br><br>

Open-Source Stack <br>
+**React (https://react.dev/) & Vite (https://vite.dev/)** <br>
+**Node.js (https://nodejs.org/) & Express (https://expressjs.com/)** <br>
+**Microsoft SQL Server 2022 & `mssql`/`tedious` drivers (https://www.npmjs.com/package/mssql)** <br>
+**MongoDB 7 & the Node.js driver (https://www.mongodb.com/docs/drivers/node/)** <br>
+**Docker (https://www.docker.com/)** <br>
+**Every other library is listed with its version in `client/package.json` & `server/package.json`** <br><br>

### Courses & Knowledge Credits <br>
Technical <br>
+**W3Schools (https://www.w3schools.com/)** for HTML, CSS, JS & SQL *(referred: 2017-2019)* <br>
+**GeeksforGeeks (https://www.geeksforgeeks.org/)** for core theories in BDSM *(referred: 2018)* <br>
+**Docker docs (https://docs.docker.com/)** *(referred: Spring 2022)* <br>
+**HCI, Computer Graphics & Visualization (PUSL3122 @NSBM)**  *(referred: Fall 2025)* <br>
+**Professional usage of docker (Prof. Dixon @NSBM)** *(referred: Fall 2025)* <br>
+**Cyber Law Policy & Professional Ethics (NIT2241 @NSBM)** *(referred: Spring 2026)* <br>
+**Information Management & Retrieval (PUSL2019 @NSBM)** *(referred: Summer–Fall 2026)* <br>
+**Information Assurance & Security (CN306.3 @NSBM)** *(referred: Summer–Fall 2026)* <br>
+**YouTube (https://www.youtube.com/)** for further studies *(referred: Fall 2026)* <br>
<br>
Non-Technical <br>
+**Case study breakdown (Amazon for ISBN gathering + Libgen for downloading)** *(referred: 2017-2025)* <br>
+**Color palette & design theme adopted from McKinsey & Company (https://www.mckinsey.com/)** *(referred: Winter 2025)* <br><br>

## Links
+**Term Project Guidebook**:<br> https://nsbm365-my.sharepoint.com/:b:/g/personal/lcshirushan_students_nsbm_ac_lk/cQqkXAm5elG_R593HWzKFuYCEgUDaDTBWB5ljZR8bU18vuUMDw <br>
+**Demo Video**:<br> https://youtu.be/cP-MwXUoALE <br>
+**Team Presentation**: <br> https://nsbm365-my.sharepoint.com/:f:/g/personal/lcshirushan_students_nsbm_ac_lk/cgogzLFxniX0SJE6qoq1BkMiEgUDVesIngQQnooTcRry3Nv8YQ<br>
+**Report**:<br> https://nsbm365-my.sharepoint.com/:f:/g/personal/lcshirushan_students_nsbm_ac_lk/cgriyg_VjY3dRrcI-kbEjT75EgUDzNvi7ANInNlTA8xzzFCOeg <br>
+**AI Declaration**:<br> https://nsbm365-my.sharepoint.com/:b:/g/personal/lcshirushan_students_nsbm_ac_lk/cQpv_O1tVROhRqZYKqi5Mg9fEgUDiOc4n37Zzrmh2QBEKt6ySw <br>
## Further Clarifications
In the spirit of full transparency, here's every AI tool that touched this project & exactly what it did: <br>

+**Image generation**: `Gemini Hydrogen`, for the image theming. <br>
+**Finding a base repo**: `Gemini Hydrogen`<br>
+**Sample data & content drafting**: `MS Copilot`, for first drafts of the seed data & UI text. <br>
+**Spelling fixes**: `GitHub Copilot`, to correct spelling mistakes in the drafted text (Post-development stage) <br>
+**Final code clean-up**: `GitHub Copilot`, to remove commented parts in every file. (Post-development stage) <br>

The domain, the business rules, the db design decisions & every final call are mine & no use of AI beyond above mentioned areas. :D <br>

Btw, you're more than welcome to clone this repo, poke around these files & experience the full execution at your own pace :) <br><br>

Yours friendly neighborhood, <br>
**Nova Hirushan** <br>
https://novahirushan.netlify.app/ <br>
-Dec 10, 2026-
