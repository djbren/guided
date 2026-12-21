/** What <SlideDeck> shares with the controls placed inside it. */
import type { InjectionKey, Ref } from "vue";
import type {
  SlideDeckMessages,
  SlideDeckRequest,
  SlideDeckState,
} from "@guided-ui/slides";

export interface SlideDeckContext {
  readonly state: Readonly<Ref<SlideDeckState>>;
  readonly viewportId: string;
  /** The position in the host's words. */
  readonly positionText: Readonly<Ref<string>>;
  /** The deck's words, with the defaults for any the host left out. */
  readonly messages: Readonly<Ref<SlideDeckMessages>>;
  /**
   * Handles a request the user made, under the control rules. The controls
   * only move next and previous, so the deck's own IDs never reach here.
   */
  readonly request: (
    request: Exclude<SlideDeckRequest, { readonly type: "go" }>,
  ) => void;
}

export const slideDeckContext: InjectionKey<SlideDeckContext> =
  Symbol("slides");
