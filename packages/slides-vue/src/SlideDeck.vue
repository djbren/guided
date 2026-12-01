<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  provide,
  ref,
  shallowReadonly,
  shallowRef,
  useId,
  watch,
} from "vue";
import {
  announcement as announce,
  attachInput,
  createSlideDeck,
  rootAttributes,
  settleAfterMotion,
  slideAttributes,
  slidePhase,
} from "@brendenchu/slides";
import type { SlideDeckRequest, Slide } from "@brendenchu/slides";
import { slideDeckContext } from "./context.js";

const props = withDefaults(
  defineProps<{
    slides: readonly Slide[];
    /** Non-blank accessible name for the carousel region. */
    label: string;
    /** The shown slide. Bound, Slides only requests moves (S006, S024). */
    // eslint-disable-next-line vue/require-default-prop -- undefined means unbound (S006, S024).
    current?: string | null;
    transition?: string;
    loop?: boolean;
    canNext?: boolean;
    canPrevious?: boolean;
    swipe?: boolean;
  }>(),
  {
    transition: "fade",
    loop: false,
    canNext: true,
    canPrevious: true,
    swipe: true,
  },
);
const emit = defineEmits<{
  next: [];
  previous: [];
  go: [id: string];
  "update:current": [id: string];
}>();

const deck = createSlideDeck({
  slides: props.slides,
  ...(props.current === undefined ? {} : { current: props.current }),
  loop: props.loop,
  canNext: props.canNext,
  canPrevious: props.canPrevious,
});
const state = shallowRef(deck.getState());
const unsubscribe = deck.subscribe(() => {
  state.value = deck.getState();
});
const bound = computed(() => props.current !== undefined);
const id = useId();
const viewportId = `${id}-viewport`;
const root = ref<HTMLElement>();
const viewport = ref<HTMLElement>();
const announcement = ref("");
/** The last request the user made, until its target is shown. */
let requested: SlideDeckRequest & { readonly target: string } = {
  type: "go",
  id: "",
  target: "",
};
let mounted = false;
let cancelMotion: (() => void) | undefined;
let detachInput: (() => void) | undefined;

watch(
  () => [props.slides, props.loop, props.canNext, props.canPrevious] as const,
  ([slides, loop, canNext, canPrevious]) => {
    deck.configure({ slides, loop, canNext, canPrevious });
  },
  { deep: true },
);
watch(
  () => props.current,
  (value) => {
    if (value === undefined || value === deck.getState().current) return;
    const { type, target } = requested;
    const moved =
      value !== null &&
      (target === value && type !== "go" ? deck[type]() : deck.show(value));
    if (!moved) deck.configure({ current: value });
  },
);

/** Handles a request from the controls, keys or a swipe. */
function request(input: SlideDeckRequest): void {
  const target = deck.request(input);
  if (target === null) return;
  requested = { ...input, target };
  if (input.type === "go") emit("go", input.id);
  else if (input.type === "next") emit("next");
  else emit("previous");
  emit("update:current", target);
  if (bound.value) return;
  if (input.type === "go") deck.go(input.id);
  else deck[input.type]();
}

watch(state, (now, before) => {
  if (now.current !== requested.target || now.current === before.current)
    return;
  requested = { type: "go", id: "", target: "" };
  announcement.value = announce(now);
});

watch(
  () => state.value.phase === "moving" && state.value.current,
  async (moving) => {
    cancelMotion?.();
    cancelMotion = undefined;
    if (!moving || !mounted) return;
    // Before rendering, while the outgoing slide is still focusable: browsers
    // drop focus from an element as soon as it becomes inert (S011).
    const outgoing = viewport.value?.querySelector(
      `[data-slides-slide="${CSS.escape(state.value.leaving ?? "")}"]`,
    );
    const rescue = outgoing?.contains(document.activeElement) ?? false;
    await nextTick();
    if (rescue) viewport.value?.focus({ preventScroll: true });
    const elements = viewport.value?.querySelectorAll("[data-slides-phase]");
    cancelMotion = settleAfterMotion([...(elements ?? [])], () => {
      cancelMotion = undefined;
      deck.settle();
    });
  },
);

const visible = computed(() => {
  const { slides, current, leaving, validity } = state.value;
  if (validity !== "valid") return [];
  return slides.filter((slide) => slide.id === leaving || slide.id === current);
});
function position(slideId: string): number {
  return state.value.slides.findIndex((slide) => slide.id === slideId) + 1;
}

provide(slideDeckContext, {
  state: shallowReadonly(state),
  viewportId,
  request,
});
onMounted(() => {
  mounted = true;
  if (root.value)
    detachInput = attachInput(root.value, {
      getState: deck.getState,
      request,
      swipe: () => props.swipe,
    });
});
onBeforeUnmount(() => {
  detachInput?.();
  cancelMotion?.();
  unsubscribe();
  deck.dispose();
});
</script>

<template>
  <section
    :id="id"
    ref="root"
    class="slides"
    v-bind="rootAttributes(state, { label, transition })"
  >
    <div :id="viewportId" ref="viewport" class="slides-viewport" tabindex="-1">
      <template v-if="state.validity === 'valid'">
        <div
          v-for="slide in visible"
          :key="slide.id"
          class="slides-slide"
          v-bind="slideAttributes(state, slide.id)"
        >
          <slot
            v-if="$slots[slide.id]"
            :name="slide.id"
            :slide="slide"
            :position="position(slide.id)"
            :count="state.count"
            :phase="slidePhase(state, slide.id)"
          />
          <slot
            v-else
            name="slide"
            :slide="slide"
            :position="position(slide.id)"
            :count="state.count"
            :phase="slidePhase(state, slide.id)"
          />
        </div>
      </template>
      <slot
        v-else
        name="empty"
        :validity="state.validity"
        :diagnostics="state.diagnostics"
      />
    </div>
    <slot />
    <div class="slides-status" aria-live="polite" aria-atomic="true">
      {{ announcement }}
    </div>
  </section>
</template>
