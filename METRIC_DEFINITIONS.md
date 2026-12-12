# Metrics

The window covers the previous 24 hours by database receipt time. Views count unique view event IDs per project, including SPA pathname changes. Errors count error events including unhandled rejections. They do not measure affected people. Load time is the initial navigation loadEventEnd in milliseconds. The p75 is the sorted observation at rank ceiling(0.75 × count). This is distinct from LCP.

The insight count sums matching rules across projects. No events prompts an installation check. Any errors prompt reproduction. A p75 over 3000 ms with at least 20 load measurements prompts performance investigation. These are initial heuristics. Low traffic, consent, browser filtering and network loss can affect results.

## 0.2 reports

Browser IDs are per project and storage context. Active means a distinct ID with a view, pulse, click or scroll received in the previous 60 seconds. Pulses run every 20 seconds in visible tabs with activity in the last two minutes. A 30-minute event gap renews the session ID. Session duration spans first to last observed event in the rolling window. An ordered funnel counts distinct sessions reaching each successive exact path after the prior step by receipt time. Unrelated intermediate views are allowed. Source is a sanitized utm_source, a referring host, internal navigation or unknown. Reports show the top six values in each dimension.

Health is the rounded mean of available signals. Each performance signal uses min(100,100 × target / p75) with targets of 3000 ms load, 2500 ms LCP, 200 ms INP and 0.1 CLS. Browser signals require at least 20 respective measurements. Error health uses max(0,100 − 100 × errors / views) after 20 views. Availability is the percentage of observed checks with 2xx status. SEO starts at 100 and loses 15 per finding to a floor of zero. Both require enabled monitoring and a verified check less than 12 minutes old. Missing observations can bias comparisons. Scores are heuristics.
