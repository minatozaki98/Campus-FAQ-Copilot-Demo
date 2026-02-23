# Campus FAQ Copilot Demo (JavaScript)

## 1) Project Plan

### Goal
Build a small demo app that answers campus/student FAQs using LangChain, orchestrates flow with LangGraph, and tracks all runs in LangSmith.

### Scope (Small Demo)
- Single demo interface (CLI first, optional HTTP endpoint).
- Knowledge source from local `faq.json` file.
- Basic workflow graph: route -> retrieve -> answer -> fallback.
- LangSmith tracing enabled for all requests.

### Out of Scope
- Full LMS integration.
- Multi-user authentication.
- Complex vector database setup (for MVP).

### Timeline (Suggested: 2-3 days)
1. Day 1: Project setup, dependencies, and `.env` configuration.
2. Day 2: Implement LangGraph flow + FAQ retrieval + answer generation.
3. Day 3: Add test prompts, LangSmith checks, and polish README/demo steps.

## 2) Features

### Core Features
- `FAQ Retrieval`: Find best matching answer from local FAQ dataset.
- `AI Response`: Generate clean final answer with context.
- `Fallback Handling`: If confidence is low, ask clarifying question.
- `Workflow Orchestration`: Use LangGraph nodes for each step.
- `Tracing & Debugging`: Capture runs, latency, and failures in LangSmith.

### Nice-to-Have Features
- Simple Express API (`POST /ask`).
- Confidence score in response.
- `Top-3 related FAQs` suggestion.

## 3) Setup & Instructions

### Prerequisites
- Node.js 20+
- npm
- OpenAI API key (or another supported model provider)
- LangSmith API key

### Initialize Project
```bash
npm init -y
npm install langchain @langchain/core @langchain/openai @langchain/langgraph dotenv
```

### Project Structure (Suggested)
```text
.
|-- src/
|   |-- index.js
|   |-- graph.js
|   |-- faq.json
|   `-- prompts.js
|-- .env
`-- DEMO_PROJECT_PLAN.md
```

### Environment Variables (`.env`)
```env
OPENAI_API_KEY=your_openai_key
LANGSMITH_TRACING=true
LANGSMITH_API_KEY=your_langsmith_key
LANGSMITH_PROJECT=campus-faq-demo
```

### Minimal Implementation Steps
1. Create `src/faq.json` with 30-50 Q&A entries.
2. In `src/graph.js`, define LangGraph nodes:
   - `routeQuestion`
   - `retrieveFAQ`
   - `generateAnswer`
   - `fallbackClarify`
3. In `src/index.js`, load user question, run graph, print output.
4. Verify traces appear in LangSmith project dashboard.
5. Run 15-20 sample prompts and improve routing/fallback behavior.

### Run the Demo
```bash
node src/index.js
```

### Sample Prompt Ideas
- "How do I apply for a leave of absence?"
- "Where can I see exam schedules?"
- "What is the minimum attendance requirement?"
- "How do I reset my student portal password?"

## 4) What Else Is Needed
- A small, clean FAQ dataset (`faq.json`).
- 15-20 test questions for evaluation.
- A short demo script (5 mins) showing:
  1. normal answer
  2. fallback question
  3. LangSmith trace view

## 5) Success Criteria
- Answers return in under 5 seconds for common questions.
- At least 80% of test prompts get useful answers.
- Every run appears in LangSmith with clear graph step traces.
