# Socifer • Jaipur search plan

## Goal and starting point

Help someone who has never heard of Socifer answer a concrete question, then compare bottles, make a recipe or build a party list. Start with two existing pages and one new comparison page. Judge progress by relevant search visits, not the number of pages published.

Google Search Console’s Web report showed 13 impressions and 10 clicks for Dec 28–30, 2026, all on the homepage. The query table was empty. This predates the directory release. The 228 URLs discovered are not an indexed count. The phrases below are test ideas, with no assumed search volumes.

## Week 1 • Make the existing tools easier to find

| Page | Search phrases to test | What a visitor should get |
| --- | --- | --- |
| Home, / | drinks in Jaipur, Jaipur drink prices, party drinks Jaipur | A visible sentence and direct links to the directory, planner and price guide. Keep the existing hero. |
| /party-planner | party drinks calculator Jaipur, drinks budget for 20 guests, house party budget Jaipur | A worked example, editable guest count and budget, estimated shopping list and cost per person. |
| /find-my-drink/directory | Jaipur bottle prices, cocktail and mocktail recipes | Keep the alphabetical index. Add a clear path to category comparisons. |
| Existing bottle pages | Old Monk XXX rum 750 ml price in Jaipur, Kingfisher Strong 650 ml Jaipur price | Name, actual size, estimate, comparison and a link back to the category. Keep the existing URLs. |

**Homepage copy to try**

“Planning a party in Jaipur? Compare estimated bottle prices, find cocktail and mocktail recipes, or build a drinks list for your budget.”

**Planner title to try**

“Party drinks calculator for Jaipur | Socifer”

**Planner example**

“A ₹10,000 budget for 20 guests gives you ₹500 per person. Choose your drink types to see which bottles fit and how much of your budget is left.” Distinguish the budget from the actual estimated spend. Show the planning explanation to all visitors. Preserve age confirmation before access to the tool and restricted details.

## Week 2 • Pilot one comparison page

Proposed URL /jaipur/whisky-prices. Title “Whisky prices in Jaipur by brand and bottle size | Socifer”. Target “whisky price in Jaipur”, “750 ml whisky price Jaipur” and “whisky under ₹1,000 in Jaipur” on this single page. The fixture catalogue contains 52 whisky entries, including 18 at or below ₹1,000. Recheck live data before publishing.

- Reuse current catalogue data. Group comparable sizes, display actual volume and estimated bottle price, and sort within size. Apply budget cutoffs to the actual pack price. Distinguish under ₹1,000 from up to ₹1,000.
- Explain where estimates come from, their limits and the last verified date if known. Never infer freshness from the deploy date or imply guaranteed shop prices, stock, sales or delivery.
- Link each row to its bottle page. Link back from relevant bottles and from the directory. Provide a route into Party Planner. Keep the existing age wall and verify Continue returns to the new path with and without JavaScript.
- Use one canonical URL, a unique title, visible heading, description, ordinary HTML links and a sitemap entry. Leave sort and filter variations out of the sitemap. Do not publish an empty comparison when data is unavailable.
- Before publishing, check the project's D11 review for alcohol-related public copy. Run the build, standalone TypeScript and whitespace checks, SEO and age-wall checks, and production mobile smoke test. Verify live HTML, links, prices and canonical URL before notifying Google and IndexNow.

## Week 2 checkpoint • 2 January 2027 IST

All nine categories shipped ahead of the pilot schedule. Google Search Console URL Inspection showed the following snapshot for www.socifer.com.

| Page | Google status | Next check |
| --- | --- | --- |
| /jaipur/whisky-prices | Indexed | Compare brand, 750 ml and budget queries |
| /jaipur/beer-prices | Indexed | Compare size and budget queries |
| /jaipur/vodka-prices | Indexed | Review category queries |
| /jaipur/rum-prices | Indexed | Review category queries |
| /jaipur/gin-prices | Indexed | Review category queries |
| /jaipur/wine-prices | Discovered, currently not indexed | Live test passed. Reinspect on 9 January |
| /jaipur/brandy-prices | Indexed | Review category queries |
| /jaipur/tequila-prices | Indexed | Distinguish tequila from agave spirit searches |
| /jaipur/ready-to-drink-prices | Indexed | Compare RTD and product-name queries |
| /party-planner | Indexed | Check guest-count and budget queries |
| /find-my-drink/directory | Indexed | Compare bottle and recipe interest |

The 28-day Web report only had 28–30 December 2026 data. India had 12 impressions and 10 clicks (83.3% CTR), versus 13 impressions and 10 clicks worldwide. The India queries and pages tables returned no data. Non-brand clicks, top terms and per-page metrics remain unknown for every row. This period predates the guide rollout.

On 9 January, record the latest complete reporting dates and repeat the India review below. Track guide URLs separately from bottle detail pages. If a bottle page earns a specific product query, preserve its targeting. Use broader size and budget questions to improve the relevant guide. If recipe terms appear, check how many matching recipes exist before choosing a collection. Hold title changes until the report covers the release.

## Weeks 3–6 • Expand only where evidence supports it

1. Compare the pilot with the planner and directory. If category queries appear, choose one next category from beer, vodka or rum using impressions and catalogue depth. Avoid thin categories, duplicate spelling pages and city pages without local data.
2. If recipe queries appear, start with a useful collection such as “easy mocktails with three ingredients or fewer”. Include actual ingredients, substitutions and links to full steps. Keep generic recipe titles natural. Only add Jaipur when it changes the answer.
3. Test phrases such as “Jaipur mein whisky ka price” against reported queries. Add useful Hindi or Hinglish explanations if warranted, without repeating translated keywords on every page.
4. Offer the calculator and a reproducible example to Jaipur event planners, local food writers and venue partners for their planning guides. Track referrals where available. No outreach has been sent.
5. Defer “best bars in Jaipur” until Socifer has verified venue information. A useful guide needs locations, verified menus or prices, dates and clear selection criteria.

## Weekly scorecard and decisions

In [Search Console](https://search.google.com/search-console/performance/search-analytics?resource_id=sc-domain%3Asocifer.com), choose Web, India and the latest complete 28 days. Compare with the preceding 28 days once available. Exclude queries matching the regex `(?i)soci[ -]?fer|socifer\.com`. Review spelling variants manually. Report visible query totals separately from all page totals because some queries are withheld.

Record week ending, URL, indexing status, top visible non-brand queries, impressions, clicks, CTR and next action. Track Jaipur terms separately from searches with implicit local intent. Use page-level results as a proxy only when query data is missing. Search Console alone cannot measure completed plans.

| Observation | Decision |
| --- | --- |
| No impressions after two weeks | Inspect URL, Google-selected canonical, rendered content, internal links and robots. Resolve access issues before writing more pages. |
| Indexed but no relevant impressions after four weeks | Compare the actual results with the question the page answers. Revise the page or change the target. |
| Relevant impressions but few clicks | Compare position and competing snippets. Test one clearer title or description, then compare equivalent periods. |
| Multiple URLs competing for the same question | Choose the strongest page and consolidate overlapping copy and links. |
| Relevant queries and clicks across two weekly reviews | Expand the strongest category or tool first. |

First milestone by day 30: at least one reported non-brand click and relevant impressions on two non-homepage URLs. This is a learning target, not a forecast. Reassess at day 60.

## Evidence

Broad local results include [bar guides](https://www.cntraveller.in/gallery/the-best-bars-in-jaipur-right-now/). Price searches surface [category comparisons](https://www.tallidrinks.com/rajasthan/jaipur/indian-whisky) and planner searches surface [calculators](https://boozeprice.com/plan/). These examples illustrate intent, not fixed rankings. Follow [Google’s SEO starter guide](https://developers.google.com/search/docs/fundamentals/seo-starter-guide) for titles, helpful text and links. Skip meta keywords and repetitive phrasing.
