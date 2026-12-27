import { memo } from "react";
/** Drawn again only when its words change, so that what is lit in it stays lit. */
export const Html = memo(function Html({ as: As = "div", html, className }: { as?: "div" | "p" | "span" | "b" | "figcaption"; html: string; className?: string }) {
  return <As className={className} dangerouslySetInnerHTML={{ __html: html }} />;
});
