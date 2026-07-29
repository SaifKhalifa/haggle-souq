import type { Listing, ShopAccent } from "../../../data/types";
import { ACCENT_CLASSES } from "../../../lib/accent";

interface ListingCardProps {
  listing: Listing;
  accent: ShopAccent;
  onMakeOffer: (listing: Listing) => void;
}

export function ListingCard({ listing, accent, onMakeOffer }: ListingCardProps) {
  const accentClasses = ACCENT_CLASSES[accent];

  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-souq-sand-200 bg-white shadow-sm dark:border-souq-sand-900 dark:bg-souq-sand-900">
      <div
        aria-hidden
        className={`h-40 w-full bg-gradient-to-br ${accentClasses.bg} opacity-80`}
      />
      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-display text-lg font-semibold">{listing.title}</h3>
        <p className="mt-2 flex-1 text-sm text-souq-sand-900/70 dark:text-souq-sand-100/70">
          {listing.description}
        </p>
        <div className="mt-4 flex items-center justify-between">
          <span className="text-lg font-semibold">${listing.listPrice}</span>
          <button
            type="button"
            onClick={() => onMakeOffer(listing)}
            className={`rounded-full px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 ${accentClasses.bg}`}
          >
            Make an offer
          </button>
        </div>
      </div>
    </div>
  );
}
