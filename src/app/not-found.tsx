import Link from "next/link";
import { SearchX } from "lucide-react";

export default function NotFound() {
  return (
    <div className="container-page flex flex-col items-center py-24 text-center">
      <span className="rounded-full bg-forest-50 p-4">
        <SearchX className="h-10 w-10 text-forest-500" aria-hidden />
      </span>
      <h1 className="mt-6 text-4xl font-semibold text-forest-900">Page not found</h1>
      <p className="mt-2 text-muted">This page has been collected… or never existed.</p>
      <Link href="/" className="btn-primary mt-6">Back to home</Link>
    </div>
  );
}
