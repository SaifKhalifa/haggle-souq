import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  createShop,
  MENTALITIES,
  ShopValidationError,
  type PersonaId,
} from "../../../lib/createShop";

const FIELD_CLASSES =
  "mt-1 w-full rounded-xl border border-souq-sand-200 bg-white px-3 py-2 text-sm outline-none focus:border-souq-rust-500 dark:border-souq-sand-900 dark:bg-souq-sand-900";

const LABEL_CLASSES = "block text-sm font-semibold";

export function CreateShop() {
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [tagline, setTagline] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [listPrice, setListPrice] = useState("");
  const [personaId, setPersonaId] = useState<PersonaId | "">("");
  const [imageFile, setImageFile] = useState<File | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const priceValue = Number(listPrice.trim());
  const canSubmit =
    name.trim() !== "" &&
    title.trim() !== "" &&
    description.trim() !== "" &&
    Number.isFinite(priceValue) &&
    priceValue > 0 &&
    personaId !== "";

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canSubmit || submitting) return;

    setSubmitting(true);
    setError(null);
    try {
      const shopId = await createShop({
        name,
        tagline,
        personaId,
        listings: [{ title, description, listPrice }],
        imageFile,
      });
      navigate(`/shops/${shopId}`);
    } catch (caught) {
      const message =
        caught instanceof ShopValidationError || caught instanceof Error
          ? caught.message
          : "Something went wrong. Try again.";
      setError(message);
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <h1 className="font-display text-3xl font-bold sm:text-4xl">Open your store</h1>
      <p className="mt-2 text-souq-sand-900/70 dark:text-souq-sand-100/70">
        Name your stall, list your first item, and pick the mentality your haggling
        agent will bargain with.
      </p>

      <form className="mt-10 space-y-8" onSubmit={handleSubmit} noValidate>
        <section className="space-y-4">
          <h2 className="font-display text-xl font-semibold">Your store</h2>

          <div>
            <label className={LABEL_CLASSES} htmlFor="shop-name">
              Store name
            </label>
            <input
              id="shop-name"
              className={FIELD_CLASSES}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Auntie Layla's Textiles"
            />
          </div>

          <div>
            <label className={LABEL_CLASSES} htmlFor="shop-tagline">
              Tagline <span className="font-normal opacity-60">(optional)</span>
            </label>
            <input
              id="shop-tagline"
              className={FIELD_CLASSES}
              value={tagline}
              onChange={(event) => setTagline(event.target.value)}
              placeholder="Everyone leaves happy, habibi."
            />
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="font-display text-xl font-semibold">Your first listing</h2>

          <div>
            <label className={LABEL_CLASSES} htmlFor="listing-title">
              Title
            </label>
            <input
              id="listing-title"
              className={FIELD_CLASSES}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Handwoven Kilim Rug (6x9)"
            />
          </div>

          <div>
            <label className={LABEL_CLASSES} htmlFor="listing-description">
              Description
            </label>
            <textarea
              id="listing-description"
              rows={3}
              className={FIELD_CLASSES}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="A vibrant, hand-loomed wool kilim in warm reds and ochre."
            />
          </div>

          <div>
            <label className={LABEL_CLASSES} htmlFor="listing-price">
              Asking price
            </label>
            <input
              id="listing-price"
              type="number"
              min="1"
              step="any"
              inputMode="decimal"
              className={FIELD_CLASSES}
              value={listPrice}
              onChange={(event) => setListPrice(event.target.value)}
              placeholder="220"
            />
          </div>

          <div>
            <label className={LABEL_CLASSES} htmlFor="listing-image">
              Photo <span className="font-normal opacity-60">(optional)</span>
            </label>
            <input
              id="listing-image"
              type="file"
              accept="image/*"
              className={`${FIELD_CLASSES} file:mr-3 file:rounded-full file:border-0 file:bg-souq-sand-200 file:px-3 file:py-1 file:text-sm dark:file:bg-souq-sand-950`}
              onChange={(event) => setImageFile(event.target.files?.[0] ?? null)}
            />
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="font-display text-xl font-semibold">Agent mentality</h2>
          <p className="text-sm text-souq-sand-900/70 dark:text-souq-sand-100/70">
            This decides how your agent haggles on your behalf — how fast it concedes
            and how low it will ultimately go.
          </p>

          <div role="radiogroup" aria-label="Agent mentality" className="grid gap-3 sm:grid-cols-2">
            {MENTALITIES.map((mentality) => {
              const selected = personaId === mentality.id;
              return (
                <label
                  key={mentality.id}
                  className={`cursor-pointer rounded-2xl border-2 p-4 transition ${
                    selected
                      ? "border-souq-rust-500 bg-souq-sand-100 dark:bg-souq-sand-900"
                      : "border-souq-sand-200 hover:border-souq-rust-500 dark:border-souq-sand-900"
                  }`}
                >
                  <input
                    type="radio"
                    name="personaId"
                    className="sr-only"
                    value={mentality.id}
                    checked={selected}
                    onChange={() => setPersonaId(mentality.id)}
                  />
                  <span className="block font-display font-semibold">{mentality.displayName}</span>
                  <span className="mt-1 block text-sm text-souq-sand-900/70 dark:text-souq-sand-100/70">
                    {mentality.blurb}
                  </span>
                </label>
              );
            })}
          </div>
        </section>

        {error && (
          <p role="alert" className="rounded-xl border border-souq-rust-500 px-4 py-3 text-sm text-souq-rust-600">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={!canSubmit || submitting}
          className="rounded-full bg-souq-rust-500 px-6 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {submitting ? "Publishing…" : "Publish my store"}
        </button>
      </form>
    </div>
  );
}
