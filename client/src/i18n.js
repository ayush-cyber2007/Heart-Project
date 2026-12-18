export const I18N = {
  en: {
    navExplore: 'Explore',
    navPartner: 'Venue Desk',
    navAdmin: 'Master Control',
    shareBtn: 'Share',
    signInBtn: 'Sign In / Join',
    signOutBtn: 'Sign Out',
    heroEyebrow: 'From your first coffee together to your golden anniversary',
    heroTitle: 'Life is made of moments.',
    heroTitleAccent: "Let's make yours unforgettable.",
    heroDesc: 'Discover beautiful places, plan meaningful experiences, and create memories with the people who matter—partner, friends, family, parents, or yourself.',
    tabSearch: 'Experiences & Living City',
    tabCircles: 'Connect & Circles',
    tabStudent: 'Campus & Squads',
    tabSpark: 'Open Table & Spark',
    tabAI: 'Ruh Companion',
    tabBookings: 'Memories, Passport & Wallet',
    searchPlaceholder: 'Search any city, neighborhood, cafe, hotel, or store...',
    nearMe: 'Near Me',
    search: 'Search',
  },
  hinglish: {
    navExplore: 'Explore',
    navPartner: 'Venue Desk',
    navAdmin: 'Master Control',
    shareBtn: 'Share Link',
    signInBtn: 'Login / Join',
    signOutBtn: 'Logout',
    heroEyebrow: 'Pehli coffee se golden anniversary tak — har pal ke liye HEART',
    heroTitle: 'Zindagi khoobsurat palon se banti hai.',
    heroTitleAccent: 'Aao aapke pal yaadgaar banayein.',
    heroDesc: 'Real cafes, heritage dining, hotels aur gift stores search karo. Partner, friends, family, parents ya khud ke liye 3D experiences plan karo aur memories save karo.',
    tabSearch: 'Experiences & Living City',
    tabCircles: 'Connect & Circles',
    tabStudent: 'Campus & Squads',
    tabSpark: 'Open Table & Spark',
    tabAI: 'Ruh Companion',
    tabBookings: 'Memories, Passport & Wallet',
    searchPlaceholder: 'Koi bhi city, area, cafe, hotel ya store likho...',
    nearMe: 'Mere Paas',
    search: 'Search',
  },
};

export const RELATIONSHIP_WORLDS = [
  { id: 'partner', label: 'My Partner', subtitle: 'Dates, Surprises & Our Story', query: 'romantic rooftop cafe', occasion: 'Anniversary', seat: 'Candlelit Private Corner', heartMood: 'romantic' },
  { id: 'friends', label: 'My Friends', subtitle: 'Squads, Voting & Split Bills', query: 'lounge cafe', occasion: 'Birthday', seat: 'Rooftop Sunset Lounge', heartMood: 'hype' },
  { id: 'family', label: 'My Family', subtitle: 'Dinners & Multi-Gen Comfort', query: 'family restaurant', occasion: 'Family Dinner', seat: 'Window Booth', heartMood: 'romantic' },
  { id: 'parents', label: 'My Parents', subtitle: 'Golden Years & Easy Access', query: 'heritage quiet restaurant', occasion: 'Anniversary', seat: 'Window Booth', heartMood: 'healing', seniorComfort: true },
  { id: 'someone_special', label: 'Someone Special', subtitle: 'First Dates & Thoughtful Gifts', query: 'boutique cafe', occasion: 'Private Moment', seat: 'Candlelit Private Corner', heartMood: 'romantic' },
  { id: 'myself', label: 'Myself', subtitle: 'Peaceful Solo Coffee & Study', query: 'quiet garden cafe', occasion: 'Solo Comfort', seat: 'Quiet Study Pod', heartMood: 'healing' },
  { id: 'new_connections', label: 'New Connections', subtitle: 'Verified Public Open Tables', query: 'coffee cafe', occasion: 'Single Meet', seat: 'Window Booth', heartMood: 'hype' },
];

export const MOMENT_WHYS = [
  'First Date', 'Anniversary', 'Birthday', 'Secret Surprise',
  'Family Dinner', 'Friendship Meetup', 'Weekend Escape', 'Study & Focus',
];

export const STORE_ADDONS = [
  { id: 'roses', name: 'Artisan Rose Bouquet (Partner Florist)', price: 399, color: '#d63f63' },
  { id: 'cake', name: 'Custom Celebration Cake (Partner Bakery)', price: 549, color: '#e5a96d' },
  { id: 'polaroid', name: 'Instant Polaroid Memory Pack (4 Prints)', price: 249, color: '#f3ede8' },
  { id: 'waxnote', name: 'Wax-Sealed Handwritten Surprise Note', price: 149, color: '#b68642' },
];

export const MOOD_PRESETS = [
  { id: 'peaceful', label: 'Somewhere Peaceful', query: 'quiet garden cafe', occasion: 'Solo Comfort', seat: 'Window Booth', heartMood: 'healing' },
  { id: 'romantic', label: 'Somewhere Romantic', query: 'romantic rooftop restaurant', occasion: 'Private Moment', seat: 'Candlelit Private Corner', heartMood: 'romantic' },
  { id: 'private', label: 'Somewhere Private', query: 'boutique lounge cafe', occasion: 'Private Moment', seat: 'Candlelit Private Corner', heartMood: 'romantic' },
  { id: 'study', label: 'Somewhere to Study', query: 'quiet coffee cafe', occasion: 'Study & Coffee', seat: 'Quiet Study Pod', heartMood: 'healing' },
  { id: 'celebrate', label: 'Somewhere to Celebrate', query: 'lounge restaurant', occasion: 'Birthday', seat: 'Rooftop Sunset Lounge', heartMood: 'hype' },
  { id: 'affordable', label: 'Somewhere Affordable', query: 'student bakery cafe', occasion: 'Study & Coffee', seat: 'Quiet Study Pod', heartMood: 'healing' },
  { id: 'family', label: 'Somewhere for Families', query: 'family restaurant hotel', occasion: 'Family Dinner', seat: 'Window Booth', heartMood: 'romantic' },
  { id: 'late', label: 'Late Evenings', query: 'evening lounge cafe', occasion: 'Evening Hangout', seat: 'Rooftop Sunset Lounge', heartMood: 'hype' },
];
