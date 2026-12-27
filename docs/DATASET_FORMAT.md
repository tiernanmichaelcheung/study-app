# Dataset format v1

A plain JSON set:

```json
{
  "schemaVersion": 1,
  "id": "ports",
  "name": "Ports",
  "version": 1,
  "cards": [
    {
      "id": "https",
      "front": { "text": "HTTPS default port?" },
      "back": { "text": "443", "acceptedAnswers": ["four four three"] },
      "tags": ["networking"]
    }
  ]
}
```

Each side must have nonblank text and/or at least one raster image path. A side can include both. Images are paths like `media/flag.png`; PNG/JPEG/GIF/WebP only, 10 MB per image. No SVG, remote URLs or Base64 in questions. Up to 8 images per side. Accepted alternatives apply when that side is the answer. Written grading normalizes Unicode, whitespace and case; it does not automatically accept synonyms or misspellings.

Card IDs are stable inside a set; do not reuse an ID for a fundamentally different question. Dataset IDs are globally unique within the application. Increment `version` on any shared content change. `schemaVersion` changes only with a new contract supported by the app.

## Import formats

- CSV or TSV: precisely two nonempty columns (front/back), optional header `front,back`. Quote fields that contain commas or newlines. Bulk paste uses tabs.
- JSON: dataset schema above, without file references unless using ZIP.
- ZIP: root `dataset.json` plus all referenced images at their relative paths. Personal imports get a new dataset ID.
- In-app editor: stores images and exports the same portable ZIP format.

## Shared data

Use the separate study-datasets repo. Its publisher validates the same v1 format, computes SHA-256, writes immutable version paths and generates catalog.json. The catalog URL is the one entered in Settings. Keep `scripts/schema.mjs` in the dataset repo and `platform/contracts/study.ts` aligned when evolving the schema.

Shared sets are not edited in place on a device; make an editable copy. An update may preserve stars for deleted IDs for future reinstatement. The source publisher must increase the set version for content changes or the app will consider the installed set current.
