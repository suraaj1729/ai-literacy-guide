# The One Guide: AI Literacy for Software Engineers

An interactive, textbook-depth course that takes an experienced software engineer from Python and linear algebra to transformers, RAG, agents and production LLM systems, in 14 phases plus a capstone phase of five portfolio projects.

Every phase combines detailed theory, properly typeset equations (KaTeX), worked examples, in-browser interactive demos, a "check your understanding" exercise and a quiz for each section, an end-of-chapter problem set with full solutions, and curated further reading. A searchable glossary links over 200 terms to the sections that teach them.

## Read it

- **Online:** open the GitHub Pages site for this repository.
- **Offline:** download or clone the repository and open `index.html` in any modern browser. Everything works from the local file system, with no build step, server or internet connection.

## Contents

| Phase | Topic |
|---|---|
| 0 | Foundations & tooling: Python for Java developers, NumPy, Pandas, essential math |
| 1 | Core machine learning concepts |
| 2 | Classical ML algorithms |
| 3 | Deep learning fundamentals |
| 4 | NLP foundations |
| 5 | The transformer architecture |
| 6 | How LLMs are built and trained |
| 7 | Working with LLMs: APIs, prompting, local models |
| 8 | Embeddings, vector databases and RAG |
| 9 | LLM frameworks: LangChain, LlamaIndex, LangGraph, Spring AI, LangChain4j |
| 10 | AI agents and the Model Context Protocol |
| 11 | Fine-tuning: LoRA and QLoRA |
| 12 | Evaluation, safety and security |
| 13 | LLMOps: serving, deployment, observability and cost |
| 14 | Capstone projects: five portfolio builds with specs, reference architectures, milestones and rubrics |
| E1 | Elective: multimodal and generative media (vision, speech, image generation) |
| E2 | Elective: recommender systems and time-series forecasting |
| E3 | Elective: AI product and strategy |
| E4 | Elective: computer vision in depth (CNNs, detection, segmentation, deployment) |
| E5 | Elective: reinforcement learning (MDPs, Q-learning, policy gradients and PPO, bandits) |
| E6 | Elective: causal inference (potential outcomes, causal graphs, A/B testing, observational methods, uplift) |
| E7 | Elective: data engineering for ML (Parquet and table formats, point-in-time joins and leakage, feature stores, streaming features with Kafka Streams, data quality, MinHash deduplication, labels) |

### The Library: sister guides

Companion guides on the engineering around AI systems, and on equity research, fixed income, portfolio management and research engineering with AI as a checked assistant, written the same way (textbook explanations, worked examples, interactive demos; Java-first code with Python alongside in the engineering guides, Python in the finance guides). They sit outside the main course: their progress is tracked separately, and they are listed in the Library section of the home page.

| Guide | Chapters |
|---|---|
| System Design | SD1 Requirements and estimation · SD2 Scaling and caching · SD3 Storing data at scale · SD4 Asynchronous and resilient systems · SD5 Case studies and method (URL shortener, news feed, chat, LLM serving platform) |
| Distributed Systems & Kafka | DS1 Failure, time and consistency · DS2 Replication and consensus (Raft) · DS3 Kafka internals · DS4 Delivery guarantees and transactions · DS5 Event-driven architecture in production |
| Kubernetes | K1 Architecture and core objects · K2 Scheduling and resources (and the JVM in containers) · K3 Networking · K4 Stateful workloads and safe rollouts · K5 The production platform (GitOps, security, observability, GPUs and LLM serving) |
| Spring AI in Depth | SA1 ChatClient and the model layer · SA2 Advisors, tools and MCP · SA3 RAG with Spring AI · SA4 Memory, workflows and agents · SA5 Spring AI in production |
| Observability | OB1 Signals, SLOs and alerting · OB2 Metrics and Prometheus · OB3 Distributed tracing with OpenTelemetry · OB4 Logs, correlation and the Collector · OB5 Observing LLM applications |
| Equity Research | ER1 Reading a business (the three statements, balance sheets across sectors from real 10-Ks, ratios and notes, reading filings with AI) · ER2 The forecast model (drivers, schedules, the revolver and circularity, scenarios, modelling with AI and property tests) · ER3 Valuation (cost of capital, DCF and economic profit, multiples, stock pay and banks, reverse DCF, checking a valuation with AI) · ER4 Earnings quality and red flags (accruals, revenue recognition, capitalised costs and reserves, non-GAAP, cash-flow window dressing, the M-score, Enron, WorldCom, Wirecard and Luckin) · ER5 From model to pitch (variant view, expected value and skew, catalysts and kill criteria, memo and two-minute pitch, decision journal, assembling a research portfolio) |
| Fixed Income, Credit & Derivatives | FI1 Bond math and binomial trees (prices, yields and accrued interest, a curve bootstrapped from the real Treasury par curve, duration, DV01, convexity and hedging, callable and putable bonds on a calibrated tree, OAS, testing AI-written bond code) · FI2 Curves, swaps and margin (SOFR compounded from real New York Fed data, interest-rate swaps and the swap curve, swap value and bucketed DV01, SOFR futures, caps and floors, variation and initial margin under a CSA and at a clearing house, testing AI-written curve and margin code) · FI3 Credit analysis (expected loss, ratings and structural subordination, leverage, coverage and cash-flow ratios from real 10-Ks, liquidity under stress with Delta in 2020, bankruptcy and recovery with Hertz, testing AI-extracted filing data) · FI4 Spreads, CDS and relative value (G-, I- and Z-spreads, forty years of real FRED spread data, CDS hazard bootstrap and upfronts, Merton's model and distance to default, relative value and the basis, testing AI-written credit pricers) · FI5 Collateral and market plumbing (haircuts and the cheapest collateral to post, repo, leverage and margin calls, real New York Fed data on SOFR, the September 2019 repo spike and the Fed's reverse repo facility, central clearing, cover-2 and the default waterfall, liquidity spirals with real Bank of England gilt data from 2022, the Archegos fire sale, a liquidity stress test, testing AI-written plumbing code) |
| Portfolio Management | PM1 Objectives, constraints and asset allocation (the investment policy statement, required returns and risk aversion, a century of real U.S. returns nominal and real, building-block capital market expectations, the long-only efficient frontier solved exactly, strategic allocation and rebalancing, testing an AI-written optimiser) · PM2 Factor models (CAPM and beta on real industry portfolios, the Fama-French factors and momentum from 1926, factor regressions and alpha, multiple testing and post-publication decay, factors in practice, testing AI-written regression code) · PM3 Portfolio construction and sizing (estimation error tested out of sample on a century of industry returns, James-Stein and Ledoit-Wolf shrinkage, Black-Litterman views, risk budgeting and risk parity, Kelly sizing, turnover and costs, testing AI-written construction code) · PM4 Portfolio risk (fat tails and volatility clustering in daily data since 1926, EWMA forecasts, VaR and expected shortfall with century-long backtests, factor risk models and tracking error, stress tests and crisis correlations, volatility targeting and risk limits, testing AI-written VaR code) · PM5 Performance and attribution (time- and money-weighted returns, Modified Dietz, fees and GIPS, Sharpe to M-squared on six strategies since 1963, Brinson-Fachler attribution with Carino linking on real industries, factor attribution and skill versus luck, a capstone portfolio review, testing AI-written attribution code) |
| Research Engineering with AI | RE1 Data pipelines for research (provenance and SHA-256 manifests, the anatomy of SEC XBRL company facts for eight companies, point-in-time data with restatements and filing lags, validation checks, polite fetching against a simulated rate-limited server, testing pipeline code written with AI) · RE2 Honest backtests (a written protocol and a small engine, look-ahead bias measured on a century of French returns, survivorship and backfill bias in a simulated fund database, data snooping across 506 real and 506 random rules with Holm's correction and the deflated Sharpe ratio, walk-forward testing and costs) · RE3 Extracting facts with language models (a test set of 124 annual-report excerpts with exact ground truth from XBRL, real SDK client code with a JSON schema, stop reasons and retries run against an in-process fake API, prompt injection, checks without the truth, Wilson and document-bootstrap intervals, McNemar's test and its power, cost and caching) · RE4 A research agent (when to build an agent and when not, read-only tools over real 10-K figures, the tool-use loop in real SDK code against a fake API that enforces the API's rules, parallel calls, stop reasons, turn budgets and growing cost, an audit that every number came from a tool, prompt injection through tool results, redaction, loop guards and least privilege, pass@k and pass^k over repeated runs, and a paired comparison of guard settings) · RE5 Capstone: a research repository (one command rebuilds a note on incremental operating margins for six companies from a verified snapshot, a runner with content-hash keys and early cutoff compared with make's file-time rule, hash-seeded order, floating-point order and byte-identical builds, bootstrap intervals and robustness on three accounting bases, a generated note with a number audit, tests that catch a planted caching bug, and release) |

## Structure

```
index.html          course hub and progress map
glossary.html       searchable glossary
changes.html        changelog and the register of time-sensitive facts
map.html            Map of AI: the whole field and what this guide covers
cheatsheet.html     decisions, metrics, formulas, defaults
review.html         spaced-repetition review of all flashcards
proof.html          proof-of-work tracker: every build-and-publish brief from the finance guides as one checklist
interview.html      interview room: every chapter's interview questions with model answers, and a practice mode
projects.html       portfolio projects: three projects from the ER, FI and PM briefs on one company, for asset-management roles
tools/              index builder and link checker
phases/             one page per phase, elective and guide chapter
assets/css/         theme.css (components) and folio.css (the typographic design layer)
assets/js/          shared runtime, interactive demos, and fields.js (the chapter-header backgrounds)
assets/fonts/       Fraunces, Inter and JetBrains Mono (SIL Open Font License 1.1; licences alongside)
assets/vendor/      KaTeX (bundled for offline use)
```

Progress (sections marked complete, quiz results, spaced-review schedule, capstone milestones, proof-of-work ticks and links, portfolio-project steps, interview self-ratings) is stored in your browser's local storage only. To move it to another browser or device, or between the online site and an offline copy, use **Back up progress** on the home page (also linked from every chapter's progress box): it downloads a small JSON file, and restoring it either merges with or replaces the progress in the other browser. Nothing is uploaded anywhere.

## Maintaining the guide

The site has no build step for reading, but two data files are generated from the pages. After editing content, run:

```
python tools/build_index.py   # rebuilds the search index and the flashcard deck
python tools/check_links.py   # verifies every internal link and anchor
python tools/check_facts.py   # lists where each time-sensitive fact is used; stamps "facts as of" dates
```

Prices, model names and API details reflect late 2026 and will change; check provider documentation before relying on them.
