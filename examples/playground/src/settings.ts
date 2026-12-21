/** The playground's settings, the fields that edit them, and their URL form. */
import { reactive, ref } from "vue";
import type { SlideDeckMessages } from "@guided-ui/slides-vue";

export const examples = [
  {
    id: "gallery",
    title: "Gallery",
    about: "Slides showing pictures. Use the buttons, arrow keys or a swipe.",
  },
  {
    id: "cards",
    title: "Cards",
    about: "Slides showing written content instead of pictures.",
  },
  {
    id: "flow",
    title: "Flow",
    about:
      "Flow guiding a sign-up, with the screens and progress list drawn by the page.",
  },
  {
    id: "together",
    title: "Flow with Slides",
    about: "The same sign-up, with Slides showing each of Flow's steps.",
  },
  {
    id: "stress",
    title: "Stress",
    about:
      "A long branching journey with late content, a deck inside a slide and a second deck.",
  },
] as const;

export type ExampleId = (typeof examples)[number]["id"];

/** Where each package uses the default, the default here is the same. */
export const defaults = {
  transition: "fade",
  duration: 300,
  easing: "ease",
  gap: 0.75,
  count: 4,
  loop: false,
  canNext: true,
  canPrevious: true,
  swipe: true,
  controls: true,
  previousLabel: "Previous slide",
  nextLabel: "Next slide",
  validate: true,
  daysStep: "volunteering",
  saveDelay: 0,
  checkDelay: 0,
  checkResult: "works",
  saveResult: "works",
  timeLimit: 0,
  stressSteps: 60,
  contentDelay: 500,
  language: "en",
  draft: false,
  revision: "1",
  rtl: false,
  width: "full",
};

export type Settings = typeof defaults;
type KeysOf<T> = {
  [K in keyof Settings]: Settings[K] extends T ? K : never;
}[keyof Settings];

interface FieldBase {
  readonly label: string;
  readonly hint?: string;
  readonly examples: readonly ExampleId[];
}
export type Field = FieldBase &
  (
    | { readonly kind: "toggle"; readonly key: KeysOf<boolean> }
    | { readonly kind: "text"; readonly key: KeysOf<string> }
    | {
        readonly kind: "range";
        readonly key: KeysOf<number>;
        readonly min: number;
        readonly max: number;
        readonly step: number;
        readonly unit: string;
      }
    | {
        readonly kind: "choice";
        readonly key: KeysOf<string>;
        readonly options: readonly {
          readonly value: string;
          readonly label: string;
        }[];
      }
  );

const all: readonly ExampleId[] = [
  "gallery",
  "cards",
  "flow",
  "together",
  "stress",
];
const slides: readonly ExampleId[] = ["gallery", "cards"];
const decks: readonly ExampleId[] = ["gallery", "cards", "together", "stress"];
const flows: readonly ExampleId[] = ["flow", "together"];
const journeys: readonly ExampleId[] = ["flow", "together", "stress"];

export const groups: readonly {
  readonly title: string;
  readonly fields: readonly Field[];
}[] = [
  {
    title: "Transition",
    fields: [
      {
        kind: "choice",
        key: "transition",
        label: "Transition",
        hint: "Zoom is this page's own CSS, to show a custom transition.",
        examples: decks,
        options: [
          { value: "fade", label: "Fade" },
          { value: "slide", label: "Slide" },
          { value: "none", label: "None" },
          { value: "zoom", label: "Zoom (custom)" },
        ],
      },
      {
        kind: "range",
        key: "duration",
        label: "Duration",
        examples: decks,
        min: 100,
        max: 2000,
        step: 100,
        unit: "ms",
      },
      {
        kind: "choice",
        key: "easing",
        label: "Easing",
        examples: decks,
        options: [
          { value: "ease", label: "Ease" },
          { value: "linear", label: "Linear" },
          { value: "ease-in-out", label: "Ease in and out" },
          { value: "cubic-bezier(0.34, 1.56, 0.64, 1)", label: "Overshoot" },
        ],
      },
    ],
  },
  {
    title: "Moving",
    fields: [
      {
        kind: "range",
        key: "count",
        label: "Number of slides",
        hint: "With 0, the empty slot shows.",
        examples: slides,
        min: 0,
        max: 6,
        step: 1,
        unit: "",
      },
      {
        kind: "toggle",
        key: "loop",
        label: "Loop from last to first",
        examples: slides,
      },
      {
        kind: "toggle",
        key: "canNext",
        label: "Allow next",
        examples: slides,
      },
      {
        kind: "toggle",
        key: "canPrevious",
        label: "Allow previous",
        examples: slides,
      },
      {
        kind: "toggle",
        key: "swipe",
        label: "Allow swipes",
        examples: decks,
      },
    ],
  },
  {
    title: "Controls",
    fields: [
      {
        kind: "toggle",
        key: "controls",
        label: "Show the controls",
        hint: "Arrow keys and swipes work without them.",
        examples: slides,
      },
      {
        kind: "text",
        key: "previousLabel",
        label: "Previous button",
        examples: decks,
      },
      {
        kind: "text",
        key: "nextLabel",
        label: "Next button",
        examples: decks,
      },
      {
        kind: "range",
        key: "gap",
        label: "Gap",
        examples: decks,
        min: 0,
        max: 3,
        step: 0.25,
        unit: "rem",
      },
    ],
  },
  {
    title: "Steps",
    fields: [
      {
        kind: "toggle",
        key: "validate",
        label: "Check answers before moving on",
        examples: flows,
      },
      {
        kind: "choice",
        key: "daysStep",
        label: "Ask for volunteering days",
        hint: "Changes which steps apply, even partway through.",
        examples: flows,
        options: [
          { value: "volunteering", label: "Only when volunteering" },
          { value: "always", label: "Always" },
          { value: "never", label: "Never" },
        ],
      },
    ],
  },
  {
    title: "Stress",
    fields: [
      {
        kind: "range",
        key: "stressSteps",
        label: "Number of steps",
        hint: "Restarts the journey.",
        examples: ["stress"],
        min: 10,
        max: 500,
        step: 10,
        unit: "",
      },
      {
        kind: "range",
        key: "contentDelay",
        label: "Content arrives after",
        examples: ["stress"],
        min: 0,
        max: 3000,
        step: 250,
        unit: "ms",
      },
    ],
  },
  {
    title: "Checking and saving",
    fields: [
      {
        kind: "range",
        key: "checkDelay",
        label: "Time to check",
        examples: journeys,
        min: 0,
        max: 3000,
        step: 250,
        unit: "ms",
      },
      {
        kind: "choice",
        key: "checkResult",
        label: "Checking",
        examples: journeys,
        options: [
          { value: "works", label: "Accepts" },
          { value: "refuses", label: "Refuses" },
          { value: "fails", label: "Fails" },
          { value: "hangs", label: "Never finishes" },
        ],
      },
      {
        kind: "range",
        key: "saveDelay",
        label: "Time to save",
        examples: journeys,
        min: 0,
        max: 3000,
        step: 250,
        unit: "ms",
      },
      {
        kind: "choice",
        key: "saveResult",
        label: "Saving",
        examples: journeys,
        options: [
          { value: "works", label: "Works" },
          { value: "fails", label: "Fails" },
          { value: "hangs", label: "Never finishes" },
        ],
      },
      {
        kind: "range",
        key: "timeLimit",
        label: "Give up after",
        hint: "With 0, only the Stop button gives up.",
        examples: journeys,
        min: 0,
        max: 5000,
        step: 250,
        unit: "ms",
      },
      {
        kind: "toggle",
        key: "draft",
        label: "Keep a draft in this browser",
        hint: "Reload the page, or switch between the two Flow examples, to resume.",
        examples: flows,
      },
      {
        kind: "choice",
        key: "revision",
        label: "Version of the questions",
        hint: "Restarts the sign-up. A draft from the other version is refused.",
        examples: flows,
        options: [
          { value: "1", label: "First" },
          { value: "2", label: "Second" },
        ],
      },
    ],
  },
  {
    title: "Page",
    fields: [
      {
        kind: "choice",
        key: "language",
        label: "Slides' own words",
        hint: "The position, and what a screen reader hears.",
        examples: decks,
        options: [
          { value: "en", label: "English" },
          { value: "fr", label: "French" },
          { value: "ar", label: "Arabic" },
        ],
      },
      {
        kind: "toggle",
        key: "rtl",
        label: "Right to left",
        examples: all,
      },
      {
        kind: "choice",
        key: "width",
        label: "Width",
        examples: all,
        options: [
          { value: "full", label: "Full" },
          { value: "phone", label: "Phone" },
          { value: "window", label: "Whole window" },
        ],
      },
    ],
  },
];

/** Reads a field's value from the address, or undefined when it is not valid. */
function parse(
  field: Field,
  text: string,
): string | number | boolean | undefined {
  switch (field.kind) {
    case "toggle":
      return text === "true" ? true : text === "false" ? false : undefined;
    case "text":
      return text;
    case "choice":
      return field.options.some((option) => option.value === text)
        ? text
        : undefined;
    case "range": {
      const value = text.trim() === "" ? NaN : Number(text);
      const steps = (value - field.min) / field.step;
      return value >= field.min && value <= field.max && Number.isInteger(steps)
        ? value
        : undefined;
    }
  }
}

function read(search: string): { example: ExampleId; settings: Settings } {
  const params = new URLSearchParams(search);
  const changes: Record<string, string | number | boolean> = {};
  for (const field of groups.flatMap((group) => group.fields)) {
    const text = params.get(field.key);
    const value = text === null ? undefined : parse(field, text);
    if (value !== undefined) changes[field.key] = value;
  }
  return {
    example:
      examples.find(({ id }) => id === params.get("example"))?.id ?? "gallery",
    settings: { ...defaults, ...changes },
  };
}

const start = read(location.search);
export const example = ref<ExampleId>(start.example);
export const settings = reactive<Settings>(start.settings);

/** The address for the present setup; settings at their default are left out. */
export function address(): string {
  const params = new URLSearchParams({ example: example.value });
  for (const key of Object.keys(defaults) as (keyof Settings)[])
    if (settings[key] !== defaults[key]) params.set(key, String(settings[key]));
  return `?${params.toString()}`;
}

export function reset(): void {
  Object.assign(settings, defaults);
}

/**
 * The button labels changed in the settings, as messages. A blank or default
 * label is left out, so the deck keeps its own word for it.
 */
export function controlLabels(): Partial<
  Pick<SlideDeckMessages, "previous" | "next">
> {
  const previous = settings.previousLabel.trim();
  const next = settings.nextLabel.trim();
  return {
    ...(previous && previous !== defaults.previousLabel ? { previous } : {}),
    ...(next && next !== defaults.nextLabel ? { next } : {}),
  };
}

/** The stylesheet's custom properties, set on the deck itself. */
export function deckStyle(): Record<string, string> {
  return {
    "--slides-duration": `${String(settings.duration)}ms`,
    "--slides-easing": settings.easing,
    "--slides-gap": `${String(settings.gap)}rem`,
  };
}
