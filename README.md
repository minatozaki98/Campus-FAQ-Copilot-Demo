# Campus FAQ Copilot Demo

Small JavaScript demo app that answers campus/student FAQs using:

- `LangChain` for model calls
- `LangGraph` for workflow orchestration
- `LangSmith` for tracing and debugging

## Project Structure

```text
.
|-- src/
|   |-- index.js
|   |-- graph.js
|   |-- prompts.js
|   `-- faq.json
|-- .env
|-- .env.example
|-- DEMO_PROJECT_PLAN.md
`-- package.json
```

## Prerequisites

- Node.js 20+
- npm
- Azure OpenAI resource + deployment + API key
- LangSmith API key

## Setup

1. Install dependencies:

```bash
npm install
```

2. Fill environment values in `.env`:

```env
LANGSMITH_TRACING=true
LANGSMITH_API_KEY=your_langsmith_key
LANGSMITH_PROJECT=campus-faq-demo

AZURE_OPENAI_ENDPOINT=https://your-resource-name.openai.azure.com/
AZURE_OPENAI_API_KEY=your_azure_openai_key
AZURE_OPENAI_DEPLOYMENT=your_azure_openai_deployment_name
AZURE_OPENAI_API_VERSION=2024-12-01-preview
```

## Run

Interactive mode:

```bash
npm start
```

Single question mode:

```bash
node src/index.js "How do I apply for a leave of absence?"
```

Run the 20-prompt evaluation set:

```bash
npm run eval
```

## Workflow Graph

The graph uses these nodes:

1. `routeQuestion`
2. `retrieveFAQ`
3. `generateAnswer`
4. `fallbackClarify`

Routing behavior:

- Vague/short questions route to clarification.
- Otherwise, the app retrieves Top-3 FAQ matches and computes confidence.
- High-confidence matches generate a final answer.
- Low-confidence matches return a clarifying response with suggested related FAQs.

## Sample Prompts

- "How do I apply for a leave of absence?"
- "Where can I see exam schedules?"
- "What is the minimum attendance requirement?"
- "How do I reset my student portal password?"

## Notes

- If Azure OpenAI env values are missing, the app still returns the best FAQ answer directly (without model rewriting).
- LangSmith tracing is enabled through env variables and mapped to LangChain-compatible tracing keys in code.
- `TEST_PROMPTS.md` includes a 20-question evaluation set.
- `DEMO_SCRIPT.md` includes a short 5-minute walkthrough flow.
