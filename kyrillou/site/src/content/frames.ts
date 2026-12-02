import type { Locale } from '../i18n/index.ts'

export type FrameId = 'panto' | 'line' | 'cat-eye' | 'aviator' | 'round' | 'flex'
export type SceneId = 'top' | 'collections' | 'view-360' | 'optometrist' | 'brands' | 'reviews' | 'visit'
export type Collection = 'optical' | 'sun' | 'kids'
export type Frame = {
  id: FrameId
  collection: Collection
  name: string
  brand: string
  material: Record<Locale, string>
  colorways: { id: string; label: Record<Locale, string>; hex: string }[]
  todo: true
}

const black = { id: 'black', label: { en: 'Black', el: 'Μαύρο' }, hex: '#1b1816' }
const tortoise = { id: 'tortoise', label: { en: 'Tortoise', el: 'Ταρταρούγα' }, hex: '#7a4a2a' }
const gold = { id: 'gold', label: { en: 'Gold', el: 'Χρυσό' }, hex: '#b08d57' }
const silver = { id: 'silver', label: { en: 'Silver', el: 'Ασημί' }, hex: '#b9b9b4' }
const rose = { id: 'rose', label: { en: 'Rose', el: 'Ροζ' }, hex: '#c98f8a' }
const blue = { id: 'blue', label: { en: 'Blue', el: 'Μπλε' }, hex: '#2f4a6b' }
const acetate = { en: 'Acetate', el: 'Ασετάτ' }
const metal = { en: 'Metal', el: 'Μέταλλο' }
const flexible = { en: 'Flexible nylon', el: 'Εύκαμπτο νάιλον' }

// Placeholders (spec §7): real names, brands and photos to come. The first colourway is the one the
// generated model shows (the 360° viewer tints the others from it).
export const FRAMES: Frame[] = [
  { id: 'panto', collection: 'optical', name: 'Panto', brand: 'TODO', material: acetate, colorways: [tortoise, black, blue], todo: true },
  { id: 'line', collection: 'optical', name: 'Line', brand: 'TODO', material: metal, colorways: [gold, silver], todo: true },
  { id: 'cat-eye', collection: 'sun', name: 'Cat-eye', brand: 'TODO', material: acetate, colorways: [black, tortoise, rose], todo: true },
  { id: 'aviator', collection: 'sun', name: 'Aviator', brand: 'TODO', material: metal, colorways: [gold, silver], todo: true },
  { id: 'round', collection: 'kids', name: 'Round', brand: 'TODO', material: flexible, colorways: [blue, rose], todo: true },
  { id: 'flex', collection: 'kids', name: 'Flex', brand: 'TODO', material: flexible, colorways: [blue, black], todo: true },
]
