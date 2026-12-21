# Herring Shore

[Open Herring Shore](https://coolcode.ca/herringshore/) to explore recorded Pacific herring spawning along the British Columbia coast. The calendar places reported start dates against DFO herring seasons. Pick a mark to inspect its record, or search by location name or numeric DFO code. Each result lists the reported length along shore and width across shore in metres. The chart and record browser work entirely with static files.

<!-- coolcode:guide -->
The calendar opens on the Strait of Georgia. Search a location or select a mark to see its original survey method, dates and shoreline dimensions. Records without start dates remain in the table.
<!-- /coolcode:guide -->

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

Edit [data/settings.json](data/settings.json) to choose another default pair of location codes, choose another default region, or add a featured place by its exact DFO location code, readable name and URL slug. All imported location codes are searchable regardless of the preset list. Build creates a crawlable history, source-linked summary, accessible records table and sitemap entry for each featured place.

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
