# Herring Shore

[Open Herring Shore](https://coolcode.ca/herringshore/) to explore recorded Pacific herring spawning along the British Columbia coast. The calendar places reported start dates against DFO herring seasons. Pick a mark to inspect its record, or search by location name or numeric DFO code. Each result lists the reported length along shore and width across shore in metres. The chart and record browser work entirely with static files.

<!-- coolcode:guide -->
At Willemar Bluff, two herring spawns began on March 3 and stretched 3,375 m along the shore. Choose “Across shore” to compare 69.9 m in 2015 with 343.6 m in 2022. Select “Find a matching width” to visit Gunboat Pass. Try “End dates” there, then select either year to inspect its survey.
<!-- /coolcode:guide -->

## What happens when you turn the ruler?

[Willemar Bluff on March 3](https://coolcode.ca/herringshore/#pair=1558-2015-1.1558-2022-1&axis=width) has two dive records with the same alongshore length. The recorded patch in 2022 was about **4.9 times as wide** as in 2015. [Gunboat Pass on March 28](https://coolcode.ca/herringshore/#pair=454-2010-5.454-2011-1&axis=days) matches in both directions. Check the end dates.

| DFO location / season / spawn number | Start | End | Length | Width |
| --- | --- | --- | ---: | ---: |
| [1558 / 2015 / 1](https://coolcode.ca/herringshore/#place=1558&record=1558-2015-1) | March 3, 2015 | March 4 | 3,375 m | 69.9 m |
| [1558 / 2022 / 1](https://coolcode.ca/herringshore/#place=1558&record=1558-2022-1) | March 3, 2022 | March 6 | 3,375 m | 343.6 m |
| [454 / 2010 / 5](https://coolcode.ca/herringshore/#region=CC&place=454&record=454-2010-5) | March 28, 2010 | April 6 | 350 m | 4 m |
| [454 / 2011 / 1](https://coolcode.ca/herringshore/#region=CC&place=454&record=454-2011-1) | March 28, 2011 | March 28 | 350 m | 4 m |

In the [2026 English CSV](https://api-proxy.edh-cde.dfo-mpo.gc.ca/catalogue/records/d892511c-d851-4f85-a0ec-708bc05d2810/attachments/Pacific_herring_spawn_index_data_2026_EN.csv) retrieved December 10, 2026, 125 pairs at 78 locations pass these checks. Match individual Dive records in different seasons on LocationCode, StartDate month and day, and exact Length. Require positive Length and Width and a start date in the published July–June season. Keep every combination, including ties. One record can belong to multiple pairs. Gunboat Pass is the only pair with equal Width in this selection. The calendar still includes records outside these criteria.

The ruler starts at zero and rescales for each comparison. Width runs perpendicular to the shore. The displayed ratio divides the greater width by the smaller using source precision before rounding to one decimal. End dates compare elapsed calendar days from StartDate to EndDate, with zero days for the same date and gaps left unfilled. These measurements cannot tell us how many fish spawned or where the exact boundaries lay. Select a year for its record, or use **Link to this pair** to share just the ruler view. The coastwide list works independently of calendar filters.

[Compare two places](https://coolcode.ca/herringshore/compare/#a=810&b=260) on matching date and season axes. The default compares Qualicum Beach and Big Bay. Select “Recorded at both places” to include only seasons in which each has a source record. Differences in effort can still affect the patterns.

## Inspect and share one survey

Select a calendar mark or start date. When a mark groups multiple records, use the list
below the plot to move through all locations and spawn numbers at that mark. The matching
table page and survey dimensions update together. An undated survey remains accessible
from its table row even though it has no calendar mark.

Use **Inspect survey** and copy **Link to this survey**. It includes the active filters and
an optional `record` fragment containing the DFO location code, published season and
spawn number. Older links with filters alone still work. If a name or code has matches
only outside the current region, **Search all regions** keeps the query in place.

## What the data means

Herring Shore uses the English edition of [DFO Pacific Herring Spawn Index Data](https://open.canada.ca/data/en/dataset/d892511c-d851-4f85-a0ec-708bc05d2810). The season starts in July and ends the following June. DFO defines a spawn as a spatially or temporally distinct event within a location. Several spawns can share a day, location and method. The chart groups records at that resolution for display. The record browser keeps every source row, including undated and region-unassigned entries. It preserves the published season even if the calendar date falls outside it.

Location points describe named places. Survey dimensions describe estimated spawn extent; a point with length and width cannot reconstruct shoreline boundaries. Coverage and survey practice change. Counts measure published records. They do not estimate herring abundance or forecast spawning. DFO's source table also provides spawn-index estimates with separate interpretation requirements. The app exposes dates, location and survey dimensions. Abbreviated place names in records follow DFO.

Source and data included under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada). Import metadata in [data/status.json](data/status.json) records the edition, upstream CSV address, retrieval date and SHA-256 of the original bytes. The field dictionary is linked in the application. Filters live in the address fragment for sharing. They are processed in this tab and do not go to DFO.

## Expand or customize

Set `default_pair` in [data/settings.json](data/settings.json) to the two record keys from a ruler link, earlier season first, separated by a dot. Build regenerates all eligible pairs from the current capture. If the preset disappears, the first match by location name opens instead. In the same file, edit `comparison` to choose another default pair of location codes, choose another default region, or add a featured place by its exact DFO location code, readable name and URL slug. All imported location codes are searchable regardless of the preset list. Build creates a crawlable history, source-linked summary, accessible records table and sitemap entry for each featured place.

DFO publishes annually. The Pages workflow checks the official catalogue each March, June, September and December, retrieves its English CSV, and validates the schema and season coverage before publishing. The retrieval date changes when the CSV is successfully retrieved and validated. The edition changes when DFO publishes a new edition. Run the workflow on demand with `refresh` set to `true`, or run the commands below. To import a specific reviewed release manually, set its English CSV URL and edition in settings and run the importer without `--discover`. The importer keeps the complete original CSV in a compressed source snapshot. The Git history preserves earlier versions. The normal build is offline.

```sh
python3 scripts/import_data.py --discover
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 -m pip install -r tests/browser-requirements.txt
python3 -m playwright install chromium
python3 tests/browser_smoke.py
python3 -m http.server 8000 --directory dist
```

The existing Pages workflow checks pull requests and deploys successful builds on main. The CoolCode hub registers the tool, points to the place-history directory and reads the retrieval date and record count from the public data/status.json file.
