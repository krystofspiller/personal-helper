import { z } from "zod";

const jsonLdPreference = [
  "movie",
  "tvMovie",
  "tvSeries",
  "tvMiniSeries",
  "tvEpisode",
  "tvSpecial",
  "person",
  "search",
  "list",
] as const;

const nextDataTitle = z.object({
  props: z.object({
    pageProps: z.object({
      aboveTheFoldData: z.object({
        titleType: z.object({
          id: z.string(),
        }),
      }),
    }),
  }),
});

const jsonValue = z.json();
const jsonLdNode = z.object({
  "@type": z.union([z.string(), z.array(z.string())]).optional(),
  "@graph": z.array(jsonValue).optional(),
});

export function titleTypeFromScripts(scripts: ReadonlyArray<{ text: string }>): string | null {
  let fromJsonLd: string | null = null;
  for (const script of scripts) {
    const parsed = parseJson(script.text);
    if (parsed === null) {
      continue;
    }
    const fromPage = titleTypeIdFromNextData(parsed);
    if (fromPage !== null) {
      return fromPage;
    }
    if (fromJsonLd === null) {
      fromJsonLd = bestJsonLdType(parsed);
    }
  }
  return fromJsonLd;
}

function titleTypeIdFromNextData(value: unknown): string | null {
  const parsed = nextDataTitle.safeParse(value);
  if (!parsed.success) {
    return null;
  }
  const id = parsed.data.props.pageProps.aboveTheFoldData.titleType.id.trim();
  return id === "" ? null : id;
}

function bestJsonLdType(value: unknown): string | null {
  const found = new Set(collectJsonLdTypes(value));
  for (const preferred of jsonLdPreference) {
    if (found.has(preferred)) {
      return preferred;
    }
  }
  return null;
}

function collectJsonLdTypes(value: unknown): Array<string> {
  const items = z.array(jsonValue).safeParse(value);
  if (items.success) {
    return items.data.flatMap((item) => collectJsonLdTypes(item));
  }
  const parsed = jsonLdNode.safeParse(value);
  if (!parsed.success) {
    return [];
  }
  const found: Array<string> = [];
  const graph = parsed.data["@graph"];
  if (graph !== undefined) {
    for (const item of graph) {
      found.push(...collectJsonLdTypes(item));
    }
  }
  const type = parsed.data["@type"];
  if (type !== undefined) {
    found.push(...mapJsonLdType(type));
  }
  return found;
}

function mapJsonLdType(type: string | Array<string>): Array<string> {
  const types = Array.isArray(type) ? type : [type];
  const mapped: Array<string> = [];
  for (const item of types) {
    const titleType = jsonLdTitleType(item);
    if (titleType !== null) {
      mapped.push(titleType);
    }
  }
  return mapped;
}

function jsonLdTitleType(type: string): string | null {
  switch (type) {
    case "Movie":
      return "movie";
    case "TVMovie":
      return "tvMovie";
    case "TVSeries":
      return "tvSeries";
    case "TVMiniSeries":
    case "TVMiniseries":
      return "tvMiniSeries";
    case "TVEpisode":
      return "tvEpisode";
    case "TVSpecial":
      return "tvSpecial";
    case "Person":
      return "person";
    case "ItemList":
      return "list";
    case "SearchResultsPage":
      return "search";
    default:
      return null;
  }
}

function parseJson(text: string): ReturnType<typeof jsonValue.parse> | null {
  try {
    const parsed: unknown = JSON.parse(text);
    const result = jsonValue.safeParse(parsed);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}
