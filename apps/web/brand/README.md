# Brand source assets

Masters. **Not** served — `apps/web/public/` is copied verbatim into `dist/`, so
anything that lives there ships on every deploy whether a page references it or
not. Derived, right-sized copies go in `public/`; the originals stay here.

| Master                 | Derived (`public/`)   | Used for                          |
| ---------------------- | --------------------- | --------------------------------- |
| `lumora-mark-1254.png` | `lumora-mark-96.webp` | Sidebar + marketing nav (28–32 px) |
|                        | `lumora-mark-96.png`  | `apple-touch-icon`                 |
|                        | `favicon-64.png`      | Browser tab                        |
|                        | `lumora-og.jpg`       | Open Graph / Twitter card          |

Regenerate after editing a master:

```sh
cd apps/web
sips -Z 96 brand/lumora-mark-1254.png --out public/lumora-mark-96.png
cwebp -q 85 public/lumora-mark-96.png -o public/lumora-mark-96.webp
sips -Z 64 brand/lumora-mark-1254.png --out public/favicon-64.png
sips -Z 1200 -s format jpeg -s formatOptions 82 brand/lumora-mark-1254.png --out public/lumora-og.jpg
```
