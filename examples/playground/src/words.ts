/** The words Slides uses itself, in the language chosen in the settings. */
import type { SlideDeckMessages } from "@guided-ui/slides-vue";

interface Words {
  readonly carousel: string;
  readonly slide: string;
  readonly of: string;
  readonly announced: string;
}
const languages: Record<string, Words> = {
  fr: {
    carousel: "carrousel",
    slide: "diapositive",
    of: "sur",
    announced: "Diapositive",
  },
  ar: {
    carousel: "عرض شرائح",
    slide: "شريحة",
    of: "من",
    announced: "الشريحة",
  },
};

/** English is Slides' own default, so it needs no messages. */
export function messages(language: string): Partial<SlideDeckMessages> {
  const words = languages[language];
  if (!words) return {};
  const position = (at: number, count: number) =>
    `${String(at)} ${words.of} ${String(count)}`;
  return {
    carousel: words.carousel,
    slide: words.slide,
    position,
    announcement: (slide, at, count) =>
      `${words.announced} ${position(at, count)}: ${slide.label}`,
  };
}

/** The code for the messages: the language's words, then any button labels. */
export function messagesCode(
  language: string,
  labels: Partial<Pick<SlideDeckMessages, "previous" | "next">> = {},
): string {
  const words = languages[language];
  const lines = words
    ? [
        `  carousel: "${words.carousel}",`,
        `  slide: "${words.slide}",`,
        `  position: (at, count) => \`\${at} ${words.of} \${count}\`,`,
        "  announcement: (slide, at, count) =>",
        `    \`${words.announced} \${at} ${words.of} \${count}: \${slide.label}\`,`,
      ]
    : [];
  if (labels.previous)
    lines.push(`  previous: ${JSON.stringify(labels.previous)},`);
  if (labels.next) lines.push(`  next: ${JSON.stringify(labels.next)},`);
  return lines.length ? `\nconst messages = {\n${lines.join("\n")}\n};` : "";
}
