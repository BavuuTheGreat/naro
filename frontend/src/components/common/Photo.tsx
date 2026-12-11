import Image from "next/image";
import { cn } from "@/lib/utils";

/** Graded stock photo that fills its (relative) parent. Grade lives in CSS (.photo) so every image matches. */
export function Photo({ src, sizes = "100vw", priority, className, children }: { src: string; sizes?: string; priority?: boolean; className?: string; children?: React.ReactNode }) {
  return (
    <div className={cn("photo", className)} aria-hidden>
      <Image src={src} alt="" fill sizes={sizes} priority={priority} />
      {children}
    </div>
  );
}
