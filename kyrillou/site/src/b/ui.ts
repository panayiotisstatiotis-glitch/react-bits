// Site B's two button looks, shared by the opening, the phone bar and Find us: polished gold, and a gold outline.
// A label too long for one line (Russian, on a small phone) wraps centred, clear of the edge.
const pill = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 py-2.5 text-center font-bold select-none transition-[scale,background-color,filter] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]'
export const btn = {
  primary: `${pill} gloss-gold text-obsidian hover:brightness-110`,
  secondary: `${pill} border-2 border-accent text-accent hover:bg-espresso`,
}
// A panel's large heading (Constantina, children's myopia).
export const heading = 'text-[clamp(2.25rem,5vw,3.75rem)] font-extrabold leading-[1.02] tracking-tight text-balance'
// The arch frame for a 3:5 box: a 30% vertical radius is half its width, so the top is a true semicircle
// and the radii never overflow (with rounded-t-full the browser scales the bottom corners down to nothing).
export const arch = 'aspect-[3/5] overflow-hidden rounded-t-[50%_30%] rounded-b-xl'
