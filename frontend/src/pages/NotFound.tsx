import { Link } from "react-router-dom";

export function NotFound() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-24 text-center">
      <h1 className="font-display text-3xl font-semibold">Nothing here.</h1>
      <p className="mt-2 text-souq-sand-900/70 dark:text-souq-sand-100/70">
        This stall packed up and left the souq.
      </p>
      <Link to="/" className="mt-6 inline-block text-souq-rust-600 underline">
        Back to the entrance
      </Link>
    </div>
  );
}
