<script setup lang="ts" generic="const Id extends string">
import {
  computed,
  onBeforeUnmount,
  onMounted,
  provide,
  ref,
  shallowRef,
  useId,
  watch,
} from "vue";
import { createSlideDeckController } from "@guided-ui/slides";
import type { Slide, SlideDeckMessages } from "@guided-ui/slides";
import { slideDeckContext } from "./context.js";
import type { SlideDeckEmptyScope, SlideScope } from "./types.js";

const props = withDefaults(
  defineProps<{
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-arguments -- ESLint does not resolve the generic attribute's Id; vue-tsc does.
    slides: readonly Slide<Id>[];
    /** Non-blank accessible name for the carousel region. */
    label: string;
    /** The shown slide. Bound, Slides only requests moves. */
    // eslint-disable-next-line vue/require-default-prop -- undefined means unbound.
    current?: NoInfer<Id> | null;
    transition?: string;
    loop?: boolean;
    canNext?: boolean;
    canPrevious?: boolean;
    swipe?: boolean;
    /** The words Slides writes or has read aloud; any left out stay English. */
    // eslint-disable-next-line vue/require-default-prop -- undefined means the defaults.
    messages?: Partial<SlideDeckMessages>;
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
  go: [id: Id];
  "update:current": [id: Id];
}>();
defineSlots<
  {
    /** Each slide's content, unless a slot named after its ID replaces it. */
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-arguments -- ESLint does not resolve the generic attribute's Id; vue-tsc does.
    slide?: (scope: SlideScope<Id>) => unknown;
    /** Shown when there are no valid slides. */
    empty?: (scope: SlideDeckEmptyScope) => unknown;
    /** After the viewport, inside the root: where <SlideControls> goes. */
    default?: () => unknown;
  } & {
    /** One slide's content, in place of `#slide`. */
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-arguments -- ESLint does not resolve the generic attribute's Id; vue-tsc does.
    [Name in Id]?: (scope: SlideScope<Id>) => unknown;
  }
>();

// The controller holds every rule; this component only connects it to Vue
// and renders its view (G023).
const controller = createSlideDeckController({
  ...props,
  id: useId(),
  onRequest: (input, target) => {
    if (input.type === "go") emit("go", input.id);
    else if (input.type === "next") emit("next");
    else emit("previous");
    emit("update:current", target);
  },
});
const view = shallowRef(controller.getView());
const unsubscribe = controller.subscribe(() => {
  view.value = controller.getView();
});
watch(
  () => ({ ...props }),
  (now) => {
    controller.configure(now);
  },
  { deep: true },
);
// After Vue has updated the page.
watch(
  view,
  () => {
    controller.rendered();
  },
  { flush: "post" },
);

const root = ref<HTMLElement>();
const viewport = ref<HTMLElement>();
let detach: (() => void) | undefined;

provide(slideDeckContext, {
  state: computed(() => view.value.state),
  viewportId: view.value.viewportId,
  request: controller.request,
  messages: computed(() => view.value.messages),
  positionText: computed(() => view.value.positionText),
});
onMounted(() => {
  if (!root.value || !viewport.value) return;
  detach = controller.attach(root.value, viewport.value);
  // The page is rendered now: settles a move that began before mounting.
  controller.rendered();
});
onBeforeUnmount(() => {
  detach?.();
  unsubscribe();
  controller.dispose();
});
</script>

<template>
  <section
    :id="view.rootId"
    ref="root"
    class="slides"
    v-bind="view.rootAttributes"
  >
    <div
      :id="view.viewportId"
      ref="viewport"
      class="slides-viewport"
      tabindex="-1"
    >
      <template v-if="view.state.validity === 'valid'">
        <div
          v-for="shown in view.slides"
          :key="shown.slide.id"
          class="slides-slide"
          v-bind="shown.attributes"
        >
          <slot
            v-if="$slots[shown.slide.id]"
            :name="shown.slide.id"
            :slide="shown.slide"
            :position="shown.position"
            :count="shown.count"
            :phase="shown.phase"
          />
          <slot
            v-else
            name="slide"
            :slide="shown.slide"
            :position="shown.position"
            :count="shown.count"
            :phase="shown.phase"
          />
        </div>
      </template>
      <slot
        v-else
        name="empty"
        :validity="view.state.validity"
        :diagnostics="view.state.diagnostics"
      />
    </div>
    <slot />
    <div class="slides-status" aria-live="polite" aria-atomic="true">
      {{ view.announcement }}
    </div>
  </section>
</template>
