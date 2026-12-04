export {
  CATALOG_PAGE_SIZE,
  catalogKeys,
  useCatalogVariant,
  useCatalogVariantGallery,
  useSearchSuggestions,
} from "./queries";
export { useCatalogListing, type CatalogListingItem } from "./use-catalog-listing";
export { describeCatalogError } from "./errors";
export { CatalogScreen, toGridItem } from "./components/catalog-screen";
export { FeaturedProducts } from "./components/featured-products";
export { CatalogSearchBox } from "./components/catalog-search-box";
export { VariantDetailScreen } from "./components/variant-detail-screen";
export { CatalogGridSkeleton } from "./components/catalog-states";
export type { CatalogVariantCard, CatalogVariantDetail, SearchSuggestion } from "./types";
