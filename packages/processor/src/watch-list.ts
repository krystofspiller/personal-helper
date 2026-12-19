import { Client, isFullBlock, isFullDatabase, isFullPage } from "@notionhq/client";
import type { PageObjectResponse, RichTextItemResponse } from "@notionhq/client";

const titleProperty = "Title";
const imdbIdProperty = "IMDB ID";
const ratingProperty = "IMDB Rating";
const tagsProperty = "Tags";
const notesProperty = "Notes";

type NewWatchListEntry = {
  imdbId: string;
  title: string;
  rating: number | null;
  tags: ReadonlyArray<string>;
  notes: string;
  body: string;
};

type WatchListEntry = NewWatchListEntry & {
  link: string;
};

export type WatchList = {
  findByImdbId(imdbId: string): Promise<WatchListEntry | null>;
  add(entry: NewWatchListEntry): Promise<WatchListEntry>;
  updateNotes(imdbId: string, notes: string): Promise<void>;
};

export function notionWatchList(token: string, databaseId: string): WatchList {
  const notion = new Client({ auth: token });
  let dataSourceId: Promise<string> | undefined;

  function sourceId() {
    if (dataSourceId === undefined) {
      dataSourceId = notion.databases
        .retrieve({ database_id: databaseId })
        .then((database) => {
          if (!isFullDatabase(database)) {
            throw new Error("Watch list database was not found");
          }
          const id = database.data_sources[0]?.id;
          if (id === undefined) {
            throw new Error("Watch list database has no data source");
          }
          return id;
        })
        .catch((error: unknown) => {
          dataSourceId = undefined;
          throw error;
        });
    }
    return dataSourceId;
  }

  async function findPage(imdbId: string) {
    const response = await notion.dataSources.query({
      data_source_id: await sourceId(),
      filter: {
        property: imdbIdProperty,
        rich_text: { equals: imdbId },
      },
      page_size: 1,
    });
    return response.results.find(isFullPage) ?? null;
  }

  return {
    async findByImdbId(imdbId) {
      const page = await findPage(imdbId);
      if (page === null) {
        return null;
      }
      return readEntry(notion, page);
    },
    async updateNotes(imdbId, notes) {
      const page = await findPage(imdbId);
      if (page === null) {
        throw new Error(`Watch list has no entry ${imdbId}`);
      }
      await notion.pages.update({
        page_id: page.id,
        properties: {
          [notesProperty]: {
            rich_text: notes.length === 0 ? [] : [{ text: { content: notes } }],
          },
        },
      });
    },
    async add(entry) {
      const page = await notion.pages.create({
        parent: { data_source_id: await sourceId() },
        properties: {
          [titleProperty]: { title: [{ text: { content: entry.title } }] },
          [imdbIdProperty]: { rich_text: [{ text: { content: entry.imdbId } }] },
          [ratingProperty]: { number: entry.rating },
          [tagsProperty]: { multi_select: entry.tags.map((name) => ({ name })) },
          [notesProperty]: {
            rich_text: entry.notes.length === 0 ? [] : [{ text: { content: entry.notes } }],
          },
        },
        children: [
          {
            object: "block",
            type: "paragraph",
            paragraph: {
              rich_text: [
                {
                  text: {
                    content: "IMDB link",
                    link: { url: entry.body },
                  },
                },
              ],
            },
          },
        ],
      });
      if (!isFullPage(page)) {
        throw new Error("Notion did not return the watch list entry");
      }
      return { ...entry, link: page.url };
    },
  };
}

function plainText(items: ReadonlyArray<RichTextItemResponse>) {
  return items.map((item) => item.plain_text).join("");
}

function readText(page: PageObjectResponse, name: string, kind: "title" | "rich_text") {
  const property = page.properties[name];
  if (property === undefined || !("type" in property)) {
    throw new Error(`Watch list entry is missing ${name}`);
  }
  if (kind === "title" && property.type === "title") {
    return plainText(property.title);
  }
  if (kind === "rich_text" && property.type === "rich_text") {
    return plainText(property.rich_text);
  }
  throw new Error(`Watch list entry is missing ${name}`);
}

function readRating(page: PageObjectResponse) {
  const property = page.properties[ratingProperty];
  if (property === undefined || !("type" in property) || property.type !== "number") {
    throw new Error(`Watch list entry is missing ${ratingProperty}`);
  }
  return property.number;
}

function readTags(page: PageObjectResponse) {
  const property = page.properties[tagsProperty];
  if (property === undefined || !("type" in property) || property.type !== "multi_select") {
    throw new Error("Watch list entry is missing Tags");
  }
  return property.multi_select.map((tag) => tag.name);
}

async function readEntry(notion: Client, page: PageObjectResponse): Promise<WatchListEntry> {
  const children = await notion.blocks.children.list({ block_id: page.id });
  const paragraphs = children.results.flatMap((block) => {
    if (!isFullBlock(block) || block.type !== "paragraph") {
      return [];
    }
    return [plainText(block.paragraph.rich_text)];
  });
  return {
    imdbId: readText(page, imdbIdProperty, "rich_text"),
    title: readText(page, titleProperty, "title"),
    rating: readRating(page),
    tags: readTags(page),
    notes: readText(page, notesProperty, "rich_text"),
    body: paragraphs.join("\n"),
    link: page.url,
  };
}
