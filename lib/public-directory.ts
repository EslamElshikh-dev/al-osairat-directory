import { cache } from 'react';
import { listings } from '@/lib/data';
import {
  canonicalCoverageHasReleaseParity,
  canonicalSnapshotHasReleaseParity,
} from '@/lib/canonical-parity';
import { mergeDirectoryListings } from '@/lib/directory-query';
import {
  getCanonicalDirectoryCoverage,
  getCanonicalDirectoryListings,
  PUBLIC_CANONICAL_READS_ENABLED,
} from '@/lib/directory-repository';
import { applyListingOverrides } from '@/lib/listing-overrides';
import { getPublishedListings } from '@/lib/published-listings';

export const getPublicDirectoryListings = cache(async function getPublicDirectoryListings(requireComplete = false) {
  const [publishedListings, baseListings] = await Promise.all([
    getPublishedListings({ requireComplete }),
    applyListingOverrides(listings, requireComplete),
  ]);

  const releaseListings = mergeDirectoryListings(baseListings, publishedListings);

  if (!PUBLIC_CANONICAL_READS_ENABLED) return releaseListings;

  const canonicalCoverage = await getCanonicalDirectoryCoverage();
  if (!canonicalCoverage || !canonicalCoverageHasReleaseParity(canonicalCoverage, releaseListings)) {
    return releaseListings;
  }

  const canonicalListings = await getCanonicalDirectoryListings();
  if (canonicalListings && canonicalSnapshotHasReleaseParity(canonicalListings, releaseListings)) {
    const releaseById = new Map(releaseListings.map(item=>[item.id,item]));
    return canonicalListings.map(item => {
      const release = releaseById.get(item.id);
      return { ...item, imagePaths: release?.imagePaths || item.imagePaths, publication: release?.publication };
    });
  }

  return releaseListings;
});
