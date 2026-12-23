# FactoryOS Image Slots

This document mirrors `frontend/src/data/imageSlots.ts`. No real image, stock photo, illustration, or logo file is shipped in this pass. Every approved slot renders a neutral placeholder (or the existing inline logo/initial avatar) until a real PNG is dropped into the folder below.

## Drop-in assets (no code change)

Place a file with the **exact file name** from the table in:

`frontend/public/images/slots/<file name>`

For example, to replace the login visual, save `login-visual.png` at `frontend/public/images/slots/login-visual.png`.

- All slots are read at runtime through `frontend/src/app/media/image-slots/[id]/route.ts` using `HEAD` (availability probe) and `GET` (image bytes) on `/media/image-slots/<id>`.
- Missing files return `204 No Content` for the probe and `204` for `GET` instead of a `404`, so the browser console stays clean while a slot is empty.
- `ImageSlot`, `BrandLogo`, and `UserAvatar` probe the slot once per browser session, fall back to the placeholder/logo/initials when absent, and automatically switch to `next/image` (`unoptimized`, `object-cover`, `alt` from the registry) when the file is present.
- No source edit, route edit, or import change is needed. Restart/deploy the Next.js server if the running server process cannot see a newly copied file; a normal production build includes `frontend/public/images/slots/`.
- The runtime process needs read access to `frontend/public/images/slots/`. Do not put private files there; anything in that folder is publicly readable through the route once present.
- Keep the documented aspect ratio and provide at least the recommended pixel size (2x recommended for retina). Crop/export as PNG with the exact name; the file name is case-sensitive.

## Approved slots

| ID | Location | Aspect ratio | Recommended px | Exact drop-in file name | Purpose | Alt text |
| --- | --- | --- | --- | --- | --- | --- |
| `login-visual` | Login (`/login`), right-hand side panel, hidden below `lg` | 4:5 | 800 x 1000 | `login-visual.png` | Side panel visual on the login page, hidden on mobile. | Factory production floor overview |
| `empty-generic` | Empty states (all list views via `EmptyState`) | 1:1 | 400 x 400 | `empty-generic.png` | Quiet illustration beside empty-state messages and next actions. | No records to display |
| `error-403` | Forbidden (`/forbidden`) | 4:3 | 800 x 600 | `error-403.png` | Visual for the 403 Forbidden state. | Access restricted |
| `error-404` | Not found (`not-found`) | 4:3 | 800 x 600 | `error-404.png` | Visual for the 404 Not Found page. | Page not found |
| `error-500` | Server error (`error`) | 4:3 | 800 x 600 | `error-500.png` | Visual for the 500 error boundary. | Something went wrong |
| `user-avatar` | App shell user menu, user drawer, `/account` header | 1:1 | 256 x 256 | `user-avatar.png` | User profile photo; falls back to initials when no image is set. | User profile photo |
| `sku-thumbnail` | Orders (`/orders/new`, `/orders/[id]`), orders list, and SKU configuration (`/admin/organization`) | 1:1 | 256 x 256 | `sku-thumbnail.png` | Product/SKU thumbnail in order forms and SKU lists (also rendered compact 40×40). | Product thumbnail |
| `inventory-item-thumbnail` | Inventory stock (`/inventory/stock`) | 1:1 | 256 x 256 | `inventory-item-thumbnail.png` | Finished-goods SKU thumbnail in inventory stock lists. | Inventory item thumbnail |
| `brand-logo-full` | `BrandLogo variant="full"` (landing navbar/footer, sidebar, login, error pages) | 4:1 | 480 x 120 | `brand-logo-full.png` | Full FactoryOS wordmark with mark; replaces the inline SVG mark when supplied. | FactoryOS |
| `brand-logo-mark` | `BrandLogo variant="mark"` (collapsed sidebar, compact contexts) | 1:1 | 128 x 128 | `brand-logo-mark.png` | Square FactoryOS brand mark; replaces the inline SVG mark when supplied. | FactoryOS |

Image slots are allowed only in the places listed here. Do not add a slot to a section whose only purpose is to show an image.

## Brand assets and favicon

- All logo usage goes through one `<BrandLogo variant="full|mark" tone="light|dark">` component. While `brand-logo-full.png` / `brand-logo-mark.png` are absent it draws the existing inline three-stroke FactoryOS mark (plus wordmark for `full`); once dropped into `public/images/slots/` the component swaps in the image automatically.
- **Favicon**: the app metadata icon slot is `frontend/src/app/icon.svg` (currently the inline FactoryOS mark, not a raster image). When the final brand files are delivered, replace `src/app/icon.svg` (or add `src/app/icon.png` at 512 x 512) as a single-file update. It is an app metadata asset rather than an `<ImageSlot>` and therefore is not part of `IMAGE_SLOTS`.

## Implementation notes

- **Registry**: `frontend/src/data/imageSlots.ts` is the single source of truth (`IMAGE_SLOTS`, `getImageSlot`, `ImageSlotId`, `fileName`, `getImageSlotAssetUrl`). Every entry has an explicit `fileName: "<id>.png"`; there are no `src` fields to edit.
- **`<ImageSlot id aspect? className? sizes? compact? />`**: while the PNG is absent it renders a neutral bordered placeholder with `role="img"` and the registry alt text as `aria-label`; in development it also shows `Image slot: {id}` so missing slots are obvious, while production hides that label. When the PNG is present it renders `next/image` with `fill`, `object-cover`, the documented `sizes`, and the registry alt. The `aspect` prop can override the registry ratio for a specific layout; `compact` switches to the small 40×40 `sku-thumbnail` variant.
- **`<BrandLogo variant="full|mark" tone="light|dark" size="sm|md|lg" href? />`**: the only logo renderer in the app. `href` defaults to `/` and `href={null}` renders a non-link span (used on `/dev/kit`).
- **`<UserAvatar name size? />`**: probes `user-avatar.png`; when present it renders the image in a rounded avatar, otherwise it falls back to initials from `getInitials(name)` in an `aria-hidden` circular badge.
- **Page placement**: `login-visual` is rendered by `LoginForm` inside the right-hand `<aside className="hidden ... lg:flex">`, so it is hidden below the `lg` breakpoint (including 360px mobile). `EmptyState` renders `empty-generic` at `1:1`; `ErrorPageView` renders `error-403`, `error-404`, or `error-500` at `4:3` inside the error frames that also render `BrandLogo`.
- **Dev showcase**: `/dev/kit` displays `BrandLogo` variants/sizes/tones and an `ImageSlot` example alongside the rest of the shared UI kit; it is unavailable in production.

## Rules for adding real assets later

1. Export the approved asset as a PNG with the exact file name from the table above and place it in `frontend/public/images/slots/`.
2. Never commit stock photos, illustrations, or logo files in a placeholder-only phase.
3. Keep the documented aspect ratio and provide at least the recommended pixel size (2x recommended for retina).
4. Verify the slot in the browser (placeholder disappears, alt text is correct, layout does not shift) and update no code.
5. For logos, do not import logo files directly in pages; `BrandLogo` remains the only renderer.
