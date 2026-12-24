/* ==========================================================================
   THE ONE GUIDE — core.js
   Shared runtime for every page: header, navigation, progress, TOC,
   quizzes, flashcards, tabs, code highlighting, math, canvas helpers.
   Plain classic script (no modules) so it works from file:// after unzipping.
   ========================================================================== */
(function () {
  "use strict";

  /* ------------------------------------------------------------------
     1. Phase registry — single source of truth for navigation & hub
     ------------------------------------------------------------------ */
  var PHASES = [
    { id: 0,  file: "phase-00-foundations.html",   title: "Foundations & Tooling",          short: "Foundations",   rgb: "245,196,81",  icon: "🐍", ready: true,  sections: 3,
      blurb: "Python for Java developers, NumPy & Pandas, and just-enough math intuition: vectors, matrices, gradients, probability and softmax." },
    { id: 1,  file: "phase-01-ml-concepts.html",   title: "Core Machine Learning Concepts", short: "ML Concepts",   rgb: "255,138,61",  icon: "🧭", ready: true, sections: 6,
      blurb: "The vocabulary of ML: features, labels, loss, gradient descent, overfitting, regularization, cross-validation and evaluation metrics." },
    { id: 2,  file: "phase-02-classical-ml.html",  title: "Classical ML Algorithms",        short: "Classical ML",  rgb: "255,111,174", icon: "🌲", ready: true, sections: 5,
      blurb: "Regression, classification, ensembles (Random Forest, XGBoost), clustering, PCA, anomaly detection and RL concepts." },
    { id: 3,  file: "phase-03-deep-learning.html", title: "Deep Learning Fundamentals",     short: "Deep Learning", rgb: "139,124,255", icon: "🧠", ready: true, sections: 4,
      blurb: "Neurons, backpropagation, optimizers, CNNs, RNNs/LSTMs, autoencoders, GANs and diffusion models." },
    { id: 4,  file: "phase-04-nlp.html",           title: "NLP Foundations",                short: "NLP",           rgb: "90,169,255",  icon: "🔤", ready: true, sections: 4,
      blurb: "How text becomes numbers: Bag of Words, TF-IDF, tokenization (BPE), word embeddings and language modeling." },
    { id: 5,  file: "phase-05-transformer.html",   title: "The Transformer Architecture",   short: "Transformer",   rgb: "61,214,208",  icon: "⚡", ready: true, sections: 4,
      blurb: "Self-attention, Q/K/V, multi-head attention, positional encoding, encoder/decoder blocks and how LLMs generate text." },
    { id: 6,  file: "phase-06-llm-training.html",  title: "How LLMs Are Built & Trained",   short: "LLM Training",  rgb: "52,211,153",  icon: "🏗️", ready: true, sections: 4,
      blurb: "Pre-training, scaling laws, instruction tuning, RLHF & alignment, reasoning models, MoE, quantization and limitations." },
    { id: 7,  file: "phase-07-using-llms.html",    title: "Working With LLMs",              short: "Using LLMs",    rgb: "163,230,53",  icon: "💬", ready: true, sections: 4,
      blurb: "LLM APIs, tokens & pricing, streaming, structured outputs, prompt engineering, local models and Hugging Face." },
    { id: 8,  file: "phase-08-rag.html",           title: "Embeddings, Vector DBs & RAG",   short: "RAG",           rgb: "251,191,36",  icon: "📚", ready: true, sections: 3,
      blurb: "Semantic search, vector databases, the RAG pipeline, chunking, hybrid search, re-ranking and GraphRAG." },
    { id: 9,  file: "phase-09-frameworks.html",    title: "LLM Frameworks & App Building",  short: "Frameworks",    rgb: "255,107,107", icon: "🧩", ready: true, sections: 3,
      blurb: "LangChain, LlamaIndex, LangGraph, Spring AI, LangChain4j and tool / function calling." },
    { id: 10, file: "phase-10-agents.html",        title: "AI Agents",                      short: "Agents",        rgb: "192,132,252", icon: "🤖", ready: true, sections: 4,
      blurb: "The agent loop, ReAct, planning, memory, Model Context Protocol (MCP), multi-agent systems and human-in-the-loop." },
    { id: 11, file: "phase-11-fine-tuning.html",   title: "Fine-Tuning",                    short: "Fine-Tuning",   rgb: "56,189,248",  icon: "🎛️", ready: true, sections: 3,
      blurb: "When to fine-tune, PEFT, LoRA & QLoRA, dataset preparation and fine-tuning embedding models." },
    { id: 12, file: "phase-12-evals-safety.html",  title: "Evaluation, Safety & Security",  short: "Evals & Safety", rgb: "248,113,113", icon: "🛡️", ready: true, sections: 4,
      blurb: "Eval datasets, LLM-as-a-judge, RAG metrics, prompt injection, guardrails and the OWASP LLM Top 10." },
    { id: 13, file: "phase-13-llmops.html",        title: "LLMOps: Production & Deployment", short: "LLMOps",       rgb: "45,212,191",  icon: "🚀", ready: true, sections: 5,
      blurb: "Model serving, Docker & Kubernetes, CI/CD for AI, observability, caching, cost control and Kafka-driven pipelines." },
    { id: 14, label: "E1", elective: true, file: "elective-01-multimodal.html", title: "Multimodal & Generative Media", short: "Multimodal", rgb: "244,114,182", icon: "🖼️", ready: true, sections: 4,
      blurb: "How images, documents and audio become tokens; vision-language models, speech recognition and synthesis, image generation, and building multimodal applications." },
    { id: 15, label: "E2", elective: true, file: "elective-02-applied-ml.html", title: "Recommenders & Forecasting", short: "Applied ML", rgb: "129,140,248", icon: "📈", ready: true, sections: 4,
      blurb: "The workhorses of industrial ML beyond LLMs: recommender systems, ranking, time-series forecasting and anomaly detection in production." },
    { id: 16, label: "E3", elective: true, file: "elective-03-ai-product.html", title: "AI Product & Strategy", short: "AI Product", rgb: "250,204,21", icon: "🧭", ready: true, sections: 4,
      blurb: "Choosing problems worth solving with AI, build vs. buy, estimating value and cost, designing for errors and oversight, and governance." },
    { id: 17, label: "14", capstone: true, file: "phase-14-capstones.html", title: "Capstone Projects", short: "Capstones", rgb: "251,146,60", icon: "🌋", ready: true, sections: 6,
      blurb: "Five portfolio projects with a spec, reference architecture, milestones and a scoring rubric: churn prediction, a Spring AI docs assistant, an MCP-powered agent, a fine-tuned extractor and a production Kafka pipeline." },
    { id: 18, label: "E4", elective: true, file: "elective-04-computer-vision.html", title: "Computer Vision in Depth", short: "Vision", rgb: "56,189,248", icon: "👁️", ready: true, sections: 4,
      blurb: "Convolution arithmetic and modern CNNs, transfer learning and augmentation, object detection with IoU, NMS and mAP, segmentation, and deploying vision models from Python and Java." },
    { id: 19, label: "E5", elective: true, file: "elective-05-reinforcement-learning.html", title: "Reinforcement Learning", short: "RL", rgb: "52,211,153", icon: "🕹️", ready: true, sections: 4,
      blurb: "Markov decision processes and the Bellman equations, Q-learning and SARSA, deep Q-networks, policy gradients and PPO, and production RL: bandits, Thompson sampling and off-policy evaluation." },
    { id: 20, label: "E6", elective: true, file: "elective-06-causal-inference.html", title: "Causal Inference", short: "Causal", rgb: "163,230,53", icon: "⚖️", ready: true, sections: 4,
      blurb: "Potential outcomes and causal graphs, A/B tests done right (power, peeking, SRM, CUPED), propensity scores and doubly robust estimation, natural experiments and uplift modelling." },
    { id: 21, label: "E7", elective: true, file: "elective-07-data-engineering.html", title: "Data Engineering for ML", short: "Data eng", rgb: "45,212,191", icon: "🛢️", ready: true, sections: 4,
      blurb: "Parquet, table formats and pruning, point-in-time joins and leakage, feature stores and skew, streaming features with Kafka Streams, data quality, versioning, MinHash deduplication and labels." },
    // The Library: sister guides. Their chapters live in PHASES (so progress, TOC and pager work) but
    // are outside the main course: not in ORDER, BOOKS, the journey map or overall progress.
    { id: 22, label: "SD1", guide: "sd", chapter: 1, file: "guide-sd-01-estimation.html", title: "Requirements and Estimation", short: "Estimation", rgb: "96,165,250", icon: "🧮", ready: true, sections: 4,
      blurb: "Functional and non-functional requirements, SLOs and error budgets, back-of-envelope estimates, latency numbers, Little's law, availability arithmetic and tail latency." },
    { id: 23, label: "SD2", guide: "sd", chapter: 2, file: "guide-sd-02-scaling-caching.html", title: "Scaling and Caching", short: "Scaling", rgb: "96,165,250", icon: "🔀", ready: true, sections: 4,
      blurb: "Stateless services and load balancing, consistent hashing, caching patterns, eviction policies, invalidation, stampedes and CDNs." },
    { id: 24, label: "SD3", guide: "sd", chapter: 3, file: "guide-sd-03-data.html", title: "Storing Data at Scale", short: "Data", rgb: "96,165,250", icon: "🗄️", ready: true, sections: 4,
      blurb: "B-trees and LSM-trees, indexes, choosing a database, replication and lag, quorums, sharding strategies, hot keys and resharding." },
    { id: 25, label: "SD4", guide: "sd", chapter: 4, file: "guide-sd-04-resilience.html", title: "Asynchronous and Resilient Systems", short: "Resilience", rgb: "96,165,250", icon: "📬", ready: true, sections: 4,
      blurb: "Queues and backpressure, rate limiting, timeouts, retries with backoff and jitter, circuit breakers, bulkheads, idempotency and graceful degradation." },
    { id: 26, label: "SD5", guide: "sd", chapter: 5, file: "guide-sd-05-case-studies.html", title: "Case Studies and Method", short: "Case studies", rgb: "96,165,250", icon: "🏗️", ready: true, sections: 4,
      blurb: "A repeatable design method, then full designs: a URL shortener, a news feed, a chat system and an LLM-serving platform." },
    { id: 27, label: "DS1", guide: "ds", chapter: 1, file: "guide-ds-01-foundations.html", title: "Failure, Time and Consistency", short: "Foundations", rgb: "251,146,60", icon: "⏱️", ready: true, sections: 4,
      blurb: "Failure models and partial failure, failure detection, physical and logical clocks, vector clocks, CAP and PACELC, and consistency models from linearizable to eventual." },
    { id: 28, label: "DS2", guide: "ds", chapter: 2, file: "guide-ds-02-consensus.html", title: "Replication and Consensus", short: "Consensus", rgb: "251,146,60", icon: "🗳️", ready: true, sections: 4,
      blurb: "Leader-follower replication and failover, split brain, why consensus is hard, Raft leader election and log replication, leases and fencing tokens." },
    { id: 29, label: "DS3", guide: "ds", chapter: 3, file: "guide-ds-03-kafka-internals.html", title: "Kafka Internals", short: "Kafka internals", rgb: "251,146,60", icon: "📜", ready: true, sections: 4,
      blurb: "The log, partitions and segments, partitioners, replication and the ISR, acks and min.insync.replicas, KRaft, consumer groups and rebalancing, retention and compaction." },
    { id: 30, label: "DS4", guide: "ds", chapter: 4, file: "guide-ds-04-delivery.html", title: "Delivery Guarantees and Transactions", short: "Delivery", rgb: "251,146,60", icon: "✅", ready: true, sections: 4,
      blurb: "Idempotent producers, Kafka transactions and read_committed, exactly-once processing and its limits, offsets stored with results, retries, dead-letter topics and ordering." },
    { id: 31, label: "DS5", guide: "ds", chapter: 5, file: "guide-ds-05-eda-production.html", title: "Event-Driven Architecture in Production", short: "EDA in production", rgb: "251,146,60", icon: "🏭", ready: true, sections: 4,
      blurb: "Sizing partitions, key skew, consumer lag and autoscaling, schema evolution with Avro, event sourcing and CQRS, anti-patterns and running Kafka at scale." },
    { id: 32, label: "K1", guide: "k8s", chapter: 1, file: "guide-k8s-01-architecture.html", title: "Architecture and Core Objects", short: "Architecture", rgb: "167,139,250", icon: "☸️", ready: true, sections: 4,
      blurb: "The control plane and the API server's contract, controllers and the reconcile loop, Pods, Deployments and labels, ConfigMaps and Secrets." },
    { id: 33, label: "K2", guide: "k8s", chapter: 2, file: "guide-k8s-02-scheduling.html", title: "Scheduling and Resources", short: "Scheduling", rgb: "167,139,250", icon: "📦", ready: true, sections: 4,
      blurb: "Requests, limits and QoS classes, CPU throttling and OOM kills, sizing the JVM in a container, the scheduler, and horizontal, vertical and cluster autoscaling." },
    { id: 34, label: "K3", guide: "k8s", chapter: 3, file: "guide-k8s-03-networking.html", title: "Networking", short: "Networking", rgb: "167,139,250", icon: "🔌", ready: true, sections: 4,
      blurb: "The pod network, Services and kube-proxy, cluster DNS and ndots, Ingress and the Gateway API, NetworkPolicies, and what a service mesh adds." },
    { id: 35, label: "K4", guide: "k8s", chapter: 4, file: "guide-k8s-04-stateful-rollouts.html", title: "Stateful Workloads and Safe Rollouts", short: "Stateful & rollouts", rgb: "167,139,250", icon: "🛟", ready: true, sections: 4,
      blurb: "Volumes and persistent volume claims, StatefulSets, operators such as Strimzi, probes, rolling updates, disruption budgets, and graceful shutdown with Spring Boot." },
    { id: 36, label: "K5", guide: "k8s", chapter: 5, file: "guide-k8s-05-platform.html", title: "The Production Platform", short: "Platform", rgb: "167,139,250", icon: "🏗️", ready: true, sections: 4,
      blurb: "Helm and Kustomize, GitOps with Argo CD, RBAC and pod security, observability and cost, and serving ML and LLM workloads on GPUs." },
    { id: 37, label: "SA1", guide: "sai", chapter: 1, file: "guide-sai-01-chatclient.html", title: "ChatClient and the Model Layer", short: "ChatClient", rgb: "109,179,63", icon: "🍃", ready: true, sections: 4,
      blurb: "ChatModel and ChatClient, auto-configuration and defaults, prompt templates, Claude's options, streaming, and structured output, with the exact HTTP request each call sends." },
    { id: 38, label: "SA2", guide: "sai", chapter: 2, file: "guide-sai-02-advisors-tools.html", title: "Advisors, Tools and MCP", short: "Advisors & tools", rgb: "109,179,63", icon: "🧰", ready: true, sections: 4,
      blurb: "The advisor chain, @Tool methods and the tool-calling loop, tool context, errors, direct returns and human approval, and tools served and consumed over MCP." },
    { id: 39, label: "SA3", guide: "sai", chapter: 3, file: "guide-sai-03-rag.html", title: "RAG with Spring AI", short: "RAG", rgb: "109,179,63", icon: "📑", ready: true, sections: 4,
      blurb: "Embedding models, the VectorStore abstraction, the document ETL pipeline, retrieval advisors, metadata filters and query rewriting." },
    { id: 40, label: "SA4", guide: "sai", chapter: 4, file: "guide-sai-04-memory-agents.html", title: "Memory, Workflows and Agents", short: "Memory & agents", rgb: "109,179,63", icon: "🧠", ready: true, sections: 4,
      blurb: "Chat memory, its window and database table, long-term memory and summaries; the five workflow patterns with measured costs; agents with sub-agents, step budgets and approvals." },
    { id: 41, label: "SA5", guide: "sai", chapter: 5, file: "guide-sai-05-production.html", title: "Spring AI in Production", short: "Production", rgb: "109,179,63", icon: "🏭", ready: true, sections: 4,
      blurb: "Spring AI's metrics and traces, retries, timeouts and fallbacks, prompt caching and cost, testing without the API, evaluators, and a security checklist." },
    { id: 42, label: "OB1", guide: "obs", chapter: 1, file: "guide-obs-01-slos.html", title: "Signals, SLOs and Alerting", short: "SLOs & alerts", rgb: "236,72,153", icon: "🎯", ready: true, sections: 4,
      blurb: "Metrics, logs, traces and profiles; RED, USE and the golden signals; SLIs measured from a real service, SLOs, error budgets, and the maths of multi-window burn-rate alerts." },
    { id: 43, label: "OB2", guide: "obs", chapter: 2, file: "guide-obs-02-prometheus.html", title: "Metrics and Prometheus", short: "Prometheus", rgb: "236,72,153", icon: "📈", ready: true, sections: 4,
      blurb: "The Prometheus data model and meter types, scraping and the exposition format, PromQL in depth with a working query engine, histograms and their errors, rules, cardinality, and Micrometer." },
    { id: 44, label: "OB3", guide: "obs", chapter: 3, file: "guide-obs-03-tracing.html", title: "Distributed Tracing with OpenTelemetry", short: "Tracing", rgb: "236,72,153", icon: "🧵", ready: true, sections: 4,
      blurb: "Spans, span kinds and status; self time and the critical path from real traces; context propagation across threads, HTTP and Kafka; Spring Boot 4 with OpenTelemetry; head and tail sampling, measured." },
    { id: 45, label: "OB4", guide: "obs", chapter: 4, file: "guide-obs-04-logs-collector.html", title: "Logs, Correlation and the Collector", short: "Logs & Collector", rgb: "236,72,153", icon: "🪵", ready: true, sections: 4,
      blurb: "Structured JSON logs with trace ids, OpenTelemetry logs, exemplars from metrics to traces, and the OpenTelemetry Collector: pipelines, processors, tail sampling and deployment." },
    { id: 46, label: "OB5", guide: "obs", chapter: 5, file: "guide-obs-05-llm.html", title: "Observing LLM Applications", short: "LLM apps", rgb: "236,72,153", icon: "🤖", ready: true, sections: 4,
      blurb: "The OpenTelemetry GenAI conventions and what Spring AI records; the cost of every call with prompt caching, spend alerts and time to first token; tracing agents, tools and RAG; quality signals from finish reasons, feedback and judged samples." },
    { id: 47, label: "ER1", guide: "er", chapter: 1, file: "guide-er-01-business.html", title: "Reading a Business", short: "Reading a business", rgb: "234,179,8", icon: "📒", ready: true, sections: 5,
      blurb: "How a company makes money and where its 10-K says so; the three statements and every link between them; balance sheets across sectors from real filings; the ratios and notes that matter; and reading filings with AI without trusting its numbers." },
    { id: 48, label: "ER2", guide: "er", chapter: 2, file: "guide-er-02-forecast.html", title: "The Forecast Model", short: "Forecast model", rgb: "234,179,8", icon: "🧮", ready: true, sections: 5,
      blurb: "Driver-based revenue, capex, depreciation and working-capital schedules, the debt schedule and its circularity, and the checks that keep a three-statement model honest." },
    { id: 49, label: "ER3", guide: "er", chapter: 3, file: "guide-er-03-valuation.html", title: "Valuation", short: "Valuation", rgb: "234,179,8", icon: "💰", ready: true, sections: 5,
      blurb: "The cost of capital, free cash flow to the firm, the value-driver terminal value, economic profit, the bridge to value per share, multiples and justified multiples, stock pay, banks, the reverse DCF and checking a valuation drafted with AI." },
    { id: 50, label: "ER4", guide: "er", chapter: 4, file: "guide-er-04-quality.html", title: "Earnings Quality and Red Flags", short: "Earnings quality", rgb: "234,179,8", icon: "🚩", ready: true, sections: 5,
      blurb: "Accruals, cash conversion, capitalised costs, non-GAAP measures, pensions, intercorporate investments and currency translation, with the filings of companies that later collapsed." },
    { id: 51, label: "ER5", guide: "er", chapter: 5, file: "guide-er-05-pitch.html", title: "From Model to Pitch", short: "Model to pitch", rgb: "234,179,8", icon: "🎤", ready: true, sections: 5,
      blurb: "The variant view, catalysts and what would prove you wrong; writing a two-page note and a two-minute pitch; and a decision journal that measures your calibration." },
    { id: 52, label: "FI1", guide: "fi", chapter: 1, file: "guide-fi-01-bonds.html", title: "Bond Math and Binomial Trees", short: "Bond math", rgb: "20,184,166", icon: "📐", ready: true, sections: 5,
      blurb: "Prices, yields, accrued interest and day counts; spot and forward rates bootstrapped from the real Treasury curve; duration, DV01, convexity and hedging; binomial trees for callable and putable bonds, OAS and negative convexity; testing AI-written bond code." },
    { id: 53, label: "FI2", guide: "fi", chapter: 2, file: "guide-fi-02-swaps.html", title: "Curves, Swaps and Margin", short: "Curves & swaps", rgb: "20,184,166", icon: "🔁", ready: true, sections: 5,
      blurb: "SOFR compounded from real New York Fed data; interest-rate swaps, the swap curve, swap value and bucketed DV01; SOFR futures, caps and floors; variation and initial margin under a CSA and at a clearing house; testing AI-written curve and margin code." },
    { id: 54, label: "FI3", guide: "fi", chapter: 3, file: "guide-fi-03-credit.html", title: "Credit Analysis", short: "Credit analysis", rgb: "20,184,166", icon: "🏦", ready: true, sections: 5,
      blurb: "Default, loss given default and expected loss; ratings, priority and structural subordination; leverage, coverage and cash-flow ratios from real 10-Ks (AT&T, Charter, Delta, Hertz); liquidity under stress with Delta in 2020; bankruptcy, the fulcrum and recovery with Hertz; testing AI-extracted filing data." },
    { id: 55, label: "FI4", guide: "fi", chapter: 4, file: "guide-fi-04-spreads.html", title: "Spreads, CDS and Relative Value", short: "Spreads & CDS", rgb: "20,184,166", icon: "📏", ready: true, sections: 5,
      blurb: "G-, I- and Z-spreads; what a spread pays for, with forty years of real FRED spread data; CDS hazard bootstrap, upfronts and CS01; Merton's model, calibration and distance to default; relative value, breakeven and the basis; testing AI-written credit pricers." },
    { id: 56, label: "FI5", guide: "fi", chapter: 5, file: "guide-fi-05-collateral.html", title: "Collateral and Market Plumbing", short: "Collateral & plumbing", rgb: "20,184,166", icon: "🔗", ready: true, sections: 5,
      blurb: "Collateral, haircuts and the cheapest to post; repo, leverage and margin calls, with real New York Fed data on SOFR and the 2019 repo spike; central clearing, cover-2 and the default waterfall; liquidity spirals in the 2022 gilt crisis and the Archegos fire sale; a liquidity stress test; testing AI-written plumbing code." },
    { id: 57, label: "PM1", guide: "pm", chapter: 1, file: "guide-pm-01-allocation.html", title: "Objectives, Constraints and Asset Allocation", short: "Asset allocation", rgb: "99,102,241", icon: "🎯", ready: true, sections: 5,
      blurb: "The investment policy statement, required returns and risk aversion; a century of real U.S. returns, nominal and real; capital market expectations from yields and the equity risk premium; the efficient frontier solved exactly; strategic allocation and rebalancing; testing an AI-written optimiser." },
    { id: 58, label: "PM2", guide: "pm", chapter: 2, file: "guide-pm-02-factors.html", title: "Factor Models", short: "Factor models", rgb: "99,102,241", icon: "🧮", ready: true, sections: 5,
      blurb: "CAPM and beta on real industry portfolios; the Fama-French factors and momentum over a century of data; factor regressions, alpha and t-statistics; whether premia survive, with drawdowns, crowding and multiple testing; testing AI-written regression code." },
    { id: 59, label: "PM3", guide: "pm", chapter: 3, file: "guide-pm-03-construction.html", title: "Portfolio Construction and Sizing", short: "Construction", rgb: "99,102,241", icon: "🏗️", ready: true, sections: 5,
      blurb: "Estimation error tested out of sample on a century of industry returns; shrinkage of means and covariances; Black-Litterman views; risk budgeting and risk parity; Kelly sizing, constraints, turnover and costs; testing AI-written construction code." },
    { id: 60, label: "PM4", guide: "pm", chapter: 4, file: "guide-pm-04-risk.html", title: "Portfolio Risk", short: "Portfolio risk", rgb: "99,102,241", icon: "🛡️", ready: true, sections: 5,
      blurb: "Fat tails and volatility clustering in a century of daily returns; VaR and expected shortfall with full backtests; factor risk models and tracking error; stress tests and crisis correlations; volatility targeting, drawdown rules and limits; testing AI-written risk code." },
    { id: 61, label: "PM5", guide: "pm", chapter: 5, file: "guide-pm-05-attribution.html", title: "Performance and Attribution", short: "Attribution", rgb: "99,102,241", icon: "🔍", ready: true, sections: 5,
      blurb: "Time- and money-weighted returns, fees and GIPS; Sharpe to M-squared on six strategies since 1963; Brinson-Fachler attribution with Carino linking on real industries; factor attribution and skill versus luck; a capstone portfolio review." },
    // ---- Research Engineering with AI ----
    { id: 62, label: "RE1", guide: "re", chapter: 1, file: "guide-re-01-pipelines.html", title: "Data Pipelines for Research", short: "Data pipelines", rgb: "14,165,233", icon: "🗂️", ready: true, sections: 5,
      blurb: "Real SEC company-facts files for eight companies: provenance and manifests, one number in many records, fiscal tags and 52/53-week calendars, point-in-time data with restatements and filing lags, validation checks, and polite fetching against a simulated server." },
    { id: 63, label: "RE2", guide: "re", chapter: 2, file: "guide-re-02-backtests.html", title: "Honest Backtests", short: "Honest backtests", rgb: "14,165,233", icon: "🧭", ready: true, sections: 5,
      blurb: "Look-ahead, survivorship and data snooping on a century of real market data; walk-forward testing, trading costs and an honest report." },
    { id: 64, label: "RE3", guide: "re", chapter: 3, file: "guide-re-03-extraction.html", title: "Extracting Facts with Language Models", short: "LLM extraction", rgb: "14,165,233", icon: "📄", ready: true, sections: 5,
      blurb: "Extracting figures from filings with a language model, run against a simulated API, and evaluating every answer against structured data." },
    { id: 65, label: "RE4", guide: "re", chapter: 4, file: "guide-re-04-agent.html", title: "A Research Agent", short: "Research agent", rgb: "14,165,233", icon: "🤖", ready: true, sections: 5,
      blurb: "An agent that plans, fetches, calculates and cites, tested against a simulated API with deliberate traps." },
    { id: 66, label: "RE5", guide: "re", chapter: 5, file: "guide-re-05-capstone.html", title: "Capstone: A Research Repository", short: "Capstone", rgb: "14,165,233", icon: "🧰", ready: true, sections: 5,
      blurb: "Putting the toolkit together: a reproducible research project from raw data to published note." }
  ];
  var GUIDES = [
    { key: "sd", name: "System Design", icon: "🏛️", rgb: "96,165,250", chapters: [22, 23, 24, 25, 26],
      line: "How to design services that stay fast, available and affordable as they grow: estimation, scaling, data, resilience, and complete worked designs." },
    { key: "ds", name: "Distributed Systems & Kafka", icon: "🌐", rgb: "251,146,60", chapters: [27, 28, 29, 30, 31],
      line: "Why distributed systems are hard and how real ones cope: failure and time, consensus, and Kafka from the log up, verified against a running cluster." },
    { key: "k8s", name: "Kubernetes", icon: "☸️", rgb: "167,139,250", chapters: [32, 33, 34, 35, 36],
      line: "How Kubernetes really runs your services: the control loop, resources and the JVM, networking, safe rollouts, and the platform around it." },
    { key: "sai", name: "Spring AI in Depth", icon: "🍃", rgb: "109,179,63", chapters: [37, 38, 39, 40, 41],
      line: "Building LLM applications the Spring way: ChatClient and Claude, advisors, tools and MCP, RAG, memory and agents, and running them in production." },
    { key: "obs", name: "Observability", icon: "📈", rgb: "236,72,153", chapters: [42, 43, 44, 45, 46],
      line: "Seeing what your services and LLM applications do: SLOs and burn-rate alerts, Prometheus and PromQL, OpenTelemetry tracing, logs and the Collector." },
    { key: "er", name: "Equity Research", icon: "📊", rgb: "234,179,8", chapters: [47, 48, 49, 50, 51],
      line: "Reading a company the way an analyst does: the three statements from real filings, a forecast model, valuation, earnings quality, and turning a model into an investment view, with AI as a checked assistant." },
    { key: "fi", name: "Fixed Income, Credit & Derivatives", icon: "📐", rgb: "20,184,166", chapters: [52, 53, 54, 55, 56],
      line: "Pricing and hedging bonds on the real Treasury curve, swaps and margin, credit analysis, spreads and CDS, and the collateral that holds markets together, with every formula in tested code." },
    { key: "pm", name: "Portfolio Management", icon: "💼", rgb: "99,102,241", chapters: [57, 58, 59, 60, 61],
      line: "Building portfolios the way a buy-side team does: the investment policy, asset allocation on real long-run returns, factor models on a century of data, construction, risk and attribution, with every method in tested code." },
    { key: "re", name: "Research Engineering with AI", icon: "🛠️", rgb: "14,165,233", chapters: [62, 63, 64, 65, 66],
      line: "The engineering under every research result: data pipelines you can trust, backtests that do not fool you, and AI tools checked as carefully as the numbers they produce." }
  ];
  function guideOf(p) { return p && p.guide ? GUIDES.filter(function (g) { return g.key === p.guide; })[0] : null; }
  // Reading order: the core road (0–13), the capstones (id 17, shown as Phase 14), then the electives.
  var ORDER = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 17, 14, 15, 16, 18, 19, 20, 21].map(function (id) { return PHASES[id]; });
  function seqOf(p) { var g = guideOf(p); return g ? g.chapters.map(function (id) { return PHASES[id]; }) : ORDER; }
  function neighbor(p, step) { var seq = seqOf(p), i = seq.indexOf(p); return i < 0 ? null : seq[i + step] || null; }
  function phaseLabel(p) { return p.label || String(p.id).padStart(2, "0"); }
  function phaseName(p) { var g = guideOf(p); return g ? g.name + " · Chapter " + p.chapter : p.elective ? "Elective " + p.label.slice(1) : "Phase " + (p.capstone ? p.label : p.id); }

  var BOOKS = [
    { name: "Book I",   realm: "The Shire",         theme: "Foundations",        phases: [0, 1, 2], line: "Every great journey begins at home: with Python, data and the first algorithms." },
    { name: "Book II",  realm: "The Mines of Moria", theme: "Deep Learning",      phases: [3, 4],    line: "We delve deeper, into neurons, layers and the language of machines." },
    { name: "Book III", realm: "Rivendell",          theme: "The Transformer",    phases: [5, 6],    line: "The council where the secret of attention is revealed." },
    { name: "Book IV",  realm: "The Forge",          theme: "Building with LLMs", phases: [7, 8, 9, 10, 11], line: "Where engineers forge real applications from raw model power." },
    { name: "Book V",   realm: "Minas Tirith",       theme: "Production",         phases: [12, 13, 17], line: "Defend the realm: evaluation, safety and running AI at scale. Then carry it all to Mount Doom: the capstones." },
    { name: "Book VI",  realm: "The Grey Havens",    theme: "Electives",          phases: [14, 15, 16, 18, 19, 20, 21], elective: true, line: "Beyond the main road: specialist paths for when your work leads there. Take any, in any order." }
  ];

  /* ------------------------------------------------------------------
     2. Safe storage
     ------------------------------------------------------------------ */
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  };
  var K_PROGRESS = "og.progress.v1", K_TOTALS = "og.totals.v1", K_LAST = "og.last.v1", K_THEME = "og.theme.v1", K_QUIZ = "og.quiz.v1";

  /* ------------------------------------------------------------------
     3. Theme (applied immediately to avoid flash)
     ------------------------------------------------------------------ */
  var root = document.documentElement;
  var savedTheme = store.get(K_THEME, null);
  root.setAttribute("data-theme", savedTheme || "dark");

  function toggleTheme() {
    var next = root.getAttribute("data-theme") === "light" ? "dark" : "light";
    root.setAttribute("data-theme", next);
    store.set(K_THEME, next);
    window.dispatchEvent(new CustomEvent("og:theme", { detail: next }));
  }

  // Reading preferences (text size, measure, typeface, spacing, focus) — applied before first paint;
  // the settings panel lives in reader.js.
  var K_READING = "og.reading.v1";
  function applyReading(r) {
    r = r || {};
    root.setAttribute("data-fs", r.fs || "m");
    root.setAttribute("data-measure", r.measure || "normal");
    root.setAttribute("data-face", r.face || "sans");
    root.setAttribute("data-leading", r.leading || "normal");
    root.classList.toggle("og-focus", !!r.focus);
    root.classList.toggle("og-spot", !!r.focus && !!r.spot);
  }
  applyReading(store.get(K_READING, null));

  /* ------------------------------------------------------------------
     4. Helpers
     ------------------------------------------------------------------ */
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function el(tag, attrs, html) {
    var n = document.createElement(tag);
    if (attrs) for (var k in attrs) { if (k === "class") n.className = attrs[k]; else n.setAttribute(k, attrs[k]); }
    if (html != null) n.innerHTML = html;
    return n;
  }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function cssVar(name) { return getComputedStyle(document.body || root).getPropertyValue(name).trim(); }
  function rgbVar(name, a) { return "rgba(" + cssVar(name) + "," + (a == null ? 1 : a) + ")"; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function fmt(n, d) { if (!isFinite(n)) return "∞"; d = d == null ? 2 : d; var s = Number(n).toFixed(d); return s === "-0" + (d ? "." + "0".repeat(d) : "") ? s.slice(1) : s; }

  var toastEl, toastTimer;
  function toast(msg) {
    if (!toastEl) { toastEl = el("div", { class: "toast", role: "status" }); document.body.appendChild(toastEl); }
    toastEl.textContent = msg;
    toastEl.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("is-show"); }, 2200);
  }

  var ICONS = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 21.5A2.5 2.5 0 0 1 6.5 19H20v3H6.5"/><path d="M9 7h7M9 11h5"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/></svg>',
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>'
  };

  /* ------------------------------------------------------------------
     5. Context: which page are we on?
     ------------------------------------------------------------------ */
  var body, ROOT = ".", PHASE_ID = null, PHASE = null;
  function phaseHref(p) { return (ROOT === "." ? "phases/" : "") + p.file; }
  function homeHref() { return ROOT === "." ? "index.html" : "../index.html"; }

  /* ------------------------------------------------------------------
     6. Header, progress bar, footer, back-to-top
     ------------------------------------------------------------------ */
  function buildHeader() {
    var bar = el("div", { class: "og-progress", "aria-hidden": "true" });
    var header = el("header", { class: "og-header" });
    var brand = el("a", { class: "og-brand", href: homeHref(), "aria-label": "The One Guide home" },
      '<span class="og-brand-ring"></span><span class="og-brand-text"><span>The One Guide</span><small>AI literacy for engineers</small></span>');
    var strip = el("nav", { class: "og-phase-strip", "aria-label": PHASE && PHASE.guide ? "Chapters" : "Phases" });
    var prog = store.get(K_PROGRESS, {}), totals = store.get(K_TOTALS, {});
    (PHASE ? seqOf(PHASE) : ORDER).forEach(function (p) {
      var done = phasePercent(p, prog, totals) >= 100;
      var a = el("a", {
        class: "og-phase-dot" + (p.id === PHASE_ID ? " is-current" : "") + (!p.ready ? " is-locked" : "") + (done ? " is-done" : ""),
        href: p.ready ? phaseHref(p) : "#",
        "aria-label": phaseName(p) + ": " + p.title
      }, phaseLabel(p) + '<span class="og-tip">' + p.icon + " " + esc(p.title) + (p.ready ? "" : " · coming soon") + "</span>");
      strip.appendChild(a);
    });
    var actions = el("div", { class: "og-actions" });
    var onGlossary = /glossary\.html$/i.test(location.pathname);
    var onMap = /map\.html$/i.test(location.pathname);
    var up = ROOT === "." ? "" : "../";
    if (ROOT !== "." || onGlossary || onMap) {
      var home = el("a", { class: "og-icon-btn", href: homeHref(), title: "Home", "aria-label": "Home" }, ICONS.home);
      actions.appendChild(home);
    }
    var searchBtn = el("button", { class: "og-icon-btn", type: "button", title: "Search the guide (Ctrl+K)", "aria-label": "Search the guide" }, ICONS.search);
    searchBtn.addEventListener("click", function () { openSearch(); });
    actions.appendChild(searchBtn);
    if (!onMap) {
      actions.appendChild(el("a", { class: "og-icon-btn", href: up + "map.html", title: "Map of AI (M)", "aria-label": "Map of AI" }, ICONS.map));
    }
    if (!onGlossary) {
      var gloss = el("a", { class: "og-icon-btn", href: up + "glossary.html", title: "Glossary (G)", "aria-label": "Glossary" }, ICONS.book);
      actions.appendChild(gloss);
    }
    var themeBtn = el("button", { class: "og-icon-btn", type: "button", title: "Toggle theme (T)", "aria-label": "Toggle theme" });
    function paintThemeBtn() { themeBtn.innerHTML = root.getAttribute("data-theme") === "light" ? ICONS.moon : ICONS.sun; }
    paintThemeBtn();
    themeBtn.addEventListener("click", function () { toggleTheme(); paintThemeBtn(); });
    window.addEventListener("og:theme", paintThemeBtn);
    actions.appendChild(themeBtn);

    header.appendChild(brand); header.appendChild(strip); header.appendChild(actions);
    body.insertBefore(header, body.firstChild);
    body.insertBefore(bar, body.firstChild);

    window.addEventListener("scroll", function () {
      var h = document.documentElement;
      var max = h.scrollHeight - h.clientHeight;
      bar.style.width = (max > 0 ? (h.scrollTop / max) * 100 : 0) + "%";
    }, { passive: true });

    // Back to top
    var bt = el("button", { class: "og-icon-btn back-top", type: "button", "aria-label": "Back to top" }, ICONS.up);
    bt.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: "smooth" }); });
    body.appendChild(bt);
    window.addEventListener("scroll", function () { bt.classList.toggle("is-show", window.scrollY > 900); }, { passive: true });

    // Keyboard shortcuts
    document.addEventListener("keydown", function (e) {
      if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K")) { e.preventDefault(); openSearch(); return; }
      var t = e.target.tagName;
      if (t === "INPUT" || t === "TEXTAREA" || t === "SELECT" || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "/" && !document.querySelector(".gloss-search")) { e.preventDefault(); openSearch(); return; }
      if (e.key === "t" || e.key === "T") { toggleTheme(); paintThemeBtn(); }
      if ((e.key === "g" || e.key === "G") && !onGlossary) { location.href = up + "glossary.html"; }
      if ((e.key === "m" || e.key === "M") && !onMap) { location.href = up + "map.html"; }
      if (PHASE && (e.key === "]" || e.key === "[")) {
        var target = neighbor(PHASE, e.key === "]" ? 1 : -1);
        if (target && target.ready) location.href = target.file;
      }
    });
  }

  /* ------------------------------------------------------------------
     6b. Site-wide search (index prebuilt by tools/build_index.py, loaded on demand)
     ------------------------------------------------------------------ */
  var searchUI = null;
  function openSearch() {
    var up = ROOT === "." ? "" : "../";
    if (!searchUI) {
      var ov = el("div", { class: "og-search", role: "dialog", "aria-modal": "true", "aria-label": "Search the guide" },
        '<div class="og-search-box"><div class="og-search-in">' + ICONS.search + '<input type="search" placeholder="Search every page: attention, BM25, LoRA rank, Kafka…" aria-label="Search query" autocomplete="off"><kbd>Esc</kbd></div>' +
        '<div class="og-search-res" role="listbox"></div><div class="og-search-foot"><span>↑ ↓ to move · Enter to open</span><span class="og-search-count"></span></div></div>');
      body.appendChild(ov);
      var input = $("input", ov), res = $(".og-search-res", ov), count = $(".og-search-count", ov), active = 0, hits = [];
      searchUI = { ov: ov, input: input };
      ov.addEventListener("click", function (e) { if (e.target === ov) closeSearch(); });
      function terms(q) { return q.toLowerCase().split(/[^a-z0-9À-ɏ+#.]+/).filter(function (w) { return w.length > 1; }); }
      function hrefOf(it) {
        if (it.g) { var p = PHASES[it.g[0]]; if (p) return up + "phases/" + p.file + (it.g[1] ? "#" + it.g[1] : ""); }
        return up + it.u;
      }
      function snippet(text, ts) {
        var low = text.toLowerCase(), pos = -1;
        ts.forEach(function (w) { var i = low.indexOf(w); if (i >= 0 && (pos < 0 || i < pos)) pos = i; });
        var start = Math.max(0, pos - 70), s = (start ? "…" : "") + text.slice(start, start + 220) + (text.length > start + 220 ? "…" : "");
        s = esc(s);
        ts.forEach(function (w) { s = s.replace(new RegExp("(" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "gi"), "<mark>$1</mark>"); });
        return s;
      }
      function run() {
        var q = input.value.trim(), ts = terms(q);
        if (!window.OG_SEARCH) { res.innerHTML = '<p class="og-search-msg">Loading the index…</p>'; return; }
        if (!ts.length) { res.innerHTML = '<p class="og-search-msg">Type at least two letters. Results come from every phase, elective and the glossary.</p>'; count.textContent = ""; hits = []; return; }
        var ql = q.toLowerCase(), scored = [];
        window.OG_SEARCH.forEach(function (it) {
          var tl = it.t.toLowerCase(), xl = it.x.toLowerCase(), s = 0;
          for (var i = 0; i < ts.length; i++) {
            var w = ts[i], inT = tl.indexOf(w) >= 0, c = 0, k = -1;
            while ((k = xl.indexOf(w, k + 1)) >= 0 && c < 6) c++;
            if (!inT && !c) return;
            s += (inT ? 8 : 0) + c;
          }
          if (tl === ql) s += 30; else if (tl.indexOf(ql) === 0) s += 12;
          if (ts.length > 1 && xl.indexOf(ql) >= 0) s += 10;
          if (it.g) s += 2;
          scored.push([s, it]);
        });
        scored.sort(function (a, b) { return b[0] - a[0]; });
        hits = scored.slice(0, 40).map(function (x) { return x[1]; });
        active = 0;
        count.textContent = scored.length ? scored.length + " matches" : "";
        res.innerHTML = hits.length ? hits.map(function (it, i) {
          return '<a class="og-hit' + (i === 0 ? " is-active" : "") + '" role="option" href="' + hrefOf(it) + '"><small>' + esc(it.g ? "Glossary" : it.p) + "</small><b>" + esc(it.t) + "</b><span>" + snippet(it.x, ts) + "</span></a>";
        }).join("") : '<p class="og-search-msg">No matches. Try fewer or different words.</p>';
      }
      function move(d) {
        var items = $$(".og-hit", res); if (!items.length) return;
        items[active].classList.remove("is-active"); active = (active + d + items.length) % items.length;
        items[active].classList.add("is-active"); items[active].scrollIntoView({ block: "nearest" });
      }
      input.addEventListener("input", run);
      input.addEventListener("keydown", function (e) {
        if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
        else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
        else if (e.key === "Enter") { var a = $$(".og-hit", res)[active]; if (a) { e.preventDefault(); closeSearch(); location.href = a.href; } }
        else if (e.key === "Escape") closeSearch();
      });
      res.addEventListener("click", function (e) { if (e.target.closest(".og-hit")) closeSearch(); });
      searchUI.run = run;
      if (!window.OG_SEARCH) {
        var s = document.createElement("script");
        s.src = up + "assets/js/search-index.js";
        s.onload = run;
        s.onerror = function () { res.innerHTML = '<p class="og-search-msg">The search index is missing. Run <code>python tools/build_index.py</code>.</p>'; };
        document.head.appendChild(s);
      }
    }
    searchUI.ov.classList.add("is-open");
    document.documentElement.classList.add("og-noscroll");
    searchUI.input.focus(); searchUI.input.select();
    searchUI.run();
  }
  // Back up and restore progress: the dialog lives in backup.js, loaded the first time it is needed.
  function openBackup() {
    if (window.OG && OG.backup) return OG.backup.open();
    var s = document.createElement("script");
    s.src = (ROOT === "." ? "" : "../") + "assets/js/backup.js";
    s.onload = function () { OG.backup.open(); };
    s.onerror = function () { toast("The backup tool is missing from this copy of the guide."); };
    document.head.appendChild(s);
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-og-backup]");
    if (t) { e.preventDefault(); openBackup(); }
  });

  function closeSearch() {
    if (!searchUI) return;
    searchUI.ov.classList.remove("is-open");
    document.documentElement.classList.remove("og-noscroll");
  }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && searchUI && searchUI.ov.classList.contains("is-open")) closeSearch(); });

  function buildFooter() {
    var f = el("footer", { class: "og-footer" },
      '<div class="quote">"All we have to decide is what to learn with the time that is given to us."</div>' +
      '<div>The One Guide · AI Literacy Roadmap for Software Engineers · <a href="' + (ROOT === "." ? "" : "../") + 'changes.html">What\'s changed</a> · Press <kbd>T</kbd> to toggle theme' +
      (PHASE ? ', <kbd>[</kbd> / <kbd>]</kbd> for previous / next phase' : "") + "</div>");
    body.appendChild(f);
  }

  /* ------------------------------------------------------------------
     7. Progress model
     ------------------------------------------------------------------ */
  function phasePercent(p, prog, totals) {
    var done = prog["p" + p.id] ? Object.keys(prog["p" + p.id]).filter(function (k) { return prog["p" + p.id][k]; }).length : 0;
    var total = totals["p" + p.id] || p.sections || 1;
    return Math.round(Math.min(1, done / total) * 100);
  }

  function initSectionsProgress() {
    var sections = $$("main.content .section[id]");
    if (!sections.length || PHASE_ID == null) return;
    var key = "p" + PHASE_ID;
    var totals = store.get(K_TOTALS, {}); totals[key] = sections.length; store.set(K_TOTALS, totals);

    sections.forEach(function (sec) {
      var bar = el("div", { class: "section-done" });
      var p = el("p", null, "Finished reading this section? Mark it complete to track your progress.");
      var b = el("button", { class: "btn primary", type: "button" }, "Mark complete");
      bar.appendChild(p); bar.appendChild(b);
      sec.appendChild(bar);
      function paint() {
        var prog = store.get(K_PROGRESS, {});
        var isDone = !!(prog[key] && prog[key][sec.id]);
        bar.classList.toggle("is-done", isDone);
        b.textContent = isDone ? "✓ Completed" : "Mark complete";
        b.classList.toggle("primary", !isDone);
        p.textContent = isDone ? "Nice work. This section is marked complete." : "Finished reading this section? Mark it complete to track your progress.";
      }
      b.addEventListener("click", function () {
        var prog = store.get(K_PROGRESS, {});
        prog[key] = prog[key] || {};
        prog[key][sec.id] = !prog[key][sec.id];
        store.set(K_PROGRESS, prog);
        paint(); paintTocProgress();
        if (prog[key][sec.id]) toast("Section complete. One step closer to Mount Doom 🌋");
      });
      paint();
    });
  }

  /* ------------------------------------------------------------------
     8. Table of contents + scrollspy
     ------------------------------------------------------------------ */
  var tocProgressEl;
  function buildTOC() {
    var toc = $(".toc");
    var main = $("main.content");
    if (!toc || !main) return;
    var heads = $$(".section > .section-head h2, .section h3[id]", main);
    var ol = el("ol");
    var links = [];
    heads.forEach(function (h, i) {
      var target = h.tagName === "H2" ? h.closest(".section") : h;
      if (!target.id) target.id = "s-" + i;
      var a = el("a", { href: "#" + target.id, class: h.tagName === "H2" ? "lvl-2" : "lvl-3" }, esc(h.textContent));
      a.dataset.target = target.id;
      var li = el("li"); li.appendChild(a); ol.appendChild(li);
      links.push({ a: a, t: target });
    });
    toc.innerHTML = '<div class="toc-title">On this page</div>';
    toc.appendChild(ol);
    if (PHASE) tocProgressEl = el("div", { class: "toc-progress" }, '<div class="ctrl-row"><span>' + (PHASE.guide ? "Chapter" : PHASE.elective ? "Elective" : "Phase") + ' progress</span><b class="mono"></b></div><div class="bar"><i></i></div><small></small><button class="toc-backup" type="button" data-og-backup>Back up or restore progress</button>');
    if (tocProgressEl) toc.appendChild(tocProgressEl);
    paintTocProgress();

    // Scrollspy
    function spy() {
      var y = window.scrollY + window.innerHeight * 0.28;
      var current = links[0];
      links.forEach(function (l) { if (l.t.getBoundingClientRect().top + window.scrollY <= y) current = l; });
      links.forEach(function (l) { l.a.classList.toggle("is-active", l === current); });
      if (current && PHASE_ID != null) store.set(K_LAST, { phase: PHASE_ID, anchor: current.t.id, title: current.a.textContent, at: Date.now() });
    }
    var raf;
    window.addEventListener("scroll", function () { cancelAnimationFrame(raf); raf = requestAnimationFrame(spy); }, { passive: true });
    spy();
  }
  function paintTocProgress() {
    if (!tocProgressEl || !PHASE) return;
    var pct = phasePercent(PHASE, store.get(K_PROGRESS, {}), store.get(K_TOTALS, {}));
    $("b", tocProgressEl).textContent = pct + "%";
    $(".bar i", tocProgressEl).style.width = pct + "%";
    $("small", tocProgressEl).textContent = pct >= 100 ? "Phase complete. The road goes ever on." : "Mark sections complete as you go.";
    var prog = store.get(K_PROGRESS, {})["p" + PHASE_ID] || {};
    $$(".toc a.lvl-2").forEach(function (a) {
      var c = $(".toc-check", a);
      if (prog[a.dataset.target]) { if (!c) a.appendChild(el("span", { class: "toc-check" }, "✓")); }
      else if (c) c.remove();
    });
  }

  /* ------------------------------------------------------------------
     9. Pager (prev / next phase)
     ------------------------------------------------------------------ */
  function buildPager() {
    var holder = $(".pager");
    if (!holder || !PHASE) return;
    var prev = neighbor(PHASE, -1), next = neighbor(PHASE, 1);
    function link(p, cls, label) {
      if (!p && cls === "next" && PHASE.guide) return el("a", { class: cls, href: homeHref() + "#library" }, "<small>End of the guide →</small><b>📚 Back to the library</b>").outerHTML;
      if (!p && cls === "prev" && PHASE.guide) return el("a", { class: cls, href: homeHref() + "#library" }, "<small>← Start of the guide</small><b>📚 The library</b>").outerHTML;
      if (!p && cls === "next") return el("a", { class: cls, href: homeHref() }, "<small>The road goes ever on →</small><b>🏠 Back to the journey map</b>").outerHTML;
      if (!p) return el("a", { class: cls + " is-disabled", href: homeHref() }, "<small>" + label + "</small><b>—</b>").outerHTML;
      var ok = p.ready;
      return el("a", { class: cls + (ok ? "" : " is-disabled"), href: ok ? p.file : "#" },
        "<small>" + label + (ok ? "" : " · coming soon") + "</small><b>" + p.icon + " " + phaseName(p) + ": " + esc(p.title) + "</b>").outerHTML;
    }
    holder.innerHTML = link(prev, "prev", "← Previous") + link(next, "next", "Next →");
  }

  /* ------------------------------------------------------------------
     10. Code blocks: wrap, highlight, copy
     ------------------------------------------------------------------ */
  var KW = {
    python: "False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case self print len range",
    java: "abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import instanceof int interface long native new package private protected public return short static strictfp super switch synchronized this throw throws transient try void volatile while var record true false null",
    js: "await break case catch class const continue debugger default delete do else export extends finally for function if import in instanceof let new return super switch this throw try typeof var void while with yield async of true false null undefined",
    sql: "SELECT FROM WHERE GROUP BY ORDER HAVING JOIN LEFT RIGHT INNER OUTER ON AS AND OR NOT IN IS NULL INSERT INTO VALUES UPDATE SET DELETE CREATE TABLE INDEX LIMIT DISTINCT COUNT SUM AVG MIN MAX CASE WHEN THEN ELSE END DESC ASC LIKE BETWEEN UNION ALL WITH",
    bash: "if then else fi for do done while in case esac function export echo cd ls pip python conda source uv mkdir cat curl git docker kubectl npm"
  };
  function highlight(code, lang) {
    lang = (lang || "").toLowerCase();
    if (lang === "javascript" || lang === "ts" || lang === "typescript" || lang === "json") lang = "js";
    if (lang === "shell" || lang === "sh" || lang === "powershell" || lang === "yaml" || lang === "yml" || lang === "dockerfile") lang = "bash";
    if (lang === "groovy" || lang === "kotlin") lang = "java";
    if (!KW[lang]) return esc(code);
    var com = (lang === "python" || lang === "bash") ? "#[^\\n]*" : (lang === "sql" ? "--[^\\n]*" : "\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/");
    var str = lang === "python" ? "[rRbBfF]{0,2}(?:\"\"\"[\\s\\S]*?\"\"\"|'''[\\s\\S]*?'''|\"(?:\\\\.|[^\"\\\\\\n])*\"|'(?:\\\\.|[^'\\\\\\n])*')" : "\"(?:\\\\.|[^\"\\\\\\n])*\"|'(?:\\\\.|[^'\\\\\\n])*'|`(?:\\\\.|[^`\\\\])*`";
    var kw = "\\b(?:" + KW[lang].split(" ").join("|") + ")\\b";
    var re = new RegExp("(" + com + ")|(" + str + ")|(@\\w+)|(\\b\\d+(?:\\.\\d+)?(?:[eE][-+]?\\d+)?\\b)|(" + kw + ")|(\\b[A-Z][A-Za-z0-9_]*\\b)|(\\b[a-zA-Z_]\\w*(?=\\s*\\())", lang === "sql" ? "gi" : "g");
    var out = "", last = 0, m;
    while ((m = re.exec(code))) {
      out += esc(code.slice(last, m.index));
      var cls = m[1] ? "com" : m[2] ? "str" : m[3] ? "dec" : m[4] ? "num" : m[5] ? "kw" : m[6] ? (lang === "sql" || lang === "bash" ? "" : "type") : "fn";
      out += cls ? '<span class="tok-' + cls + '">' + esc(m[0]) + "</span>" : esc(m[0]);
      last = re.lastIndex;
      if (m[0].length === 0) re.lastIndex++;
    }
    return out + esc(code.slice(last));
  }

  function initCode() {
    $$("pre[data-lang]").forEach(function (pre) {
      if (pre.closest(".code")) return;
      var lang = pre.getAttribute("data-lang");
      var title = pre.getAttribute("data-title") || "";
      var codeEl = pre.querySelector("code") || pre;
      var raw = codeEl.textContent.replace(/^\n/, "").replace(/\s+$/, "");
      codeEl.innerHTML = highlight(raw, lang);
      var wrap = el("div", { class: "code" });
      var head = el("div", { class: "code-head" }, '<span class="dots"><i></i><i></i><i></i></span><span>' + esc(title) + '</span><span class="lang ' + esc(lang) + '">' + esc(lang) + "</span>");
      var btn = el("button", { class: "copy-btn", type: "button" }, "Copy");
      btn.addEventListener("click", function () {
        var done = function () { btn.textContent = "Copied ✓"; btn.classList.add("is-copied"); setTimeout(function () { btn.textContent = "Copy"; btn.classList.remove("is-copied"); }, 1600); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(raw).then(done, function () { fallbackCopy(raw); done(); });
        else { fallbackCopy(raw); done(); }
      });
      head.appendChild(btn);
      pre.parentNode.insertBefore(wrap, pre);
      wrap.appendChild(head); wrap.appendChild(pre);
    });
  }
  function fallbackCopy(text) {
    var ta = el("textarea"); ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); } catch (e) { /* ignore */ }
    ta.remove();
  }

  /* ------------------------------------------------------------------
     11. Tabs
     ------------------------------------------------------------------ */
  // Tab groups marked data-sync="lang" (Python / Java code pairs) share one site-wide choice.
  var LANG_KEY = "og.lang";
  function initTabs() {
    var synced = [];
    $$(".tabs").forEach(function (tabs) {
      var panels = $$(":scope > .tab-panel", tabs);
      var list = el("div", { class: "tab-list", role: "tablist" });
      var btns = [];
      function show(p) {
        btns.forEach(function (x, k) { x.classList.toggle("is-active", panels[k] === p); x.setAttribute("aria-selected", String(panels[k] === p)); });
        panels.forEach(function (x) { x.hidden = x !== p; });
      }
      panels.forEach(function (p, i) {
        var b = el("button", { class: "tab-btn" + (i === 0 ? " is-active" : ""), type: "button", role: "tab" }, p.getAttribute("data-tab"));
        p.hidden = i !== 0;
        b.addEventListener("click", function () {
          if (tabs.getAttribute("data-sync") === "lang") {
            var label = p.getAttribute("data-tab"), top = b.getBoundingClientRect().top;
            store.set(LANG_KEY, label);
            synced.forEach(function (s) { s(label); });
            window.scrollBy(0, b.getBoundingClientRect().top - top);   // keep the clicked tab under the pointer
          } else show(p);
          window.dispatchEvent(new Event("resize"));
        });
        btns.push(b);
        list.appendChild(b);
      });
      tabs.insertBefore(list, tabs.firstChild);
      if (tabs.getAttribute("data-sync") === "lang") {
        var apply = function (label) { var m = panels.filter(function (x) { return x.getAttribute("data-tab") === label; })[0]; if (m) show(m); };
        synced.push(apply);
        var pref = store.get(LANG_KEY, null);
        if (pref) apply(pref);
      }
    });
  }

  /* ------------------------------------------------------------------
     12. Quizzes
     ------------------------------------------------------------------ */
  function initQuizzes() {
    var saved = store.get(K_QUIZ, {});
    $$(".quiz").forEach(function (quiz, qi) {
      var qid = (PHASE_ID != null ? "p" + PHASE_ID : "x") + "-q" + qi;
      var qs = $$(".q", quiz);
      var head = $(".quiz-head", quiz);
      if (!head) {
        head = el("div", { class: "quiz-head" }, "<span>🧪</span><h4>" + esc(quiz.getAttribute("data-title") || "Check your understanding") + "</h4>");
        quiz.insertBefore(head, quiz.firstChild);
      }
      var score = el("span", { class: "score" }); head.appendChild(score);
      var answered = 0, correct = 0;
      function paint() { score.textContent = correct + " / " + qs.length + " correct"; }
      qs.forEach(function (q) {
        var ans = parseInt(q.getAttribute("data-answer"), 10);
        var opts = $$(".q-opt", q);
        var exp = $(".q-explain", q);
        if (exp) exp.hidden = true;
        opts.forEach(function (o, i) {
          o.setAttribute("type", "button");
          o.setAttribute("data-letter", String.fromCharCode(65 + i));
          o.addEventListener("click", function () {
            opts.forEach(function (x, j) { x.disabled = true; if (j === ans) x.classList.add("is-correct"); });
            if (i !== ans) o.classList.add("is-wrong"); else correct++;
            answered++;
            if (exp) exp.hidden = false;
            paint();
            if (answered === qs.length) {
              saved[qid] = { correct: correct, total: qs.length }; store.set(K_QUIZ, saved);
              toast(correct === qs.length ? "Flawless! 🏆 " + correct + "/" + qs.length : "Quiz done: " + correct + "/" + qs.length + ". Review the explanations.");
              if (!$(".quiz-reset", quiz)) {
                var r = el("button", { class: "btn sm quiz-reset", type: "button", style: "margin-top:16px" }, "↺ Retry quiz");
                r.addEventListener("click", function () {
                  answered = 0; correct = 0; paint();
                  qs.forEach(function (qq) { $$(".q-opt", qq).forEach(function (x) { x.disabled = false; x.classList.remove("is-correct", "is-wrong"); }); var e = $(".q-explain", qq); if (e) e.hidden = true; });
                  r.remove();
                });
                quiz.appendChild(r);
              }
            }
          });
        });
      });
      paint();
    });
  }

  /* ------------------------------------------------------------------
     13. Flashcards:  <div class="flash" data-front="Term">Definition</div>
     ------------------------------------------------------------------ */
  function initFlashcards() {
    $$(".flash[data-front]").forEach(function (f) {
      var back = f.innerHTML;
      f.innerHTML = '<div class="flash-inner"><div class="flash-face flash-front"><b>' + esc(f.getAttribute("data-front")) +
        '</b><small>tap to flip</small></div><div class="flash-face flash-back">' + back + "</div></div>";
      f.setAttribute("tabindex", "0"); f.setAttribute("role", "button");
      var flip = function () { f.classList.toggle("is-flipped"); };
      f.addEventListener("click", flip);
      f.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(); } });
    });
  }

  /* ------------------------------------------------------------------
     14. Math (KaTeX auto-render, bundled locally)
     ------------------------------------------------------------------ */
  function renderMath(node) {
    if (typeof window.renderMathInElement !== "function") return;
    window.renderMathInElement(node || document.body, {
      delimiters: [{ left: "$$", right: "$$", display: true }, { left: "\\[", right: "\\]", display: true }, { left: "\\(", right: "\\)", display: false }],
      throwOnError: false,
      ignoredTags: ["script", "noscript", "style", "textarea", "pre", "code"]
    });
  }
  function tex(target, src, display) {
    if (!window.katex) { target.textContent = src; return; }
    try { window.katex.render(src, target, { throwOnError: false, displayMode: !!display }); } catch (e) { target.textContent = src; }
  }

  /* ------------------------------------------------------------------
     15. Reveal-on-scroll
     ------------------------------------------------------------------ */
  function initReveal() {
    if (!("IntersectionObserver" in window)) return;
    var items = $$(".demo, .card, .eq, .quiz, .flash, .compare, .reveal-me");
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    items.forEach(function (n) { n.classList.add("reveal"); io.observe(n); });
  }

  /* ------------------------------------------------------------------
     16. Canvas helper for interactive demos
         OG.canvas(canvasEl, drawFn, {height}) -> { ctx, w, h, redraw }
     ------------------------------------------------------------------ */
  function canvas(cv, draw, opts) {
    opts = opts || {};
    var ctx = cv.getContext("2d");
    var api = { ctx: ctx, w: 0, h: 0, cv: cv, redraw: function () {} };
    function size() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      var w = cv.clientWidth || cv.parentNode.clientWidth;
      var h = opts.aspect ? Math.round(w / opts.aspect) : (typeof opts.height === "function" ? opts.height(w) : (opts.height || 320));
      if (opts.maxHeight) h = Math.min(h, opts.maxHeight);
      if (opts.minHeight) h = Math.max(h, opts.minHeight);
      cv.style.height = h + "px";
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      api.w = w; api.h = h;
    }
    api.redraw = function () { if (!api.w) size(); ctx.clearRect(0, 0, api.w, api.h); draw(ctx, api.w, api.h, api); };
    size(); api.redraw();
    if ("ResizeObserver" in window) {
      var lastW = 0;
      new ResizeObserver(function () { var w = cv.clientWidth; if (w && w !== lastW) { lastW = w; size(); api.redraw(); } }).observe(cv);
    }
    window.addEventListener("og:theme", function () { setTimeout(api.redraw, 30); });
    window.addEventListener("og:fonts", function () { api.redraw(); });
    return api;
  }
  function pointer(cv, e) {
    var r = cv.getBoundingClientRect();
    var t = e.touches ? e.touches[0] : e;
    return { x: t.clientX - r.left, y: t.clientY - r.top };
  }
  // Theme-aware palette for canvas drawing
  function palette() {
    return {
      bg: cssVar("--bg-2"), text: cssVar("--text"), text2: cssVar("--text-2"), muted: cssVar("--muted"), faint: cssVar("--faint"),
      grid: rgbaFromCss(cssVar("--border")), gridStrong: rgbaFromCss(cssVar("--border-strong")),
      phase: "rgb(" + cssVar("--phase-rgb") + ")", phaseA: function (a) { return "rgba(" + cssVar("--phase-rgb") + "," + a + ")"; },
      gold: cssVar("--gold"), violet: cssVar("--violet"), cyan: cssVar("--cyan"), pink: cssVar("--pink"),
      green: cssVar("--green"), red: cssVar("--red"), blue: cssVar("--blue"), ember: cssVar("--ember"), amber: cssVar("--amber"),
      mono: cssVar("--font-mono") || "monospace", sans: cssVar("--font-sans") || "sans-serif"
    };
  }
  function rgbaFromCss(v) { return v || "rgba(128,128,128,.2)"; }
  function arrow(ctx, x1, y1, x2, y2, color, width, head) {
    head = head || 11; width = width || 2.5;
    var a = Math.atan2(y2 - y1, x2 - x1);
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 - Math.cos(a) * head * 0.7, y2 - Math.sin(a) * head * 0.7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - head * Math.cos(a - 0.42), y2 - head * Math.sin(a - 0.42));
    ctx.lineTo(x2 - head * Math.cos(a + 0.42), y2 - head * Math.sin(a + 0.42));
    ctx.closePath(); ctx.fill();
  }

  /* ------------------------------------------------------------------
     17. Boot
     ------------------------------------------------------------------ */
  // Light-mode "ink" for a phase colour: same hue, as much chroma as sRGB allows, and the lightest
  // OKLCH lightness at which text in that colour still passes 4.5:1 on the paper background. Mixing with black
  // (the old approach) also drained the chroma, which made the brighter hues look muddy.
  function inkRgb(rgb, target) {
    target = target || 4.6;
    var p = String(rgb).split(",").map(function (v) { v = +v / 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); });
    var l = Math.cbrt(.4122214708 * p[0] + .5363325363 * p[1] + .0514459929 * p[2]),
        m = Math.cbrt(.2119034982 * p[0] + .6806995451 * p[1] + .1073969566 * p[2]),
        s = Math.cbrt(.0883024619 * p[0] + .2817188376 * p[1] + .6299787005 * p[2]);
    var a = 1.9779984951 * l - 2.4285922050 * m + .4505937099 * s, b = .0259040371 * l + .7827717662 * m - .8086757660 * s;
    var C = Math.hypot(a, b), H = Math.atan2(b, a), deg = H * 180 / Math.PI;
    if (deg > 75 && deg < 115) H -= .3;                 // pure yellows turn olive when darkened: lean them toward amber
    function toRgb(L, c) {
      var A = c * Math.cos(H), B = c * Math.sin(H);
      var l_ = Math.pow(L + .3963377774 * A + .2158037573 * B, 3), m_ = Math.pow(L - .1055613458 * A - .0638541728 * B, 3), s_ = Math.pow(L - .0894841775 * A - 1.2914855480 * B, 3);
      return [4.0767416621 * l_ - 3.3077115913 * m_ + .2309699292 * s_, -1.2684380046 * l_ + 2.6097574011 * m_ - .3413193965 * s_, -.0041960863 * l_ - .7034186147 * m_ + 1.7076147010 * s_];
    }
    var ok = function (v) { return v.every(function (x) { return x >= -1e-4 && x <= 1.0001; }); };
    function at(L) {                                     // most chroma that stays inside sRGB at lightness L
      var lo = 0, hi = Math.min(.4, C * 1.25);
      for (var i = 0; i < 18; i++) { var mid = (lo + hi) / 2; if (ok(toRgb(L, mid))) lo = mid; else hi = mid; }
      return toRgb(L, lo).map(function (v) { return Math.max(0, Math.min(1, v)); });
    }
    function contrast(v) { var Y = .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; return (.8853 + .05) / (Y + .05); }   // .8853 = luminance of the paper #f5f2ea
    var lo = .3, hi = .75, j;                            // the lightest shade that still reads at 4.6:1
    for (j = 0; j < 18; j++) { var midL = (lo + hi) / 2; if (contrast(at(midL)) >= target) lo = midL; else hi = midL; }
    return at(lo).map(function (v) { v = v <= .0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - .055; return Math.round(v * 255); }).join(",");
  }

  function boot() {
    body = document.body;
    ROOT = body.getAttribute("data-root") || ".";
    if (!body.getAttribute("data-phase")) {
      var baseRgb = getComputedStyle(body).getPropertyValue("--phase-rgb").trim() || "233,187,82";
      body.style.setProperty("--phase-ink-rgb", inkRgb(baseRgb)); body.style.setProperty("--phase-vivid-rgb", inkRgb(baseRgb, 3.1));
    }
    var pid = body.getAttribute("data-phase");
    if (pid != null && pid !== "") {
      PHASE_ID = parseInt(pid, 10);
      PHASE = PHASES[PHASE_ID];
      body.style.setProperty("--phase-rgb", PHASE.rgb);
      body.style.setProperty("--phase", "rgb(" + PHASE.rgb + ")");
      body.style.setProperty("--phase-ink-rgb", inkRgb(PHASE.rgb));
      body.style.setProperty("--phase-vivid-rgb", inkRgb(PHASE.rgb, 3.1));     // large type and decoration only (3:1 rule)
    }
    buildHeader();
    var asof = body.getAttribute("data-asof"), meta = $(".phase-meta");
    if (asof && meta) {
      var mo = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][parseInt(asof.slice(5, 7), 10) - 1] || "";
      meta.appendChild(el("a", { class: "meta-chip", href: (ROOT === "." ? "" : "../") + "changes.html#facts", title: "Prices, model names and other time-sensitive facts on this page were checked at this date. See what's changed." },
        "🗓️ Facts as of <b>" + mo + " " + asof.slice(0, 4) + "</b>"));
    }
    initCode();
    // Long inline code (a log line, an error message) may wrap; short snippets stay on one line
    $$("main.content :not(pre) > code").forEach(function (c) { if (c.textContent.length > 40) c.classList.add("wrap"); });
    initTabs();
    initQuizzes();
    initFlashcards();
    // A chapter's proof-of-work brief links to the tracker that collects every brief
    function openIv() { var t = /^#iv-\d+-\d+$/.test(location.hash) && document.getElementById(location.hash.slice(1)); if (t && t.tagName === "DETAILS") { t.open = true; t.scrollIntoView({ block: "center" }); } }
    openIv(); window.addEventListener("hashchange", openIv);   // a link to one interview question opens it
    var powHead = document.getElementById("proof-of-work");
    function projNote(id) {   // the finance briefs are parts of the three portfolio projects
      var n = id >= 47 && id <= 51 ? 1 : id >= 52 && id <= 56 ? 2 : id >= 57 && id <= 61 ? 3 : 0;
      return n ? ' This brief is part of <a href="' + (ROOT === "." ? "" : "../") + 'projects.html#project-' + n + '">Portfolio project ' + n + '</a>.' : "";
    }
    if (powHead && PHASE) powHead.parentNode.insertBefore(el("p", { class: "small muted" }, '<a href="' + (ROOT === "." ? "" : "../") + 'proof.html#ch-' + PHASE.id +
      '">Track this brief on the Proof of Work page →</a> Tick off each deliverable as you finish it; your ticks are saved in this browser.' + projNote(PHASE.id)), powHead.nextSibling);
    initSectionsProgress();
    buildTOC();
    buildPager();
    buildFooter();
    renderMath();
    initReveal();
    // Deep-link: re-scroll to hash after layout shifts (math render etc.)
    if (location.hash) setTimeout(function () { var t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }, 120);
    window.dispatchEvent(new Event("og:ready"));
    // Page transitions: a phase card's icon morphs into the phase page's emblem (see theme.css §31)
    if (!$(".phase-emblem")) {
      var clearVT = function () { $$("[data-vt]").forEach(function (n) { n.style.viewTransitionName = ""; n.removeAttribute("data-vt"); }); };
      document.addEventListener("click", function (e) {
        var a = e.target.closest && e.target.closest("a.pcard");
        if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
        clearVT();
        var ico = a.querySelector(".pcard-ico");
        if (ico) { ico.style.viewTransitionName = "og-emblem"; ico.setAttribute("data-vt", ""); }
      });
      window.addEventListener("pageshow", clearVT);
    }
    // Editorial reading layer: glossary previews, margin notes, reading settings, focus mode
    if ($("main.content")) {
      var rs = document.createElement("script");
      rs.src = (ROOT === "." ? "" : ROOT + "/") + "assets/js/reader.js";
      document.body.appendChild(rs);
    }
  }

  window.OG = {
    PHASES: PHASES, ORDER: ORDER, BOOKS: BOOKS, GUIDES: GUIDES, guideOf: guideOf, store: store, phaseLabel: phaseLabel, phaseName: phaseName, openSearch: function () { openSearch(); }, openBackup: openBackup, inkRgb: inkRgb,
    keys: { progress: K_PROGRESS, totals: K_TOTALS, last: K_LAST, quiz: K_QUIZ, reading: K_READING },
    applyReading: applyReading, ROOT: function () { return ROOT; }, PHASE: function () { return PHASE; },
    phasePercent: phasePercent, phaseHref: function (p) { return "phases/" + p.file; },
    $: $, $$: $$, el: el, esc: esc, cssVar: cssVar, rgbVar: rgbVar, clamp: clamp, fmt: fmt,
    toast: toast, tex: tex, renderMath: renderMath, canvas: canvas, pointer: pointer, palette: palette, arrow: arrow,
    highlight: highlight, toggleTheme: toggleTheme,
    onReady: function (fn) { if (window.__ogReady) fn(); else window.addEventListener("og:ready", fn); }
  };
  window.addEventListener("og:ready", function () { window.__ogReady = true; });

  // Web fonts load after first paint: repaint canvases once they are ready so labels use the final faces.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { window.dispatchEvent(new CustomEvent("og:fonts")); });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
