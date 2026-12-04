// Site B's two button looks, shared by the opening, the phone bar and Find us.
const pill = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 font-bold transition-colors'
export const btn = {
  primary: `${pill} bg-sea text-white hover:bg-[#0f4c85]`,
  secondary: `${pill} border-2 border-sea text-sea hover:bg-foam`,
}
// The arch frame for a 3:5 box: a 30% vertical radius is half its width, so the top is a true semicircle
// and the radii never overflow (with rounded-t-full the browser scales the bottom corners down to nothing).
export const arch = 'aspect-[3/5] overflow-hidden rounded-t-[50%_30%] rounded-b-xl'
