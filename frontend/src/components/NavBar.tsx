import { Link } from "react-router-dom";

export function NavBar() {
  return (
    <header className="sticky top-0 z-10 border-b border-souq-sand-200/60 bg-souq-sand-50/90 backdrop-blur dark:bg-souq-sand-950/90 dark:border-souq-sand-900">
      <nav className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
        <Link to="/" className="font-display text-xl font-semibold tracking-tight">
          Haggle <span className="text-souq-rust-600">Souq</span>
        </Link>
        <Link
          to="/shops"
          className="rounded-full border border-souq-rust-600 px-4 py-1.5 text-sm font-medium text-souq-rust-600 transition hover:bg-souq-rust-600 hover:text-souq-sand-50"
        >
          Browse shops
        </Link>
      </nav>
    </header>
  );
}
