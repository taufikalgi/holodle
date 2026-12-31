# Smart Crop Agent - Frontend Integration

Admin-only endpoints that ask a vision model to generate avatar crop areas for
Avatar Mode.

## Authentication

Both endpoints require an admin session. Send either:

- the `holodle_session` HttpOnly cookie, or
- `Authorization: Bearer <jwt>`

When using the cookie from a browser, include credentials:

```ts
fetch(url, { method: "POST", credentials: "include" })
```

Non-admin users receive `403`.

## Endpoints

### Generate for one talent

```http
POST /api/v1/talent/{talentId}/areas/generate?dry_run=true&overwrite=false
```

| Query       | Type | Default | Behavior                                                        |
| ----------- | ---- | ------- | --------------------------------------------------------------- |
| `dry_run`   | bool | `true`  | `true` returns a preview and writes nothing.                    |
| `overwrite` | bool | `false` | With `dry_run=false`, replaces existing crops when `true`.      |

`dry_run` is disabled only by the literal value `false`. `overwrite` is enabled
only by the literal value `true`. Values are case-insensitive.

No request body is required.

### Generate for all invalid talents

```http
POST /api/v1/talent/areas/generate-missing?dry_run=true
```

Processes every talent that is not avatar-valid and replaces incomplete crop
sets. Valid talents are skipped. Failures are isolated per talent, so the
endpoint returns `200` even when some talents fail; check
`data.succeeded` / `data.failed`.

This endpoint calls the vision provider once per invalid talent. It can take a
while. Show a loading state and allow a generous client timeout.

## Response shape

All responses use the standard envelope:

```json
{
  "success": true,
  "message": "crop areas generated",
  "data": {}
}
```

Errors:

```json
{
  "success": false,
  "error": "internal server error",
  "code": "internal_error"
}
```

## Single talent response

Example dry-run response:

```json
{
  "success": true,
  "message": "crop areas generated",
  "data": {
    "talent_id": "b3c1e5d0-...",
    "total_generated": 8,
    "areas": [
      {
        "id": "",
        "x": 100,
        "y": 100,
        "w": 100,
        "h": 100,
        "difficulty": "hard"
      },
      {
        "id": "",
        "x": 300,
        "y": 100,
        "w": 100,
        "h": 100,
        "difficulty": "hard"
      },
      {
        "id": "",
        "x": 500,
        "y": 100,
        "w": 100,
        "h": 100,
        "difficulty": "hard"
      },
      {
        "id": "",
        "x": 100,
        "y": 300,
        "w": 100,
        "h": 100,
        "difficulty": "medium"
      },
      {
        "id": "",
        "x": 300,
        "y": 300,
        "w": 100,
        "h": 100,
        "difficulty": "medium"
      },
      {
        "id": "",
        "x": 500,
        "y": 300,
        "w": 100,
        "h": 100,
        "difficulty": "medium"
      },
      {
        "id": "",
        "x": 100,
        "y": 500,
        "w": 200,
        "h": 200,
        "difficulty": "easy"
      },
      {
        "id": "",
        "x": 400,
        "y": 500,
        "w": 200,
        "h": 200,
        "difficulty": "easy"
      }
    ],
    "dry_run": true
  }
}
```

Notes:

- Coordinates are integers in a `0..1000` space, not floats.
- `x + w <= 1000` and `y + h <= 1000`.
- `id` is empty in dry-run responses. Committed areas get real IDs.
- The backend requires at least **3 hard, 3 medium, 2 easy** areas, matching
  Avatar Mode's validity filter. It may return more than 8.
- Areas are not guaranteed to be sorted; group or label them by `difficulty` in
  the UI.

### Rendering previews

The avatar image lives in the talent record (`avatar_url`, falling back to
`image_url`). To draw a crop box as CSS percentages:

```ts
const left = (area.x / 1000) * 100;
const top = (area.y / 1000) * 100;
const width = (area.w / 1000) * 100;
const height = (area.h / 1000) * 100;
```

Use a relatively positioned container around the image and absolutely
positioned boxes.

## Batch response

```json
{
  "success": true,
  "message": "batch crop generation complete",
  "data": {
    "processed": 3,
    "succeeded": 2,
    "failed": 1,
    "details": [
      {
        "talent_id": "t1",
        "talent_name": "Gura",
        "success": true,
        "areas_count": 8
      },
      {
        "talent_id": "t2",
        "talent_name": "Pekora",
        "success": true,
        "areas_count": 9
      },
      {
        "talent_id": "t3",
        "talent_name": "Korone",
        "success": false,
        "areas_count": 0,
        "error": "talent avatar image missing or invalid"
      }
    ]
  }
}
```

In dry-run batch mode, `areas_count` reflects the preview count and nothing is
saved.

## Errors

| Status | `code`            | Meaning                                              |
| ------ | ----------------- | ---------------------------------------------------- |
| 400    | `bad_request`     | Missing talent ID in the path.                       |
| 401    | `unauthorized`    | Missing or invalid session/token.                    |
| 403    | `forbidden`       | Authenticated but not an admin.                      |
| 404    | `not_found`       | Talent does not exist.                               |
| 429    | `rate_limited`    | Too many requests; respect `Retry-After`.            |
| 500    | `internal_error`  | Vision failure, insufficient crops, invalid avatar, existing-crop conflict, or unexpected error. |

The agent-specific failures are currently collapsed into `500
internal_error`. The frontend should show a generic failure message and log the
response for the admin. The batch endpoint still reports per-talent error text
inside `data.details`.

Common `500` cases:

- The talent has no avatar/image URL.
- The vision provider is unavailable, times out, or returns bad JSON.
- Fewer than 3 hard / 3 medium / 2 easy crops were produced.
- `dry_run=false` and `overwrite=false` while the talent already has crops.

## Recommended admin flow

1. Show the talent avatar with a **Generate preview** action.
2. Call `generate` with `dry_run=true`.
3. Render the returned areas as boxes over the avatar.
4. If the talent already has crops, warn before committing.
5. Call `generate` with `dry_run=false&overwrite=true` after confirmation.
6. For bulk repair, call `generate-missing` with `dry_run=true` first, show the
   summary, then repeat with `dry_run=false` after confirmation.

## TypeScript types

```ts
type Difficulty = "easy" | "medium" | "hard";

interface CropArea {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  difficulty: Difficulty;
}

interface CropGenerationResult {
  talent_id: string;
  total_generated: number;
  areas: CropArea[];
  dry_run: boolean;
}

interface TalentCropResult {
  talent_id: string;
  talent_name: string;
  success: boolean;
  areas_count: number;
  error?: string;
}

interface BatchGenerationSummary {
  processed: number;
  succeeded: number;
  failed: number;
  details: TalentCropResult[];
}

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string;
  code?: string;
}
```

## Client helpers

```ts
async function generateCrops(
  talentId: string,
  options: { dryRun?: boolean; overwrite?: boolean } = {},
): Promise<ApiResponse<CropGenerationResult>> {
  const params = new URLSearchParams({
    dry_run: String(options.dryRun ?? true),
    overwrite: String(options.overwrite ?? false),
  });

  const res = await fetch(
    `/api/v1/talent/${encodeURIComponent(talentId)}/areas/generate?${params}`,
    { method: "POST", credentials: "include" },
  );
  return res.json();
}

async function generateMissingCrops(
  dryRun = true,
): Promise<ApiResponse<BatchGenerationSummary>> {
  const res = await fetch(
    `/api/v1/talent/areas/generate-missing?dry_run=${dryRun}`,
    { method: "POST", credentials: "include" },
  );
  return res.json();
}
```
