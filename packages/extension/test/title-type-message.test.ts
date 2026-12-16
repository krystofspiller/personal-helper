import { expect, it } from "vitest";
import {
  isReadTitleTypeMessage,
  readTitleTypeMessage,
  titleTypeFromMessage,
} from "../src/title-type-message";

it("recognizes a request to read the title type", () => {
  expect(isReadTitleTypeMessage({ type: readTitleTypeMessage })).toBe(true);
  expect(isReadTitleTypeMessage({ type: "other" })).toBe(false);
  expect(isReadTitleTypeMessage(null)).toBe(false);
});

it("reads a title type from the content script reply", () => {
  expect(titleTypeFromMessage({ titleType: "tvSeries" })).toBe("tvSeries");
});

it("treats a missing content script reply as unreadable", () => {
  expect(titleTypeFromMessage(undefined)).toBe(null);
  expect(titleTypeFromMessage({ titleType: null })).toBe(null);
});
