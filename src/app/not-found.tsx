import Link from "next/link";

export default function NotFound() {
  return (
    <div className="grid min-h-[70vh] place-items-center bg-paper px-5 py-20">
      <div className="max-w-md">
        <h1 className="t-h2">We can’t find that page.</h1>
        <p className="mt-3 text-muted">The link may be old or mistyped. Order links are private, so please use the exact link from your order.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/" className="btn btn-primary">Go to the homepage</Link>
          <Link href="/store" className="btn btn-outline">Browse the store</Link>
        </div>
      </div>
    </div>
  );
}
