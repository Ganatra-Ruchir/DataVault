# Large-corpus training plan
Target: 100,000 additional distinct reviewed CSV tables. This is not a completed dataset count.
- GitTables: https://gittables.github.io/ (1M-table corpus; column semantics, not domain or chart-quality labels)
- SOTAB: https://webdatacommons.org/structureddata/sotab/v2/ (column semantic annotation)
- Add independently reviewed training, assessment, welfare, finance and operational tables, with chart suitability labels and source-family grouping.
Run python training/ingest-large-corpus.py manifest.jsonl profiles.sqlite --root /path/to/reviewed/csv --target 100000. The local input manifest must include path, family, domain, partition, source, license, licenseReviewed:true, containsPersonalData:false. Exact byte duplicates are excluded, family partition leakage rejected, and aggregate profiles persisted incrementally. The script exits nonzero until target reached. Near-duplicate detection, human label review, source permissions and large-corpus training integration are still required. This is a local ingestion utility, not a downloader or a completed large training job. No private records should be supplied.
The algorithm lab compares 12 methods using the existing 95 training examples and reused 14-family regression holdout. Run node training/run-algorithm-lab-v5.cjs. This is not a fresh independent benchmark; none is promoted.
