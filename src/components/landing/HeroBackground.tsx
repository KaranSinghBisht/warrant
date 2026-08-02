import { VeilBends } from "./VeilBends";

/** Atmospheric hero backdrop: the warm `.veil` night field (globals.css) with
 *  the gold/ember shader bands flowing over it. `.veil` paints its base
 *  radials + film grain first, so there is no flash before the client-only
 *  WebGL layer mounts; hero content renders above via the `.veil > *` z-2 rule.
 *
 *  Note: `.veil` sets its own `position: relative` (it's designed to be a
 *  section wrapper, not an overlay), which would fight Tailwind's `absolute`
 *  if applied to the same element and collapse this to a 0×0 box inside the
 *  hero's flex row. So the outer div does the "fill the section" job via
 *  `absolute inset-0`, and `.veil` itself just fills that with `h-full`. */
export function HeroBackground() {
  return (
    <div className="absolute inset-0 z-0" aria-hidden="true">
      <div className="veil h-full w-full">
        <VeilBends />
      </div>
    </div>
  );
}
