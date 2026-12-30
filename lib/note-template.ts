import type { JSONContent } from "@tiptap/react"

export const sections = [
  "Concept", "Intuition", "When to use", "How it works", "Algorithm", "Dry run",
  "Python implementation", "Time complexity", "Space complexity", "Edge cases",
  "Common mistakes", "Related problems", "Personal observations",
]

export function noteTemplate(structured: boolean, language = "python"): JSONContent {
  return {
    type: "doc",
    content: structured ? sections.flatMap((section): JSONContent[] => [
      { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: section === "Python implementation" && language !== "python" ? `Implementation (${language})` : section }] },
      section === "Python implementation" ? { type: "codeBlock", attrs: { language } } : { type: "paragraph" },
    ]) : [{ type: "paragraph" }],
  }
}
