import { readFileSync } from "node:fs";
import { AzureChatOpenAI } from "@langchain/openai";
import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import {
  ANSWER_SYSTEM_PROMPT,
  CLARIFY_PROMPT,
  buildAnswerUserPrompt,
} from "./prompts.js";

const FAQ_PATH = new URL("./faq.json", import.meta.url);
const FAQ_DATA = JSON.parse(readFileSync(FAQ_PATH, "utf8"));

const CONFIDENCE_THRESHOLD = 0.28;
const LOW_CONFIDENCE_ACCEPT_THRESHOLD = 0.24;
const LOW_CONFIDENCE_MIN_MARGIN = 0.1;
const MIN_WORDS_FOR_DIRECT_ROUTE = 3;

const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "at",
  "be",
  "by",
  "for",
  "from",
  "how",
  "i",
  "in",
  "is",
  "it",
  "of",
  "on",
  "or",
  "the",
  "to",
  "what",
  "when",
  "where",
  "who",
  "why",
  "with",
  "my",
  "me",
]);

const FaqState = Annotation.Root({
  question: Annotation({
    reducer: (_, update) => update,
    default: () => "",
  }),
  route: Annotation({
    reducer: (_, update) => update,
    default: () => "retrieve",
  }),
  topMatches: Annotation({
    reducer: (_, update) => update,
    default: () => [],
  }),
  confidence: Annotation({
    reducer: (_, update) => update,
    default: () => 0,
  }),
  answer: Annotation({
    reducer: (_, update) => update,
    default: () => "",
  }),
});

function hasRealEnvValue(name) {
  const value = String(process.env[name] ?? "").trim().toLowerCase();
  if (!value) {
    return false;
  }

  return ![
    "https://your-resource-name.openai.azure.com/",
    "https://your-resource-name.openai.azure.com",
    "your_azure_openai_key",
    "your_azure_openai_endpoint",
    "your_azure_openai_deployment_name",
    "your_azure_openai_api_version",
    "your_openai_key",
    "your_key_here",
    "changeme",
    "replace_me",
  ].includes(value);
}

function hasAzureConfig() {
  return (
    hasRealEnvValue("AZURE_OPENAI_ENDPOINT") &&
    hasRealEnvValue("AZURE_OPENAI_API_KEY") &&
    (hasRealEnvValue("AZURE_OPENAI_DEPLOYMENT") ||
      hasRealEnvValue("AZURE_OPENAI_API_DEPLOYMENT_NAME")) &&
    hasRealEnvValue("AZURE_OPENAI_API_VERSION")
  );
}

const model = hasAzureConfig()
  ? new AzureChatOpenAI({
      azureOpenAIEndpoint: process.env.AZURE_OPENAI_ENDPOINT,
      azureOpenAIApiKey: process.env.AZURE_OPENAI_API_KEY,
      azureOpenAIApiDeploymentName:
        process.env.AZURE_OPENAI_DEPLOYMENT ??
        process.env.AZURE_OPENAI_API_DEPLOYMENT_NAME,
      azureOpenAIApiVersion: process.env.AZURE_OPENAI_API_VERSION,
      temperature: 0.2,
    })
  : null;

function normalize(text) {
  return String(text ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function canonicalizeToken(token) {
  if (token.length > 4 && token.endsWith("ies")) {
    return `${token.slice(0, -3)}y`;
  }
  if (
    token.length > 3 &&
    token.endsWith("s") &&
    !token.endsWith("ss") &&
    !token.endsWith("us")
  ) {
    return token.slice(0, -1);
  }
  if (token.length > 5 && token.endsWith("ing")) {
    return token.slice(0, -3);
  }
  return token;
}

function tokenize(text) {
  return normalize(text)
    .split(" ")
    .map((token) => canonicalizeToken(token))
    .filter((token) => token && !STOP_WORDS.has(token));
}

function jaccardSimilarity(tokensA, tokensB) {
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  const intersectionSize = [...setA].filter((token) => setB.has(token)).length;
  const unionSize = new Set([...setA, ...setB]).size;
  if (unionSize === 0) {
    return 0;
  }
  return intersectionSize / unionSize;
}

function scoreFaq(question, faq) {
  const questionText = normalize(question);
  const faqQuestionText = normalize(faq.question);
  const tokensQuestion = tokenize(questionText);
  const tokensFaq = tokenize(
    `${faqQuestionText} ${Array.isArray(faq.keywords) ? faq.keywords.join(" ") : ""}`
  );
  const questionTokenSet = new Set(tokensQuestion);
  const keywords = faq.keywords ?? [];

  const overlapScore = jaccardSimilarity(tokensQuestion, tokensFaq);
  const keywordHits = keywords.filter((keyword) => {
    const keywordTokens = tokenize(keyword);
    if (keywordTokens.length === 0) {
      return false;
    }
    return keywordTokens.every((token) => questionTokenSet.has(token));
  }).length;
  const exactPhraseHits = keywords.filter((keyword) =>
    questionText.includes(normalize(keyword))
  ).length;
  const keywordScore = keywords.length > 0 ? keywordHits / keywords.length : 0;
  const containsFaqQuestion = questionText.includes(faqQuestionText) ? 0.15 : 0;
  const exactPhraseBoost = Math.min(0.12, exactPhraseHits * 0.06);

  const score =
    0.6 * overlapScore +
    0.4 * keywordScore +
    containsFaqQuestion +
    exactPhraseBoost;
  return Math.min(1, Number(score.toFixed(4)));
}

function retrieveTopMatches(question, limit = 3) {
  return FAQ_DATA.map((faq) => ({
    ...faq,
    score: scoreFaq(question, faq),
  }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((faq) => ({
      id: faq.id,
      category: faq.category,
      question: faq.question,
      answer: faq.answer,
      score: faq.score,
    }));
}

function extractText(content) {
  if (typeof content === "string") {
    return content.trim();
  }

  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") {
          return part;
        }
        if (part && typeof part === "object" && "text" in part) {
          return String(part.text ?? "");
        }
        return "";
      })
      .join("\n")
      .trim();
  }

  return "";
}

function formatRelatedQuestions(matches) {
  const related = (matches ?? []).slice(1, 3);
  if (related.length === 0) {
    return "";
  }
  const bullets = related.map((item) => `- ${item.question}`).join("\n");
  return `\n\nRelated FAQs:\n${bullets}`;
}

async function routeQuestion(state) {
  const question = String(state.question ?? "").trim();
  const wordCount = question.split(/\s+/).filter(Boolean).length;

  if (!question || wordCount < MIN_WORDS_FOR_DIRECT_ROUTE) {
    return {
      question,
      route: "fallback",
      confidence: 0,
    };
  }

  return {
    question,
    route: "retrieve",
  };
}

async function retrieveFAQ(state) {
  const topMatches = retrieveTopMatches(state.question, 3);
  const confidence = topMatches[0]?.score ?? 0;

  return {
    topMatches,
    confidence,
  };
}

async function generateAnswer(state) {
  const topMatches = state.topMatches ?? [];
  const bestMatch = topMatches[0];

  if (!bestMatch) {
    return {
      answer: CLARIFY_PROMPT,
    };
  }

  const related = formatRelatedQuestions(topMatches);

  if (!model) {
    return {
      answer: `${bestMatch.answer}${related}`,
    };
  }

  try {
    const response = await model.invoke([
      ["system", ANSWER_SYSTEM_PROMPT],
      ["human", buildAnswerUserPrompt({ question: state.question, topMatches })],
    ]);
    const modelAnswer = extractText(response.content);
    return {
      answer: `${modelAnswer || bestMatch.answer}${related}`,
    };
  } catch (_error) {
    return {
      answer: `${bestMatch.answer}${related}`,
    };
  }
}

async function fallbackClarify(state) {
  const topMatches = state.topMatches ?? [];
  if (topMatches.length === 0) {
    return {
      answer: CLARIFY_PROMPT,
    };
  }

  const suggestions = topMatches.map((item) => `- ${item.question}`).join("\n");
  return {
    answer: `${CLARIFY_PROMPT}\n\nYou might be looking for:\n${suggestions}`,
  };
}

function routeAfterRouteNode(state) {
  return state.route === "fallback" ? "fallbackClarify" : "retrieveFAQ";
}

function routeAfterRetrieveNode(state) {
  const confidence = Number(state.confidence ?? 0);
  const topScore = Number(state.topMatches?.[0]?.score ?? 0);
  const secondScore = Number(state.topMatches?.[1]?.score ?? 0);
  const margin = topScore - secondScore;

  const shouldAnswer =
    confidence >= CONFIDENCE_THRESHOLD ||
    (confidence >= LOW_CONFIDENCE_ACCEPT_THRESHOLD &&
      margin >= LOW_CONFIDENCE_MIN_MARGIN);

  return shouldAnswer ? "generateAnswer" : "fallbackClarify";
}

export function buildCampusFaqGraph() {
  return new StateGraph(FaqState)
    .addNode("routeQuestion", routeQuestion)
    .addNode("retrieveFAQ", retrieveFAQ)
    .addNode("generateAnswer", generateAnswer)
    .addNode("fallbackClarify", fallbackClarify)
    .addEdge(START, "routeQuestion")
    .addConditionalEdges("routeQuestion", routeAfterRouteNode, [
      "retrieveFAQ",
      "fallbackClarify",
    ])
    .addConditionalEdges("retrieveFAQ", routeAfterRetrieveNode, [
      "generateAnswer",
      "fallbackClarify",
    ])
    .addEdge("generateAnswer", END)
    .addEdge("fallbackClarify", END)
    .compile();
}
