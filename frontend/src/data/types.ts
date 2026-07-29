export type ShopAccent = "rust" | "gold" | "teal" | "plum";

export interface Listing {
  id: string;
  title: string;
  description: string;
  listPrice: number;
  imagePath?: string;
}

export interface Shop {
  id: string;
  name: string;
  tagline: string;
  personaId: string;
  accent: ShopAccent;
  personalityBlurb: string;
  listings: Listing[];
  /** Where this shop came from — internal routing only, never shown in the UI (spec 005 FR-008). */
  origin?: "static" | "firestore";
  /** Anonymous auth uid of the creator; present only for Firestore-backed shops. */
  createdByUid?: string;
}
