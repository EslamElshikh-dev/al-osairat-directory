import { categoryById, type DirectoryListing } from './data';
import { googleMapsHref, hasListingMap, phoneHref, whatsappHref } from './site';

// Keep the full public records on the server. Only the current page gets previews.
export function listingPreview(listing: DirectoryListing) {
  const { id, title, slug, category, subCategory, village, location, hours } = listing;
  return {
    id, title, slug, category, village, location, hours,
    specialty: subCategory || categoryById[category].shortLabel,
    phone: phoneHref(listing.phone),
    whatsapp: whatsappHref(listing),
    map: hasListingMap(listing) ? googleMapsHref(listing) : undefined,
  };
}

export type ListingPreview = ReturnType<typeof listingPreview>;
