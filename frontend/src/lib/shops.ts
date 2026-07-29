import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import shopsData from "../data/shops.json";
import type { Shop } from "../data/types";
import { db } from "./firestore";

const STATIC_SHOPS: Shop[] = (shopsData.shops as Shop[]).map((shop) => ({
  ...shop,
  origin: "static" as const,
}));

const STATIC_IDS = new Set(STATIC_SHOPS.map((shop) => shop.id));

export interface ShopsState {
  shops: Shop[];
  /** False once the Firestore subscription has delivered (or failed) its first snapshot. */
  loading: boolean;
}

/**
 * Static seeded shops plus every visitor-created shop, as one indistinguishable
 * list (spec 005 FR-008). Static entries win on an id collision, which auto-generated
 * Firestore ids can't practically produce.
 */
export function useShopsState(): ShopsState {
  const [firestoreShops, setFirestoreShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(db !== null);

  useEffect(() => {
    if (!db) return;

    return onSnapshot(
      collection(db, "shops"),
      (snapshot) => {
        setFirestoreShops(
          snapshot.docs.map((docSnapshot) => ({
            ...(docSnapshot.data() as Omit<Shop, "id" | "origin">),
            id: docSnapshot.id,
            origin: "firestore" as const,
          })),
        );
        setLoading(false);
      },
      () => {
        // Browsing must keep working on the seeded shops even if Firestore is
        // unreachable or its rules reject the read (spec 002's fallback posture).
        setFirestoreShops([]);
        setLoading(false);
      },
    );
  }, []);

  return useMemo(
    () => ({
      shops: [...STATIC_SHOPS, ...firestoreShops.filter((shop) => !STATIC_IDS.has(shop.id))],
      loading,
    }),
    [firestoreShops, loading],
  );
}

export function useShops(): Shop[] {
  return useShopsState().shops;
}
