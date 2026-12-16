/** What <SlideDeck> shares with the controls placed inside it. */
import type { InjectionKey, Ref } from "vue";
import type { SlideDeckRequest, SlideDeckState } from "@brendenchu/slides";

export interface SlideDeckContext {
  readonly state: Readonly<Ref<SlideDeckState>>;
  readonly viewportId: string;
  /** Handles a request the user made, under the control rules (S006, S024). */
  readonly request: (request: SlideDeckRequest) => void;
}

export const slideDeckContext: InjectionKey<SlideDeckContext> =
  Symbol("slides");
