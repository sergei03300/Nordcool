export function GridSkeleton({ n = 8 }: { n?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4" aria-busy>
      {Array.from({ length: n }, (_, i) => <div key={i} className="h-64 animate-pulse rounded-lg bg-zinc-100" />)}
    </div>
  );
}
