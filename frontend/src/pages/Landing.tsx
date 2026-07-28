import { Link } from "react-router-dom";

const STEPS = [
  {
    title: "Browse",
    body: "Walk into a handful of shops, each run by its own negotiating agent.",
  },
  {
    title: "Make an offer",
    body: "Chat in plain language — \"I'll give you 220 for it\" — no forms, no sliders.",
  },
  {
    title: "Deal or walk away",
    body: "The shop counters, holds firm, or takes your offer — in character, in real time.",
  },
];

export function Landing() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 sm:py-24">
      <section className="text-center">
        <p className="mb-4 inline-block rounded-full bg-souq-rust-500/10 px-4 py-1 text-sm font-medium text-souq-rust-600">
          An online souq that actually haggles
        </p>
        <h1 className="font-display text-4xl font-bold tracking-tight sm:text-6xl">
          Every shop here has a{" "}
          <span className="text-souq-rust-600">mind of its own.</span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-souq-sand-900/70 dark:text-souq-sand-100/70">
          No fixed prices. Each shop is run by an autonomous agent with its own floor
          price and personality — stubborn, generous, or softer once closing time
          nears. Open a chat and see what you can get.
        </p>
        <div className="mt-10">
          <Link
            to="/shops"
            className="inline-block rounded-full bg-souq-rust-600 px-8 py-3 text-base font-semibold text-white shadow-lg shadow-souq-rust-600/20 transition hover:bg-souq-rust-700"
          >
            Enter the souq
          </Link>
        </div>
      </section>

      <section className="mt-24 grid gap-8 sm:grid-cols-3">
        {STEPS.map((step, i) => (
          <div key={step.title} className="text-center sm:text-left">
            <span className="font-display text-3xl font-bold text-souq-rust-600">
              {i + 1}
            </span>
            <h2 className="mt-2 font-display text-xl font-semibold">{step.title}</h2>
            <p className="mt-2 text-souq-sand-900/70 dark:text-souq-sand-100/70">
              {step.body}
            </p>
          </div>
        ))}
      </section>
    </div>
  );
}
