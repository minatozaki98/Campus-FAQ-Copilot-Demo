export const ANSWER_SYSTEM_PROMPT = `
You are a campus FAQ assistant.
Use only the provided FAQ context to answer.
If details are missing, answer with what is known and keep it practical.
Do not invent policies, contacts, dates, or fees.
Keep responses concise and student-friendly.
`;

export const CLARIFY_PROMPT =
  "I need a little more detail to answer accurately. Please include the exact process, office, or policy you are asking about.";

export function buildAnswerUserPrompt({ question, topMatches }) {
  const context = topMatches
    .map(
      (item, index) =>
        `${index + 1}. [${item.category}] Q: ${item.question}\nA: ${item.answer}`
    )
    .join("\n\n");

  return `Student question:\n${question}\n\nFAQ context:\n${context}\n\nWrite one clear answer for the student.`;
}
