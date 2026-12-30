# Power BI setup: campaign performance

This is an implementation guide to recreate the verified Excel dashboard in Power BI Desktop. There is no native Power BI project or published Power BI dashboard in this repository.

## Load the prepared facts

1. Power BI Desktop → **Get data → Text/CSV** → `outputs/campaign_day.csv`.
2. Name the table `CampaignDay`. In Power Query, assign data types:
   - `campaign`: Text (identifier)
   - `day`: Whole number (relative day, not a calendar date)
   - `impressions`, `clicks`, `attributed_conversions`: Whole number
   - `transformed_cost`: Decimal number; do not format as currency.
3. Check that `campaign` + `day` identifies unique rows. Conversion credit has already been deduplicated globally by the SQL pipeline.
4. Load the table. All additive measures use the same grain, so no cross-fact joins are required. The date slicer is the relative day field, with Day 6 marked partial.
5. Optionally create a separate Campaign dimension with unique `campaign` and a separate RelativeDay dimension, then connect them one-to-many to the fact table. If dimensions are used, change the REMOVEFILTERS argument in the portfolio baseline measure to the campaign dimension.

## Measures (Modeling → New measure)

```DAX
Impressions = SUM(CampaignDay[impressions])
Clicks = SUM(CampaignDay[clicks])
Attributed Conversions = SUM(CampaignDay[attributed_conversions])
Transformed Cost = SUM(CampaignDay[transformed_cost])
Campaign Count = DISTINCTCOUNT(CampaignDay[campaign])
CTR = DIVIDE([Clicks], [Impressions])
Attributed Conversion Rate = DIVIDE([Attributed Conversions], [Impressions])
Transformed CPC = DIVIDE([Transformed Cost], [Clicks])
Transformed CPA = DIVIDE([Transformed Cost], [Attributed Conversions])
Portfolio CPA = CALCULATE([Transformed CPA], REMOVEFILTERS(CampaignDay[campaign]))
Relative CPA = DIVIDE([Transformed CPA], [Portfolio CPA])
Cost Share = DIVIDE([Transformed Cost], CALCULATE([Transformed Cost], REMOVEFILTERS(CampaignDay[campaign])))
Attributed Conversion Share = DIVIDE([Attributed Conversions], CALCULATE([Attributed Conversions], REMOVEFILTERS(CampaignDay[campaign])))
Review Flag =
    IF(
        [Impressions] < 10000 || [Attributed Conversions] < 10,
        "Insufficient sample",
        SWITCH(TRUE(),
            [Relative CPA] >= 1.5, "Investigate",
            [Relative CPA] <= 0.75, "Efficient candidate",
            "Monitor"
        )
    )
```

Percent format: CTR, Attributed Conversion Rate and both shares. Use whole numbers for counts, 5 decimal places for CPA/CPC and 2 decimals for Relative CPA. The latter is a multiple (1.00x = portfolio baseline). All transformed-cost units are non-currency. DIVIDE returns blank when a denominator is zero; do not replace those blanks with zero.

## Dashboard visual specification

| Visual | Fields and settings |
|---|---|
| KPI cards | Impressions, Clicks, CTR, Attributed Conversions, Transformed Cost, Transformed CPA |
| Line chart | Relative day on X, Impressions on Y; subtitle notes partial day 6 |
| Clustered bar | Campaign, Cost Share and Attributed Conversion Share; top 10 campaigns by Transformed Cost |
| Campaign review matrix | Campaign, Impressions, Attributed Conversions, Transformed Cost, Relative CPA, Review Flag; sort by descending Transformed Cost |
| Controls | Relative day and campaign slicers; minimum volume applied to Review Flag |

The top-ten visual should use a Top N visual filter (10 by Transformed Cost). Format high relative CPA rows in soft red and efficient candidates in soft green; low-volume rows remain neutral. All visuals should note the source is anonymized and sampled, and no real financial ROI/ROAS can be calculated.

## Validate before publication

With all campaign and day filters cleared, verify 2,850,000 impressions, 1,000,359 clicks and 50,698 unique credited conversions. CTR should be 35.10%; attributed conversions/impressions 1.78%; total transformed cost 787.559 units and transformed CPA 0.01553 units. The campaign matrix has 670 IDs. On day or campaign changes, totals and ratios should recalculate. The portfolio CPA retains the selected days but removes the individual campaign filter. Restrict attention to the observed cohort, not causal or monetary performance claims.
