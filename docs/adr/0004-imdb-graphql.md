# Read the title from IMDb's GraphQL

The processor reads the title, the IMDb rating, the genres, the title type, the release year range, the countries of origin, and, for a series, the season count and the episode count from one GraphQL query by IMDb id. A server request for the title page gets an AWS WAF challenge, so the HTML page is not a source the processor can use.

## Considered Options

- Loading the IMDb HTML page, as the spec first required. Dropped because the request from Vercel receives a WAF challenge.
- OMDb. Dropped because an episode total takes a separate request for every season.
- TMDB. Dropped because its rating and genres are not IMDb's.

## Consequences

The query is undocumented and can change. A failed query leaves the queue item in place, and the daily sweep tries again. Plot and production status are marked denied on the response, so the processor does not read them. The watch list entry stays the title, the hidden IMDb id, the rating, tags (genres plus Movie or Series, and Korean when origin includes KR), the year and series counts in Notes, and a linked “IMDB link” in the page body.
