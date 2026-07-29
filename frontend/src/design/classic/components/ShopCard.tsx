import { Link } from "react-router-dom";
import type { Shop } from "../../../data/types";
import { ACCENT_CLASSES } from "../../../lib/accent";

export function ShopCard({ shop }: { shop: Shop }) {
  const accent = ACCENT_CLASSES[shop.accent];
  const teaser = shop.listings[0];

  return (
    <Link
      to={`/shops/${shop.id}`}
      className={`group flex flex-col rounded-2xl border-2 ${accent.border} bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg dark:bg-souq-sand-900`}
    >
      <span className={`mb-3 inline-block h-1.5 w-12 rounded-full ${accent.bg}`} />
      <h3 className="font-display text-lg font-semibold">{shop.name}</h3>
      <p className={`mt-1 text-sm font-medium ${accent.text}`}>{shop.tagline}</p>
      {teaser && (
        <p className="mt-4 text-sm text-souq-sand-900/70 dark:text-souq-sand-100/70">
          Featuring: {teaser.title} — asking{" "}
          <span className="font-semibold">${teaser.listPrice}</span>
        </p>
      )}
      <span className="mt-auto pt-4 text-sm font-semibold underline-offset-4 group-hover:underline">
        Visit shop &rarr;
      </span>
    </Link>
  );
}
