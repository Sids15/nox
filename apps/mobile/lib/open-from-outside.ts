import { router, usePathname, type Href } from "expo-router";
import { useRef } from "react";

/**
 * Opens a screen asked for from outside the app (Siri, the share sheet, the iPhone control) without
 * piling screens up: if that screen is already the one showing, it's replaced with the new request
 * instead of another copy being pushed on top. Returns the opener; call the hook in the root layout.
 */
export function useOpenFromOutside(): (href: string) => void {
  const pathname = usePathname();
  const here = useRef(pathname);
  here.current = pathname;
  return useRef((href: string) => {
    const target = href.split("?")[0] || "/";
    if (here.current === target) router.replace(href as Href);
    else router.push(href as Href);
  }).current;
}
