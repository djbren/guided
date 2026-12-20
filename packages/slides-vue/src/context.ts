/** What <SlideDeck> shares with the controls placed inside it. */
import type { InjectionKey, Ref } from "vue";
import type { SlideDeckRequest, SlideDeckState } from "@guided-ui/slides";

export interface SlideDeckContext {
  readonly state: Readonly<Ref<SlideDeckState>>;
  readonly viewportId: string;
  /** The position in the host's words. */
  readonly positionText: Readonly<Ref<string>>;
  /** Handles a request the user made, under the control rules. */
  readonly request: (request: SlideDeckRequest) => void;
}

export const slideDeckContext: InjectionKey<SlideDeckContext> =
  Symbol("slides");
