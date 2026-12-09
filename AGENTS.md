# Design rules (read before any UI or docs change)

Palette, use only these for brand surfaces:
  ink #11181f, paper #e8eef2, harbor #0b3d3a, tide #1a6b63, foam #78d6c8, buoy #e89b1c, muted #4a5a68, line #b7c4d0
  Default app accent: #1a6b63. Accent is for the main action. No purple/violet identity. No gradient text.

Type:
  Marketing site: Syne (display) + Figtree (body)
  In-app chrome may keep system UI fonts; do not reintroduce Inter as the brand face
  Lines under ~70 characters for body copy on the site

Shape:
  Radius 6px on controls, 14px on containers
  Prefer 1px borders over soft grey card shadows

Layout / copy:
  Brand name is a hero-level signal on marketing pages
  Left-align body text; put concrete product proof near the top
  Name the product: one HTML file, browser desktop, local virtual drive
  Never: ALL-CAPS eyebrows, emoji-as-icons, three identical feature cards, invented stats, “elevate/seamless/all-in-one”

Motion:
  Only a few intentional moments. ease-out, under 300ms for UI. Respect prefers-reduced-motion.
