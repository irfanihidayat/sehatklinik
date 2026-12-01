import Image from "next/image";
import { UserRound } from "lucide-react";
import { mediaUrl } from "@/features/cms/media";
import { cn } from "@/lib/utils";

export function DoctorAvatar({ name, photoPath, className, sizes = "160px" }: {
  name: string;
  photoPath: string | null;
  className?: string;
  sizes?: string;
}) {
  const src = mediaUrl(photoPath);
  return (
    <div className={cn("relative overflow-hidden rounded-2xl bg-mint", className)}>
      {src ? (
        <Image src={src} alt={`Foto ${name}`} fill sizes={sizes} className="object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-primary/50">
          <UserRound className="h-1/2 w-1/2" aria-hidden />
        </div>
      )}
    </div>
  );
}
