import Link from "next/link";

export default function ProductNotFound() {
  return (
    <section className="pad">
      <h1>Document unavailable</h1>
      <Link className="text-brand" href="/shop">Browse the shop</Link>
    </section>
  );
}
