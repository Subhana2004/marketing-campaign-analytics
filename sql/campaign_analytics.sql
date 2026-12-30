-- Criteo attribution log: first parquet shard, observed display impression cohort.
-- Input table impressions is loaded by analysis.py. Each row is an impression.
-- Assign each attributed conversion once, to its latest observed attributed impression.
-- This is deduplication of vendor-supplied attribution, not a new causal attribution model.
CREATE TEMP TABLE credited_conversions AS
WITH ranked AS (
  SELECT conversion_id, campaign, CAST(timestamp / 86400 AS INTEGER) + 1 AS day,
         ROW_NUMBER() OVER (
           PARTITION BY conversion_id ORDER BY timestamp DESC, rowid DESC
         ) AS rn
  FROM impressions
  WHERE attribution = 1 AND conversion = 1 AND conversion_id >= 0
)
SELECT conversion_id, campaign, day FROM ranked WHERE rn = 1;

CREATE TEMP TABLE campaign_day AS
WITH traffic AS (
  SELECT campaign, CAST(timestamp / 86400 AS INTEGER) + 1 AS day,
    COUNT(*) AS impressions, SUM(click) AS clicks,
    SUM(cost) AS transformed_cost
  FROM impressions GROUP BY 1,2
), conversions AS (
  SELECT campaign, day, COUNT(*) AS attributed_conversions
  FROM credited_conversions GROUP BY campaign, day
)
SELECT t.campaign, t.day, t.impressions, t.clicks, t.transformed_cost,
       COALESCE(c.attributed_conversions, 0) AS attributed_conversions
FROM traffic t LEFT JOIN conversions c
ON t.campaign=c.campaign AND t.day=c.day;

-- Aggregate before dividing, not average of campaign or daily rates.
CREATE TEMP TABLE campaign_metrics AS
WITH agg AS (
  SELECT campaign, SUM(impressions) AS impressions, SUM(clicks) AS clicks,
     SUM(transformed_cost) AS transformed_cost,
     SUM(attributed_conversions) AS attributed_conversions
  FROM campaign_day GROUP BY campaign
)
SELECT *, 1.0*clicks/NULLIF(impressions,0) AS ctr,
  1.0*attributed_conversions/NULLIF(impressions,0) AS attributed_conversion_rate,
  transformed_cost/NULLIF(clicks,0) AS transformed_cost_per_click,
  transformed_cost/NULLIF(attributed_conversions,0) AS transformed_cost_per_attributed_conversion
FROM agg;

CREATE TEMP TABLE daily_metrics AS
WITH agg AS (
  SELECT day, SUM(impressions) AS impressions, SUM(clicks) AS clicks,
     SUM(transformed_cost) AS transformed_cost,
     SUM(attributed_conversions) AS attributed_conversions
  FROM campaign_day GROUP BY day
)
SELECT *, 1.0*clicks/NULLIF(impressions,0) AS ctr,
  1.0*attributed_conversions/NULLIF(impressions,0) AS attributed_conversion_rate,
  transformed_cost/NULLIF(clicks,0) AS transformed_cost_per_click,
  transformed_cost/NULLIF(attributed_conversions,0) AS transformed_cost_per_attributed_conversion
FROM agg;
