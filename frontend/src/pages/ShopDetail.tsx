import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import shopsData from "../data/shops.json";
import type { Listing, Shop } from "../data/types";
import { ListingCard } from "../components/ListingCard";
import { NegotiationChat } from "../components/NegotiationChat";
import { ACCENT_CLASSES } from "../lib/accent";

const shops = shopsData.shops as Shop[];

export function ShopDetail() {
  const { shopId } = useParams<{ shopId: string }>();
  const [activeListing, setActiveListing] = useState<Listing | null>(null);
  const shop = shops.find((s) => s.id === shopId);

  if (!shop) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-semibold">Shop not found</h1>
        <Link to="/shops" className="mt-4 inline-block text-souq-rust-600 underline">
          Back to the souq
        </Link>
      </div>
    );
  }

  const accent = ACCENT_CLASSES[shop.accent];

  return (
    <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
      <Link to="/shops" className="text-sm text-souq-sand-900/60 hover:underline dark:text-souq-sand-100/60">
        &larr; Back to the souq
      </Link>

      <header className="mt-4">
        <h1 className="font-display text-3xl font-bold sm:text-4xl">{shop.name}</h1>
        <p className={`mt-1 text-lg font-medium ${accent.text}`}>{shop.tagline}</p>
        <p className="mt-4 max-w-2xl text-souq-sand-900/70 dark:text-souq-sand-100/70">
          {shop.personalityBlurb}
        </p>
      </header>

      <div className="mt-10 grid gap-6 sm:grid-cols-2">
        {shop.listings.map((listing) => (
          <ListingCard
            key={listing.id}
            listing={listing}
            accent={shop.accent}
            onMakeOffer={setActiveListing}
          />
        ))}
      </div>

      {activeListing && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-20 flex items-end justify-center bg-black/40 sm:items-center"
          onClick={() => setActiveListing(null)}
        >
          <div
            className="flex h-full w-full flex-col bg-white shadow-xl dark:bg-souq-sand-900 sm:h-[85vh] sm:max-h-[640px] sm:max-w-md sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <NegotiationChat
              shop={shop}
              listing={activeListing}
              onClose={() => setActiveListing(null)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
