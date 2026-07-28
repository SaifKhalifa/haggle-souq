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
}
