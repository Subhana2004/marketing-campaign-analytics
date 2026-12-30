# Marketing Campaign Performance & Budget Efficiency

[Open the live interactive dashboard](https://marketing-campaign-analytics.vercel.app/)

**Business analytics portfolio project — SQLite, Python, Excel, Power BI-ready data.**  
Which campaigns draw the largest share of ad cost, and which require investigation before the budget is moved?

This analysis uses the first time-ordered Parquet shard of Criteo's public, anonymized display-ad impressions. It intentionally uses **no AI or ML models**. It recreates ad-performance metrics in SQL, checks them against independent raw-source totals, and presents the campaign-level budget review in an Excel dashboard. The aggregate export and DAX setup guide support building the same analysis in Power BI.

## Results from the analyzed shard

| KPI | Observed result |
|---|---:|
| Impression rows | 2,850,000 |
| Campaigns | 670 |
| Clicks | 1,000,359 |
| Click-through rate | 35.10% |
| Unique attributed conversions | 50,698 |
| Attributed conversions per impression | 1.78% |
| Total transformed cost | 787.559 units |
| Transformed cost per attributed conversion | 0.01553 units |

The source has been sub-sampled and anonymized; these are **sample-specific metrics**, not benchmarks for live digital advertising. The cost values are transformed and **not real currency or spend**; the dataset does not provide genuine revenue, so financial ROI/ROAS cannot be calculated. The publisher's descriptive dataset-wide conversion headline does not reconcile to the unique ID count in the current first Parquet shard; this report uses only observed records and an explicitly defined attribution rule.

### What the analysis suggests

* **Prioritize campaigns 30491418 and 5061834 for review.** Together they account for 7.05% of observed transformed cost but 1.38% of attributed conversion credit. Their transformed CPA is respectively 4.23x and 6.47x the portfolio baseline.
* **Campaigns 32368244 and 10341182 merit further assessment.** They represent 6.46% of observed cost and 9.55% of attributed conversions, with transformed CPA 0.72x and 0.63x baseline.
* **Use a minimum-volume gate before ranking.** Of 670 campaigns, only 65 reached the predefined comparison threshold (at least 10,000 impressions and 10 attributed conversions). Among eligible campaigns, 36 were flagged for investigation (CPA ≥1.5x baseline), 13 efficient candidates (≤0.75x), and 16 monitor.
* **Do not reallocate automatically.** This is an observational, transformed-cost analysis. Confirm objectives, audience mix, margins, true spend and attribution definitions, then test budget changes.

## Data source and scope

* Original dataset: [Criteo Attribution Modeling for Bidding Dataset](https://huggingface.co/datasets/criteo/criteo-attribution-dataset), Criteo AI Lab.
* Paper: Eustache Diemert, Julien Meynet, Pierre Galland and Damien Lefortier (2017), [Attribution Modeling Increases Efficiency of Bidding in Display Advertising](https://arxiv.org/abs/1707.06409).
* License: [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). The data and derived aggregates are shared for non-commercial educational use with attribution and the same license.
* Direct Parquet source: [first shard](https://huggingface.co/api/datasets/criteo/criteo-attribution-dataset/parquet/default/train/0.parquet).
* The analyzed first shard spans impression timestamps 0–462,194 seconds (~5.35 days). Day 6 is partial, so raw daily counts for Day 6 cannot be compared directly with full days. This is not a random representative sample of the full dataset.
* A row is one **impression**, not one order or user. Conversion flags may repeat before a single conversion. The analysis uses unique non-negative conversion IDs with both `conversion=1` and `attribution=1` and assigns each to its latest observed attributed impression. This prevents double-counting across campaigns and days; it does not infer new causal attribution. Conversion timestamps can follow the observed impression window, so daily reporting refers to impression cohorts.

## Pipeline

1. Download or place the original first shard as `raw/criteo-shard0.parquet` (not committed).
2. `analysis.py` reads only seven relevant fields in 100,000-row batches, validates fields, inserts original observations into in-memory SQLite, runs deduplication and grouped SQL, and independently reconciles totals using Python.
3. `sql/campaign_analytics.sql` uses CTEs, window functions, conditional conversion selection, joins and grouped aggregation.
4. Campaign, daily and campaign-by-day data feed the Excel workbook. Rates use ratios of sums, not averages of rates.
5. Review controls mark the campaign sample eligibility and compare CPA to the portfolio baseline. Workbook thresholds can be changed; default values match the CSV and snapshot findings above.

### Reproduce

```bash
python -m pip install -r requirements.txt
mkdir -p raw
curl -L "https://huggingface.co/api/datasets/criteo/criteo-attribution-dataset/parquet/default/train/0.parquet" -o raw/criteo-shard0.parquet
python analysis.py
```

For the dashboard artifact, open `outputs/Marketing_Campaign_Dashboard.xlsx` in Excel. The optional `build_dashboard.mjs` is the workbook authoring script; it requires the @oai/artifact-tool Node runtime. It creates a native workbook, formula-based campaign and daily schedules and two editable charts.

## Deliverables

* `outputs/campaign_metrics.csv`: one row per campaign, counts, transformed cost, calculated rates, cost/conversion shares, comparison eligibility, relative CPA and review flag.
* `outputs/campaign_day.csv`: one row per campaign and relative day; Power BI-ready additive totals.
* `outputs/daily_metrics.csv`: daily totals and rates.
* `outputs/eligible_campaigns.csv`: comparison population with review signals.
* `outputs/summary.json`: key metrics and source reconciliation.
* `outputs/validation_log.txt`: executable pipeline results.
* `outputs/Marketing_Campaign_Dashboard.xlsx`: Excel dashboard and audit tabs.
* `POWER_BI_SETUP.md`: import, model, DAX formulas and suggested visuals. **No native .pbix file is claimed.**

The raw Parquet shard and its individual user IDs are excluded from the repository. No raw event-level dataset is published with these deliverables.

## Skills demonstrated

SQL (CTEs, ROW_NUMBER window functions, GROUP BY, joins, NULLIF and data-quality checks), Python, Excel formulas/charts, marketing KPI reporting, cohort attribution, data reconciliation, and Power BI-ready data modeling.

## Suggested résumé bullets

- Analyzed 2.85M anonymized ad impressions across 670 campaigns using Python and SQL, deduplicating 50.7K attributed conversions and validating source-to-dashboard totals.
- Developed an Excel campaign-performance dashboard with CTR, conversion rate and transformed CPA metrics; identified 36 high relative-CPA campaigns for review using minimum-volume controls and documented a Power BI-ready data model.

No employment or commercial revenue-improvement claim is made.
