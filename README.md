# DataVault — Local data quality auditor

A privacy-first, dependency-free CSV quality workspace. The initial implementation deliberately focuses on measurable data-quality checks instead of claiming an unbuilt enterprise security platform.

## Run
```sh
python -m http.server 8000
```
Open http://localhost:8000 in a modern browser. Choose a comma-separated CSV with a header, or use the included synthetic sample.

## Features
- Exact duplicate-record counts, excluding malformed-width records.
- Missing-cell and column-completeness summaries; whitespace-only cells count as missing, zero does not.
- Filter columns by missing values, header problems or any issue; sort by missing count or coverage without changing the overall audit or full JSON export.
- Configurable dataset acceptance criteria: minimum cell completeness, maximum duplicate rows and maximum malformed rows. Header problems always fail their own check. Results are explicit pass, fail or insufficient evidence; thresholds are editable suggestions, not standards. The exported audit remains aggregate-only and independent of acceptance settings.
- Malformed-width rows, blank headers and case-insensitive duplicate headers.
- Local correction guide: identify missing-cell column positions, repeated records and malformed-width records. Filter by issue type; browse 25 issues per page. Positions are 1-based logical data records after the header, not physical lines. The aggregate JSON export excludes original values and record positions.
- Quoted commas, escaped quotes, multiline fields, BOM and CRLF support.
- Summary-only JSON export; original filenames, headers and cell values are not included.
- Download a standalone, print-friendly HTML review of the current acceptance criteria, decision, totals and column completeness. It contains no raw records or record positions; open locally and use the browser Print command for PDF. Invalid criteria disable the review export, and unknown data is clearly identified.
- Local processing; no server API, persistence, analytics, external script dependencies or account.
- Lavender and ink visual identity, responsive metric cards, keyboard-accessible controls and reduced-motion support.

## Definitions and limitations
The first nonblank record is the header. Unquoted completely empty lines are ignored. Rows of inconsistent width are counted separately and excluded from duplicate and completeness metrics. Duplicate rows are exact repeated records after their first appearance. Missing cells are empty or whitespace-only. Completeness is the proportion of nonmissing cells among correctly sized data rows; no valid rows produces N/A. Header flags count affected columns, not duplicate groups.

The parser rejects malformed quoting rather than guessing. Maximum 2 MB file / 2 million characters, 20,000 records, 100 columns. CSV only, comma delimiter, no Excel formulas or type inference. Quality flags do not establish the truth of data or certify regulatory compliance. Browser-local processing is not encryption or a security certification; exported aggregate statistics may still be sensitive. Use synthetic or authorized files.

## Verify
```sh
node --check ui.js
node --test tests/*.test.cjs
```
The unit suite covers CSV quoting, missing values, row width, duplicate headers, exact metrics, limits and aggregate-only reporting. Browser checks in CI use a loopback-only test server and synthetic CSV files. They exercise file selection, invalid input, clear/reset, export, filters and sorting, configurable acceptance criteria, correction filters and pagination, printable review download, keyboard controls, responsive widths from 320 to 1440px, reduced motion and outbound-network isolation. Run the browser suite locally with Node 22: `npm install --no-save --ignore-scripts playwright@1.64.0`, `npx playwright install chromium`, then `node tests/browser.cjs`. Visual review and hosted smoke testing are separate release requirements.

## Design rules
Canvas #F0EEF7; paper #FCFBFF; dark ink #27243C; primary and focus #5942B3; control border #8674B4; decorative border #D8D1E8; soft selection #E8E1FF. Use purple for interactive emphasis, not every metric; use semantic warning text for errors and reserve the atmospheric dark gradient for the hero. Finite animation only. Keep data tables directly labeled and preserve reduced-motion behavior.

## Roadmap
Future optional work: schema comparison, column-specific validation rules and larger-file processing. The original concept (enterprise DLP, behavioral analytics and compliance) is not implemented and is outside this local MVP.

## Nexus semantic intelligence (schema-nb-1)
The default dashboard uses a local multinomial naive Bayes classifier trained on 44 labeled schema examples (7 published schema descriptions and 37 synthetic examples). No raw Kaggle or UCI records were downloaded. The Kaggle-origin absenteeism schema was obtained from its public Hugging Face catalog. The training corpus, provenance, synthetic holdout and evaluation are in training/. Run node training/train.cjs to reproduce the training and holdout classification. Twelve authored held-out examples and four authored unknown schemas are smoke tests only, not an independent generalization benchmark. Model scores are uncalibrated. Unknown domains fall back to general profiling; users may select a domain manually. Deterministic domain metrics run locally and abstain when required fields or attendance code mappings are unavailable. Attendance supports long format and ISO-date wide format; recorded P/A rate is not a roster-based attendance rate. No remote AI service or user data training. Legacy CSV audit remains at audit.html.

## Semantic model V2 experimental training and release gate

V2 uses word, character trigram and adjacent-word features, class-balanced frequency estimates, score/margin abstention, and threshold search. It adds eight documented schemas from six dataset families to the V1 corpus (52 total labeled examples). Source-family cross-validation and seven perturbation variants test missing columns, damaged/abbreviated labels, punctuation, casing, order and irrelevant columns. The 98 stress cases are correlated variants, not 98 independent datasets. A separate CSV-header holdout contains 10 directly retrieved headers from nine source families, with blob hashes and source URLs. The consensus model is deliberately conservative. None of the experimental candidates meets the release target. Production continues to use V1; V2 and consensus are research artifacts, not browser-integrated replacements.

Run:

    node training/train-v2.cjs
    node training/validate-release.cjs

The second command exits nonzero until the release gate is met. Current observed results: V1 66/98 versus V2 72/98 on stress cases; V2 selective precision 49/68, below V1 37/43. On actual CSV headers V1 7/10, V2 8/10, consensus 7/10. Consensus classified two of five supported-domain tables and correctly rejected five out-of-scope tables. None supports a 99% real-world claim. Target: >=99% measured accuracy, >=80% coverage of known domains, >=99% unknown rejection, at least 300 independent source families; a stronger statistically justified and domain-balanced evaluation is required before any accuracy guarantee. Public schemas were obtained from documentation or CSV headers; bulk raw-data acquisition and column value profiling remain unexecuted. Do not tune on the final holdout. Dataset license and provenance review must precede expanded ingestion.

## V3 public table profiling experiment

Added 36 public CSV tables (3,009 sampled rows) from Rdatasets and public attendance repositories; some attendance examples are explicitly synthetic or provenance-unverified. Only aggregate profiles, headers, URLs and blob SHAs are committed, not raw rows. See training/public-profiles-batch{1,2,3}.json and training/profile-split-v3.json. Eight dataset families (668 sampled rows) are reserved for testing; 28 additional profiled families (2,341 sampled rows) join the 52 existing schema examples in the 80-example training corpus. Features include header tokens, character trigrams, numeric/date/binary/text patterns and attendance-status ratios. No user-uploaded or private office data is used. Source-specific license review remains necessary before distributing a trained production artifact. Sampling uses the first 100 data lines per file, or fewer for smaller files; it is not a representative random sample.

Run node training/train-v3.cjs to reproduce evaluation; add --gate to enforce the blocked release. The candidate scores 6/8 on the reserved profile holdout versus V2 5/8. Development family-held-out accuracy is 6/28, and previous CSV regression is 7/10 versus V2 8/10. Header-only and profile-aware predictions tie on the reserved holdout, so benefit from row-pattern features is unproven. The model remains experimental, and production continues to use V1. No 99% accuracy claim is supported.

## V4 opt-in browser preview
The deployed dashboard offers a V4 experimental model selector. V1 remains the default; in V4 mode automatic domain-specific KPIs are withheld until the user explicitly chooses a domain or confirms a supported model suggestion. Browser inference uses the exact checked-in V4 trained artifact and a bounded 2,000-row local profile. No dataset leaves the worker. Model scores are uncalibrated and the holdout result is 6/14; the production classification release gate remains blocked. Preview availability is not certification or promotion of V4 as the default.
