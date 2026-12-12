# Browser ingestion

POST /api/v1/collect with a JSON string in a text/plain body. The browser sends Origin. Use the generated script for cross-origin requests.

Required fields are project and id (UUIDs), path (absolute path up to 512 characters), time (ISO UTC within one day of server time) and kind (view, load or error). Only load requires and accepts duration in whole milliseconds from 0 through 300000. Additional fields are rejected.

204 indicates acceptance including duplicates. 400 means invalid input, 403 means missing or mismatched origin or project, 413 means missing length or over 2048 bytes and 429 indicates the process-local limit of 600 requests per project per fixed minute or saturation of the project limiter. No guaranteed delivery or retry in this SDK yet.

Version 0.2 also accepts visitor and visit as a UUID pair, optional source, pulse heartbeats, numeric value for LCP, INP, CLS and scroll, and normalized x/y for click. Click and scroll require an enabled project, session identifiers and boxes containing up to 30 four-integer viewport rectangles in percentage units. Archived projects reject submissions.
