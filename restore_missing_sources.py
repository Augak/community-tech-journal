#!/usr/bin/env python3
"""Restore three archived source files and verify their exact bytes."""
import argparse, base64, gzip, hashlib
from pathlib import Path

FILES = {
    'src/main.jsx': (30335, '57bae76c46d897a58f8d7961c2c0c9ffcacea5639f8b50c0dd625c6b9af7013a', ['recovery/source-data/main.jsx.gz.b64.part-01', 'recovery/source-data/main.jsx.gz.b64.part-02', 'recovery/source-data/main.jsx.gz.b64.part-03']),
    'src/styles.css': (25196, '8e71228fa4009f2f59efe68fce21dc00489a13077ae1a2cdfdbaf8ed7e444040', ['recovery/source-data/styles.css.gz.b64.part-01', 'recovery/source-data/styles.css.gz.b64.part-02']),
    'pnpm-lock.yaml': (33886, 'c6d426122b8e0494ae96bdce2ad6654ec646558a9f9dfe06c94af6e7e52e438e', ['recovery/source-data/pnpm-lock.yaml.gz.b64.part-01', 'recovery/source-data/pnpm-lock.yaml.gz.b64.part-02', 'recovery/source-data/pnpm-lock.yaml.gz.b64.part-03']),
}
ARCHIVE = Path(__file__).resolve().parent

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, default=ARCHIVE, help="destination project root (default: script directory)")
    args = parser.parse_args()
    root = args.root.resolve()
    for rel, (expected_size, expected_sha, chunks) in FILES.items():
        encoded = ''.join((ARCHIVE / chunk).read_text(encoding='ascii').strip() for chunk in chunks)
        content = gzip.decompress(base64.b64decode(encoded, validate=True))
        actual_sha = hashlib.sha256(content).hexdigest()
        if len(content) != expected_size or actual_sha != expected_sha:
            raise SystemExit(f'Integrity check failed for {rel}')
        destination = root / rel
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_bytes(content)
        if destination.read_bytes() != content:
            raise SystemExit(f'Write verification failed for {rel}')
        print(f'RESTORED {rel} ({len(content)} bytes, sha256 {actual_sha})')
    print('All three files restored and verified.')

if __name__ == '__main__':
    main()
