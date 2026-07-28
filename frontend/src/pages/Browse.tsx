import shopsData from "../data/shops.json";
import type { Shop } from "../data/types";
import { ShopCard } from "../components/ShopCard";

const shops = shopsData.shops as Shop[];

export function Browse() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
      <h1 className="font-display text-3xl font-bold sm:text-4xl">The Souq</h1>
      <p className="mt-2 max-w-2xl text-souq-sand-900/70 dark:text-souq-sand-100/70">
        Four shops, four personalities. Walk in and see what a fair price looks
        like to each of them.
      </p>

      <div className="mt-10 grid gap-6 sm:grid-cols-2">
        {shops.map((shop) => (
          <ShopCard key={shop.id} shop={shop} />
        ))}
      </div>
    </div>
  );
}
