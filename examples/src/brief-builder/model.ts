/** The project brief builder's questions, rules and summary. Fictional content. */
export const choices = {
  type: ["Website", "App", "Integration"],
  websitePages: [
    "Home",
    "About",
    "Services",
    "Work/portfolio",
    "Resources",
    "Contact",
    "Other",
  ],
  websiteFeatures: [
    "Contact form",
    "Search",
    "Booking",
    "Newsletter signup",
    "Online store",
    "Other",
  ],
  websiteContent: ["Ready to use", "Partly ready", "Starting from scratch"],
  appCapabilities: [
    "Create/edit records",
    "Search/filter",
    "Track status",
    "Assign tasks",
    "Notifications",
    "Reports/export",
    "Other",
  ],
  appPlatforms: ["Web browser", "Mobile", "Web and mobile"],
  integrationDirection: ["One way", "Both ways"],
  integrationFrequency: ["On demand", "Daily", "When something changes"],
} as const;
export const emptyAnswers = () => ({
  type: "",
  description: "",
  websitePurpose: "",
  websitePages: [] as string[],
  websitePagesOther: "",
  websiteFeatures: [] as string[],
  websiteFeaturesOther: "",
  websiteContent: "",
  appUsers: "",
  appTask: "",
  appCapabilities: [] as string[],
  appCapabilitiesOther: "",
  appPlatforms: "",
  appWorkflows: "",
  integrationSystems: "",
  integrationData: "",
  integrationDirection: "",
  integrationFrequency: "",
  audience: "",
  goals: "",
  constraints: "",
  timeline: "",
});
export type Answers = ReturnType<typeof emptyAnswers>;
export type AnswerKey = keyof Answers;
export type TextKey = {
  [K in AnswerKey]: Answers[K] extends string ? K : never;
}[AnswerKey];
export type MultiKey = Exclude<AnswerKey, TextKey>;
export type ChoiceKey = keyof typeof choices;
export const sections = ["Project", "Requirements", "Goals", "Review"] as const;
export const steps: readonly {
  readonly id: string;
  readonly title: string;
  readonly section: (typeof sections)[number];
  readonly branch?: string;
}[] = [
  { id: "project-type", title: "What are you planning?", section: "Project" },
  { id: "description", title: "What is your idea?", section: "Project" },
  {
    id: "website-purpose",
    title: "What should visitors accomplish?",
    section: "Requirements",
    branch: "Website",
  },
  {
    id: "website-requirements",
    title: "What does your website need?",
    section: "Requirements",
    branch: "Website",
  },
  {
    id: "app-purpose",
    title: "Who uses the app, and what do they do?",
    section: "Requirements",
    branch: "App",
  },
  {
    id: "app-requirements",
    title: "What should your app support?",
    section: "Requirements",
    branch: "App",
  },
  {
    id: "integration-purpose",
    title: "What needs to connect?",
    section: "Requirements",
    branch: "Integration",
  },
  {
    id: "integration-requirements",
    title: "How should information move?",
    section: "Requirements",
    branch: "Integration",
  },
  { id: "audience", title: "Who will this project serve?", section: "Goals" },
  { id: "goals", title: "What would success look like?", section: "Goals" },
  { id: "review", title: "Review your brief", section: "Review" },
];
export type Step = (typeof steps)[number];
/** Whether a step applies: branch steps apply only to the chosen project type. */
export function applies(step: Step, a: Answers) {
  return !step.branch || step.branch === a.type;
}
export function activeSteps(a: Answers) {
  return steps.filter((step) => applies(step, a));
}
export const stepFields: Record<string, AnswerKey[]> = {
  "project-type": ["type"],
  description: ["description"],
  "website-purpose": ["websitePurpose"],
  "website-requirements": [
    "websitePages",
    "websitePagesOther",
    "websiteFeatures",
    "websiteFeaturesOther",
    "websiteContent",
  ],
  "app-purpose": ["appUsers", "appTask"],
  "app-requirements": [
    "appCapabilities",
    "appCapabilitiesOther",
    "appPlatforms",
    "appWorkflows",
  ],
  "integration-purpose": ["integrationSystems", "integrationData"],
  "integration-requirements": ["integrationDirection", "integrationFrequency"],
  audience: ["audience"],
  goals: ["goals", "constraints", "timeline"],
  review: [],
};
const optional = new Set<AnswerKey>([
  "websiteFeatures",
  "appWorkflows",
  "constraints",
  "timeline",
]);
const otherGroups = {
  websitePagesOther: "websitePages",
  websiteFeaturesOther: "websiteFeatures",
  appCapabilitiesOther: "appCapabilities",
} as const;
export function isApplicableField(key: AnswerKey, a: Answers) {
  return (
    !(key in otherGroups) ||
    a[otherGroups[key as keyof typeof otherGroups]].includes("Other")
  );
}
export function validateStep(id: string, a: Answers): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const key of stepFields[id] ?? []) {
    if (!isApplicableField(key, a)) continue;
    const value = a[key];
    if (
      !optional.has(key) &&
      (Array.isArray(value) ? value.length === 0 : !value.trim())
    )
      errors[key] = Array.isArray(value)
        ? "Choose at least one option."
        : "Please answer this question.";
    else if (typeof value === "string" && value.length > 1000)
      errors[key] = "Use 1,000 characters or fewer.";
  }
  return errors;
}
const labels: Record<AnswerKey, string> = {
  type: "Project type",
  description: "Project description",
  websitePurpose: "Visitor goal",
  websitePages: "Pages",
  websitePagesOther: "Other pages",
  websiteFeatures: "Features",
  websiteFeaturesOther: "Other features",
  websiteContent: "Content readiness",
  appUsers: "App users",
  appTask: "Main task",
  appCapabilities: "Capabilities",
  appCapabilitiesOther: "Other capabilities",
  appPlatforms: "Platform",
  appWorkflows: "Workflow context",
  integrationSystems: "Fictional systems",
  integrationData: "Information transferred",
  integrationDirection: "Direction",
  integrationFrequency: "Frequency",
  audience: "Audience",
  goals: "Success",
  constraints: "Constraints",
  timeline: "Desired timeline",
};
export function summarySteps(a: Answers) {
  return activeSteps(a)
    .filter((p) => p.id !== "review")
    .map((p) => ({
      ...p,
      entries: (stepFields[p.id] ?? [])
        .filter((key) => isApplicableField(key, a))
        .flatMap((key) => {
          const value = a[key];
          if (Array.isArray(value)) {
            const ordered = choices[key as MultiKey].filter((option) =>
              value.includes(option),
            );
            return [
              {
                key,
                label: labels[key],
                value:
                  ordered.join(", ") ||
                  (key === "websiteFeatures"
                    ? "No additional features selected"
                    : "Not answered"),
              },
            ];
          }
          if (!value.trim() && optional.has(key)) return [];
          return [
            { key, label: labels[key], value: value.trim() || "Not answered" },
          ];
        }),
    }));
}
export function briefText(a: Answers) {
  return [
    "PROJECT BRIEF",
    ...summarySteps(a).map(
      (p) =>
        `${p.section} · ${p.title}\n${p.entries.map((e) => `${e.label}: ${e.value}`).join("\n")}`,
    ),
  ].join("\n\n");
}
/** Returns valid saved answers, or undefined for anything else. */
export function decodeAnswers(value: unknown): Answers | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return undefined;
  const input = value as Record<string, unknown>;
  const answers = emptyAnswers();
  if (Object.keys(input).length !== Object.keys(answers).length)
    return undefined;
  for (const key of Object.keys(answers) as AnswerKey[]) {
    const saved = input[key];
    if (Array.isArray(answers[key])) {
      const allowed = choices[key as MultiKey] as readonly string[];
      if (
        !Array.isArray(saved) ||
        !saved.every(
          (item) => typeof item === "string" && allowed.includes(item),
        ) ||
        new Set(saved).size !== saved.length
      )
        return undefined;
    } else if (
      typeof saved !== "string" ||
      saved.length > 1000 ||
      (key in choices &&
        saved !== "" &&
        !(choices[key as ChoiceKey] as readonly string[]).includes(saved))
    )
      return undefined;
  }
  return input as Answers;
}
