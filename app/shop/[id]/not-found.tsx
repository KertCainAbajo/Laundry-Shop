import Link from "next/link";

export default function ShopNotFound() {
  return (
    <div className="space-y-3 py-10 text-center">
      <h1 className="text-xl font-semibold">Shop not found</h1>
      <p className="text-muted-foreground">This laundry shop doesn&apos;t exist or isn&apos;t listed yet.</p>
      <Link href="/" className="inline-flex h-10 items-center rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground">
        Back to the map
      </Link>
    </div>
  );
}
