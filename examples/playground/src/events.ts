/** What the packages reported, newest first. */
import { ref } from "vue";

const limit = 8;
let last = 0;

export const events = ref<readonly { id: number; text: string }[]>([]);

export function record(text: string): void {
  last += 1;
  events.value = [{ id: last, text }, ...events.value].slice(0, limit);
}
