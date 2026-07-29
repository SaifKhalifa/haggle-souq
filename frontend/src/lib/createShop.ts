import { collection, doc, serverTimestamp, setDoc } from "firebase/firestore";
import { getDownloadURL, getStorage, ref, uploadBytes } from "firebase/storage";
import type { Listing, ShopAccent } from "../data/types";
import { firebaseApp } from "./firebase";
import { db } from "./firestore";
import { getBuyerId } from "./buyerId";

export const PERSONA_IDS = [
  "the-stubborn-merchant",
  "the-generous-trader",
  "the-closing-time-softy",
  "the-fair-broker",
] as const;

export type PersonaId = (typeof PERSONA_IDS)[number];

export interface Mentality {
  id: PersonaId;
  displayName: string;
  blurb: string;
}

/** The four fixed negotiation mentalities a creator picks from (spec 005 FR-006). */
export const MENTALITIES: readonly Mentality[] = [
  {
    id: "the-stubborn-merchant",
    displayName: "The Stubborn Merchant",
    blurb: "Holds the line. Concedes slowly and expects you to come to them.",
  },
  {
    id: "the-generous-trader",
    displayName: "The Generous Trader",
    blurb: "Would rather make a friend than a dinar. Moves quickly toward a deal.",
  },
  {
    id: "the-closing-time-softy",
    displayName: "The Closing-Time Softy",
    blurb: "Firm during the day, but softens sharply as closing time approaches.",
  },
  {
    id: "the-fair-broker",
    displayName: "The Fair Broker",
    blurb: "No games. Meets you in the middle and doesn't drag it out.",
  },
];

const ACCENTS: readonly ShopAccent[] = ["rust", "gold", "teal", "plum"];

export type ShopFormField = "name" | "title" | "description" | "listPrice" | "personaId";

/** The caller's input was rejected before any write happened — fix the field and retry. */
export class ShopValidationError extends Error {
  readonly field: ShopFormField;

  constructor(field: ShopFormField, message: string) {
    super(message);
    this.name = "ShopValidationError";
    this.field = field;
  }
}

/** The input was fine but persisting it failed — the same values can be resubmitted as-is. */
export class ShopSubmitError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "ShopSubmitError";
  }
}

export interface NewListingInput {
  title: string;
  description: string;
  listPrice: number | string;
}

export interface CreateShopInput {
  name: string;
  tagline?: string;
  personalityBlurb?: string;
  personaId: string;
  listings: NewListingInput[];
  /** MVP scope: at most one image, attached to the first listing (contracts/storage-rules.md). */
  imageFile?: File | null;
}

interface ValidatedListing {
  title: string;
  description: string;
  listPrice: number;
}

interface ValidatedInput {
  name: string;
  tagline: string;
  personalityBlurb: string;
  personaId: PersonaId;
  listings: ValidatedListing[];
}

function accentForId(id: string): ShopAccent {
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) {
    hash = (hash * 31 + id.charCodeAt(index)) >>> 0;
  }
  return ACCENTS[hash % ACCENTS.length];
}

function fileExtension(file: File): string {
  const fromName = file.name.split(".").pop() ?? "";
  const cleaned = fromName.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (cleaned) return cleaned;
  const fromType = file.type.split("/").pop() ?? "";
  return fromType.toLowerCase().replace(/[^a-z0-9]/g, "") || "img";
}

export function validateShopInput(input: CreateShopInput): ValidatedInput {
  const name = input.name.trim();
  if (!name) {
    throw new ShopValidationError("name", "Give your store a name.");
  }

  if (!PERSONA_IDS.includes(input.personaId as PersonaId)) {
    throw new ShopValidationError("personaId", "Choose one of the four agent mentalities.");
  }
  const personaId = input.personaId as PersonaId;

  if (input.listings.length === 0) {
    throw new ShopValidationError("title", "Add at least one listing before publishing.");
  }

  const listings = input.listings.map((listing) => {
    const title = listing.title.trim();
    if (!title) {
      throw new ShopValidationError("title", "Every listing needs a title.");
    }

    const description = listing.description.trim();
    if (!description) {
      throw new ShopValidationError("description", "Every listing needs a description.");
    }

    const listPrice = typeof listing.listPrice === "number" ? listing.listPrice : Number(listing.listPrice.trim());
    if (!Number.isFinite(listPrice) || listPrice <= 0) {
      throw new ShopValidationError("listPrice", "Enter a listing price greater than zero.");
    }

    return { title, description, listPrice };
  });

  const mentality = MENTALITIES.find((entry) => entry.id === personaId);
  return {
    name,
    tagline: input.tagline?.trim() || "A new stall in the souq.",
    personalityBlurb: input.personalityBlurb?.trim() || mentality?.blurb || "",
    personaId,
    listings,
  };
}

/**
 * Validates and publishes a visitor-created store, resolving to the new shop id.
 *
 * Throws `ShopValidationError` (nothing was written, the input needs fixing) or
 * `ShopSubmitError` (the input was fine, the write failed and can be retried) —
 * callers keep owning their form state either way, this never touches it.
 */
const NETWORK_TIMEOUT_MS = 15_000;

/**
 * Firestore/Storage SDK calls can hang indefinitely rather than rejecting when
 * the backend is unreachable or misconfigured (e.g. no Firestore database
 * provisioned yet) — race against a timeout so the caller always gets a
 * ShopSubmitError instead of a submit button stuck spinning forever (FR-007).
 */
function withTimeout<T>(promise: Promise<T>, message: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      setTimeout(() => reject(new ShopSubmitError(message)), NETWORK_TIMEOUT_MS);
    }),
  ]);
}

export async function createShop(input: CreateShopInput): Promise<string> {
  const validated = validateShopInput(input);

  if (!db || !firebaseApp) {
    throw new ShopSubmitError("Store creation is unavailable — Firebase isn't configured for this build.");
  }

  const shopRef = doc(collection(db, "shops"));
  const shopId = shopRef.id;

  let createdByUid: string;
  try {
    createdByUid = await withTimeout(getBuyerId(), "Couldn't identify your browser session. Try again.");
  } catch (cause) {
    if (cause instanceof ShopSubmitError) throw cause;
    throw new ShopSubmitError("Couldn't identify your browser session. Try again.", { cause });
  }

  let imagePath: string | undefined;
  if (input.imageFile) {
    try {
      const storageRef = ref(
        getStorage(firebaseApp),
        `user-shops/${createdByUid}/${shopId}/1.${fileExtension(input.imageFile)}`,
      );
      await withTimeout(uploadBytes(storageRef, input.imageFile), "Couldn't upload that image. Try again, or publish without one.");
      imagePath = await withTimeout(getDownloadURL(storageRef), "Couldn't upload that image. Try again, or publish without one.");
    } catch (cause) {
      if (cause instanceof ShopSubmitError) throw cause;
      throw new ShopSubmitError("Couldn't upload that image. Try again, or publish without one.", { cause });
    }
  }

  const listings: Listing[] = validated.listings.map((listing, index) => ({
    id: crypto.randomUUID(),
    title: listing.title,
    description: listing.description,
    listPrice: listing.listPrice,
    ...(index === 0 && imagePath ? { imagePath } : {}),
  }));

  try {
    await withTimeout(
      setDoc(shopRef, {
        name: validated.name,
        tagline: validated.tagline,
        personalityBlurb: validated.personalityBlurb,
        personaId: validated.personaId,
        accent: accentForId(shopId),
        createdByUid,
        createdAt: serverTimestamp(),
        listings,
      }),
      "Couldn't publish your store. Check your connection and try again.",
    );
  } catch (cause) {
    if (cause instanceof ShopSubmitError) throw cause;
    throw new ShopSubmitError("Couldn't publish your store. Check your connection and try again.", { cause });
  }

  return shopId;
}
