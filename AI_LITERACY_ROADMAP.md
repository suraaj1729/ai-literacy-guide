# AI Literacy Roadmap for Software Engineers

> **Who this is for:** An experienced software engineer (Java, Spring Boot, Angular, SQL, Docker, Kubernetes, Jenkins, Kafka, Datadog) who wants to become **AI literate** and build LLM-based applications, without going into research-level math.
>
> **Approach:** Build intuition first, use only the math you need, and do something hands-on in every phase.
>
> Items marked ➕ are topics **you hadn't listed** that I've added where they fit in the sequence.

---

## Phase 0 — Foundations & Tooling ➕
*You can't skip this. Nearly the whole AI ecosystem runs on Python.*

### 0.1 Python for Java Developers
- Syntax differences from Java (dynamic typing, indentation, list/dict comprehensions)
- Virtual environments (`venv`, `conda`, `uv`) and `pip`
- Jupyter Notebooks / Google Colab
- Type hints, dataclasses, and Pydantic (very common in LLM apps)
- `async`/`await` in Python

### 0.2 Data Handling Libraries
- NumPy: arrays, vectorized operations, shapes
- Pandas: DataFrames, filtering, grouping, cleaning
- Matplotlib / Seaborn: basic plotting

### 0.3 "Just Enough" Math (Intuition Only)
- Vectors and matrices: what a dot product *means* (similarity)
- Matrix multiplication as a transformation
- Derivatives as "slope / direction of change", plus the idea of a gradient
- Probability basics: distributions, mean, variance, conditional probability
- Softmax: turning scores into probabilities

---

## Phase 1 — Core Machine Learning Concepts ➕
*Learn the vocabulary before the algorithms.*

- What ML is: rules learned from data vs. hand-written rules
- Types of learning: supervised, unsupervised, semi-supervised, reinforcement
- Features, labels, training data, test data
- Train / validation / test split
- Loss functions: what "error" means
- Gradient descent: how models learn (intuition)
- Overfitting vs. underfitting, and the bias–variance tradeoff
- Regularization (L1/L2): the idea, not the proofs
- Cross-validation
- Feature engineering and preprocessing (scaling, encoding categorical data, handling missing values)
- **Evaluation metrics**
  - Regression: MAE, MSE, RMSE, R²
  - Classification: accuracy, precision, recall, F1, confusion matrix, ROC-AUC
- Library: **scikit-learn**

---

## Phase 2 — Classical Machine Learning Algorithms

### 2.1 Supervised Learning: Regression
- Linear Regression
- Polynomial Regression
- Ridge / Lasso Regression

### 2.2 Supervised Learning: Classification
- Logistic Regression
- K-Nearest Neighbors (KNN)
- Naive Bayes
- Support Vector Machines (SVM)
- Decision Trees

### 2.3 Ensemble Methods ➕
*The most widely used methods for tabular data in industry.*
- Bagging and Random Forest
- Boosting: AdaBoost, Gradient Boosting
- XGBoost / LightGBM / CatBoost

### 2.4 Unsupervised Learning
- Clustering: K-Means, Hierarchical Clustering, DBSCAN
- Dimensionality reduction: PCA, t-SNE / UMAP (for visualization)
- Anomaly detection: Isolation Forest
- Association rules: Apriori (brief)

### 2.5 Reinforcement Learning: Concepts Only ➕
- Agent, environment, reward, policy
- Why it matters later: **RLHF** (how LLMs are aligned)

---

## Phase 3 — Deep Learning Fundamentals

### 3.1 Neural Network Basics (ANN)
- The perceptron and the artificial neuron
- Layers: input, hidden, output
- Activation functions: Sigmoid, Tanh, ReLU, Softmax
- Forward propagation
- Backpropagation (intuition: blame flows backward)
- Optimizers: SGD, Momentum, Adam
- Epochs, batches, learning rate
- Vanishing / exploding gradients
- Regularization in DL: Dropout, Batch Normalization, Early Stopping
- Framework: **PyTorch** (preferred) or TensorFlow/Keras

### 3.2 Convolutional Neural Networks (CNN)
- Why images need a different architecture
- Convolution, filters/kernels, pooling, stride, padding
- Well-known architectures, briefly: LeNet, VGG, ResNet (skip connections ➕, which transformers use too)
- Transfer learning (using pre-trained models) ➕

### 3.3 Recurrent Neural Networks (RNN)
- Sequential data and why order matters
- Basic RNN and its memory problem
- LSTM and GRU (gates, intuition only)
- Sequence-to-sequence (Encoder–Decoder) models ➕
- **Limitations of RNNs**, which explain why transformers replaced them

### 3.4 Unsupervised / Generative Deep Learning
*(These are the names you were trying to remember)*
- Autoencoders (compress, then reconstruct)
- Variational Autoencoders (VAEs)
- Generative Adversarial Networks (GANs): generator vs. discriminator
- Restricted Boltzmann Machines (RBM) and Self-Organizing Maps (SOM): historical mention only
- Diffusion Models ➕ (how image generators like Stable Diffusion work, intuition only)

---

## Phase 4 — NLP Foundations: The Bridge to Transformers ➕
*Important and often skipped. Transformers make much more sense after this.*

- How text becomes numbers
- Classical: Bag of Words, TF-IDF
- **Tokenization**: word, character, and subword (BPE, WordPiece, SentencePiece)
- **Word Embeddings**: Word2Vec, GloVe; meaning represented as vectors ("king − man + woman ≈ queen")
- Static vs. contextual embeddings
- Language modeling: predicting the next word

---

## Phase 5 — The Transformer Architecture
*The core of every modern LLM. Covered conceptually, step by step.*

### 5.1 The Attention Mechanism
- The problem attention solves (the RNN bottleneck)
- Attention in seq2seq models (Bahdanau, brief history)
- **Self-Attention**: every token looks at every other token
- Query, Key, Value (Q, K, V): the database-lookup analogy (natural for a SQL person)
- Scaled dot-product attention (the idea, minimal math)
- **Multi-Head Attention**: several "perspectives" at once

### 5.2 Transformer Building Blocks
- Input embeddings
- **Positional encoding**: how order is added back in (sinusoidal, learned, RoPE)
- Feed-forward layers
- Residual connections and Layer Normalization
- The encoder block
- The decoder block and **masked (causal) self-attention**
- Cross-attention (encoder ↔ decoder)
- Paper to know about: *"Attention Is All You Need"* (2017)

### 5.3 Transformer Families
- Encoder-only: **BERT** (understanding, classification, embeddings)
- Decoder-only: **GPT, Claude, Llama** (generation; what most LLMs are)
- Encoder–Decoder: **T5, BART** (translation, summarization)

### 5.4 How LLMs Generate Text
- Next-token prediction, one token at a time
- Logits, then softmax, then a probability distribution
- Decoding strategies: greedy, beam search, sampling
- **Temperature, Top-k, Top-p**: what those API parameters actually do
- Context window and its limits
- KV cache (why long contexts cost more) ➕

---

## Phase 6 — How LLMs Are Built & Trained ➕
*You won't train one, but you should know how it's done.*

- **Pre-training**: next-token prediction on huge text corpora
- Scaling laws: why "bigger" worked (concept)
- **Instruction tuning / Supervised Fine-Tuning (SFT)**
- **Alignment**: RLHF, RLAIF, Constitutional AI, DPO
- **Reasoning models**: chain-of-thought, "thinking" / extended reasoning models
- Mixture of Experts (MoE), concept only
- Multimodal models (text + image + audio)
- Model sizes, parameters, and **quantization** (why a 7B model runs on a laptop)
- Open-weight vs. closed models (Llama, Mistral, Qwen vs. Claude, GPT, Gemini)
- Known limitations: **hallucination**, knowledge cutoff, bias

---

## Phase 7 — Working With LLMs as a Developer

### 7.1 Using LLM APIs
- Calling models via API (Anthropic, OpenAI, Gemini)
- Messages format: system / user / assistant roles
- Tokens, pricing, and rate limits
- Streaming responses
- Structured outputs (JSON mode, schemas)
- Prompt caching and cost optimization ➕

### 7.2 Prompt Engineering ➕
- Zero-shot, few-shot prompting
- System prompts and role setting
- Chain-of-thought prompting
- Output formatting and delimiters
- Prompt templates and versioning

### 7.3 Running Models Locally ➕
- Ollama, LM Studio
- Hugging Face model hub
- When to go local: privacy, cost, offline use

### 7.4 Hugging Face Ecosystem
- Model Hub, Datasets, Spaces
- `transformers` library and pipelines
- `sentence-transformers` for embeddings

---

## Phase 8 — Embeddings, Vector Databases & RAG

### 8.1 Embeddings for Search
- Sentence / document embeddings
- Similarity metrics: cosine similarity, dot product, Euclidean distance
- Semantic search vs. keyword search

### 8.2 Vector Databases
- What they are and why regular DB indexes don't work for vectors
- ANN indexing: HNSW, IVF (concept)
- Options: **pgvector** (familiar since you know SQL/Postgres), Pinecone, Weaviate, Qdrant, Milvus, Chroma, FAISS, Elasticsearch/OpenSearch vector search
- Metadata filtering

### 8.3 Retrieval-Augmented Generation (RAG)
- Why RAG: grounding answers in your data and reducing hallucinations
- The RAG pipeline: **Ingest → Chunk → Embed → Store → Retrieve → Augment → Generate**
- Document loading and parsing (PDFs, HTML, docs)
- Chunking strategies (fixed size, recursive, semantic, overlap)
- **Advanced RAG**
  - Hybrid search (BM25 + vector)
  - Re-ranking (cross-encoders)
  - Query rewriting / multi-query / HyDE
  - Parent-document and contextual retrieval
  - GraphRAG (knowledge graphs + RAG)
- RAG vs. fine-tuning vs. long context: when to use which

---

## Phase 9 — LLM Frameworks & Application Building

### 9.1 Python Frameworks
- **LangChain**: chains, prompt templates, retrievers, output parsers, LCEL
- **LlamaIndex**: data-centric framework focused on RAG
- **LangGraph**: stateful, graph-based workflows and agents
- Others worth knowing: Haystack, DSPy, CrewAI, AutoGen

### 9.2 Java Ecosystem ➕ *(you can build directly on your current skills)*
- **Spring AI**: LLM clients, vector stores, RAG, and tool calling in Spring Boot
- **LangChain4j**: LangChain for Java
- Wiring an LLM backend (Spring Boot) to an Angular frontend (streaming via SSE / WebSockets)

### 9.3 Tool Use / Function Calling
- How LLMs call external functions and APIs
- Defining tool schemas
- Connecting LLMs to databases, REST APIs, and Kafka events

---

## Phase 10 — AI Agents ➕

- What an agent is: LLM + tools + memory + a loop
- The ReAct pattern (Reason + Act)
- Planning and task decomposition
- Memory: short-term (conversation) vs. long-term (vector store)
- **Model Context Protocol (MCP)**: the standard for connecting LLMs to tools and data
- Multi-agent systems (orchestrator / worker, supervisor patterns)
- Human-in-the-loop approvals
- Agent frameworks: LangGraph, Claude Agent SDK, OpenAI Agents SDK, CrewAI
- When **not** to use agents (simple workflows are often better)

---

## Phase 11 — Fine-Tuning (Practical Level) ➕

- When to fine-tune vs. prompt vs. RAG
- Full fine-tuning vs. Parameter-Efficient Fine-Tuning (PEFT)
- **LoRA / QLoRA**: concept and why they're cheap
- Preparing a fine-tuning dataset
- Tools: Hugging Face `peft`, `trl`, Unsloth, provider fine-tuning APIs
- Fine-tuning embedding models for better retrieval

---

## Phase 12 — Evaluation, Safety & Security ➕
*What separates a demo from a production system.*

### 12.1 Evaluating LLM Applications
- Why traditional testing isn't enough (outputs vary)
- Building eval datasets ("golden sets")
- LLM-as-a-judge
- RAG metrics: faithfulness, answer relevance, context precision/recall
- Tools: RAGAS, DeepEval, promptfoo, LangSmith

### 12.2 Safety & Security
- **Prompt injection** (direct and indirect) and jailbreaks
- Data leakage and PII handling
- Guardrails: input/output validation and content filtering
- OWASP Top 10 for LLM Applications
- Responsible AI: bias, fairness, transparency

---

## Phase 13 — LLMOps: Production & Deployment ➕
*Your DevOps background is a strong advantage here.*

- Serving models: vLLM, TGI, Ollama, managed APIs (AWS Bedrock, Azure OpenAI, Vertex AI)
- Containerizing AI apps with **Docker** and deploying on **Kubernetes** (GPU nodes)
- **CI/CD for AI** with Jenkins: prompt versioning, automated evals in the pipeline
- **Observability**: tracing LLM calls, token usage, latency, cost
  - LangSmith, Langfuse, Arize Phoenix, **Datadog LLM Observability**
- Caching (semantic cache), rate limiting, fallbacks, retries
- Cost management and model routing (cheap model vs. powerful model)
- Event-driven AI pipelines with **Kafka** (async document ingestion, streaming inference)
- Classic MLOps awareness: MLflow, model registry, data/model drift

---

## Phase 14 — Capstone Projects 🛠️
*Build these in order, from simple to advanced.*

1. **Classic ML:** predict house prices or customer churn with scikit-learn
2. **Deep Learning:** image classifier with a pre-trained CNN (transfer learning)
3. **LLM Basics:** CLI chatbot using an LLM API with streaming
4. **RAG App:** "Chat with your documents" (PDFs → pgvector → LLM)
5. **Java AI App:** Spring Boot + Spring AI + Angular RAG app
6. **Agent:** an agent with tools (SQL query tool, REST API tool) built with LangGraph
7. **MCP Server:** expose your own service as an MCP server
8. **Production-grade:** containerized RAG/agent app on Kubernetes with CI/CD, evals, and observability

---

## Learning Path Summary

```
Python & Math Intuition
        ↓
Core ML Concepts → Classical ML Algorithms
        ↓
Deep Learning (ANN → CNN → RNN → Generative)
        ↓
NLP Foundations (Tokens, Embeddings)
        ↓
Transformers & Attention
        ↓
How LLMs are Trained
        ↓
Using LLMs (APIs, Prompting, Hugging Face)
        ↓
Embeddings → Vector DBs → RAG
        ↓
Frameworks (LangChain, LangGraph, Spring AI)
        ↓
Agents & MCP → Fine-Tuning
        ↓
Evals, Safety, LLMOps
        ↓
Capstone Projects
```

---

## Summary of Additions to Your Original Plan

| Added Topic | Why It Matters |
|---|---|
| Python + NumPy/Pandas | The AI ecosystem runs on Python |
| Core ML concepts & evaluation metrics | The vocabulary needed for everything else |
| Ensemble methods (XGBoost, Random Forest) | Most-used ML methods in industry |
| Reinforcement learning (concepts) | Needed to understand RLHF |
| NLP foundations (tokenization, embeddings) | The bridge from RNNs to transformers |
| Diffusion models | How image generation works |
| How LLMs are trained & aligned | Explains model behavior and limitations |
| Prompt engineering | The skill you'll use daily |
| Spring AI / LangChain4j | Uses your existing Java skills |
| Agents & MCP | Where LLM applications are heading |
| Fine-tuning (LoRA) | Knowing when and how to customize models |
| Evals, safety, prompt injection | Required for production |
| LLMOps | Builds on your DevOps / Datadog / Kafka experience |
