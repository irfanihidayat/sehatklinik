import { Skeleton } from "@/components/ui/skeleton";

export function AreaSkeleton() {
  return (
    <div role="status" aria-label="Memuat" className="space-y-4">
      <Skeleton className="h-8 w-1/3" />
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="h-40" />
    </div>
  );
}
