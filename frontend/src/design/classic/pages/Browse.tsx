import { Link } from "react-router-dom";
import { useShops } from "../../../lib/shops";
import { ShopCard } from "../components/ShopCard";

export function Browse() {
  const shops = useShops();

  return (
    <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold sm:text-4xl">The Souq</h1>
          <p className="mt-2 max-w-2xl text-souq-sand-900/70 dark:text-souq-sand-100/70">
            Every shop here has its own personality. Walk in and see what a fair
            price looks like to each of them.
          </p>
        </div>
        <Link
          to="/shops/new"
          className="rounded-full border border-souq-rust-600 px-4 py-1.5 text-sm font-medium text-souq-rust-600 transition hover:bg-souq-rust-600 hover:text-souq-sand-50"
        >
          Add your store
        </Link>
      </div>

      <div className="mt-10 grid gap-6 sm:grid-cols-2">
        {shops.map((shop) => (
          <ShopCard key={shop.id} shop={shop} />
        ))}
      </div>
    </div>
  );
}
