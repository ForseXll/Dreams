export default function CartCount({ count }: { count: number }) {
  return count ? <span className="text-sm tabular-nums text-accent">{count}</span> : null;
}
