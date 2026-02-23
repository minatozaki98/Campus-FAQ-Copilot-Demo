# 5-Minute Demo Script

## 1) Normal Answer Path

Prompt:

`How do I reset my student portal password?`

Show:

- direct answer from FAQ
- confidence score
- top related FAQs

## 2) Fallback Clarification Path

Prompt:

`hello`

Show:

- clarification response from `fallbackClarify`
- confidence near `0%`

## 3) Trace Visibility (LangSmith)

Prompt:

`Where can I find the exam schedule?`

Show in LangSmith:

- graph execution steps (`routeQuestion` -> `retrieveFAQ` -> `generateAnswer` or fallback)
- latency and run details
- request/response payloads for debugging
