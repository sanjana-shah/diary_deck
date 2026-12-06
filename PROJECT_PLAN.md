# Planner Recommendation Chatbot — Project Plan

Build a full-stack planner recommendation app on top of the existing interactive bookshelf website, with recommendations grounded in manufacturer documentation.

## Schedule

| Item | Plan |
| --- | --- |
| Duration | 6 weeks; 30 working sessions |
| Daily commitment | 30 minutes, five days per week |
| Scheduled effort | 15 hours, plus optional extended sessions |
| Catch-up time | Keep two days per week free for catching up or taking a break |
| Optional longer sessions | Up to one hour, especially on Days 14 and 24 |
| Learning allowance | Add 1–2 weeks if backend development and databases are new to you |

Days below are working sessions, not consecutive calendar days. Carry unfinished tasks into a catch-up day.

## First-release scope

| Area | Deliverable |
| --- | --- |
| Frontend | Existing single-screen bookshelf, with integrated chat and selectable recommendations |
| Backend | Small Node API for catalogue access and chat |
| Database | Postgres with vector search; planner specifications, document passages, and source metadata |
| Catalogue | Eight exact planner models and editions |
| RAG | Retrieve manufacturer documentation and generate answers with traceable citations |
| Recommendation logic | Structured filters for exact requirements, plus document retrieval for explanations |
| Privacy | No accounts or saved conversations; chat state stays in memory and clears on refresh |
| Validation | Fifteen evaluation questions, recorded results, and documented limitations |
| Delivery | Deployed demo, setup instructions, architecture explanation, and a short demo recording |

## Week 1 — Make the catalogue reliable

**Goal:** Create a trustworthy, consistently structured dataset.

| Done | Day | Task — 30 minutes | Completion criteria |
| :---: | :---: | --- | --- |
| ☐ | 1 | Run the existing app, review its files, and create a Git repository if needed. | A working baseline is committed. |
| ☐ | 2 | Pick the exact eight planner models and editions to support. | Each entry identifies its model, year, and size. |
| ☐ | 3 | Define a consistent catalogue format: dimensions, paper, layout, dated/undated, notes pages, and source URL. | Every planner uses the same fields. |
| ☐ | 4 | Verify four planners against manufacturer sources. | Specifications have sources; unknown values are marked unknown. |
| ☐ | 5 | Verify the remaining four planners. | All eight records are ready. |

**Optional extra 30 minutes:** Write down common questions people might ask about these planners.

## Week 2 — Add the backend and database

**Goal:** Build the ordinary full-stack features before introducing AI.

| Done | Day | Task — 30 minutes | Completion criteria |
| :---: | :---: | --- | --- |
| ☐ | 6 | Create a minimal backend with a health endpoint. | The browser can request a successful response. |
| ☐ | 7 | Create the database and a `planners` table, using ordinary columns or structured fields for specifications. | A planner can be inserted and read. |
| ☐ | 8 | Write a repeatable script to import the catalogue. | Running it again updates entries without duplicating them. |
| ☐ | 9 | Add endpoints to list planners and fetch one planner. | Both endpoints return database records. |
| ☐ | 10 | Connect the bookshelf to the API and add loading and error states. | The website displays planners from the database. |

**Milestone:** A working full-stack planner comparison app.

## Week 3 — Build the retrieval pipeline

**Goal:** Make manufacturer documentation searchable by meaning.

| Done | Day | Task — 30 minutes | Completion criteria |
| :---: | :---: | --- | --- |
| ☐ | 11 | Collect useful manufacturer text into local files. Save source URLs and associated planner editions. | A small, traceable document collection exists. |
| ☐ | 12 | Clean the text by removing navigation, repeated menus, and unrelated content. | Each document contains useful planner information. |
| ☐ | 13 | Split documents into passages while retaining source and edition metadata. | Passages are readable and self-contained. |
| ☐ | 14 | Generate embeddings and store passages plus vectors in the database. | An import script indexes the documents. |
| ☐ | 15 | Implement semantic retrieval and try five questions. | Relevant passages appear among the top results. |

**Suggested one-hour session:** Day 14. Database extensions, embeddings, and configuration may take longer the first time.

## Week 4 — Build the recommendation chatbot

**Goal:** Produce useful recommendations grounded in retrieved evidence.

| Done | Day | Task — 30 minutes | Completion criteria |
| :---: | :---: | --- | --- |
| ☐ | 16 | Add a backend chat endpoint and make one model request. Keep credentials on the server. | A test request produces a response. |
| ☐ | 17 | Supply retrieved passages to the model. Require supported answers and acknowledgment of missing information. | Answers use the indexed documents. |
| ☐ | 18 | Return citations using source IDs and URLs from retrieved records. | Every displayed citation maps to an actual source. |
| ☐ | 19 | Add structured filtering for explicit requirements such as A5, undated, or weekly layouts. | Incompatible planners are excluded before recommendation. |
| ☐ | 20 | Connect the chat interface. Keep conversation state in memory and clear it on refresh. | Visitors can ask questions and follow up. |

**Milestone:** A working RAG chatbot.

## Week 5 — Make it dependable

**Goal:** Evaluate retrieval and answers, then bound public usage.

| Done | Day | Task — 30 minutes | Completion criteria |
| :---: | :---: | --- | --- |
| ☐ | 21 | Create 15 evaluation questions covering facts, comparisons, preferences, and missing information. | Each question has expected facts or acceptable behavior. |
| ☐ | 22 | Test retrieval separately from generated answers. | Questions that retrieve the wrong evidence are identified. |
| ☐ | 23 | Fix the biggest retrieval problems: unclear passages, edition confusion, or missing metadata. | Previously failing questions retrieve better evidence. |
| ☐ | 24 | Test answers and citations, including impossible requests and conflicting preferences. | The chatbot explains tradeoffs and avoids invented specifications; results and limitations are recorded. |
| ☐ | 25 | Add input limits, response limits, request throttling, and a usage cutoff. Avoid logging chat content. | Public requests have bounded usage. |

**Suggested one-hour session:** Day 24. Evaluation results provide useful evidence for the portfolio write-up.

## Week 6 — Integrate, deploy, and present

**Goal:** Deliver a usable public demo and a clear project explanation.

| Done | Day | Task — 30 minutes | Completion criteria |
| :---: | :---: | --- | --- |
| ☐ | 26 | Fit chat into the existing single-screen experience. Let recommendations select or highlight books. | Chat and bookshelf feel connected. |
| ☐ | 27 | Add waiting, failure, empty-result, and retry behavior. | A failed request leaves the interface usable. |
| ☐ | 28 | Deploy the frontend and backend; configure production environment variables. | The public app works outside localhost. |
| ☐ | 29 | Run evaluation questions against production and check privacy behavior. | Results are recorded; chat content is absent from the database and application logs. |
| ☐ | 30 | Write the README and record a short demo. | Someone can understand, run, and assess the project. |

The README should explain the architecture, how documents become searchable, why exact specifications use structured filters, evaluation results, and known limitations.

## Defer until after the first release

| Feature | Reason to defer |
| --- | --- |
| Accounts and saved chats | Outside the intended privacy scope |
| Admin dashboard | Catalogue import scripts are sufficient for eight planners |
| Automatic web crawling | Curated documents keep source quality and scope manageable |
| Live prices | Adds freshness and availability requirements |
| Multiple AI providers | Adds integration work before the core flow is evaluated |

## Daily routine

| Minutes | Activity |
| --- | --- |
| 0–5 | Review the last session and choose one concrete task. |
| 5–25 | Implement or investigate that task. |
| 25–30 | Verify progress, commit changes, and write the next action. |

Prioritize the weekly milestones over exact dates. A task that overruns moves into a catch-up session.
