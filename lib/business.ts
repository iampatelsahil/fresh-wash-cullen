export const business = {
  name: 'Fresh Wash Washateria',
  location: 'Cullen',
  fullName: 'Fresh Wash Washateria - Cullen - Wash & Fold Services',
  street: '14450 Old Chocolate Bayou Rd Ste A',
  cityStateZip: 'Houston, TX 77048',
  areas: ['Cullen', 'Pearland'],
  phone: '(832) 649-3079',
  phoneHref: 'tel:+18326493079',
  mapsUrl: 'https://maps.app.goo.gl/U51vEKGPgMVFQykV8',
  mapsEmbedUrl:
    'https://www.google.com/maps?q=14450+Old+Chocolate+Bayou+Rd+Ste+A,+Houston,+TX+77048&output=embed',
  // Address-level geocode of 14450 Old Chocolate Bayou Rd (two independent listings agree within ~40 m).
  geo: { latitude: 29.60013, longitude: -95.35172 },
}

// The open job. Pay shown on /apply and the home-page hiring box must match the Google job listing (JobPosting).
// Google drops the listing after validThrough: move the date forward while still hiring, or set it to a past date when the job is filled.
export const job = {
  title: 'Washateria Attendant',
  payPerHour: 14,
  pay: '$14 per hour',
  datePosted: '2026-12-14',
  validThrough: '2027-03-14T23:59:59-06:00',
}

// Absolute production URL used for canonical, Open Graph, sitemap, robots and JSON-LD URLs.
// The bare domain is the primary host; www should 308-redirect to it (Vercel → Settings → Domains).
// NEXT_PUBLIC_SITE_URL can override it (e.g. for a staging domain).
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://freshwashcullen.com').replace(/\/$/, '')

export const seo = {
  siteName: 'FreshWash Washateria',
  title: 'FreshWash Washateria | Laundromat & Wash and Fold, Houston TX',
  description:
    'Laundromat on Old Chocolate Bayou Rd, Houston 77048, near Pearland: 39 washers, 50 dryers and Wash, Dry & Fold at $1.39/lb. Open 7 days from 7 AM.',
  shareDescription:
    'Self-service laundromat and Wash, Dry & Fold in Houston 77048, serving the Cullen and Pearland areas. Open 7 days a week.',
  ogImage: {
    url: '/og-image.jpg',
    width: 1200,
    height: 630,
    alt: 'FreshWash Washateria storefront with its lit freshwash Washateria sign, serving the Cullen & Pearland areas',
  },
  // Matches --primary (the blue top bar) so the browser UI blends with the header.
  themeColor: '#0070b5',
}

// Path-absolute so the same links work from every page (on "/" they stay same-page jumps).
export const navLinks = [
  { href: '/', label: 'Home' },
  { href: '/#self-service', label: 'Self-Service' },
  { href: '/wash-and-fold', label: 'Wash & Fold' },
  { href: '/#hours', label: 'Hours' },
  { href: '/#faq', label: 'FAQ' },
  { href: '/#contact', label: 'Contact' },
]

export const hours = [
  { day: 'Monday', time: '7:00 AM – 10:00 PM' },
  { day: 'Tuesday', time: '7:00 AM – 10:00 PM' },
  { day: 'Wednesday', time: '7:00 AM – 10:00 PM' },
  { day: 'Thursday', time: '7:00 AM – 10:00 PM' },
  { day: 'Friday', time: '7:00 AM – 10:00 PM' },
  { day: 'Saturday', time: '7:00 AM – 11:00 PM' },
  { day: 'Sunday', time: '7:00 AM – 11:00 PM' },
]

// Starting price per wash (cold water). Warmer water and extra options cost more and aren't listed on the site.
export const washers = [
  { size: '20 lb', count: 14, price: '$3.25' },
  { size: '40 lb', count: 14, price: '$5.50' },
  { size: '60 lb', count: 7, price: '$7.50' },
  { size: '80 lb', count: 4, price: '$9.50' },
]

export const dryers = [
  { size: '30 lb', count: 14, price: '$1.25', topoff: '$0.35', minutes: 7 },
  { size: '45 lb', count: 32, price: '$1.50', topoff: '$0.50', minutes: 7 },
  { size: '75 lb', count: 4, price: '$2.50', topoff: '$0.75', minutes: 5 },
]

export const washFoldMain = [
  { name: 'Per Pound', note: 'Minimum 10 pounds', price: '$1.39', unit: 'per pound' },
  { name: 'Mini Load', note: '1 to 10 pounds', price: '$13.99', unit: 'minimum charge' },
]

export const washFoldItems = [
  { name: 'Queen / King Size', note: 'Comforters & blankets', price: '$15.99', unit: 'per piece' },
  { name: 'Twin / Full Size', note: 'Comforters & blankets', price: '$10.99', unit: 'per piece' },
  { name: 'Pillows', note: null, price: '$2.99', unit: 'per piece' },
  { name: 'Large Rug', note: null, price: '$17.99', unit: 'per piece' },
  { name: 'Small Rug', note: null, price: '$10.99', unit: null },
]

export const washFoldBags = [
  { name: 'Large Trash Bag', price: '$0.92' },
  { name: 'Medium Trash Bag', price: '$0.75' },
]

export const photos = {
  exterior: {
    src: '/images/exterior.jpg',
    alt: 'Fresh Wash Washateria storefront with the freshwash Washateria sign and Wash, Dry & Fold window decals',
  },
  interior: {
    src: '/images/interior-folding.jpg',
    alt: 'Inside Fresh Wash Washateria: folded towels and shirts on a stainless folding table in front of rows of washers',
  },
  staff: {
    src: '/images/staff-folding.jpg',
    alt: 'Fresh Wash team members washing and folding customer laundry',
  },
  washers: {
    src: '/images/washers-row.jpg',
    alt: 'Row of front-load washers beneath the blue bubble mural at Fresh Wash Washateria',
  },
  folded: {
    src: '/images/folded-clothes.jpg',
    alt: 'Neatly folded clothes on the folding counter with the Fresh Wash sign on the wall',
  },
  care: {
    src: '/images/customer-care.jpg',
    alt: 'Value Add Center kiosks and a Fresh Wash Wash & Fold drop off bag',
  },
}
