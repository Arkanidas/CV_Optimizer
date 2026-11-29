"use client";

import type { ReactElement } from "react";
import { Globe } from "lucide-react";
import {AD,AL,AM,AT,AZ,BA,BE,BG,BY,CH,CY,CZ,DE,DK,EE,ES,FI,FR,GB,GE,GR,HR,HU,IE,IS,IT,KZ,LI,LT,LU,LV,MC,MD,ME,MK,MT,NL,NO,PL,PT,RO,RS,RU,SE,SI,SK,SM,TR,UA,VA,XK,} from "country-flag-icons/react/3x2";


type FlagComponent = (props: { className?: string }) => ReactElement;

const FLAGS: Record<string, FlagComponent> = {AD,AL,AM,AT,AZ,BA,BE,BG,BY,CH,CY, CZ,DE,DK,EE,ES,FI,FR,GB,GE,GR,HR,HU,IE,IS,IT,KZ,LI,LT,LU,LV,MC,MD,ME,MK,MT,NL,NO,PL,PT,RO,RS,RU,SE,SI,SK,SM,TR,UA,VA,XK,};

// A small flag, 24 x 16 px. The thin ring keeps the white parts of a flag
// visible on a light background. A code without a flag gets a globe.
export default function CountryFlag({ code, className = "" }: { code: string; className?: string }) {
  const Flag = FLAGS[code.toUpperCase()];

  if (!Flag) {
    return <Globe className={`h-4 w-4 shrink-0 text-violet-300 light:text-violet-600 ${className}`} />;
  }

  return (
    <span
      aria-hidden
      className={`inline-flex h-4 w-6 shrink-0 overflow-hidden rounded-[3px] ring-1 ring-black/25 light:ring-black/15 ${className}`}
    >
      <Flag className="h-full w-full" />
    </span>
  );
}