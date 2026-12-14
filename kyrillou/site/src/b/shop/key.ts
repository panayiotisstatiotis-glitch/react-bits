/** How a frame on the site is matched to its row in the database (kept apart from live.ts, which only runs in the browser). */
export const frameKey = (brand: string, model: string, code: string) => `${brand}|${model}|${code}`
