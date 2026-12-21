/**
 * The shared atmosphere behind every /coding page (coding-centre — see STYLE.md + TODO.md UI direction).
 * The painted night valley fading up into the deepest-night senior palette, a soft vignette for depth, and a
 * faint warm glow — restrained (never full-bleed chaos; these are professional lobby screens, not game screens).
 * One source of truth so all coding pages feel like one place. Colours mirror the senior theme tokens
 * (--t-bg #0d1613, warm coral accent — NOT gold). Pure presentational, no motion.
 */
export function CodingSky() {
  return (
    <>
      {/* deepest-night base */}
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "#0d1613" }} />
      {/* the painted valley, low, fading up — atmosphere not distraction */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[60%] bg-cover bg-bottom bg-no-repeat"
        style={{ backgroundImage: "url(/art/senior/journey-0-lit.webp)", opacity: 0.32, maskImage: "linear-gradient(to top, #000 2%, transparent 86%)", WebkitMaskImage: "linear-gradient(to top, #000 2%, transparent 86%)" }}
      />
      {/* a warm breath of lantern light near the horizon + a soft vignette for depth */}
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(120% 80% at 50% 118%, rgba(224,122,98,0.14), transparent 55%)" }} />
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(100% 70% at 50% 24%, transparent 40%, rgba(5,10,8,0.55) 100%)" }} />
    </>
  );
}
