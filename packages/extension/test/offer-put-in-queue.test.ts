import { expect, it } from "vitest";
import { offerPutInQueue } from "../src/offer-put-in-queue";

it("offers Put in queue for a movie, a television movie, a series, and a mini-series", () => {
  expect(offerPutInQueue("movie")).toBe(true);
  expect(offerPutInQueue("tvMovie")).toBe(true);
  expect(offerPutInQueue("tvSeries")).toBe(true);
  expect(offerPutInQueue("tvMiniSeries")).toBe(true);
});

it("withholds Put in queue for an episode, a special, a person, a search, a list, or an unreadable type", () => {
  expect(offerPutInQueue("tvEpisode")).toBe(false);
  expect(offerPutInQueue("tvSpecial")).toBe(false);
  expect(offerPutInQueue("person")).toBe(false);
  expect(offerPutInQueue("search")).toBe(false);
  expect(offerPutInQueue("list")).toBe(false);
  expect(offerPutInQueue("short")).toBe(false);
  expect(offerPutInQueue("video")).toBe(false);
  expect(offerPutInQueue(null)).toBe(false);
});
