import "dotenv/config";
import readline from "node:readline/promises";
import process from "node:process";
import { buildCampusFaqGraph } from "./graph.js";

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

async function readQuestion() {
  const argQuestion = process.argv.slice(2).join(" ").trim();
  if (argQuestion) {
    return argQuestion;
  }

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  try {
    return (await rl.question("Ask a campus FAQ question: ")).trim();
  } finally {
    rl.close();
  }
}

async function main() {
  mapLangSmithEnv();

  const question = await readQuestion();
  if (!question) {
    console.error("No question provided.");
    process.exitCode = 1;
    return;
  }

  const graph = buildCampusFaqGraph();
  const result = await graph.invoke({ question });

  console.log("\nQuestion:");
  console.log(question);
  console.log("\nAnswer:");
  console.log(result.answer || "No answer generated.");

  if (typeof result.confidence === "number") {
    console.log(`\nConfidence: ${Math.round(result.confidence * 100)}%`);
  }

  if (Array.isArray(result.topMatches) && result.topMatches.length > 0) {
    console.log("\nTop-3 related FAQs:");
    result.topMatches.slice(0, 3).forEach((item) => {
      console.log(`- (${Math.round(item.score * 100)}%) ${item.question}`);
    });
  }
}

main().catch((error) => {
  console.error("Demo failed:", error?.message ?? error);
  process.exitCode = 1;
});
