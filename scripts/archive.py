"""Create and check the downloadable illustrated exercise library."""
import json
import zipfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
catalog = json.loads((root / 'public/exercises.json').read_text(encoding='utf-8'))
target = root / '吉伊卡哇教学图.zip'
n = 0
with zipfile.ZipFile(target, 'w', compression=zipfile.ZIP_STORED) as archive:
    for kind, parts in catalog.items():
        for body, groups in parts.items():
            for equipment, moves in groups.items():
                for move in moves:
                    n += 1
                    entry = f"教学图/{kind}/{body}/{equipment}/{n:03}-{move['name']}.webp"
                    archive.write(root / 'public' / move['poster'].lstrip('/'), entry)
with zipfile.ZipFile(target) as archive:
    names = archive.namelist()
    assert len(set(names)) == n and archive.testzip() is None
    print(f"Verified {n} posters.", names[0], names[-1])
