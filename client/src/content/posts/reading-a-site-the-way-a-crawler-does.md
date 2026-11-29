title: Reading a site the way a crawler does
date: 2026-11-29
about: Building products
category: Industry & practice
cover: /img/posts/reading-a-site-the-way-a-crawler-does-wide.webp
card: /img/posts/reading-a-site-the-way-a-crawler-does-card.webp
summary: A comparison of the initial HTML, sitemaps, structured data and crawler rules on ten product sites, with observations about their implementation and the limits of a small sample.

I wanted to understand how established product sites make their content available to crawlers. I started with the initial HTML returned by ten homepages, without executing JavaScript, then looked at selected deeper pages, sitemaps and robots files.

The measurements in this article were recorded on 29 November 2026. They describe those responses at that time. They do not reproduce the full behaviour of a search engine, which may render JavaScript and request pages under different conditions.

The sample shows considerable variation in the amount of text returned, the structured data included and the crawler rules configured. Looking at those differences helped me identify which implementation details I want to examine in our own sites.

## Content in the initial response

The first comparison records the extracted text from each homepage response, along with whether a canonical link and structured data were detected.

![Extracted word counts for ten homepage responses, with canonical links and structured data marked. Measurements recorded on 29 November 2026.](figure:homepage-spread)

The recorded counts range from 26,251 words for Canva to eight for Stripe and zero for Duolingo. The Duolingo response also contains 34 `hreflang` links to language variants.

These counts describe the text extracted from each response. A low count can have several explanations, including client-side rendering, a redirect or a response that varies with the request. It does not establish how much content a search engine eventually sees or whether a page performs well in search.

To get a fuller picture, I also looked at selected documentation, integration and category pages. Those page types provide additional examples of how each site makes content available.

## Sitemaps and integration pages

Zapier’s sitemap structure provides a useful example of how a large collection of pages is organised.

![Zapier's sampled sitemap structure: four sitemap declarations, an index with 61 child sitemaps, and one integration page with its recorded text and internal links.](figure:programmatic-scale)

Its `robots.txt` lists four sitemaps. Two of the sitemap URLs contain 32-character identifiers in their paths. The response does not explain why those identifiers are used. Because the URLs are listed publicly, their format should not be treated as an access restriction.

One index contains 61 child sitemaps. The three sampled child sitemaps each contained 2,500 URLs. If that count were consistent across all 61, the set would contain 152,500 URL entries. This is an estimate based on the sample, rather than a count of every entry or a measurement of indexed pages. A second index contains 103 child sitemaps for templates. The blog sitemap contains 3,889 entries.

One sampled integration page contains 6,958 extracted words, 261 internal links and ten blocks of structured data in its initial HTML.

Sitemap entries and internal links provide different views of the page collection. The sitemap lists URLs, while the links show connections exposed within the page. These measurements describe the structure available to a crawler; they do not show how often those URLs are crawled or whether they are indexed.

Notion’s sampled sitemap index contains 169 children, with separate category and collection sitemaps containing 5,103 and 2,110 URL entries on `sitemaps.notion.com`. Canva serves its sitemap index from `sitemap.canva.com`. These examples show how sitemap delivery can be organised separately from the main site.

## Differences in structured data

The selected Stripe documentation page and Zapier integration page include different amounts of structured data.

![The sampled Stripe documentation page has 25,694 extracted words and no detected JSON-LD. The Zapier integration page has 6,958 words and ten structured-data blocks.](figure:schema-disagreement)

The Stripe documentation response contains 25,694 extracted words and no detected JSON-LD. That describes this response; it does not establish Stripe’s overall search strategy or the implementation of its other documentation pages.

The Zapier response contains ten blocks, including `FAQPage` and `HowTo`. Google discontinued HowTo rich results in September 2023 and FAQ rich results on 7 May 2026. These changes concern Google’s search features, rather than the existence of the vocabulary types themselves. [Google’s HowTo announcement](https://developers.google.com/search/blog/2023/08/howto-faq-changes) and [Search documentation changelog](https://developers.google.com/search/updates) provide the dates and scope.

The page response does not tell us why that markup remains. It may still be part of a shared template or serve another consumer. For our own implementation, I would check the intended use of each type and its current support before adopting it.

## The structure and size of robots files

Figma’s recorded `robots.txt` response is 400,545 bytes, with 27 user-agent groups and 9,106 `Allow:` lines.

![Recorded robots.txt sizes compared with Google's 500 KiB parsing limit. Figma's response is 400,545 bytes and Linear's is 106 bytes.](figure:robots-shapes)

The sampled configuration uses broad restrictions with explicit allowed paths, repeated across crawler groups. This provides a more detailed set of crawl instructions than a short list of excluded directories. Robots directives govern cooperative crawling; private content still needs access controls.

Google documents a parsing limit of 500 kibibytes, or 512,000 bytes, and ignores content beyond that limit. The measured Figma response occupies about 78% of it, leaving 111,455 bytes before that threshold. For a generated robots file, checking its size would help detect growth that could move rules beyond the parsed portion. [Google’s robots.txt specification](https://developers.google.com/crawling/docs/robots-txt/robots-txt-spec) describes the limit.

Linear’s recorded response is 106 bytes, containing two rules and a sitemap declaration. The difference in size reflects different configurations. Size alone does not indicate which policy is appropriate or whether either file achieves its intended outcome.

## Explicit rules for AI-related crawlers

Three of the ten sampled robots files explicitly name at least one of the tokens checked: `GPTBot`, `ClaudeBot`, `OAI-SearchBot` or `Google-Extended`. Those sites are Figma, Zapier and Canva.

The other seven files do not name those tokens in the recorded responses. General user-agent rules may still apply, and a robots file does not reveal controls enforced elsewhere, such as at a CDN.

In Figma’s sampled file, `GPTBot` and `ClaudeBot` receive an allow-list configuration, while `Google-Extended` receives `Disallow: /`.

Google documents `Google-Extended` as a control over content use for training and grounding in certain Gemini products. It does not control inclusion or ranking in Google Search. The distinction matters when deciding which uses a site owner wants to permit. The observed rules show different treatment of these tokens, but do not establish the company’s reasoning or guarantee visibility in any search feature. [Google’s documentation](https://developers.google.com/crawling/docs/google-extended) explains the token’s scope.

## Patterns in the sampled pages

The deeper pages examined here returned substantial text in their initial HTML. The Stripe documentation, Zapier integration and Notion category responses also contained canonical links. These observations are specific to the sampled pages, rather than evidence about every page on those sites.

The sitemap examples use indexes to organise collections of URLs. Some are served from dedicated subdomains. The sampled Zapier integration page also contains many internal links, providing additional connections within the site.

These are useful implementation details to inspect in our own products: whether important content is available in the response, which canonical URL is declared, how pages link to one another and whether sitemaps remain consistent with published routes.

The differences in structured data and crawler rules need to be considered in context. This sample does not measure the effect of those choices on search performance.

## What this comparison can tell us

The data comes from ten sites, usually one homepage each, with selected additional pages and supporting files. It was collected on one day, from one location, without JavaScript execution. It describes the recorded responses, rather than rankings, traffic, real-user performance or the content a search engine ultimately indexes.

The original page URLs, request settings, extraction method and saved responses would be needed to reproduce the measurements precisely. Differences in those inputs can change the result. The counts here should be read as a snapshot from the collection, rather than a benchmark for another site to meet.

For our sites, I want to use this approach as an inspection step. I can request the pages we care about, examine their content and metadata, follow their internal links and compare their sitemaps with the routes we publish. That would give us concrete implementation questions to investigate alongside rendering tests and search-performance data.
