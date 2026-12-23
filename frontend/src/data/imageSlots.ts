export interface ImageSlotEntry {
  readonly id: string;
  readonly page: string;
  readonly aspectRatio: string;
  readonly recommendedPx: string;
  readonly purpose: string;
  readonly alt: string;
  /** Exact file name to drop in `frontend/public/images/slots/`. */
  readonly fileName: string;
}

/**
 * Registry of every approved image slot in the app.
 * Drop a real image at `frontend/public/images/slots/<fileName>` and the
 * slot components automatically pick it up with no code change; until then
 * they render their neutral placeholder.
 */
export const IMAGE_SLOTS = [
  {
    id: "login-visual",
    page: "Login (/login)",
    aspectRatio: "4:5",
    recommendedPx: "800 x 1000",
    purpose: "Side panel visual on the login page, hidden on mobile.",
    alt: "Factory production floor overview",
    fileName: "login-visual.png",
  },
  {
    id: "empty-generic",
    page: "Empty states (all list views)",
    aspectRatio: "1:1",
    recommendedPx: "400 x 400",
    purpose: "Quiet illustration beside empty-state messages and next actions.",
    alt: "No records to display",
    fileName: "empty-generic.png",
  },
  {
    id: "error-403",
    page: "Forbidden (/forbidden)",
    aspectRatio: "4:3",
    recommendedPx: "800 x 600",
    purpose: "Visual for the 403 Forbidden state.",
    alt: "Access restricted",
    fileName: "error-403.png",
  },
  {
    id: "error-404",
    page: "Not found (not-found)",
    aspectRatio: "4:3",
    recommendedPx: "800 x 600",
    purpose: "Visual for the 404 Not Found page.",
    alt: "Page not found",
    fileName: "error-404.png",
  },
  {
    id: "error-500",
    page: "Server error (error)",
    aspectRatio: "4:3",
    recommendedPx: "800 x 600",
    purpose: "Visual for the 500 error boundary.",
    alt: "Something went wrong",
    fileName: "error-500.png",
  },
  {
    id: "user-avatar",
    page: "App shell user menu, user drawer",
    aspectRatio: "1:1",
    recommendedPx: "256 x 256",
    purpose: "User profile photo; falls back to initials when no image is set.",
    alt: "User profile photo",
    fileName: "user-avatar.png",
  },
  {
    id: "sku-thumbnail",
    page: "Orders (/orders/new, /orders/[id]) and SKU configuration (/admin/organization)",
    aspectRatio: "1:1",
    recommendedPx: "256 x 256",
    purpose: "Product/SKU thumbnail in order forms and SKU lists.",
    alt: "Product thumbnail",
    fileName: "sku-thumbnail.png",
  },
  {
    id: "inventory-item-thumbnail",
    page: "Inventory stock (/inventory/stock)",
    aspectRatio: "1:1",
    recommendedPx: "256 x 256",
    purpose: "Finished-goods SKU thumbnail in inventory stock lists.",
    alt: "Inventory item thumbnail",
    fileName: "inventory-item-thumbnail.png",
  },
  {
    id: "brand-logo-full",
    page: 'BrandLogo variant="full" (landing navbar and footer, sidebar, login, error pages)',
    aspectRatio: "4:1",
    recommendedPx: "480 x 120",
    purpose: "Full FactoryOS wordmark with mark; replaces the inline SVG mark when supplied.",
    alt: "FactoryOS",
    fileName: "brand-logo-full.png",
  },
  {
    id: "brand-logo-mark",
    page: 'BrandLogo variant="mark" (collapsed sidebar, compact contexts)',
    aspectRatio: "1:1",
    recommendedPx: "128 x 128",
    purpose: "Square FactoryOS brand mark; replaces the inline SVG mark when supplied.",
    alt: "FactoryOS",
    fileName: "brand-logo-mark.png",
  },
] as const satisfies readonly ImageSlotEntry[];

export type ImageSlotId = (typeof IMAGE_SLOTS)[number]["id"];

export type ImageSlotDefinition = (typeof IMAGE_SLOTS)[number];

const IMAGE_SLOT_MAP: Record<ImageSlotId, ImageSlotDefinition> = Object.fromEntries(
  IMAGE_SLOTS.map((slot) => [slot.id, slot]),
) as Record<ImageSlotId, ImageSlotDefinition>;

export function getImageSlot(id: ImageSlotId): ImageSlotDefinition {
  return IMAGE_SLOT_MAP[id];
}

export const IMAGE_SLOTS_PUBLIC_DIR = "frontend/public/images/slots";

export function getImageSlotAssetUrl(id: ImageSlotId): string {
  return `/media/image-slots/${id}`;
}
