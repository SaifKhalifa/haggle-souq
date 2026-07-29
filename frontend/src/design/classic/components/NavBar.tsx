import { Link } from "react-router-dom";
import { useDesignMode } from "../../../lib/designMode";

export function NavBar() {
  const { setMode } = useDesignMode();

  return (
    <header className="sticky top-0 z-10 border-b border-souq-sand-200/60 bg-souq-sand-50/90 backdrop-blur dark:bg-souq-sand-950/90 dark:border-souq-sand-900">
      <nav className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
        <Link to="/" className="font-display text-xl font-semibold tracking-tight">
          Haggle <span className="text-souq-rust-600">Souq</span>
        </Link>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMode("material")}
            title="Switch to the Material design"
            className="rounded-full px-3 py-1.5 text-sm font-medium text-souq-sand-900/70 transition hover:bg-souq-sand-200/60 hover:text-souq-sand-900 dark:text-souq-sand-100/70 dark:hover:bg-souq-sand-100/10 dark:hover:text-souq-sand-100"
          >
            Material design
          </button>
          <Link
            to="/shops/new"
            className="text-sm font-medium text-souq-sand-900/70 transition hover:text-souq-sand-900 dark:text-souq-sand-100/70 dark:hover:text-souq-sand-100"
          >
            Add your store
          </Link>
          <Link
            to="/shops"
            className="rounded-full border border-souq-rust-600 px-4 py-1.5 text-sm font-medium text-souq-rust-600 transition hover:bg-souq-rust-600 hover:text-souq-sand-50"
          >
            Browse shops
          </Link>
        </div>
      </nav>
    </header>
  );
}
