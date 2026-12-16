import { expect, it } from "vitest";
import { titleTypeFromScripts } from "../src/title-type-from-page";

it("reads a movie from the title page JSON-LD", () => {
  const text = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Movie",
    url: "/title/tt0111161/",
    name: "The Shawshank Redemption",
    actor: [{ "@type": "Person", name: "Tim Robbins" }],
  });

  expect(titleTypeFromScripts([{ text }])).toBe("movie");
});

it("reads a television movie from the title page JSON-LD", () => {
  const text = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "TVMovie",
    url: "/title/tt0475293/",
    name: "High School Musical",
  });

  expect(titleTypeFromScripts([{ text }])).toBe("tvMovie");
});

it("reads a series from the title page JSON-LD", () => {
  const text = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "TVSeries",
    url: "/title/tt0903747/",
    name: "Breaking Bad",
  });

  expect(titleTypeFromScripts([{ text }])).toBe("tvSeries");
});

it("reads a mini-series from the title page JSON-LD", () => {
  const text = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "TVMiniSeries",
    url: "/title/tt7366338/",
    name: "Chernobyl",
  });
  const alternateCasing = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "TVMiniseries",
    url: "/title/tt7366338/",
    name: "Chernobyl",
  });

  expect(titleTypeFromScripts([{ text }])).toBe("tvMiniSeries");
  expect(titleTypeFromScripts([{ text: alternateCasing }])).toBe("tvMiniSeries");
});

it("reads an episode from the title page JSON-LD", () => {
  const text = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "TVEpisode",
    url: "/title/tt0705926/",
    name: "The One With the Prom Video",
  });

  expect(titleTypeFromScripts([{ text }])).toBe("tvEpisode");
});

it("reads a special from the title page JSON-LD", () => {
  const text = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "TVSpecial",
    name: "Friends: The Reunion",
  });

  expect(titleTypeFromScripts([{ text }])).toBe("tvSpecial");
});

it("reads a person page from JSON-LD", () => {
  const text = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Person",
    name: "Morgan Freeman",
  });

  expect(titleTypeFromScripts([{ text }])).toBe("person");
});

it("reads a list page from JSON-LD", () => {
  const text = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Top 250",
  });

  expect(titleTypeFromScripts([{ text }])).toBe("list");
});

it("reads a search page from JSON-LD", () => {
  const text = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "SearchResultsPage",
    name: "shawshank",
  });

  expect(titleTypeFromScripts([{ text }])).toBe("search");
});

it("reads the title when JSON-LD lists a person beside the work", () => {
  const text = JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Person", name: "Frank Darabont" },
      { "@type": "Movie", url: "/title/tt0111161/", name: "The Shawshank Redemption" },
    ],
  });

  expect(titleTypeFromScripts([{ text }])).toBe("movie");
});

it("reads the open page's title type, not a related title", () => {
  const text = JSON.stringify({
    props: {
      pageProps: {
        aboveTheFoldData: { titleType: { id: "tvEpisode", text: "TV Episode" } },
        mainColumnData: { series: { titleType: { id: "tvSeries", text: "TV Series" } } },
      },
    },
  });

  expect(titleTypeFromScripts([{ text }])).toBe("tvEpisode");
});

it("prefers the page title type id over JSON-LD", () => {
  expect(
    titleTypeFromScripts([
      {
        text: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Movie",
          name: "Friends: The Reunion",
        }),
      },
      {
        text: JSON.stringify({
          props: {
            pageProps: {
              aboveTheFoldData: { titleType: { id: "tvSpecial", text: "TV Special" } },
            },
          },
        }),
      },
    ]),
  ).toBe("tvSpecial");
});

it("reads a movie from the page title type id", () => {
  const text = JSON.stringify({
    props: {
      pageProps: {
        aboveTheFoldData: { titleType: { id: "movie", text: "Movie" } },
      },
    },
  });

  expect(titleTypeFromScripts([{ text }])).toBe("movie");
});

it("reads a television movie and a mini-series from the page title type id", () => {
  const televisionMovie = JSON.stringify({
    props: {
      pageProps: {
        aboveTheFoldData: { titleType: { id: "tvMovie", text: "TV Movie" } },
      },
    },
  });
  const miniSeries = JSON.stringify({
    props: {
      pageProps: {
        aboveTheFoldData: { titleType: { id: "tvMiniSeries", text: "TV Mini Series" } },
      },
    },
  });

  expect(titleTypeFromScripts([{ text: televisionMovie }])).toBe("tvMovie");
  expect(titleTypeFromScripts([{ text: miniSeries }])).toBe("tvMiniSeries");
});

it("returns null when the page type cannot be read", () => {
  expect(titleTypeFromScripts([])).toBe(null);
  expect(titleTypeFromScripts([{ text: "not json" }])).toBe(null);
  expect(
    titleTypeFromScripts([{ text: JSON.stringify({ name: "The Shawshank Redemption" }) }]),
  ).toBe(null);
});
