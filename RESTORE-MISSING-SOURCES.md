# Restore the missing source files

The exact original bytes of the three missing files are stored as gzip-compressed, base64-encoded chunks under `recovery/source-data/`. No other project files are modified by the restore script.

From the repository root, run:

```sh
python3 restore_missing_sources.py
```

The script verifies each file's expected byte count and SHA-256 before writing, then verifies the written bytes. To restore into another checkout, run `python3 restore_missing_sources.py --root /path/to/checkout`.

The archived originals came from the matching local project source. After restoration, remove this recovery script, this document, and `recovery/source-data/` if you no longer need the archive.
