import { expect, it } from "vitest";
import * as deck from "../src/index.js";

it("exposes no runtime exports before the first version", () => {
  expect(Object.keys(deck)).toEqual([]);
});
