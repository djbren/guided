/**
 * The browser-test harness: one <SlideDeck> configured from the URL. Each
 * framework package provides the same page, so e2e specs run against all of
 * them (S023). Parameters: transition, loop, bound.
 */
import { createApp, defineComponent, h, ref } from "vue";
import { SlideDeck, SlideControls } from "@brendenchu/slides-vue";
import type { Slide } from "@brendenchu/slides-vue";
import "@brendenchu/slides-vue/style.css";

const params = new URLSearchParams(location.search);
const slides: Slide[] = [
  { id: "one", label: "Harbour" },
  { id: "two", label: "Meadow" },
  { id: "three", label: "Summit" },
];

const Harness = defineComponent({
  setup() {
    const current = ref("one");
    const bound = params.has("bound");
    return () =>
      h(
        SlideDeck,
        {
          slides,
          label: "Harness",
          transition: params.get("transition") ?? "fade",
          loop: params.has("loop"),
          ...(bound
            ? {
                current: current.value,
                "onUpdate:current": (id: string) => {
                  current.value = id;
                },
              }
            : {}),
        },
        {
          slide: ({ slide }: { slide: Slide }) =>
            h("div", { class: "harness-slide" }, [
              h("h2", slide.label),
              h("button", { type: "button" }, `Inside ${slide.label}`),
              h("label", ["Note ", h("input", { type: "text" })]),
            ]),
          default: () => h(SlideControls),
        },
      );
  },
});

createApp(Harness).mount("#app");
