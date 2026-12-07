import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main" className="shell flex min-h-[100svh] flex-col justify-center gap-8">
      <p className="t-data text-muted">404</p>
      <h1 className="t-title max-w-[14ch]">This page settled somewhere else.</h1>
      <p className="max-w-[44ch] text-muted">The address may be mistyped, or the page may have moved.</p>
      <Link href="/" className="btn btn-primary self-start">
        Back to the homepage
      </Link>
    </main>
  );
}
