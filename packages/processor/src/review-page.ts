import { Client } from "@notionhq/client";

export type NoteCorrection = {
  oldText: string;
  newText: string;
  watchListUrl: string;
};

export type ReviewPage = {
  append(correction: NoteCorrection): Promise<void>;
};

export function notionReviewPage(token: string, pageId: string): ReviewPage {
  const notion = new Client({ auth: token });
  return {
    async append(correction) {
      await notion.blocks.children.append({
        block_id: pageId,
        children: [
          paragraph(correction.oldText),
          paragraph(correction.newText),
          {
            object: "block",
            type: "paragraph",
            paragraph: {
              rich_text: [
                {
                  text: {
                    content: correction.watchListUrl,
                    link: { url: correction.watchListUrl },
                  },
                },
              ],
            },
          },
        ],
      });
    },
  };
}

function paragraph(content: string) {
  return {
    object: "block" as const,
    type: "paragraph" as const,
    paragraph: {
      rich_text: content.length === 0 ? [] : [{ text: { content } }],
    },
  };
}
