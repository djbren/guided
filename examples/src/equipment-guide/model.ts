/** The equipment setup guide's choices and steps. Fictional equipment. */
export const choices = {
  device: {
    label: "Fictional device",
    options: ["Demo Hub Mini", "Demo Hub Studio"],
  },
  connection: {
    label: "Connection type",
    options: ["Wired", "Wireless"],
  },
} as const;
export type ChoiceKey = keyof typeof choices;
export const emptyAnswers = () => ({ device: "", connection: "" });
export type Answers = ReturnType<typeof emptyAnswers>;

export const steps = [
  {
    id: "device",
    title: "Which Demo Hub are you setting up?",
    label: "Device",
  },
  {
    id: "connection",
    title: "How would you like to connect?",
    label: "Connection",
  },
  // Until a connection is chosen, the wired path holds the instruction slot.
  { id: "wired", title: "Connect the demo cable", label: "Wired instructions" },
  {
    id: "wireless",
    title: "Pair the demo hub",
    label: "Wireless instructions",
  },
  { id: "confirm", title: "Confirm your connection", label: "Confirmation" },
  { id: "finish", title: "Final checklist", label: "Checklist" },
] as const;
export type StepId = (typeof steps)[number]["id"];

export function eligible(id: StepId, a: Answers): boolean {
  if (id === "wired") return a.connection !== "Wireless";
  if (id === "wireless") return a.connection === "Wireless";
  return true;
}

export function isChoice(id: string): id is ChoiceKey {
  return id === "device" || id === "connection";
}

/** Returns valid saved answers, or undefined for anything else. */
export function decodeAnswers(value: unknown): Answers | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return undefined;
  const input = value as Record<string, unknown>;
  if (Object.keys(input).length !== 2) return undefined;
  for (const key of ["device", "connection"] as const) {
    const saved = input[key];
    if (
      typeof saved !== "string" ||
      (saved !== "" &&
        !(choices[key].options as readonly string[]).includes(saved))
    )
      return undefined;
  }
  return input as Answers;
}
