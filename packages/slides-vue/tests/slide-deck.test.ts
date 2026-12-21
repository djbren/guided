// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { defineComponent, h, nextTick, reactive, ref } from "vue";
import { mount } from "@vue/test-utils";
import { SlideDeck, SlideControls } from "../src/index.js";

const slides = [
  { id: "a", label: "Alpha" },
  { id: "b", label: "Beta" },
  { id: "c", label: "Gamma" },
];
const frame = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      resolve();
    });
  });

function render(props: Record<string, unknown> = {}, slots = {}) {
  return mount(SlideDeck, {
    props: { slides, label: "Gallery", ...props },
    slots: {
      slide: ({ slide }: { slide: { label: string } }) => h("p", slide.label),
      default: () => h(SlideControls),
      ...slots,
    },
    attachTo: document.body,
  });
}
const shown = (wrapper: ReturnType<typeof render>) =>
  wrapper
    .findAll(".slides-slide")
    .filter((slide) => slide.attributes("data-slides-phase") !== "leaving")
    .map((slide) => slide.text());
const next = (wrapper: ReturnType<typeof render>) =>
  wrapper.get("button.slides-next").trigger("click");

describe("<SlideDeck> rendering", () => {
  it("renders a labelled carousel region with only the current slide", () => {
    const wrapper = render();
    const root = wrapper.get(".slides");
    // A labelled section is a region without an explicit role.
    expect(root.element.tagName).toBe("SECTION");
    expect(root.attributes()).toMatchObject({
      "aria-roledescription": "carousel",
      "aria-label": "Gallery",
      "data-slides-transition": "fade",
    });
    expect(wrapper.findAll(".slides-slide")).toHaveLength(1);
    expect(shown(wrapper)).toEqual(["Alpha"]);
  });

  it("passes position, count and phase to the slide slot", () => {
    const wrapper = render(
      { current: "b" },
      {
        slide: ({ position, count, phase }: Record<string, unknown>) =>
          h("p", `${String(position)}/${String(count)} ${String(phase)}`),
      },
    );
    expect(shown(wrapper)).toEqual(["2/3 idle"]);
  });

  it("uses a slot named after a slide's ID instead of the slide slot", () => {
    const wrapper = render({}, { a: () => h("strong", "Own alpha") });
    expect(wrapper.get(".slides-slide strong").text()).toBe("Own alpha");
  });

  it("labels each slide group n of m", () => {
    const wrapper = render({ current: "b" });
    expect(wrapper.get(".slides-slide").attributes()).toMatchObject({
      role: "group",
      "aria-roledescription": "slide",
      "aria-label": "2 of 3",
      "data-slides-slide": "b",
    });
  });

  it("renders the empty slot with the validity and diagnostics", () => {
    const empty = ({ validity, diagnostics }: Record<string, unknown>) =>
      h("p", `${String(validity)}:${String((diagnostics as string[]).length)}`);
    expect(
      render({ slides: [] }, { empty }).get(".slides-viewport").text(),
    ).toBe("empty:0");
    expect(
      render({ slides: [{ id: "slide", label: "X" }] }, { empty })
        .get(".slides-viewport")
        .text(),
    ).toBe("invalid-slides:1");
    expect(
      render({ current: "z" }, { empty }).get(".slides-viewport").text(),
    ).toBe("invalid-current:1");
  });

  it("follows changes to the slides", async () => {
    const wrapper = render();
    await wrapper.setProps({ slides: [{ id: "a", label: "Renamed" }] });
    expect(wrapper.get("button.slides-next").attributes()).toHaveProperty(
      "disabled",
    );
  });
});

describe("<SlideDeck> control", () => {
  it("moves itself when unbound, emitting the request and update:current", async () => {
    const wrapper = render();
    await next(wrapper);
    expect(wrapper.emitted("next")).toHaveLength(1);
    expect(wrapper.emitted("update:current")).toEqual([["b"]]);
    expect(shown(wrapper)).toEqual(["Beta"]);
  });

  it("only requests when bound, then follows the parent", async () => {
    const wrapper = render({ current: "a" });
    await next(wrapper);
    expect(wrapper.emitted("update:current")).toEqual([["b"]]);
    expect(shown(wrapper)).toEqual(["Alpha"]);
    await wrapper.setProps({ current: "b" });
    expect(shown(wrapper)).toEqual(["Beta"]);
  });

  it("works with v-model:current", async () => {
    const Host = defineComponent({
      setup() {
        const current = ref("a");
        return () =>
          h(
            SlideDeck,
            {
              slides,
              label: "Gallery",
              current: current.value,
              "onUpdate:current": (id: string) => {
                current.value = id;
              },
            },
            {
              slide: ({ slide }: { slide: { label: string } }) =>
                h("p", slide.label),
              default: () => h(SlideControls),
            },
          );
      },
    });
    const wrapper = mount(Host, { attachTo: document.body });
    await wrapper.get("button.slides-next").trigger("click");
    await nextTick();
    expect(
      wrapper.get(".slides-slide:not([data-slides-phase=leaving])").text(),
    ).toBe("Beta");
  });

  it("emits previous and update:current for a backward request", async () => {
    const wrapper = render();
    await wrapper.get("button.slides-next").trigger("click");
    await frame();
    await wrapper.get("button.slides-previous").trigger("click");
    expect(wrapper.emitted("previous")).toHaveLength(1);
    expect(wrapper.emitted("update:current")).toEqual([["b"], ["a"]]);
  });

  it("disables moves that can-next, can-previous or the ends rule out", async () => {
    const wrapper = render({ current: "b", canNext: false });
    expect(wrapper.get("button.slides-next").attributes()).toHaveProperty(
      "disabled",
    );
    expect(
      wrapper.get("button.slides-previous").attributes(),
    ).not.toHaveProperty("disabled");
    await wrapper.setProps({ canNext: true, current: "c", loop: true });
    expect(wrapper.get("button.slides-next").attributes()).not.toHaveProperty(
      "disabled",
    );
  });

  it("shows an undeclared bound current as invalid, never replacing it", async () => {
    const wrapper = render(
      { current: "a" },
      {
        empty: ({ validity }: Record<string, unknown>) =>
          h("p", String(validity)),
      },
    );
    await wrapper.setProps({ current: "z" });
    expect(wrapper.get(".slides-viewport").text()).toBe("invalid-current");
  });
});

describe("<SlideDeck> transitions", () => {
  it("keeps the outgoing slide mounted, hidden and inert until the move settles", async () => {
    const wrapper = render();
    await next(wrapper);
    const leaving = wrapper.get("[data-slides-phase=leaving]");
    expect(leaving.text()).toBe("Alpha");
    expect(leaving.attributes()).toMatchObject({ "aria-hidden": "true" });
    expect(leaving.attributes()).toHaveProperty("inert");
    expect(wrapper.get("[data-slides-phase=entering]").text()).toBe("Beta");
    expect(wrapper.get(".slides").attributes("data-direction")).toBe("next");
    await frame();
    await frame();
    expect(wrapper.findAll(".slides-slide")).toHaveLength(1);
    expect(wrapper.get(".slides").attributes("data-direction")).toBeUndefined();
  });
});

describe("<SlideDeck> input", () => {
  const key = (wrapper: ReturnType<typeof render>, name: string) =>
    wrapper.get(".slides").trigger("keydown", { key: name });
  const swipe = async (wrapper: ReturnType<typeof render>, dx: number) => {
    const root = wrapper.get(".slides");
    await root.trigger("pointerdown", {
      clientX: 200,
      clientY: 0,
      pointerId: 1,
    });
    await root.trigger("pointerup", {
      clientX: 200 + dx,
      clientY: 0,
      pointerId: 1,
    });
  };

  it("handles keys as requests under the control rules", async () => {
    const wrapper = render();
    await key(wrapper, "End");
    expect(wrapper.emitted("go")).toEqual([["c"]]);
    expect(shown(wrapper)).toEqual(["Gamma"]);
    const bound = render({ current: "a" });
    await key(bound, "ArrowRight");
    expect(bound.emitted("next")).toHaveLength(1);
    expect(shown(bound)).toEqual(["Alpha"]);
  });

  it("handles swipes unless swipe is off", async () => {
    const wrapper = render();
    await swipe(wrapper, -80);
    expect(shown(wrapper)).toEqual(["Beta"]);
    const still = render({ swipe: false });
    await swipe(still, -80);
    expect(still.emitted("next")).toBeUndefined();
  });

  it("moves focus to the viewport when the focused slide leaves", async () => {
    const wrapper = render(
      {},
      {
        slide: ({ slide }: { slide: { label: string } }) =>
          h("button", { type: "button" }, slide.label),
      },
    );
    const inside = wrapper.get(".slides-slide button").element as HTMLElement;
    inside.focus();
    await key(wrapper, "ArrowRight");
    await nextTick();
    expect(document.activeElement).toBe(
      wrapper.get(".slides-viewport").element,
    );
  });

  it("leaves focus on the control used", async () => {
    const wrapper = render();
    const control = wrapper.get("button.slides-next").element as HTMLElement;
    control.focus();
    await next(wrapper);
    await nextTick();
    expect(document.activeElement).toBe(control);
  });
});

describe("<SlideDeck> announcements", () => {
  it("announces moves the user makes, not the first render or host changes", async () => {
    const wrapper = render({ current: "a" });
    const status = () => wrapper.get(".slides-status").text();
    expect(wrapper.get(".slides-status").attributes("aria-live")).toBe(
      "polite",
    );
    expect(status()).toBe("");
    await wrapper.setProps({ current: "c" });
    expect(status()).toBe("");
    await wrapper.get("button.slides-previous").trigger("click");
    await wrapper.setProps({ current: "b" });
    expect(status()).toBe("Slide 2 of 3: Beta");
  });
});

describe("<SlideControls>", () => {
  it("must be placed inside <SlideDeck>", () => {
    expect(() => mount(SlideControls)).toThrow(/inside <SlideDeck>/);
  });

  it("renders labelled buttons controlling the viewport and an n of m status", () => {
    const wrapper = render({ current: "b" });
    const viewport = wrapper.get(".slides-viewport").attributes("id");
    const previous = wrapper.get("button.slides-previous");
    expect(previous.text()).toBe("Previous slide");
    expect(previous.attributes()).toMatchObject({
      type: "button",
      "aria-controls": viewport,
    });
    expect(wrapper.get("button.slides-next").text()).toBe("Next slide");
    expect(wrapper.get(".slides-position").text()).toBe("2 of 3");
  });
});

describe("messages", () => {
  it("replaces every fixed word, and follows changes", async () => {
    const wrapper = render({
      messages: {
        carousel: "carrousel",
        slide: "diapositive",
        position: (position: number, count: number) =>
          `${String(position)} sur ${String(count)}`,
        announcement: (slide: { label: string }, position: number) =>
          `Diapositive ${String(position)} : ${slide.label}`,
        previous: "Diapositive précédente",
        next: "Diapositive suivante",
      },
    });
    await next(wrapper);
    expect(wrapper.get(".slides").attributes("aria-roledescription")).toBe(
      "carrousel",
    );
    const entering = wrapper.get("[data-slides-phase=entering]");
    expect(entering.attributes()).toMatchObject({
      "aria-roledescription": "diapositive",
      "aria-label": "2 sur 3",
    });
    expect(wrapper.get(".slides-position").text()).toBe("2 sur 3");
    expect(wrapper.get(".slides-status").text()).toBe("Diapositive 2 : Beta");
    expect(wrapper.get("button.slides-previous").text()).toBe(
      "Diapositive précédente",
    );
    expect(wrapper.get("button.slides-next").text()).toBe(
      "Diapositive suivante",
    );
    await wrapper.setProps({ messages: {} });
    expect(wrapper.get(".slides-position").text()).toBe("2 of 3");
    expect(wrapper.get("button.slides-previous").text()).toBe("Previous slide");
    expect(wrapper.get("button.slides-next").text()).toBe("Next slide");
  });

  it("follows words changed in place", async () => {
    const messages = reactive<{ next?: string }>({});
    const wrapper = render({ messages });
    messages.next = "Onward";
    await nextTick();
    expect(wrapper.get("button.slides-next").text()).toBe("Onward");
  });

  it("keeps the default for a button label left out", () => {
    const wrapper = render({ messages: { next: "Onward" } });
    expect(wrapper.get("button.slides-previous").text()).toBe("Previous slide");
    expect(wrapper.get("button.slides-next").text()).toBe("Onward");
  });

  it("gives each deck's controls that deck's words", () => {
    const wrapper = render(
      { transition: "none", messages: { next: "Next scene" } },
      {
        slide: () =>
          h(
            SlideDeck,
            { slides, label: "Inner", messages: { next: "Next photo" } },
            {
              slide: ({ slide }: { slide: { label: string } }) =>
                h("p", slide.label),
              default: () => h(SlideControls),
            },
          ),
      },
    );
    const nextLabels = wrapper
      .findAll("button.slides-next")
      .map((button) => button.text());
    expect(nextLabels).toEqual(["Next photo", "Next scene"]);
  });

  it("keeps the position's own reading direction", () => {
    expect(render().get(".slides-position").attributes("dir")).toBe("auto");
  });
});

describe("a deck inside a deck", () => {
  const nested = () =>
    render(
      { transition: "none" },
      {
        slide: () =>
          h(
            SlideDeck,
            { slides, label: "Inner" },
            {
              slide: ({ slide }: { slide: { label: string } }) =>
                h("button", `Inner ${slide.label}`),
            },
          ),
      },
    );
  const at = (wrapper: ReturnType<typeof render>, label: string) =>
    wrapper
      .get(`[aria-label="${label}"] > .slides-viewport`)
      .findAll("[data-slides-slide]")
      .filter(
        (slide) =>
          slide.element.parentElement?.parentElement?.getAttribute(
            "aria-label",
          ) === label && slide.attributes("data-slides-phase") !== "leaving",
      )
      .map((slide) => slide.attributes("data-slides-slide"));

  it("answers its own keys, and the outer deck stays", async () => {
    const wrapper = nested();
    await wrapper.get("button").trigger("keydown", { key: "ArrowRight" });
    expect(at(wrapper, "Inner")).toEqual(["b"]);
    expect(at(wrapper, "Gallery")).toEqual(["a"]);
  });

  it("answers its own swipes, and the outer deck stays", async () => {
    const wrapper = nested();
    const slide = wrapper.get(
      '[aria-label="Inner"] > .slides-viewport > .slides-slide',
    ).element;
    for (const [type, clientX] of [
      ["pointerdown", 200],
      ["pointerup", 50],
    ] as const)
      slide.dispatchEvent(
        new PointerEvent(type, { bubbles: true, pointerId: 1, clientX }),
      );
    await nextTick();
    expect(at(wrapper, "Inner")).toEqual(["b"]);
    expect(at(wrapper, "Gallery")).toEqual(["a"]);
  });
});

it("leaves a key that something inside the slide has handled", async () => {
  const wrapper = render(
    {},
    {
      slide: ({ slide }: { slide: { label: string } }) =>
        h(
          "button",
          {
            onKeydown: (event: KeyboardEvent) => {
              event.preventDefault();
            },
          },
          slide.label,
        ),
    },
  );
  await wrapper
    .get(".slides-slide button")
    .trigger("keydown", { key: "ArrowRight" });
  expect(shown(wrapper)).toEqual(["Alpha"]);
});
