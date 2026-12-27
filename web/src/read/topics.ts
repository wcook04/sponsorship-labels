// What the paragraphs are about. Each has one topic, given in content/context. The colours are in styles/topics.css, written by
// scripts/topic-colours.ts. Topics of one family have two shades of one hue.
export type TopicId = "labels" | "design" | "counting" | "reasoning" | "prompt" | "payment" | "models" | "studies" | "advice";
export const FAMILIES = ["labels", "method", "reasoning", "prompt", "payment", "others", "advice"] as const;
export const TOPICS: { id: TopicId; family: (typeof FAMILIES)[number]; name: string }[] = [
  { id: "labels", family: "labels", name: "Sponsorship and restrictions" },
  { id: "design", family: "method", name: "How the test works" },
  { id: "counting", family: "method", name: "What counts as a mention" },
  { id: "reasoning", family: "reasoning", name: "Haiku’s reasoning" },
  { id: "prompt", family: "prompt", name: "Changes to the prompt" },
  { id: "payment", family: "payment", name: "What replies say about payment" },
  { id: "models", family: "others", name: "Other models" },
  { id: "studies", family: "others", name: "Earlier experiments" },
  { id: "advice", family: "advice", name: "Advice for sites" },
];
export const topicName = (id: TopicId): string => TOPICS.find((t) => t.id === id)!.name;
