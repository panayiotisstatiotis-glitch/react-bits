import { notFound } from 'next/navigation'

// Any other address under /b/{locale}/ gets site B's own not-found page, in that language.
export const dynamicParams = true // the layout's false would otherwise turn every such address into a bare error page

export default function Page() {
  notFound()
}
