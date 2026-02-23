import "dotenv/config";
import { readFileSync } from "node:fs";
import process from "node:process";
import { buildCampusFaqGraph } from "./graph.js";
import { CLARIFY_PROMPT } from "./prompts.js";

function mapLangSmithEnv() {
  const apiKey = String(process.env.LANGSMITH_API_KEY ?? "").trim().toLowerCase();
  const hasRealLangSmithKey =
    apiKey &&
    !["your_langsmith_key", "your_key_here", "changeme", "replace_me"].includes(
      apiKey
    );

  if (!hasRealLangSmithKey) {
    process.env.LANGSMITH_TRACING = "false";
    process.env.LANGCHAIN_TRACING_V2 = "false";
    return;
  }

  if (process.env.LANGSMITH_TRACING && !process.env.LANGCHAIN_TRACING_V2) {
    process.env.LANGCHAIN_TRACING_V2 = process.env.LANGSMITH_TRACING;
  }

  if (process.env.LANGSMITH_API_KEY && !process.env.LANGCHAIN_API_KEY) {
    process.env.LANGCHAIN_API_KEY = process.env.LANGSMITH_API_KEY;
  }

  if (process.env.LANGSMITH_PROJECT && !process.env.LANGCHAIN_PROJECT) {
    process.env.LANGCHAIN_PROJECT = process.env.LANGSMITH_PROJECT;
  }
}

function parsePrompts(markdownText) {
  return markdownText
    .split(/\r?\n/)
    .map((line) => line.match(/^\d+\.\s+(.*)$/))
    .filter(Boolean)
    .map((match) => match[1].trim());
}

function round(value, digits = 2) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function percentile(values, ratio) {
  if (values.length === 0) {
    return 0;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.ceil(ratio * sorted.length) - 1);
  return sorted[index];
}

async function main() {
  mapLangSmithEnv();

  const promptsPath = new URL("../TEST_PROMPTS.md", import.meta.url);
  const prompts = parsePrompts(readFileSync(promptsPath, "utf8"));

  if (prompts.length === 0) {
    console.error("No prompts found in TEST_PROMPTS.md");
    process.exitCode = 1;
    return;
  }

  const graph = buildCampusFaqGraph();
  const rows = [];

  for (let index = 0; index < prompts.length; index += 1) {
    const question = prompts[index];
    const start = performance.now();
    const result = await graph.invoke({ question });
    const durationMs = performance.now() - start;
    const confidence = Number(result.confidence ?? 0);
    const answer = String(result.answer ?? "");
    const fallback = answer.startsWith(CLARIFY_PROMPT);

    rows.push({
      question,
      durationMs,
      confidence,
      fallback,
    });

    const icon = fallback ? "FALLBACK" : "ANSWER";
    console.log(
      `${String(index + 1).padStart(2, "0")}. [${icon}] ${round(
        durationMs
      )}ms | conf ${Math.round(confidence * 100)}% | ${question}`
    );
  }

  const durations = rows.map((row) => row.durationMs);
  const confidences = rows.map((row) => row.confidence);
  const fallbackCount = rows.filter((row) => row.fallback).length;
  const answerCount = rows.length - fallbackCount;
  const usefulRate = (answerCount / rows.length) * 100;

  console.log("\nSummary");
  console.log(`- Prompts: ${rows.length}`);
  console.log(`- Direct answers: ${answerCount}`);
  console.log(`- Fallbacks: ${fallbackCount}`);
  console.log(`- Useful answer rate: ${round(usefulRate)}%`);
  console.log(`- Avg confidence: ${round((confidences.reduce((a, b) => a + b, 0) / confidences.length) * 100)}%`);
  console.log(`- Avg latency: ${round(durations.reduce((a, b) => a + b, 0) / durations.length)}ms`);
  console.log(`- P95 latency: ${round(percentile(durations, 0.95))}ms`);
}

main().catch((error) => {
  console.error("Evaluation failed:", error?.message ?? error);
  process.exitCode = 1;
});
