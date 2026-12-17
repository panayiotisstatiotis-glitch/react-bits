export const SHOP = {
  name: 'Kyrillou Eyecare',
  street: 'Nikodimou Mylona 24–28',
  city: 'Paphos',
  postcode: '8046',
  country: 'Cyprus',
  lat: 34.774459,
  lng: 32.418925,
  phone: '+357\u00a026\u00a0935333', // no-break spaces: the number never splits across lines
  phoneHref: 'tel:+35726935333',
  vat: 'CY10103800Q', // shown on the legal pages, as EU law asks of a VAT-registered seller
  registration: '927600/6/4778', // the business's registration number, also shown there
  email: 'kirilloueyecare@gmail.com', // the address customers write to, shown on the legal pages
  placeId: 'ChIJZ5ByjZgH5xQRPqAQ7rplSpk',
  reviewsUrl: 'https://search.google.com/local/reviews?placeid=ChIJZ5ByjZgH5xQRPqAQ7rplSpk',
  googleDirections:
    'https://www.google.com/maps/dir/?api=1&destination=34.774459,32.418925&destination_place_id=ChIJZ5ByjZgH5xQRPqAQ7rplSpk',
  appleDirections: 'https://maps.apple.com/?daddr=34.774459,32.418925&q=Kyrillou%20Eyecare',
  instagram: 'https://www.instagram.com/kyrilloueyecare',
  tiktok: 'https://www.tiktok.com/@kyrillou.eyecare',
  facebook: 'https://www.facebook.com/kyrilloueyecare',
  // Keyless embed: searches the listing by name and address (an embed by place ID needs an API key).
  mapEmbed: (hl: string) =>
    `https://maps.google.com/maps?q=${encodeURIComponent('Kyrillou Eyecare, Nikodimou Mylona 24, 8046 Paphos, Cyprus')}&ll=34.774459,32.418925&z=17&hl=${hl}&output=embed`,
};

// Online payment is open once the build has Stripe's publishable key; until then the shop says "call to reserve".
export const PAYING = Boolean(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY)

// shortcut: €5 holds the place until the shop sets the delivery fee (plan decision 3); change it here, and the basket
// shows it and Stripe charges it. Pick up in store is free.
export const DELIVERY_FEE_EUR = 5
