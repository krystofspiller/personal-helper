import { z } from "zod";

const imdbGraphqlUrl = "https://caching.graphql.imdb.com/";

const titleQuery = `query Title($id: ID!) {
  title(id: $id) {
    titleText { text }
    titleType { id }
    ratingsSummary { aggregateRating }
    titleGenres { genres { genre { text } } }
    releaseYear { year endYear }
    countriesOfOrigin { countries { id text } }
    episodes {
      seasons { number }
      episodes(first: 1) { total }
    }
  }
}`;

const genre = z.object({
  genre: z.object({ text: z.string() }).nullable(),
});

const country = z.object({
  id: z.string().nullable(),
  text: z.string().nullable(),
});

const titlePayload = z.object({
  data: z
    .object({
      title: z
        .object({
          titleText: z.object({ text: z.string() }).nullable(),
          titleType: z.object({ id: z.string() }).nullable(),
          ratingsSummary: z.object({ aggregateRating: z.number().nullable() }).nullable(),
          titleGenres: z.object({ genres: z.array(genre.nullable()).nullable() }).nullable(),
          releaseYear: z
            .object({ year: z.number().nullable(), endYear: z.number().nullable() })
            .nullable(),
          countriesOfOrigin: z
            .object({ countries: z.array(country.nullable()).nullable() })
            .nullable(),
          episodes: z
            .object({
              seasons: z.array(z.object({ number: z.number().nullable() }).nullable()).nullable(),
              episodes: z.object({ total: z.number().nullable() }).nullable(),
            })
            .nullable(),
        })
        .nullable(),
    })
    .optional(),
  errors: z.array(z.object({ message: z.string() })).optional(),
});

export type ImdbTitle = {
  id: string;
  title: string;
  rating: number | null;
  genres: ReadonlyArray<string>;
  titleType: string;
  year: number | null;
  endYear: number | null;
  countries: ReadonlyArray<string>;
  seasons: number | null;
  episodes: number | null;
};

export type Imdb = {
  title(id: string): Promise<ImdbTitle>;
};

export function imdbGraphql(): Imdb {
  return {
    async title(id) {
      const response = await fetch(imdbGraphqlUrl, {
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/json",
          origin: "https://www.imdb.com",
          referer: "https://www.imdb.com/",
          "x-imdb-client-name": "imdb-web-next",
          "x-imdb-user-language": "en-US",
          "x-imdb-user-country": "US",
        },
        body: JSON.stringify({ query: titleQuery, variables: { id } }),
      });
      if (!response.ok) {
        throw new Error(`IMDb read failed with status ${response.status}`);
      }
      const parsed = titlePayload.safeParse(await response.json());
      if (!parsed.success) {
        throw new Error("IMDb read failed");
      }
      const failure = parsed.data.errors?.[0];
      if (failure !== undefined) {
        throw new Error(failure.message);
      }
      const title = parsed.data.data?.title;
      if (title?.titleText === null || title?.titleText === undefined || title.titleType === null) {
        throw new Error(`IMDb has no title ${id}`);
      }
      const genres = (title.titleGenres?.genres ?? []).flatMap((item) => {
        const name = item?.genre?.text;
        return name === undefined || name.length === 0 ? [] : [name];
      });
      const countries = (title.countriesOfOrigin?.countries ?? []).flatMap((item) => {
        const code = item?.id;
        return code === undefined || code === null || code.length === 0 ? [] : [code];
      });
      const seasons = title.episodes?.seasons;
      const episodes = title.episodes?.episodes?.total;
      return {
        id,
        title: title.titleText.text,
        rating: title.ratingsSummary?.aggregateRating ?? null,
        genres,
        titleType: title.titleType.id,
        year: title.releaseYear?.year ?? null,
        endYear: title.releaseYear?.endYear ?? null,
        countries,
        seasons: seasons === undefined || seasons === null ? null : seasons.length,
        episodes: episodes === undefined ? null : episodes,
      };
    },
  };
}
