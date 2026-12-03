import type { Dict } from './index.ts'

const el: Dict = {
  name: 'Kyrillou Eyecare',
  metaTitle: 'Kyrillou Eyecare · Οπτικός στην Πάφο',
  metaDescription: 'Ανεξάρτητο οπτικό κατάστημα στη Νικοδήμου Μυλωνά, Πάφος: οφθαλμολογικές εξετάσεις, προοδευτικοί φακοί, γυαλιά την ίδια μέρα και επώνυμοι σκελετοί.',
  tagline: 'Δες τη διαφορά.',
  skip: 'Μετάβαση στο ωράριο και τη διεύθυνση',
  days: ['Δευτέρα', 'Τρίτη', 'Τετάρτη', 'Πέμπτη', 'Παρασκευή', 'Σάββατο', 'Κυριακή'],
  closed: 'Κλειστά',
  openNow: {
    server: 'Δείτε το ωράριο',
    open: 'Ανοιχτά τώρα · κλείνει στις {time}',
    closed: 'Κλειστά · ανοίγει {when} στις {time}',
    today: 'σήμερα',
    tomorrow: 'αύριο',
  },
  todo: 'TODO',
  verify: 'VERIFY',
  collections: {
    title: 'Συλλογές',
    optical: 'Οπτικά',
    sun: 'Γυαλιά ηλίου',
    kids: 'Παιδικά',
    brand: 'Μάρκα — TODO',
    photo: 'Φωτογραφία σκελετού — TODO',
    ask: 'Ρωτήστε για αυτόν τον σκελετό στο κατάστημα',
    directions: 'Οδηγίες',
    colourways: 'Χρώματα',
  },
  view360: {
    title: 'Από κάθε γωνία',
    hint: 'Σύρετε για να το γυρίσετε',
    turn: 'Περιστροφή του σκελετού',
    colourways: 'Χρώμα',
  },
  optometrist: {
    title: 'Κωνσταντίνα, η οπτομέτρης σας',
    credential: 'MSc στην Οπτομετρία, Αγγλία',
    photo: 'Φωτογραφία της Κωνσταντίνας — TODO',
    services: [
      'Εξέταση όρασης',
      'Προοδευτικοί φακοί',
      'Γυαλιά την ίδια μέρα, συχνά έτοιμα σε λίγες ώρες',
      'Παιδικά γυαλιά',
    ],
  },
  brands: { title: 'Στα ράφια μας', more: 'και πολλά ακόμη στο κατάστημα' },
  reviews: { title: 'Κριτικές', rating: '5.0 στο Google · 8 κριτικές', link: 'Διαβάστε τις κριτικές' },
  visit: {
    title: 'Βρείτε μας',
    hours: 'Ωράριο',
    call: 'Κλήση',
    google: 'Google Maps',
    apple: 'Apple Maps',
    instagram: 'Instagram',
    creditOsm: '© Συνεισφέροντες του OpenStreetMap',
    creditStylised: 'Στυλιζαρισμένη απεικόνιση της γειτονιάς, χωρίς κλίμακα',
  },
  footer: { title: 'Επικοινωνία, ωράριο και γλώσσα', language: 'Γλώσσα', tiktok: 'TikTok', facebook: 'Facebook' },
  motion: { pause: 'Παύση κίνησης', play: 'Αναπαραγωγή κίνησης' },

}

export default el
