import type { Dict } from './index.ts'

const el: Dict = {
  name: 'Kyrillou Eyecare',
  metaTitle: 'Kyrillou Eyecare · Οπτικός στην Πάφο',
  metaDescription: 'Ανεξάρτητο οπτικό κατάστημα στη Νικοδήμου Μυλωνά, Πάφος: οφθαλμολογικές εξετάσεις, προοδευτικοί φακοί, γυαλιά την ίδια μέρα και επώνυμοι σκελετοί.',
  tagline: 'Δες τη διαφορά.',
  hero: {
    label: 'Οπτικός στην Πάφο',
    address: 'Νικοδήμου Μυλωνά 24–28, Πάφος',
    directions: 'Οδηγίες πορείας',
    pause: 'Παύση βίντεο',
    play: 'Αναπαραγωγή βίντεο',
    scroll: 'Κύλιση',
  },
  nav: {
    label: 'Ενότητες',
    collections: 'Συλλογές',
    brands: 'Μάρκες',
    optometrist: 'Οπτομέτρης',
    reviews: 'Κριτικές',
    visit: 'Επίσκεψη',
    menu: 'Μενού',
    close: 'Κλείσιμο μενού',
  },
  days: ['Δευτέρα', 'Τρίτη', 'Τετάρτη', 'Πέμπτη', 'Παρασκευή', 'Σάββατο', 'Κυριακή'],
  closed: 'Κλειστά',
  openNow: {
    server: 'Δείτε το ωράριο',
    open: 'Ανοιχτά τώρα · κλείνει στις {time}',
    closed: 'Κλειστά · ανοίγει {when} στις {time}',
    today: 'σήμερα',
    tomorrow: 'αύριο',
  },
  collections: {
    title: 'Συλλογές',
    optical: 'Οπτικά',
    sun: 'Γυαλιά ηλίου',
    kids: 'Παιδικά',
    viewer: 'Προβολή φωτογραφιών',
    prev: 'Προηγούμενη φωτογραφία',
    next: 'Επόμενη φωτογραφία',
    close: 'Κλείσιμο προβολής',
  },
  optometrist: {
    title: 'Κωνσταντίνα, η\u00a0οπτομέτρης σας', // the article never ends a line
    photo: 'Η Κωνσταντίνα στο γραφείο της στο κατάστημα, μπροστά στον τοίχο με τα γυαλιά ηλίου',
    services: [
      'Εξέταση όρασης',
      'Προοδευτικοί φακοί',
      'Γυαλιά την ίδια μέρα, συχνά έτοιμα σε λίγες ώρες',
      'Παιδικά γυαλιά',
    ],
  },
  brands: { title: 'Στα ράφια μας', more: 'και πολλά ακόμη στο κατάστημα', pause: 'Παύση της κινούμενης λίστας' },
  reviews: { title: 'Κριτικές', rating: '5.0 στο Google', link: 'Διαβάστε τις κριτικές' },
  visit: {
    title: 'Βρείτε μας',
    hours: 'Ωράριο',
    call: 'Κλήση',
    google: 'Google Maps',
    apple: 'Apple Maps',
    instagram: 'Instagram',
    mapTitle: 'Χάρτης: Kyrillou Eyecare στη Νικοδήμου Μυλωνά, Πάφος',
  },
  footer: { title: 'Επικοινωνία, ωράριο και γλώσσα', language: 'Γλώσσα', tiktok: 'TikTok', facebook: 'Facebook', top: 'Επιστροφή στην αρχή' },
  // Site B only (under /b).
  b: { inside: 'Ρίξτε μια ματιά μέσα', sign: 'Αναζητήστε τη σκούρα μπλε πινακίδα' },
}

export default el
