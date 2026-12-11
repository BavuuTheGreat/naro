import type { ReactNode } from "react";
import { SurvShell } from "@/components/surveillance/SurvShell";

export default function SurveillanceLayout({ children }: { children: ReactNode }) {
  return <SurvShell>{children}</SurvShell>;
}
