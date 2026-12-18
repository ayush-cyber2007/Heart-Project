import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import {
  Heart, Search, MapPin, ShieldCheck, Sparkles, Share2,
  Bookmark, Clock, Gift, GraduationCap, MessageCircleHeart, CheckCircle2,
  Volume2, Mic, Users, Award, Scale, AlertTriangle, Compass, Utensils, CreditCard, Mail,
} from 'lucide-react';
import { SEAT_ZONES } from './components/Floorplan3D.jsx';
import Preloader from './components/Preloader.jsx';
import { api, compressImageFile, getStoredToken, setStoredToken } from './api.js';
import { I18N, MOMENT_WHYS, MOOD_PRESETS, RELATIONSHIP_WORLDS, STORE_ADDONS } from './i18n.js';

const Scene3D = lazy(() => import('./components/Scene3D.jsx'));
const Floorplan3D = lazy(() => import('./components/Floorplan3D.jsx'));
const DateBox3D = lazy(() => import('./components/DateBox3D.jsx'));
const LivingCity3D = lazy(() => import('./components/LivingCity3D.jsx'));
const ParallelWorld3D = lazy(() => import('./components/ParallelWorld3D.jsx'));
const HomepageShowcase = lazy(() => import('./components/HomepageShowcase.jsx'));
const RuhStudio = lazy(() => import('./components/RuhStudio.jsx'));

const THEMES = [
  { id: 'rose', label: 'Rose Champagne', dot: '#c43758' },
  { id: 'sunset', label: 'Amalfi Sunset', dot: '#d95338' },
  { id: 'lavender', label: 'Dreamy Lavender', dot: '#8b46d4' },
  { id: 'emerald', label: 'Botanical Mint', dot: '#128c66' },
];

function getLiveVibeTag(v) {
  const cat = (v.category || '').toLowerCase();
  if (cat.includes('hotel') || cat.includes('resort')) return 'Serene · Luxury Stay';
  if (cat.includes('cafe') || cat.includes('bakery')) return 'Calm 30% · Study & Dates';
  return 'Lively · Dining & Groups';
}

export default function App() {
  const [showPreloader, setShowPreloader] = useState(true);
  const [appReady, setAppReady] = useState(false);
  const [theme, setTheme] = useState(localStorage.getItem('heart_theme') || 'rose');
  const [reducedMotion, setReducedMotion] = useState(() => localStorage.getItem('heart_reduced_motion') === '1' || window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
  const [lang, setLang] = useState(localStorage.getItem('heart_site_lang') || 'en');
  const [portal, setPortal] = useState('user'); // user | cafe | admin
  const [userTab, setUserTab] = useState('book'); // book | student | spark | ai | mybookings
  const [user, setUser] = useState(null);
  const [fees, setFees] = useState({ user_convenience_fee: 29, cafe_commission_pct: 6, student_discount_pct: 15 });
  const [network, setNetwork] = useState({ local_url: 'http://127.0.0.1:8000', lan_urls: [] });
  const [scrollRatio, setScrollRatio] = useState(0);
  const [toast, setToast] = useState('');

  // Search & Discovery
  const [searchQuery, setSearchQuery] = useState('');
  const [searchCategory, setSearchCategory] = useState('all');
  const [activeMoodPreset, setActiveMoodPreset] = useState('');
  const [places, setPlaces] = useState([]);
  const [landmarks, setLandmarks] = useState([]);
  const [searchProvider, setSearchProvider] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [showingFavs, setShowingFavs] = useState(false);
  const [compareIds, setCompareIds] = useState([]);
  const [voiceOn, setVoiceOn] = useState(false);

  // Modals
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [bookingVenue, setBookingVenue] = useState(null);
  const [bookedSeats, setBookedSeats] = useState([]);
  const [venueAccepting, setVenueAccepting] = useState(true);
  const [partnerVenueEdit, setPartnerVenueEdit] = useState({ place_id: '', price_per_person: 450, offer_text: '', student_perk: '', opening_hours: '09:00-23:00', accepting_bookings: true });
  const [reviewBooking, setReviewBooking] = useState(null);
  const [menuVenue, setMenuVenue] = useState(null);
  const [menuItems, setMenuItems] = useState([]);
  const [showLivingCity, setShowLivingCity] = useState(false);
  const [showParallelWorld, setShowParallelWorld] = useState(false);
  const [activeZoneId, setActiveZoneId] = useState('');
  const [activeWorld, setActiveWorld] = useState('partner');
  const [seniorComfort, setSeniorComfort] = useState(false);
  const [momentForm, setMomentForm] = useState({ who: 'partner', why: 'Anniversary', what: 'Dining & Gifts', budget: 2000, city: '' });
  const [momentPlan, setMomentPlan] = useState(null);

  // Auth Forms
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [regForm, setRegForm] = useState({
    name: '', phone: '', role: 'user', segment: 'general', city: '', age: 21,
    institution: '', student_id_number: '', student_id_image: '', email: '', password: '',
  });

  // Booking State (with 3D Floorplan + Store Addons + Study Pass)
  const [bkForm, setBkForm] = useState({
    occasion: 'Private Moment',
    guest_segment: 'general',
    selected_seat: 'Window Booth',
    guests: 2,
    booking_datetime: '2026-12-20 19:30',
    wingman_note: '',
    friends_list: '',
    study_pass: false,
    guardian_timer_mins: 120,
    store_addons: [],
    surprise_mode: false,
    spark_partner_id: null,
  });

  // Student Verification Form
  const [stuForm, setStuForm] = useState({ institution: '', student_id_number: '', city: '', student_id_image: '' });

  // Spark
  const [sparkProfiles, setSparkProfiles] = useState([]);
  const [sparkFilters, setSparkFilters] = useState({ segment: 'all', intent: 'all', city: '' });
  const [sparkEditorOpen, setSparkEditorOpen] = useState(false);
  const [mySpark, setMySpark] = useState({ spark_enabled: false, spark_intent: 'Coffee & Conversation', city: '', spark_tags: '', spark_bio: '' });

  // Ruh 3D AI
  const [aiMood, setAiMood] = useState('breakup');
  const [aiLang, setAiLang] = useState(lang === 'hinglish' ? 'hinglish' : 'en');
  const [aiMessages, setAiMessages] = useState([]);
  const [aiInput, setAiInput] = useState('');
  const [aiEngine, setAiEngine] = useState('ruh-empathetic');
  const [aiTyping, setAiTyping] = useState(false);
  const [ruhStyle, setRuhStyle] = useState('Warm Companion');
  const [ruhQuietMode, setRuhQuietMode] = useState(false);
  const [ruhSpeed, setRuhSpeed] = useState(0.98);
  const [ruhState, setRuhState] = useState('idle');
  const [ruhMemories, setRuhMemories] = useState([]);
  const [ruhMemForm, setRuhMemForm] = useState({ category: 'Personal Preferences', fact: '' });
  const [activeConversationId, setActiveConversationId] = useState(() => sessionStorage.getItem('heart_ruh_active_conv') || '');
  const [ruhConversations, setRuhConversations] = useState([]);
  const [ruhHistoryOpen, setRuhHistoryOpen] = useState(true);
  const [ruhHistorySearch, setRuhHistorySearch] = useState('');
  const [eventPlans, setEventPlans] = useState([]);
  const [eventStudioForm, setEventStudioForm] = useState({
    category: 'Birthdays', occasion: 'Birthday Dinner', venue_name: '', place_id: '',
    seat_zone: 'Rooftop Sunset Lounge', event_date: '2026-12-26', event_time: '19:30',
    guests: 12, per_guest_budget: 450, addons: [], surprise_mode: false, secret_message: '',
  });
  const [guestDraft, setGuestDraft] = useState({ planId: '', name: '', contact: '' });

  // Bookings, Preferences, Partner & Admin
  const [myBookings, setMyBookings] = useState([]);
  const [memories, setMemories] = useState([]);
  const [letters, setLetters] = useState([]);
  const [letterForm, setLetterForm] = useState({ title: '', unlock_date: '2027-01-01', body: '' });
  const [memForm, setMemForm] = useState({ venue_name: '', occasion: 'Solo Comfort', mood: 'Peaceful', note: '' });
  const [walletLedger, setWalletLedger] = useState([]);
  const [waitlists, setWaitlists] = useState([]);
  const [giftCards, setGiftCards] = useState([]);
  const [memberships, setMemberships] = useState([]);
  const [registry, setRegistry] = useState([]);
  const [giftForm, setGiftForm] = useState({ amount: 500, recipient_name: '', message: '', redeem_code: '' });
  const [regItemName, setRegItemName] = useState('');
  const [lostFoundList, setLostFoundList] = useState([]);
  const [lfForm, setLfForm] = useState({ venue_name: '', description: '' });
  const [circles, setCircles] = useState([]);
  const [circleForm, setCircleForm] = useState({ type: 'couple', title: '', love_language: 'Quality Time', partner_city: '', invite_code: '' });
  const [capsules, setCapsules] = useState([]);
  const [capsuleForm, setCapsuleForm] = useState({ title: '', unlock_date: '2027-12-19', shared_with: '', content: '' });
  const [actsOfLove, setActsOfLove] = useState([]);
  const [actForm, setActForm] = useState({ recipient_name: '', city: '', gesture: 'Surprise Coffee & Note', anonymous: true, message: '' });
  const [chapters, setChapters] = useState([]);
  const [chapterForm, setChapterForm] = useState({ chapter: 'College Life', title: '', story: '' });
  const [treasureClaims, setTreasureClaims] = useState([]);
  const [treasureForm, setTreasureForm] = useState({ challenge: 'Discover a Hidden Cafe', venue_code: '' });
  const [liveEvents, setLiveEvents] = useState([]);
  const [eventForm, setEventForm] = useState({ title: '', category: 'Poetry Night', venue_name: '', event_date: '2026-12-24 19:00' });
  const [openTables, setOpenTables] = useState([]);
  const [otForm, setOtForm] = useState({ title: '', venue_name: '', datetime: '2026-12-21 17:00', capacity: 6 });
  const [partnerMenuForm, setPartnerMenuForm] = useState({ place_id: '', name: '', price: 249, ingredients: '', allergens: 'None' });
  const [groups, setGroups] = useState([]);
  const [groupTitle, setGroupTitle] = useState('');
  const [groupBudget, setGroupBudget] = useState(500);
  const [safetyNote, setSafetyNote] = useState('');
  const [prefsForm, setPrefsForm] = useState({ phone: '', city: '', preferred_space: 'Window Booth', preferred_guests: 2, preferred_wingman_note: '', trusted_contact_name: '', trusted_contact_phone: '', privacy_spark_visible: true });
  const [reviewForm, setReviewForm] = useState({ omg: 5, food: 5, smell: 5, ambi: 5, safe: 5, comment: '' });
  const [partnerData, setPartnerData] = useState({ venues: [], bookings: [] });
  const [adminData, setAdminData] = useState(null);
  const [adminKeys, setAdminKeys] = useState({ user_convenience_fee: 29, cafe_commission_pct: 6, student_discount_pct: 15, google_places_api_key: '', foursquare_api_key: '', gemini_api_key: '' });

  const heroRef = useRef(null);
  const t = I18N[lang] || I18N.en;

  function notify(msg) {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? '' : curr)), 3500);
  }

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('heart_theme', theme);
  }, [theme]);

  // Lenis smooth scroll + GSAP Hero reveal
  useEffect(() => {
    const lenis = new Lenis({ duration: 1.15, smoothWheel: true });
    let rafId;
    function raf(time) {
      lenis.raf(time);
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      setScrollRatio(Math.min(1, window.scrollY / maxScroll));
      rafId = requestAnimationFrame(raf);
    }
    rafId = requestAnimationFrame(raf);

    if (heroRef.current) {
      gsap.fromTo(
        heroRef.current.querySelectorAll('.gsap-in'),
        { y: 14 },
        { y: 0, duration: 0.6, stagger: 0.08, ease: 'power3.out', clearProps: 'transform' }
      );
    }
    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, []);

  async function syncSession() {
    try {
      const res = await api('/api/auth/me');
      setUser(res.user);
      if (res.fees) setFees(res.fees);
      if (res.network) setNetwork(res.network);
      if (res.user) {
        setStuForm({
          institution: res.user.institution || '',
          student_id_number: res.user.student_id_number || '',
          city: res.user.city || '',
          student_id_image: '',
        });
        setPrefsForm({
          phone: res.user.phone || '',
          city: res.user.city || '',
          preferred_space: res.user.preferred_space || 'Window Booth',
          preferred_guests: res.user.preferred_guests || 2,
          preferred_wingman_note: res.user.preferred_wingman_note || '',
        });
        setMySpark({
          spark_enabled: res.user.spark_enabled,
          spark_intent: res.user.spark_intent || 'Coffee & Conversation',
          city: res.user.city || '',
          spark_tags: (res.user.spark_tags || []).join(', '),
          spark_bio: res.user.spark_bio || '',
        });
      }
      return res.user;
    } catch {
      setUser(null);
      return null;
    }
  }

  useEffect(() => {
    (async () => {
      const u = await syncSession();
      setAppReady(true);
      const params = new URLSearchParams(window.location.search);
      const initialCity = params.get('city') || (u && u.last_search_city) || '';
      if (initialCity) {
        setSearchQuery(initialCity);
        runSearch(initialCity, 'all');
      }
      if (u) {
        loadMyBookings();
        loadAIHistory();
      }
      loadSparkProfiles();
    })();
  }, []);

  async function runSearch(q = searchQuery, category = searchCategory, lat = null, lng = null) {
    if (!q.trim() && (lat == null || lng == null)) {
      notify('Enter a city, area, cafe, hotel, or store—or tap Near Me.');
      return;
    }
    setShowingFavs(false);
    setSearchLoading(true);
    try {
      const qs = new URLSearchParams({ category });
      if (q.trim()) qs.set('q', q.trim());
      if (lat != null && lng != null) {
        qs.set('lat', String(lat));
        qs.set('lng', String(lng));
      }
      const res = await api(`/api/places/search?${qs.toString()}`);
      setPlaces(res.places || []);
      setLandmarks(res.landmarks || []);
      setSearchProvider(res.provider || 'Live Discovery');
    } catch (err) {
      notify(err.message);
    } finally {
      setSearchLoading(false);
    }
  }

  function handleNearMe() {
    if (!navigator.geolocation) {
      notify('Geolocation is unavailable in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => runSearch('', searchCategory, pos.coords.latitude, pos.coords.longitude),
      () => notify('Location permission declined. Type any city to search.'),
      { timeout: 8000 }
    );
  }

  function applyMoodPreset(preset) {
    setActiveMoodPreset(preset.id);
    const cityPart = searchQuery.trim() || (user && user.city) || '';
    const finalQuery = cityPart ? `${preset.query} ${cityPart}` : preset.query;
    setBkForm((prev) => ({
      ...prev,
      occasion: preset.occasion,
      selected_seat: preset.seat,
      study_pass: preset.id === 'study',
    }));
    if (preset.id === 'breakup') {
      setUserTab('ai');
      setAiMood('breakup');
      notify('Ruh 3D AI ready—whenever you feel ready, explore calm Solo Comfort cafes.');
      return;
    }
    if (cityPart) {
      runSearch(finalQuery, 'all');
    } else {
      notify(`Mood "${preset.label}" selected! Enter your city or tap Near Me to see matching venues.`);
    }
  }

  async function toggleFavorite(placeId) {
    if (!user) { setAuthModalOpen(true); return; }
    try {
      const res = await api('/api/user/favorites', { method: 'POST', body: { place_id: placeId } });
      setUser((u) => ({ ...u, favorites: res.favorites }));
      notify(res.saved ? 'Saved to favorites!' : 'Removed from favorites.');
    } catch (err) {
      notify(err.message);
    }
  }

  async function openFavorites() {
    if (!user) { setAuthModalOpen(true); return; }
    setShowingFavs(true);
    try {
      const res = await api('/api/user/favorites');
      setPlaces(res.venues || []);
      setLandmarks([]);
      setSearchProvider('Saved Favorites');
    } catch (err) {
      notify(err.message);
    }
  }

  async function checkVenueAvailability(placeId, datetime) {
    try {
      const qs = new URLSearchParams({ datetime: datetime || '' });
      const res = await api(`/api/venues/${encodeURIComponent(placeId)}/availability?${qs.toString()}`);
      setBookedSeats(res.booked_seats || []);
      setVenueAccepting(res.accepting_bookings !== false);
    } catch {
      setBookedSeats([]);
      setVenueAccepting(true);
    }
  }

  function openReserveModal(venue, extra = {}) {
    if (!user) {
      notify('Please sign in or create an account to reserve.');
      setAuthModalOpen(true);
      return;
    }
    const dt = bkForm.booking_datetime || '2026-12-20 19:30';
    setBookingVenue(venue);
    checkVenueAvailability(venue.place_id, dt);
    setBkForm((prev) => ({
      ...prev,
      occasion: extra.occasion || prev.occasion || 'Private Moment',
      guest_segment: extra.guest_segment || user.segment || 'general',
      selected_seat: user.preferred_space || prev.selected_seat || 'Window Booth',
      guests: extra.guests || user.preferred_guests || 2,
      wingman_note: extra.wingman_note || user.preferred_wingman_note || '',
      spark_partner_id: extra.spark_partner_id || null,
      store_addons: [],
    }));
  }

  async function submitBooking(e) {
    e.preventDefault();
    try {
      const res = await api('/api/bookings', {
        method: 'POST',
        body: {
          place_id: bookingVenue.place_id,
          ...bkForm,
          space_type: bkForm.selected_seat,
        },
      });
      setBookingVenue(null);
      await syncSession();
      await loadMyBookings();
      setUserTab('mybookings');
      notify(`Reservation ${res.booking_id} confirmed! Guardian Pin: ${res.guardian_pin}`);
    } catch (err) {
      notify(err.message);
    }
  }

  async function loadMyBookings() {
    if (!getStoredToken()) return;
    try {
      const [bkRes, memRes, txRes, wlRes, gcRes, lfRes, ltrRes, capRes, actRes, chpRes] = await Promise.all([
        api('/api/bookings/mine'),
        api('/api/memories').catch(() => ({ memories: [] })),
        api('/api/wallet/ledger').catch(() => ({ ledger: [] })),
        api('/api/waitlist').catch(() => ({ waitlist: [] })),
        api('/api/giftcards').catch(() => ({ giftcards: [], memberships: [], registry: [] })),
        api('/api/lostfound').catch(() => ({ items: [] })),
        api('/api/memories/letters').catch(() => ({ letters: [] })),
        api('/api/capsules').catch(() => ({ capsules: [] })),
        api('/api/acts-of-love').catch(() => ({ acts: [] })),
        api('/api/chapters').catch(() => ({ chapters: [] })),
      ]);
      setMyBookings(bkRes.bookings || []);
      setMemories(memRes.memories || []);
      setWalletLedger(txRes.ledger || []);
      setWaitlists(wlRes.waitlist || []);
      setGiftCards(gcRes.giftcards || []);
      setMemberships(gcRes.memberships || []);
      setRegistry(gcRes.registry || []);
      setLostFoundList(lfRes.items || []);
      setLetters(ltrRes.letters || []);
      setCapsules(capRes.capsules || []);
      setActsOfLove(actRes.acts || []);
      setChapters(chpRes.chapters || []);
    } catch {}
  }

  async function loadCircles() {
    if (!getStoredToken()) return;
    try {
      const res = await api('/api/circles');
      setCircles(res.circles || []);
    } catch {}
  }

  async function openMenuModal(venue) {
    setMenuVenue(venue);
    try {
      const res = await api(`/api/menus/${encodeURIComponent(venue.place_id)}`);
      setMenuItems(res.items || []);
    } catch {
      setMenuItems([]);
    }
  }

  function applyRelationshipWorld(w) {
    setActiveWorld(w.id);
    setSeniorComfort(Boolean(w.seniorComfort));
    setMomentForm((f) => ({ ...f, who: w.id }));
    setBkForm((b) => ({ ...b, occasion: w.occasion, selected_seat: w.seat }));
    if (w.id === 'new_connections') {
      setUserTab('spark');
      loadSparkProfiles();
      return;
    }
    setUserTab('book');
    setSearchQuery(w.query);
    runSearch(w.query, 'all');
  }

  async function generateMomentPlan(e) {
    e.preventDefault();
    try {
      const res = await api('/api/moments/plan', {
        method: 'POST',
        body: { ...momentForm, accessibility_needed: seniorComfort },
      });
      setMomentPlan(res.plan);
      notify('Personal Moment Plan generated from real venue availability!');
    } catch (err) {
      notify(err.message);
    }
  }

  async function loadGroups() {
    if (!getStoredToken()) return;
    try {
      const [gRes, thRes, evRes] = await Promise.all([
        api('/api/groups'),
        api('/api/treasure-hunt').catch(() => ({ claims: [] })),
        api('/api/events').catch(() => ({ events: [] })),
      ]);
      setGroups(gRes.groups || []);
      setTreasureClaims(thRes.claims || []);
      setLiveEvents(evRes.events || []);
    } catch {}
  }

  function toggleCompare(placeId) {
    setCompareIds((prev) => {
      if (prev.includes(placeId)) return prev.filter((id) => id !== placeId);
      if (prev.length >= 3) {
        notify('Compare up to 3 venues at a time.');
        return prev;
      }
      return [...prev, placeId];
    });
  }

  function handleSurpriseMe() {
    if (!places.length) {
      notify('Search a city or tap Near Me first so Surprise Me picks a real venue.');
      return;
    }
    const pick = places[Math.floor(Math.random() * places.length)];
    openReserveModal(pick, { occasion: 'Private Moment', surprise_mode: true });
    notify(`Surprise Match: ${pick.name} (real venue from live results)`);
  }

  function stopSpeaking() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setRuhState(ruhQuietMode ? 'quiet' : 'idle');
  }

  function speakText(text) {
    if (!voiceOn || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = ruhSpeed;
      utter.pitch = 1.04;
      setRuhState('speaking');
      utter.onend = () => setRuhState(ruhQuietMode ? 'quiet' : 'idle');
      utter.onerror = () => setRuhState(ruhQuietMode ? 'quiet' : 'idle');
      window.speechSynthesis.speak(utter);
    } catch {}
  }

  async function loadSparkProfiles() {
    try {
      const qs = new URLSearchParams(sparkFilters);
      const [spRes, otRes] = await Promise.all([
        api(`/api/spark/profiles?${qs.toString()}`),
        api('/api/opentable').catch(() => ({ tables: [] })),
      ]);
      setSparkProfiles(spRes.profiles || []);
      setOpenTables(otRes.tables || []);
    } catch {}
  }

  async function loadRuhSidebarAndMemories() {
    if (!getStoredToken()) return;
    try {
      const [cRes, mRes] = await Promise.all([
        api('/api/ai/conversations').catch(() => ({ conversations: [] })),
        api('/api/ruh/memories').catch(() => ({ memories: [] })),
      ]);
      setRuhConversations(cRes.conversations || []);
      setRuhMemories(mRes.memories || []);
    } catch {}
  }

  function startFreshRuhChat() {
    stopSpeaking();
    setActiveConversationId('');
    sessionStorage.removeItem('heart_ruh_active_conv');
    setAiMessages([]);
    loadRuhSidebarAndMemories();
  }

  async function openRuhConversation(convId) {
    if (!convId || !getStoredToken()) return;
    try {
      const res = await api(`/api/ai/conversations/${encodeURIComponent(convId)}`);
      if (res.conversation) {
        setActiveConversationId(res.conversation.id);
        sessionStorage.setItem('heart_ruh_active_conv', res.conversation.id);
        setAiMessages(res.conversation.messages || []);
      }
    } catch (err) {
      notify(err.message);
    }
  }

  async function loadEventPlans() {
    if (!getStoredToken()) return;
    try {
      const res = await api('/api/event-plans');
      setEventPlans(res.plans || []);
    } catch {}
  }

  async function loadAIHistory() {
    if (!getStoredToken()) return;
    await loadRuhSidebarAndMemories();
    const savedId = sessionStorage.getItem('heart_ruh_active_conv');
    if (savedId) {
      await openRuhConversation(savedId);
    }
  }

  async function sendAIMessage(e) {
    e.preventDefault();
    if (!user) { setAuthModalOpen(true); return; }
    const msg = aiInput.trim();
    if (!msg) return;
    stopSpeaking();
    setAiInput('');
    setAiMessages((m) => [...m, { sender: 'user', content: msg, created_at: new Date().toISOString() }]);
    setAiTyping(true);
    setRuhState('thinking');
    try {
      const res = await api('/api/ai/chat', {
        method: 'POST',
        body: {
          message: msg,
          mood: aiMood,
          lang: aiLang,
          style: ruhStyle,
          quiet_mode: ruhQuietMode,
          conversation_id: activeConversationId || undefined,
        },
      });
      if (res.conversation_id) {
        setActiveConversationId(res.conversation_id);
        sessionStorage.setItem('heart_ruh_active_conv', res.conversation_id);
      }
      setAiMessages((m) => [...m, { sender: 'ai', content: res.reply, memory_used: res.memory_used, created_at: new Date().toISOString() }]);
      setAiEngine(res.engine || 'ruh-empathetic');
      setRuhState(ruhQuietMode ? 'quiet' : 'idle');
      loadRuhSidebarAndMemories();
      speakText(res.reply);
    } catch (err) {
      notify(err.message);
    } finally {
      setAiTyping(false);
    }
  }

  async function loadPartnerPortal() {
    if (!user || !['cafe_partner', 'admin'].includes(user.role)) return;
    try {
      const [v, b] = await Promise.all([api('/api/venues/claimed'), api('/api/bookings/partner')]);
      setPartnerData({ venues: v.venues || [], bookings: b.bookings || [] });
    } catch {}
  }

  async function loadAdminPortal() {
    if (!user || user.role !== 'admin') return;
    try {
      const res = await api('/api/admin/overview');
      setAdminData(res);
      setAdminKeys((k) => ({
        ...k,
        user_convenience_fee: res.settings.user_convenience_fee,
        cafe_commission_pct: res.settings.cafe_commission_pct,
        student_discount_pct: res.settings.student_discount_pct,
      }));
    } catch {}
  }

  function switchPortal(p) {
    setPortal(p);
    if (p === 'cafe') loadPartnerPortal();
    if (p === 'admin') loadAdminPortal();
  }

  // Heart 3D mood mapping
  const heartSceneMood = userTab === 'ai'
    ? (aiMood === 'hype' ? 'healing' : aiMood === 'lonely' ? 'lonely' : 'romantic')
    : activeMoodPreset === 'breakup'
      ? 'healing'
      : 'romantic';

  const bookingGross = (bkForm.guests || 2) * (bookingVenue?.price_per_person || 450);
  const bookingAddonsTotal = bkForm.store_addons.reduce((s, a) => s + a.price, 0);
  const bookingDiscPct = bkForm.study_pass ? Math.min(40, fees.student_discount_pct + 15) : fees.student_discount_pct;
  const bookingStuDisc = (bkForm.guest_segment === 'student' && user?.student_verified)
    ? Math.round((bookingGross * bookingDiscPct) / 100)
    : 0;
  const bookingNetTotal = Math.max(100, bookingGross - bookingStuDisc + bookingAddonsTotal);

  return (
    <>
      {showPreloader && !reducedMotion && <Preloader appReady={appReady} onDone={() => setShowPreloader(false)} />}

      <div className="aurora-bg" aria-hidden="true">
        <span className="aurora-orb orb-1" />
        <span className="aurora-orb orb-2" />
        <span className="aurora-orb orb-3" />
      </div>

      {/* Sticky Frosted Header */}
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <div className="brand-crest"><Heart size={18} fill="currentColor" /></div>
            <div className="brand-name">HEART</div>
          </div>

          <nav className="portal-switcher" aria-label="Portals">
            <button className={`portal-btn ${portal === 'user' ? 'active' : ''}`} onClick={() => switchPortal('user')} type="button">{t.navExplore}</button>
            <button className={`portal-btn ${portal === 'cafe' ? 'active' : ''}`} onClick={() => switchPortal('cafe')} type="button">
              {t.navPartner}
              <span className="badge-count">{partnerData.bookings.filter((b) => b.status === 'pending').length}</span>
            </button>
            <button className={`portal-btn ${portal === 'admin' ? 'active' : ''}`} onClick={() => switchPortal('admin')} type="button">{t.navAdmin}</button>
          </nav>

          <div className="topbar-actions">
            <button className="btn-soft btn-sm" onClick={async () => {
              try {
                const h = await api('/api/health');
                setNetwork({ local_url: h.local_url, lan_urls: h.lan_urls || [] });
              } catch {}
              setShareModalOpen(true);
            }} type="button">
              <Share2 size={14} /> {t.shareBtn}
            </button>

            <div className="theme-switcher" role="group" aria-label="Theme Atmosphere">
              {THEMES.map((th) => (
                <button
                  key={th.id}
                  type="button"
                  title={th.label}
                  aria-label={th.label}
                  className={`theme-dot ${theme === th.id ? 'active' : ''}`}
                  style={{ '--dot-color': th.dot }}
                  onClick={() => {
                    setTheme(th.id);
                    notify(`Atmosphere: ${th.label}`);
                  }}
                />
              ))}
            </div>

            <div className="lang-switch">
              <button
                className={`lang-btn ${reducedMotion ? 'active' : ''}`}
                type="button"
                title="Toggle Reduced Motion"
                onClick={() => {
                  const next = !reducedMotion;
                  setReducedMotion(next);
                  localStorage.setItem('heart_reduced_motion', next ? '1' : '0');
                  document.documentElement.dataset.reducedMotion = next ? 'true' : 'false';
                }}
              >
                {reducedMotion ? 'Calm Motion' : 'Motion On'}
              </button>
            </div>

            <div className="lang-switch">
              <button className={`lang-btn ${lang === 'en' ? 'active' : ''}`} onClick={() => { setLang('en'); localStorage.setItem('heart_site_lang', 'en'); }} type="button">EN</button>
              <button className={`lang-btn ${lang === 'hinglish' ? 'active' : ''}`} onClick={() => { setLang('hinglish'); localStorage.setItem('heart_site_lang', 'hinglish'); }} type="button">Hinglish</button>
            </div>

            {user ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div className="user-pill">
                  <span className="avatar-mini">{user.name[0]?.toUpperCase() || 'H'}</span>
                  <div className="user-pill-text">
                    <strong>{user.name}</strong>
                    <small>{user.student_verified ? 'Verified Student' : user.role.replace('_', ' ')} · {user.heart_coins} Coins</small>
                  </div>
                </div>
                <button className="btn-ghost btn-sm" onClick={async () => {
                  try { await api('/api/auth/logout', { method: 'POST' }); } catch {}
                  setStoredToken('');
                  setUser(null);
                  notify('Signed out.');
                }} type="button">{t.signOutBtn}</button>
              </div>
            ) : (
              <button className="btn-primary btn-sm" onClick={() => setAuthModalOpen(true)} type="button">{t.signInBtn}</button>
            )}
          </div>
        </div>
      </header>

      <main className="main-shell">
        {portal === 'user' && (
          <>
            {/* 4K WebGL Hero */}
            <section className="hero-strip" ref={heroRef}>
              <div className="hero-copy">
                <div className="eyebrow gsap-in">{t.heroEyebrow}</div>
                <h1 className="gsap-in">
                  {t.heroTitle} <span className="accent-serif">{t.heroTitleAccent}</span>
                </h1>
                <p className="gsap-in">{t.heroDesc}</p>

                <div className="gsap-in" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 16 }}>
                  <button className="btn-primary" type="button" onClick={() => document.getElementById('sec-moment-creator')?.scrollIntoView({ behavior: 'smooth' })}>
                    <Sparkles size={15} /> Create Your Moment
                  </button>
                  <button className="btn-soft" type="button" onClick={() => document.getElementById('sec-discover')?.scrollIntoView({ behavior: 'smooth' })}>
                    Explore Experiences
                  </button>
                </div>

                <div className="hero-stats-inline gsap-in">
                  <div className="mini-stat">
                    <span>Booking Fee</span>
                    <strong>₹{fees.user_convenience_fee}</strong>
                    <small>100% back in Coins</small>
                  </div>
                  <div className="mini-stat">
                    <span>Student Savings</span>
                    <strong>{fees.student_discount_pct}% Off</strong>
                    <small>Verified ID + Study Pass</small>
                  </div>
                  <div className="mini-stat">
                    <span>Live Venues</span>
                    <strong>{places.length}</strong>
                    <small>Real-time multi-platform</small>
                  </div>
                </div>
              </div>

              <aside className="heart-3d-stage gsap-in" aria-label="Interactive 3D Crystal Heart">
                <Suspense fallback={<div style={{ display: 'grid', placeItems: 'center', height: '100%', color: 'var(--text-muted)', fontSize: '0.85rem' }}>Loading 3D Heart...</div>}>
                  <Scene3D mood={heartSceneMood} theme={theme} ruhState={ruhState} scrollRatio={scrollRatio} />
                </Suspense>
                <div className="heart-3d-caption">4K WebGL Crystal Heart · Drag to Spin 360° · Syncs with Theme &amp; Mood</div>
              </aside>
            </section>

            {/* SECTION 1: HEART RELATIONSHIP WORLD */}
            <section className="card-panel panel-box" style={{ marginBottom: 20 }}>
              <div className="panel-head" style={{ marginBottom: 10 }}>
                <div>
                  <div className="eyebrow">HEART Connect · Relationship-First Discovery</div>
                  <h2 style={{ fontFamily: 'var(--serif)', fontSize: '1.55rem' }}>Who would you like to make a memory with today?</h2>
                </div>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, margin: 0, cursor: 'pointer' }}>
                  <input type="checkbox" style={{ width: 'auto', minHeight: 'auto' }} checked={seniorComfort} onChange={(e) => setSeniorComfort(e.target.checked)} />
                  <span>Golden Years / Senior Comfort Mode</span>
                </label>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(165px, 1fr))', gap: 10 }}>
                {RELATIONSHIP_WORLDS.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    className={`addon-card ${activeWorld === w.id ? 'active' : ''}`}
                    onClick={() => applyRelationshipWorld(w)}
                  >
                    <strong>{w.label}</strong>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 500 }}>{w.subtitle}</span>
                  </button>
                ))}
              </div>
            </section>

            {/* Mood-First Quick Strip */}
            <div className="mood-strip">
              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>I Feel:</span>
              {MOOD_PRESETS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`mood-pill ${activeMoodPreset === m.id ? 'active' : ''}`}
                  onClick={() => applyMoodPreset(m)}
                >
                  <Sparkles size={13} /> {m.label}
                </button>
              ))}
            </div>

            {/* Subnav */}
            <div className="subnav" role="tablist">
              <button className={`subtab ${userTab === 'book' ? 'active' : ''}`} onClick={() => setUserTab('book')} type="button"><Search size={15} /> {t.tabSearch}</button>
              <button className={`subtab ${userTab === 'events' ? 'active' : ''}`} onClick={() => { setUserTab('events'); loadEventPlans(); }} type="button"><Gift size={15} /> Events &amp; Studio</button>
              <button className={`subtab ${userTab === 'circles' ? 'active' : ''}`} onClick={() => { setUserTab('circles'); loadCircles(); }} type="button"><Heart size={15} /> {t.tabCircles}</button>
              <button className={`subtab ${userTab === 'student' ? 'active' : ''}`} onClick={() => { setUserTab('student'); loadGroups(); }} type="button"><GraduationCap size={15} /> {t.tabStudent}</button>
              <button className={`subtab ${userTab === 'spark' ? 'active' : ''}`} onClick={() => { setUserTab('spark'); loadSparkProfiles(); }} type="button"><ShieldCheck size={15} /> {t.tabSpark}</button>
              <button className={`subtab ${userTab === 'ai' ? 'active' : ''}`} onClick={() => { setUserTab('ai'); startFreshRuhChat(); }} type="button"><MessageCircleHeart size={15} /> {t.tabAI}</button>
              <button className={`subtab ${userTab === 'mybookings' ? 'active' : ''}`} onClick={() => { setUserTab('mybookings'); loadMyBookings(); }} type="button">
                <Clock size={15} /> {t.tabBookings} <span className="pill-mini">{myBookings.length}</span>
              </button>
            </div>

            {/* TAB 1: SEARCH & 3D VENUES */}
            {userTab === 'book' && (
              <div>
                <form id="sec-venues" className="filter-bar card-panel" onSubmit={(e) => { e.preventDefault(); runSearch(); }}>
                  <div className="search-main-row">
                    <div>
                      <label htmlFor="live-search-input">Search any city, cafe, restaurant, hotel, or gift store</label>
                      <input
                        id="live-search-input"
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={t.searchPlaceholder}
                      />
                    </div>
                    <div>
                      <label htmlFor="live-search-category">Category</label>
                      <select id="live-search-category" value={searchCategory} onChange={(e) => setSearchCategory(e.target.value)}>
                        <option value="all">All (Cafes, Hotels, Dining &amp; Stores)</option>
                        <option value="cafe">Cafes &amp; Study Spots</option>
                        <option value="hotel">Hotels &amp; Stays</option>
                        <option value="restaurant">Restaurants &amp; Lounges</option>
                      </select>
                    </div>
                    <div className="search-actions-wrap">
                      <button className="btn-soft" type="button" onClick={handleNearMe}><MapPin size={15} /> {t.nearMe}</button>
                      <button className="btn-primary" type="submit" disabled={searchLoading}>{searchLoading ? 'Searching...' : t.search}</button>
                    </div>
                  </div>
                  <div className="search-filter-footer">
                    <button className={`chip ${!showingFavs ? 'active' : ''}`} type="button" onClick={() => setShowingFavs(false)}>Live Results</button>
                    <button className={`chip ${showingFavs ? 'active' : ''}`} type="button" onClick={openFavorites}>
                      <Bookmark size={13} /> Saved Favorites ({user?.favorites?.length || 0})
                    </button>
                    <button className="chip" type="button" onClick={handleSurpriseMe}>
                      <Sparkles size={13} /> Surprise Me (Real Match)
                    </button>
                    <button className={`chip ${showLivingCity ? 'active' : ''}`} type="button" onClick={() => setShowLivingCity((s) => !s)}>
                      <Compass size={13} /> {showLivingCity ? 'Hide Living City 3D' : 'Living City 3D Map'}
                    </button>
                    <button className={`chip ${showParallelWorld ? 'active' : ''}`} type="button" onClick={() => setShowParallelWorld((s) => !s)}>
                      <Sparkles size={13} /> {showParallelWorld ? 'Hide Parallel World 3D' : 'HEART Parallel World 3D'}
                    </button>
                  </div>
                </form>

                {showParallelWorld && (
                  <div className="card-panel panel-box" style={{ marginBottom: 16 }}>
                    <div className="panel-head" style={{ marginBottom: 8 }}>
                      <div>
                        <div className="eyebrow">7 Interactive 3D Experience Zones</div>
                        <h3>HEART Parallel World · Click a Zone to Discover Real Venues</h3>
                      </div>
                    </div>
                    <Suspense fallback={<div style={{ height: 270, display: 'grid', placeItems: 'center' }}>Loading HEART Parallel World...</div>}>
                      <ParallelWorld3D
                        activeZoneId={activeZoneId}
                        onEnterZone={(z) => {
                          setActiveZoneId(z.id);
                          setSearchQuery(z.query);
                          runSearch(z.query, 'all');
                          notify(`Entered ${z.name} — searching real venues!`);
                        }}
                      />
                    </Suspense>
                  </div>
                )}

                {/* HEART Moment Engine (WHO · WHY · WHAT) */}
                <form id="sec-moment-creator" className="card-panel panel-box" style={{ marginBottom: 16 }} onSubmit={generateMomentPlan}>
                  <div className="panel-head" style={{ marginBottom: 8 }}>
                    <div>
                      <div className="eyebrow">HEART Moment Engine &amp; Concierge</div>
                      <h3>WHO · WHY · WHAT</h3>
                    </div>
                    <button className="btn-soft btn-sm" type="submit">Plan Real Moment</button>
                  </div>
                  <div className="form-row-2">
                    <div>
                      <label>Who is it with?</label>
                      <select value={momentForm.who} onChange={(e) => setMomentForm({ ...momentForm, who: e.target.value })}>
                        {RELATIONSHIP_WORLDS.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
                      </select>
                    </div>
                    <div>
                      <label>Why / Occasion?</label>
                      <select value={momentForm.why} onChange={(e) => setMomentForm({ ...momentForm, why: e.target.value })}>
                        {MOMENT_WHYS.map((y) => <option key={y}>{y}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="form-row-2" style={{ marginTop: 10 }}>
                    <div><label>What do you want?</label><input type="text" value={momentForm.what} onChange={(e) => setMomentForm({ ...momentForm, what: e.target.value })} placeholder="Dining, Cakes, Flowers, Study..." /></div>
                    <div><label>Budget (₹)</label><input type="number" min={300} value={momentForm.budget} onChange={(e) => setMomentForm({ ...momentForm, budget: Number(e.target.value) })} /></div>
                  </div>
                  {momentPlan && (
                    <div className="fee-summary-box" style={{ marginTop: 12 }}>
                      <strong>Recommended Seat: {momentPlan.recommended_seat}</strong>
                      <small className="helper-note">{momentPlan.transparency_note} {momentPlan.senior_comfort ? '· Senior Comfort Seating Enabled' : ''}</small>
                      {momentPlan.venues?.length > 0 && (
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                          {momentPlan.venues.map((mv) => (
                            <button key={mv.place_id} type="button" className="btn-primary btn-sm" onClick={() => openReserveModal(mv, { occasion: momentForm.why, selected_seat: momentPlan.recommended_seat })}>
                              Book {mv.name}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </form>

                {showLivingCity && places.length > 0 && (
                  <div className="card-panel panel-box" style={{ marginBottom: 16 }}>
                    <div className="panel-head" style={{ marginBottom: 8 }}>
                      <div>
                        <div className="eyebrow">Spatial Discovery</div>
                        <h3>Living City 3D · Click a Pin to Reserve</h3>
                      </div>
                    </div>
                    <Suspense fallback={<div style={{ height: 280, display: 'grid', placeItems: 'center' }}>Loading Living City 3D...</div>}>
                      <LivingCity3D places={places} onSelectVenue={(v) => openReserveModal(v)} />
                    </Suspense>
                  </div>
                )}

                {searchProvider && (
                  <div className="search-status-bar">
                    <span>Showing <strong>{places.length}</strong> real venues via <span className="tag live">{searchProvider}</span></span>
                  </div>
                )}

                {landmarks.length > 0 && (
                  <div className="landmarks-strip">
                    <span>Nearby Landmarks (Wikimedia):</span>
                    {landmarks.map((l) => <a key={l.title} href={l.url} target="_blank" rel="noreferrer">{l.title}</a>)}
                  </div>
                )}

                {compareIds.length >= 2 && (
                  <div className="card-panel panel-box" style={{ marginBottom: 18 }}>
                    <div className="panel-head">
                      <div>
                        <div className="eyebrow">Side-by-Side Comparison</div>
                        <h3><Scale size={18} style={{ verticalAlign: 'middle' }} /> Comparing {compareIds.length} Real Venues</h3>
                      </div>
                      <button className="btn-ghost btn-sm" type="button" onClick={() => setCompareIds([])}>Clear Compare</button>
                    </div>
                    <div className="admin-table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Venue</th>
                            <th>Category &amp; Vibe</th>
                            <th>Est. for 2</th>
                            <th>Hours</th>
                            <th>Rating</th>
                            <th>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {compareIds.map((cid) => places.find((p) => p.place_id === cid)).filter(Boolean).map((cv) => (
                            <tr key={cv.place_id}>
                              <td><strong>{cv.name}</strong><br /><small className="helper-note">{cv.city}</small></td>
                              <td>{cv.category} · {getLiveVibeTag(cv)}</td>
                              <td>₹{(cv.price_per_person || 450) * 2}</td>
                              <td>{cv.opening_hours || 'Standard Hours'}</td>
                              <td>{cv.external_rating ? `★ ${cv.external_rating}` : 'Live'}</td>
                              <td><button className="btn-primary btn-sm" type="button" onClick={() => openReserveModal(cv)}>3D Reserve</button></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {places.length === 0 ? (
                  <div className="card-panel" style={{ padding: 28 }}>
                    <div className="eyebrow">Real-Time Global Discovery</div>
                    <h2 style={{ fontFamily: 'var(--serif)', fontSize: '1.8rem', marginBottom: 8 }}>Search real venues or pick a mood above</h2>
                    <p style={{ color: 'var(--text-muted)', maxWidth: 660, marginBottom: 16 }}>
                      Every booking opens our interactive <strong>3D Spatial Table Selector</strong>, lets you bundle flowers/cakes/gifts from local partner stores, and enforces verified Student ID savings.
                    </p>
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      <button className="btn-primary" type="button" onClick={handleNearMe}>Use Near Me</button>
                      <button className="btn-soft" type="button" onClick={() => document.getElementById('live-search-input')?.focus()}>Type a City</button>
                    </div>
                  </div>
                ) : (
                  <div className="cafe-grid">
                    {places.map((v) => {
                      const isFav = (user?.favorites || []).includes(v.place_id);
                      const canClaim = user && ['cafe_partner', 'admin'].includes(user.role) && (!v.owner_user_id || user.role === 'admin');
                      return (
                        <article key={v.place_id} className="cafe-card">
                          <div className="cafe-hero">
                            <div>
                              <div className="cafe-title">{v.name}</div>
                              <div className="cafe-area">{v.address || v.city}</div>
                            </div>
                            <div className="rating-pill">
                              {v.external_rating ? `★ ${v.external_rating}` : v.heart_avg_rating ? `♥ ${v.heart_avg_rating}` : 'Live Venue'}
                            </div>
                          </div>
                          <div className="cafe-body">
                            <div className="tag-list">
                              <span className="tag live">{v.category}</span>
                              <span className="tag safe">{getLiveVibeTag(v)}</span>
                              {user?.student_verified && <span className="tag offer">Student {fees.student_discount_pct}%+ Off</span>}
                              {v.offer_text && <span className="tag offer">{v.offer_text}</span>}
                            </div>
                            <div className="venue-links">
                              {v.platform_links?.google_maps && <a href={v.platform_links.google_maps} target="_blank" rel="noreferrer">Google Maps</a>}
                              {v.platform_links?.openstreetmap && <a href={v.platform_links.openstreetmap} target="_blank" rel="noreferrer">OpenStreetMap</a>}
                              {v.platform_links?.zomato && <a href={v.platform_links.zomato} target="_blank" rel="noreferrer">Zomato</a>}
                              {v.platform_links?.tripadvisor && <a href={v.platform_links.tripadvisor} target="_blank" rel="noreferrer">TripAdvisor</a>}
                              {v.platform_links?.booking_com && <a href={v.platform_links.booking_com} target="_blank" rel="noreferrer">Booking.com</a>}
                              {v.platform_links?.uber && <a href={v.platform_links.uber} target="_blank" rel="noreferrer">Ride (Uber)</a>}
                            </div>
                          </div>
                          <div className="cafe-footer">
                            <div className="price-block">
                              <strong>Est. ₹{v.price_per_person} / guest</strong>
                              <small>+ ₹{fees.user_convenience_fee} fee (100% Coin Back)</small>
                            </div>
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                              <button
                                className={`${compareIds.includes(v.place_id) ? 'btn-soft' : 'btn-ghost'} btn-sm`}
                                type="button"
                                onClick={() => toggleCompare(v.place_id)}
                              >
                                {compareIds.includes(v.place_id) ? 'Comparing ✓' : 'Compare'}
                              </button>
                              <button className={`${isFav ? 'btn-mint' : 'btn-ghost'} btn-sm`} type="button" onClick={() => toggleFavorite(v.place_id)}>{isFav ? 'Saved ♥' : 'Save'}</button>
                              <button className="btn-ghost btn-sm" type="button" onClick={() => openMenuModal(v)}><Utensils size={13} /> Menu</button>
                              <button className="btn-soft btn-sm" type="button" onClick={async () => {
                                if (!user) { setAuthModalOpen(true); return; }
                                try {
                                  const res = await api('/api/waitlist', { method: 'POST', body: { place_id: v.place_id, venue_name: v.name, guests: 2 } });
                                  notify(`Queue Pass #${res.entry.position} issued for ${v.name}!`);
                                } catch (err) { notify(err.message); }
                              }}>Queue Pass</button>
                              {canClaim && (
                                <button className="btn-soft btn-sm" type="button" onClick={async () => {
                                  await api('/api/venues/claim', { method: 'POST', body: { place_id: v.place_id } });
                                  notify('Venue claimed! Manage it in Venue Desk.');
                                }}>Claim</button>
                              )}
                              <button className="btn-primary btn-sm" type="button" onClick={() => openReserveModal(v)}>3D Reserve</button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}

                <Suspense fallback={<div className="card-panel panel-box" style={{ marginTop: 20 }}>Loading Experiences...</div>}>
                  <HomepageShowcase
                    user={user}
                    fees={fees}
                    places={places}
                    liveEvents={liveEvents}
                    memories={memories}
                    activeWorld={activeWorld}
                    seniorComfort={seniorComfort}
                    setSeniorComfort={setSeniorComfort}
                    momentForm={momentForm}
                    setMomentForm={setMomentForm}
                    momentPlan={momentPlan}
                    generateMomentPlan={generateMomentPlan}
                    bkForm={bkForm}
                    setBkForm={setBkForm}
                    applyRelationshipWorld={applyRelationshipWorld}
                    runSearch={runSearch}
                    setSearchQuery={setSearchQuery}
                    setUserTab={setUserTab}
                    setPortal={switchPortal}
                    openReserveModal={openReserveModal}
                    setAuthModalOpen={setAuthModalOpen}
                    setAiInput={setAiInput}
                  />
                </Suspense>
              </div>
            )}

            {/* TAB 1B: HEART CONNECT & RELATIONSHIP CIRCLES (Couples, Friends, Family, Golden Years, Long-Distance) */}
            {userTab === 'circles' && (
              <div className="two-col-grid">
                <div className="card-panel panel-box">
                  <div className="panel-head">
                    <div>
                      <div className="eyebrow">Consent-Based Private Spaces</div>
                      <h2>Create a HEART Circle</h2>
                    </div>
                  </div>
                  <p className="helper-note" style={{ marginBottom: 12 }}>
                    Private shared spaces for Couples (Our Story &amp; Anniversary Calendar), Friends, Family, Golden Years, or Long-Distance partners. Shared data is visible only to invited members.
                  </p>
                  <form className="form-grid" onSubmit={async (e) => {
                    e.preventDefault();
                    if (!user) { setAuthModalOpen(true); return; }
                    const res = await api('/api/circles', { method: 'POST', body: circleForm });
                    setCircles((c) => [res.circle, ...c]);
                    setCircleForm({ ...circleForm, title: '', partner_city: '' });
                    notify(`Circle created! Share Invite Code: ${res.circle.invite_code}`);
                  }}>
                    <div className="form-row-2">
                      <div>
                        <label>Circle Type</label>
                        <select value={circleForm.type} onChange={(e) => setCircleForm({ ...circleForm, type: e.target.value })}>
                          <option value="couple">Couple (Our Story &amp; Dates)</option>
                          <option value="golden_years">Golden Years (Heritage &amp; Comfort)</option>
                          <option value="friends">Best Friends Circle</option>
                          <option value="family">Family Circle</option>
                          <option value="long_distance">Long-Distance (Virtual &amp; Cross-City)</option>
                        </select>
                      </div>
                      <div>
                        <label>Love Language / Preference</label>
                        <select value={circleForm.love_language} onChange={(e) => setCircleForm({ ...circleForm, love_language: e.target.value })}>
                          <option>Quality Time</option>
                          <option>Thoughtful Gifts</option>
                          <option>Words of Appreciation</option>
                          <option>Acts of Service</option>
                          <option>Peaceful Outings</option>
                        </select>
                      </div>
                    </div>
                    <div className="form-row-2">
                      <div><label>Circle Name *</label><input type="text" required value={circleForm.title} onChange={(e) => setCircleForm({ ...circleForm, title: e.target.value })} placeholder="Our Story / Parents 25th / Squad..." /></div>
                      <div><label>Partner / Reunion City (Optional)</label><input type="text" value={circleForm.partner_city} onChange={(e) => setCircleForm({ ...circleForm, partner_city: e.target.value })} placeholder="City for cross-city surprises..." /></div>
                    </div>
                    <button className="btn-primary btn-sm" type="submit">Create Private Circle</button>
                  </form>

                  <form className="form-row-2" style={{ marginTop: 16 }} onSubmit={async (e) => {
                    e.preventDefault();
                    if (!user) { setAuthModalOpen(true); return; }
                    try {
                      const res = await api('/api/circles/join', { method: 'POST', body: { invite_code: circleForm.invite_code } });
                      setCircles((c) => [res.circle, ...c.filter((x) => x.id !== res.circle.id)]);
                      setCircleForm({ ...circleForm, invite_code: '' });
                      notify(`Joined ${res.circle.title}!`);
                    } catch (err) { notify(err.message); }
                  }}>
                    <div><label>Join via Invite Code</label><input type="text" value={circleForm.invite_code} onChange={(e) => setCircleForm({ ...circleForm, invite_code: e.target.value })} placeholder="HEART-XXXXXX" /></div>
                    <div style={{ display: 'flex', alignItems: 'end' }}><button className="btn-soft btn-sm" type="submit">Accept &amp; Join Circle</button></div>
                  </form>
                </div>

                <div className="card-panel panel-box">
                  <div className="panel-head"><h3>Your Private Circles ({circles.length})</h3></div>
                  {circles.length === 0 ? (
                    <p className="helper-note">No circles yet. Create one or enter an invite code to share calendars, milestones, and surprises.</p>
                  ) : circles.map((c) => (
                    <div key={c.id} className="booking-item" style={{ flexDirection: 'column', alignItems: 'stretch', marginBottom: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                        <div>
                          <strong>{c.title}</strong> <span className="tag offer">{c.type.replace('_', ' ')}</span> <span className="tag">{c.love_language}</span>
                        </div>
                        <span className="guardian-pin">Invite: {c.invite_code}</span>
                      </div>
                      <small className="helper-note">Members ({c.members.length}): {c.members.map((m) => m.name).join(', ')} {c.partner_city ? `· Cross-City: ${c.partner_city}` : ''}</small>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                        <button className="btn-soft btn-sm" type="button" onClick={async () => {
                          const title = window.prompt('Calendar event (e.g., Anniversary Dinner):');
                          const event_date = title ? window.prompt('Date (YYYY-MM-DD):', '2026-12-25') : null;
                          if (!title) return;
                          const res = await api(`/api/circles/${c.id}/events`, { method: 'POST', body: { title, event_date } });
                          setCircles((prev) => prev.map((x) => (x.id === c.id ? res.circle : x)));
                          notify('Calendar event added!');
                        }}>+ Add Calendar Date</button>
                        <button className="btn-mint btn-sm" type="button" onClick={async () => {
                          const title = window.prompt('Milestone (e.g., First Coffee Together / 25th Anniversary):');
                          if (!title) return;
                          const res = await api(`/api/circles/${c.id}/milestones`, { method: 'POST', body: { title } });
                          setCircles((prev) => prev.map((x) => (x.id === c.id ? res.circle : x)));
                          notify('Milestone saved!');
                        }}>+ Add Milestone</button>
                      </div>
                      {c.events?.length > 0 && (
                        <div className="wingman-note">Calendar: {c.events.map((ev) => `${ev.title} (${ev.event_date})`).join(' · ')}</div>
                      )}
                      {c.milestones?.length > 0 && (
                        <div className="tag-list">{c.milestones.map((ms) => <span key={ms.id} className="tag safe">★ {ms.title}</span>)}</div>
                      )}
                    </div>
                  ))}
                </div>

                <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '24px 0' }} />

                <div className="two-col-grid">
                  <div>
                    <div className="eyebrow">City Exploration</div>
                    <h3>Real-World Treasure Hunt (+25 Coins)</h3>
                    <form className="form-grid" style={{ marginTop: 8 }} onSubmit={async (e) => {
                      e.preventDefault();
                      if (!user) { setAuthModalOpen(true); return; }
                      try {
                        const res = await api('/api/treasure-hunt', { method: 'POST', body: treasureForm });
                        setTreasureClaims((t) => [res.claim, ...t]);
                        setTreasureForm({ ...treasureForm, venue_code: '' });
                        await syncSession();
                        notify(`Challenge verified! +25 Coins (Balance: ${res.balance})`);
                      } catch (err) { notify(err.message); }
                    }}>
                      <div>
                        <label>Challenge</label>
                        <select value={treasureForm.challenge} onChange={(e) => setTreasureForm({ ...treasureForm, challenge: e.target.value })}>
                          <option>Discover a Hidden Cafe</option>
                          <option>Visit a Local Bookstore</option>
                          <option>Try a New Dessert</option>
                          <option>Explore a Heritage Location</option>
                        </select>
                      </div>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'end' }}>
                        <div style={{ flex: 1 }}><label>Venue Partner QR / Code</label><input type="text" required value={treasureForm.venue_code} onChange={(e) => setTreasureForm({ ...treasureForm, venue_code: e.target.value })} placeholder="CAFE-2026..." /></div>
                        <button className="btn-primary btn-sm" type="submit">Verify</button>
                      </div>
                    </form>
                    {treasureClaims.map((tc) => <div key={tc.id} className="helper-note" style={{ marginTop: 6 }}>✓ {tc.challenge} ({tc.venue_code}) · +{tc.coins_awarded} Coins</div>)}
                  </div>

                  <div>
                    <div className="eyebrow">Music, Poetry &amp; Workshops</div>
                    <h3>HEART Live Event Universe</h3>
                    <form className="form-grid" style={{ marginTop: 8 }} onSubmit={async (e) => {
                      e.preventDefault();
                      if (!user) { setAuthModalOpen(true); return; }
                      const res = await api('/api/events', { method: 'POST', body: eventForm });
                      setLiveEvents((ev) => [res.event, ...ev]);
                      setEventForm({ ...eventForm, title: '', venue_name: '' });
                      notify('Live Event published!');
                    }}>
                      <div className="form-row-2">
                        <div><label>Event Title</label><input type="text" required value={eventForm.title} onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })} placeholder="Acoustic Poetry Night..." /></div>
                        <div><label>Venue</label><input type="text" required value={eventForm.venue_name} onChange={(e) => setEventForm({ ...eventForm, venue_name: e.target.value })} placeholder="Partner Cafe..." /></div>
                      </div>
                      <button className="btn-soft btn-sm" type="submit">Publish Community Event</button>
                    </form>
                    {liveEvents.map((ev) => (
                      <div key={ev.id} className="booking-item" style={{ marginTop: 8, padding: '8px 12px' }}>
                        <div><strong>{ev.title}</strong> <span className="tag">{ev.venue_name}</span> <small className="helper-note">{ev.attendees.length} going</small></div>
                        <button className="btn-mint btn-sm" type="button" onClick={async () => {
                          if (!user) { setAuthModalOpen(true); return; }
                          const res = await api(`/api/events/${ev.id}/rsvp`, { method: 'POST' });
                          setLiveEvents((prev) => prev.map((x) => (x.id === ev.id ? res.event : x)));
                          notify(`RSVP confirmed for ${ev.title}!`);
                        }}>RSVP</button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: VERIFIED STUDENT ID & STUDY PASS */}
            {userTab === 'student' && (
              <div className="card-panel panel-box">
                <div className="panel-head">
                  <div>
                    <div className="eyebrow">Anti-Abuse Verification · Universal for Students Everywhere</div>
                    <h2>Student ID Card Verification &amp; Off-Peak Study Pass</h2>
                  </div>
                  <span className={`status-badge ${user?.student_verified ? 'status-approved' : user?.student_verification_status === 'rejected' ? 'status-declined' : 'status-pending'}`}>
                    {user?.student_verification_status || 'Unverified'}
                  </span>
                </div>
                <p className="helper-note" style={{ marginBottom: 16 }}>
                  Verified students unlock <strong>{fees.student_discount_pct}% automatic savings</strong> on all bookings plus up to <strong>{Math.min(40, fees.student_discount_pct + 15)}% off</strong> during Quiet Study Pass hours (2 PM – 6 PM).
                </p>
                <form className="form-grid" onSubmit={async (e) => {
                  e.preventDefault();
                  if (!user) { setAuthModalOpen(true); return; }
                  if (!stuForm.student_id_image) { notify('Upload your Student ID Card photo.'); return; }
                  try {
                    const res = await api('/api/student/verify', { method: 'POST', body: stuForm });
                    setUser(res.user);
                    notify(res.message);
                  } catch (err) { notify(err.message); }
                }}>
                  <div className="form-row-2">
                    <div>
                      <label htmlFor="stu-inst">School / College / University *</label>
                      <input id="stu-inst" type="text" required value={stuForm.institution} onChange={(e) => setStuForm({ ...stuForm, institution: e.target.value })} placeholder="Any institution..." />
                    </div>
                    <div>
                      <label htmlFor="stu-id">Student ID / Roll Number *</label>
                      <input id="stu-id" type="text" required minLength={4} value={stuForm.student_id_number} onChange={(e) => setStuForm({ ...stuForm, student_id_number: e.target.value })} placeholder="ID Number" />
                    </div>
                  </div>
                  <div className="form-row-2">
                    <div>
                      <label htmlFor="stu-city">Current City</label>
                      <input id="stu-city" type="text" value={stuForm.city} onChange={(e) => setStuForm({ ...stuForm, city: e.target.value })} />
                    </div>
                    <div>
                      <label htmlFor="stu-file">Upload Student ID Photo *</label>
                      <input id="stu-file" type="file" accept="image/*" onChange={async (e) => {
                        if (e.target.files?.[0]) {
                          const img = await compressImageFile(e.target.files[0]);
                          setStuForm((s) => ({ ...s, student_id_image: img }));
                        }
                      }} />
                    </div>
                  </div>
                  {stuForm.student_id_image && (
                    <img src={stuForm.student_id_image} alt="ID Preview" style={{ maxHeight: 140, borderRadius: 10, border: '1px solid var(--border)' }} />
                  )}
                  <div><button className="btn-primary" type="submit">Submit ID for Verification</button></div>
                </form>

                <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '24px 0' }} />

                <div className="panel-head">
                  <div>
                    <div className="eyebrow">Campus &amp; Friend Squads</div>
                    <h3><Users size={18} style={{ verticalAlign: 'middle' }} /> Group Decision Room &amp; Split Calculator</h3>
                  </div>
                </div>
                <form className="form-row-2" style={{ marginBottom: 14 }} onSubmit={async (e) => {
                  e.preventDefault();
                  if (!user) { setAuthModalOpen(true); return; }
                  const cands = (places.length ? places.slice(0, 3) : [{ place_id: 'custom_1', name: 'Campus Courtyard Cafe' }, { place_id: 'custom_2', name: 'Quiet Study Lounge' }]).map((p, idx) => ({
                    place_id: p.place_id || '',
                    name: p.name,
                    seat: SEAT_ZONES[idx % SEAT_ZONES.length].id,
                    initial_vote: idx === 0,
                  }));
                  const res = await api('/api/groups', { method: 'POST', body: { title: groupTitle || 'Campus Squad Plan', budget_per_person: groupBudget, candidates: cands } });
                  setGroups((g) => [res.group, ...g]);
                  setGroupTitle('');
                  notify('Group Decision Room created!');
                }}>
                  <div>
                    <label>Room Name</label>
                    <input type="text" value={groupTitle} onChange={(e) => setGroupTitle(e.target.value)} placeholder="Friday Post-Exam Coffee..." />
                  </div>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'end' }}>
                    <div style={{ flex: 1 }}>
                      <label>Budget / Person (₹)</label>
                      <input type="number" min={100} value={groupBudget} onChange={(e) => setGroupBudget(Number(e.target.value))} />
                    </div>
                    <button className="btn-primary" type="submit">Create Room</button>
                  </div>
                </form>

                <div className="bookings-list">
                  {groups.map((grp) => (
                    <div key={grp.id} className="booking-item" style={{ alignItems: 'flex-start' }}>
                      <div style={{ flex: 1 }}>
                        <strong>{grp.title}</strong> <span className="tag offer">₹{grp.budget_per_person}/person</span> <span className="tag">{grp.id}</span>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                          {grp.candidates.map((c, idx) => (
                            <button
                              key={idx}
                              type="button"
                              className="chip"
                              onClick={async () => {
                                const res = await api(`/api/groups/${grp.id}/vote`, { method: 'POST', body: { candidate_index: idx } });
                                setGroups((prev) => prev.map((x) => (x.id === grp.id ? res.group : x)));
                                notify(`Voted for ${c.name}!`);
                              }}
                            >
                              {c.name} ({c.seat}) · <strong>{c.votes.length} votes</strong>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '24px 0' }} />

                <div className="two-col-grid">
                  <div>
                    <div className="eyebrow">City Exploration</div>
                    <h3>Real-World Treasure Hunt (+25 Coins)</h3>
                    <form className="form-grid" style={{ marginTop: 8 }} onSubmit={async (e) => {
                      e.preventDefault();
                      if (!user) { setAuthModalOpen(true); return; }
                      try {
                        const res = await api('/api/treasure-hunt', { method: 'POST', body: treasureForm });
                        setTreasureClaims((t) => [res.claim, ...t]);
                        setTreasureForm({ ...treasureForm, venue_code: '' });
                        await syncSession();
                        notify(`Challenge verified! +25 Coins (Balance: ${res.balance})`);
                      } catch (err) { notify(err.message); }
                    }}>
                      <div>
                        <label>Challenge</label>
                        <select value={treasureForm.challenge} onChange={(e) => setTreasureForm({ ...treasureForm, challenge: e.target.value })}>
                          <option>Discover a Hidden Cafe</option>
                          <option>Visit a Local Bookstore</option>
                          <option>Try a New Dessert</option>
                          <option>Explore a Heritage Location</option>
                        </select>
                      </div>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'end' }}>
                        <div style={{ flex: 1 }}><label>Venue Partner QR / Code</label><input type="text" required value={treasureForm.venue_code} onChange={(e) => setTreasureForm({ ...treasureForm, venue_code: e.target.value })} placeholder="CAFE-2026..." /></div>
                        <button className="btn-primary btn-sm" type="submit">Verify</button>
                      </div>
                    </form>
                    {treasureClaims.map((tc) => <div key={tc.id} className="helper-note" style={{ marginTop: 6 }}>✓ {tc.challenge} ({tc.venue_code}) · +{tc.coins_awarded} Coins</div>)}
                  </div>

                  <div>
                    <div className="eyebrow">Music, Poetry &amp; Workshops</div>
                    <h3>HEART Live Event Universe</h3>
                    <form className="form-grid" style={{ marginTop: 8 }} onSubmit={async (e) => {
                      e.preventDefault();
                      if (!user) { setAuthModalOpen(true); return; }
                      const res = await api('/api/events', { method: 'POST', body: eventForm });
                      setLiveEvents((ev) => [res.event, ...ev]);
                      setEventForm({ ...eventForm, title: '', venue_name: '' });
                      notify('Live Event published!');
                    }}>
                      <div className="form-row-2">
                        <div><label>Event Title</label><input type="text" required value={eventForm.title} onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })} placeholder="Acoustic Poetry Night..." /></div>
                        <div><label>Venue</label><input type="text" required value={eventForm.venue_name} onChange={(e) => setEventForm({ ...eventForm, venue_name: e.target.value })} placeholder="Partner Cafe..." /></div>
                      </div>
                      <button className="btn-soft btn-sm" type="submit">Publish Community Event</button>
                    </form>
                    {liveEvents.map((ev) => (
                      <div key={ev.id} className="booking-item" style={{ marginTop: 8, padding: '8px 12px' }}>
                        <div><strong>{ev.title}</strong> <span className="tag">{ev.venue_name}</span> <small className="helper-note">{ev.attendees.length} going</small></div>
                        <button className="btn-mint btn-sm" type="button" onClick={async () => {
                          if (!user) { setAuthModalOpen(true); return; }
                          const res = await api(`/api/events/${ev.id}/rsvp`, { method: 'POST' });
                          setLiveEvents((prev) => prev.map((x) => (x.id === ev.id ? res.event : x)));
                          notify(`RSVP confirmed for ${ev.title}!`);
                        }}>RSVP</button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: DUAL-LOCK SAFE SPARK */}
            {userTab === 'spark' && (
              <div>
                <div className="card-panel panel-box" style={{ marginBottom: 18 }}>
                  <div className="panel-head">
                    <div>
                      <div className="eyebrow">Dual-Lock Verified Meetups · Zero Endless Swiping</div>
                      <h2>Safe Real-Table Introductions</h2>
                    </div>
                    <button className="btn-soft btn-sm" type="button" onClick={() => user ? setSparkEditorOpen(!sparkEditorOpen) : setAuthModalOpen(true)}>
                      Manage My Spark Profile
                    </button>
                  </div>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <select style={{ width: 'auto' }} value={sparkFilters.segment} onChange={(e) => { setSparkFilters({ ...sparkFilters, segment: e.target.value }); }}>
                      <option value="all">All Members</option>
                      <option value="student">Students</option>
                      <option value="single">Singles</option>
                    </select>
                    <input style={{ width: 'auto', minWidth: 160 }} type="text" placeholder="Filter city..." value={sparkFilters.city} onChange={(e) => setSparkFilters({ ...sparkFilters, city: e.target.value })} />
                    <button className="btn-ghost btn-sm" type="button" onClick={loadSparkProfiles}>Apply Filter</button>
                  </div>

                  {sparkEditorOpen && (
                    <form className="form-grid" style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--border)' }} onSubmit={async (e) => {
                      e.preventDefault();
                      const res = await api('/api/spark/profile', { method: 'PATCH', body: mySpark });
                      setUser(res.user);
                      setSparkEditorOpen(false);
                      loadSparkProfiles();
                      notify('Spark profile saved.');
                    }}>
                      <div className="form-row-2">
                        <div>
                          <label>Visibility</label>
                          <select value={mySpark.spark_enabled ? '1' : '0'} onChange={(e) => setMySpark({ ...mySpark, spark_enabled: e.target.value === '1' })}>
                            <option value="1">Visible — Open to coffee meets</option>
                            <option value="0">Hidden</option>
                          </select>
                        </div>
                        <div>
                          <label>Intent</label>
                          <select value={mySpark.spark_intent} onChange={(e) => setMySpark({ ...mySpark, spark_intent: e.target.value })}>
                            <option>Coffee &amp; Conversation</option>
                            <option>Serious Relationship</option>
                            <option>Friendship First</option>
                          </select>
                        </div>
                      </div>
                      <div className="form-row-2">
                        <input type="text" placeholder="City" value={mySpark.city} onChange={(e) => setMySpark({ ...mySpark, city: e.target.value })} />
                        <input type="text" placeholder="Tags (Coffee, Music, Books)" value={mySpark.spark_tags} onChange={(e) => setMySpark({ ...mySpark, spark_tags: e.target.value })} />
                      </div>
                      <input type="text" placeholder="Short honest bio..." value={mySpark.spark_bio} onChange={(e) => setMySpark({ ...mySpark, spark_bio: e.target.value })} />
                      <button className="btn-primary btn-sm" type="submit">Save Spark Profile</button>
                    </form>
                  )}
                </div>

                <div className="spark-grid">
                  {sparkProfiles.length === 0 ? (
                    <div className="card-panel panel-box" style={{ gridColumn: '1 / -1' }}>No opt-in members match yet. Turn on your Spark visibility to appear here!</div>
                  ) : sparkProfiles.map((p) => (
                    <article key={p.id} className="spark-card">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div className="spark-avatar">{p.name[0]?.toUpperCase()}</div>
                        <div>
                          <strong>{p.name}, {p.age}</strong> <span className="tag safe">{p.student_verified ? 'Student Verified' : 'Verified'}</span>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{p.intent} · {p.city}</div>
                        </div>
                      </div>
                      <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>{p.bio || 'Open to a relaxed coffee conversation.'}</p>
                      <div className="tag-list">{p.tags.map((tg) => <span key={tg} className="tag">{tg}</span>)}</div>
                      <button className="btn-primary btn-sm" type="button" onClick={() => {
                        if (!places.length) { notify('Search a venue in 3D Venues first.'); setUserTab('book'); return; }
                        openReserveModal(places[0], { occasion: 'Single Meet', guest_segment: 'single', guests: 2, spark_partner_id: p.id, wingman_note: `Safe Spark Meet with ${p.name}` });
                      }}>Invite to 3D Safe Table</button>
                    </article>
                  ))}
                </div>

                {/* OPEN TABLE PUBLIC-VENUE GROUP EXPERIENCES */}
                <div className="card-panel panel-box" style={{ marginTop: 22 }}>
                  <div className="panel-head">
                    <div>
                      <div className="eyebrow">Public Venues Only · Host Approval &amp; Safety Check-In</div>
                      <h3>Open Table Experiences</h3>
                    </div>
                  </div>
                  <form className="form-row-2" style={{ marginBottom: 14 }} onSubmit={async (e) => {
                    e.preventDefault();
                    if (!user) { setAuthModalOpen(true); return; }
                    try {
                      const res = await api('/api/opentable', { method: 'POST', body: otForm });
                      setOpenTables((t) => [res.table, ...t]);
                      setOtForm({ ...otForm, title: '', venue_name: '' });
                      notify('Open Table created!');
                    } catch (err) { notify(err.message); }
                  }}>
                    <div><label>Table Title</label><input type="text" required value={otForm.title} onChange={(e) => setOtForm({ ...otForm, title: e.target.value })} placeholder="Sunday Book & Coffee Meetup..." /></div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'end' }}>
                      <div style={{ flex: 1 }}><label>Public Venue Name</label><input type="text" required value={otForm.venue_name} onChange={(e) => setOtForm({ ...otForm, venue_name: e.target.value })} placeholder="Partner Cafe..." /></div>
                      <button className="btn-primary btn-sm" type="submit">Host Table</button>
                    </div>
                  </form>
                  <div className="bookings-list">
                    {openTables.map((ot) => (
                      <div key={ot.id} className="booking-item">
                        <div>
                          <strong>{ot.title}</strong> <span className="tag">{ot.venue_name}</span> <span className="tag safe">{ot.approved_members.length}/{ot.capacity} Joined</span>
                          <div className="helper-note">Host: {ot.host_name} · {ot.datetime}</div>
                        </div>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <button className="btn-soft btn-sm" type="button" onClick={async () => {
                            if (!user) { setAuthModalOpen(true); return; }
                            try {
                              const res = await api(`/api/opentable/${ot.id}/join`, { method: 'POST' });
                              setOpenTables((prev) => prev.map((x) => (x.id === ot.id ? res.table : x)));
                              notify('Join request sent to host!');
                            } catch (err) { notify(err.message); }
                          }}>Request Join</button>
                          {user && ot.host_id === user.id && ot.requests.map((r) => (
                            <button key={r.user_id} className="btn-mint btn-sm" type="button" onClick={async () => {
                              const res = await api(`/api/opentable/${ot.id}/approve`, { method: 'POST', body: { user_id: r.user_id } });
                              setOpenTables((prev) => prev.map((x) => (x.id === ot.id ? res.table : x)));
                              notify(`Approved ${r.name}!`);
                            }}>Approve {r.name}</button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: RUH 2.0 COMPANION */}
            {userTab === 'ai' && (
              <Suspense fallback={<div className="card-panel panel-box">Loading RUH Companion...</div>}>
                <RuhStudio
                  user={user}
                  theme={theme}
                  aiLang={aiLang}
                  setAiLang={setAiLang}
                  aiMood={aiMood}
                  setAiMood={setAiMood}
                  ruhStyle={ruhStyle}
                  setRuhStyle={setRuhStyle}
                  ruhQuietMode={ruhQuietMode}
                  setRuhQuietMode={setRuhQuietMode}
                  ruhSpeed={ruhSpeed}
                  setRuhSpeed={setRuhSpeed}
                  ruhState={ruhState}
                  setRuhState={setRuhState}
                  voiceOn={voiceOn}
                  setVoiceOn={setVoiceOn}
                  ruhMemories={ruhMemories}
                  setRuhMemories={setRuhMemories}
                  ruhConversations={ruhConversations}
                  activeConversationId={activeConversationId}
                  aiMessages={aiMessages}
                  setAiMessages={setAiMessages}
                  aiInput={aiInput}
                  setAiInput={setAiInput}
                  startFreshRuhChat={startFreshRuhChat}
                  openRuhConversation={openRuhConversation}
                  loadRuhSidebarAndMemories={loadRuhSidebarAndMemories}
                  setAuthModalOpen={setAuthModalOpen}
                  notify={notify}
                />
              </Suspense>
            )}

            {/* TAB: HEART EVENTS & CELEBRATIONS STUDIO */}
            {userTab === 'events' && (
              <div className="two-col-grid">
                <form className="card-panel panel-box form-grid" onSubmit={async (e) => {
                  e.preventDefault();
                  if (!user) { setAuthModalOpen(true); return; }
                  const res = await api('/api/event-plans', { method: 'POST', body: eventStudioForm });
                  setEventPlans((p) => [res.plan, ...p]);
                  notify(`Event Studio Plan created! Invitation Code: ${res.plan.invite_code}`);
                }}>
                  <div>
                    <div className="eyebrow">Every Occasion Deserves Something Special</div>
                    <h2>HEART Event Studio</h2>
                  </div>
                  <div className="form-row-2">
                    <div>
                      <label>Occasion Category</label>
                      <select value={eventStudioForm.category} onChange={(e) => setEventStudioForm({ ...eventStudioForm, category: e.target.value })}>
                        {['Couples', 'Birthdays', 'Family', 'Weddings', 'Friends', 'Student Events', 'Cultural Events', 'Corporate', 'Personal'].map((c) => <option key={c}>{c}</option>)}
                      </select>
                    </div>
                    <div>
                      <label>Occasion</label>
                      <input type="text" required value={eventStudioForm.occasion} onChange={(e) => setEventStudioForm({ ...eventStudioForm, occasion: e.target.value })} placeholder="Birthday, Anniversary, Roka, Reunion..." />
                    </div>
                  </div>
                  <div className="form-row-2">
                    <div><label>Venue Name</label><input type="text" required value={eventStudioForm.venue_name} onChange={(e) => setEventStudioForm({ ...eventStudioForm, venue_name: e.target.value })} placeholder={places[0]?.name || 'Select or type venue...'} /></div>
                    <div>
                      <label>Seating Zone</label>
                      <select value={eventStudioForm.seat_zone} onChange={(e) => setEventStudioForm({ ...eventStudioForm, seat_zone: e.target.value })}>
                        {SEAT_ZONES.map((z) => <option key={z.id} value={z.id}>{z.label}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="form-row-2">
                    <div><label>Event Date</label><input type="text" value={eventStudioForm.event_date} onChange={(e) => setEventStudioForm({ ...eventStudioForm, event_date: e.target.value })} /></div>
                    <div><label>Guests</label><input type="number" min={1} max={300} value={eventStudioForm.guests} onChange={(e) => setEventStudioForm({ ...eventStudioForm, guests: Number(e.target.value) })} /></div>
                  </div>
                  <div>
                    <span className="field-label">Decorations, Cake, Flowers &amp; Keepsakes</span>
                    <div className="addon-grid">
                      {STORE_ADDONS.map((ad) => {
                        const active = eventStudioForm.addons.some((x) => x.id === ad.id);
                        return (
                          <button key={ad.id} type="button" className={`addon-card ${active ? 'active' : ''}`} onClick={() => setEventStudioForm((f) => ({
                            ...f,
                            addons: active ? f.addons.filter((x) => x.id !== ad.id) : [...f.addons, ad],
                          }))}>
                            <strong>{ad.name}</strong>
                            <span>+ ₹{ad.price}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                    <input type="checkbox" style={{ width: 'auto', minHeight: 'auto' }} checked={eventStudioForm.surprise_mode} onChange={(e) => setEventStudioForm({ ...eventStudioForm, surprise_mode: e.target.checked })} />
                    <span>Enable Surprise Mode (Hide secret details from recipient)</span>
                  </label>
                  <div className="fee-summary-box">
                    <div className="fee-line">
                      <span>Live Estimated Event Budget ({eventStudioForm.guests} guests + bundles)</span>
                      <strong>₹{eventStudioForm.guests * eventStudioForm.per_guest_budget + eventStudioForm.addons.reduce((s, a) => s + a.price, 0)}</strong>
                    </div>
                  </div>
                  <button className="btn-primary" type="submit">Create Event &amp; Generate Invitation</button>
                </form>

                <div className="card-panel panel-box">
                  <div className="panel-head"><h3>Invitation Studio &amp; Guest Manager ({eventPlans.length})</h3></div>
                  {eventPlans.length === 0 ? (
                    <p className="helper-note">Create an event plan on the left to generate a shareable invitation code and manage guest RSVPs.</p>
                  ) : eventPlans.map((ep) => (
                    <div key={ep.id} className="booking-item" style={{ flexDirection: 'column', alignItems: 'stretch', marginBottom: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                        <div>
                          <strong>{ep.occasion}</strong> <span className="tag offer">{ep.category}</span>
                          {ep.surprise_mode && <span className="tag safe">Surprise Mode</span>}
                        </div>
                        <span className="guardian-pin">Invite: {ep.invite_code}</span>
                      </div>
                      <small className="helper-note">{ep.venue_name} ({ep.seat_zone}) · {ep.event_date} {ep.event_time} · {ep.guests} Guests · Est. ₹{ep.total_budget}</small>
                      <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                        <input
                          type="text"
                          placeholder="Add guest name..."
                          value={guestDraft.planId === ep.id ? guestDraft.name : ''}
                          onChange={(e) => setGuestDraft({ planId: ep.id, name: e.target.value, contact: '' })}
                          style={{ minHeight: 34, padding: '6px 10px' }}
                        />
                        <button className="btn-soft btn-sm" type="button" onClick={async () => {
                          if (!guestDraft.name.trim()) return;
                          const res = await api(`/api/event-plans/${ep.id}/guests`, { method: 'POST', body: { name: guestDraft.name } });
                          setEventPlans((prev) => prev.map((x) => (x.id === ep.id ? res.plan : x)));
                          setGuestDraft({ planId: '', name: '', contact: '' });
                        }}>Add Guest</button>
                      </div>
                      {ep.guest_list?.length > 0 && (
                        <div className="tag-list" style={{ marginTop: 6 }}>
                          {ep.guest_list.map((g) => (
                            <button key={g.id} type="button" className={`tag ${g.rsvp === 'confirmed' ? 'safe' : ''}`} style={{ cursor: 'pointer' }} onClick={async () => {
                              const res = await api(`/api/event-plans/${ep.id}/rsvp`, { method: 'POST', body: { guest_id: g.id, rsvp: 'confirmed' } });
                              setEventPlans((prev) => prev.map((x) => (x.id === ep.id ? res.plan : x)));
                            }}>
                              {g.name} · {g.rsvp}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 5: RESERVATIONS & SAVED PREFERENCES */}
            {userTab === 'mybookings' && (
              <div>
                {user && (
                  <form className="card-panel panel-box form-grid" style={{ marginBottom: 18 }} onSubmit={async (e) => {
                    e.preventDefault();
                    const res = await api('/api/user/preferences', { method: 'PATCH', body: prefsForm });
                    setUser(res.user);
                    notify('Saved preferences updated!');
                  }}>
                    <div className="panel-head"><h3>Saved Preferences (Auto-Filled on Future Bookings)</h3></div>
                    <div className="form-row-2">
                      <div><label>Mobile Number</label><input type="text" value={prefsForm.phone} onChange={(e) => setPrefsForm({ ...prefsForm, phone: e.target.value })} /></div>
                      <div><label>Default City</label><input type="text" value={prefsForm.city} onChange={(e) => setPrefsForm({ ...prefsForm, city: e.target.value })} /></div>
                    </div>
                    <div className="form-row-2">
                      <div>
                        <label>Preferred 3D Seat</label>
                        <select value={prefsForm.preferred_space} onChange={(e) => setPrefsForm({ ...prefsForm, preferred_space: e.target.value })}>
                          {SEAT_ZONES.map((z) => <option key={z.id} value={z.id}>{z.label}</option>)}
                        </select>
                      </div>
                      <div><label>Default Guests</label><input type="number" min={1} max={30} value={prefsForm.preferred_guests} onChange={(e) => setPrefsForm({ ...prefsForm, preferred_guests: Number(e.target.value) })} /></div>
                    </div>
                    <div className="form-row-2">
                      <div><label>Trusted Safety Contact Name</label><input type="text" value={prefsForm.trusted_contact_name} onChange={(e) => setPrefsForm({ ...prefsForm, trusted_contact_name: e.target.value })} placeholder="Parent or close friend" /></div>
                      <div><label>Trusted Contact Phone</label><input type="text" value={prefsForm.trusted_contact_phone} onChange={(e) => setPrefsForm({ ...prefsForm, trusted_contact_phone: e.target.value })} placeholder="+91..." /></div>
                    </div>
                    <button className="btn-soft btn-sm" type="submit">Save My Details &amp; Safety Contact</button>
                  </form>
                )}

                <div className="bookings-list">
                  {myBookings.length === 0 ? (
                    <div className="card-panel panel-box">No reservations yet. Search a venue and pick your table in 3D!</div>
                  ) : myBookings.map((b) => (
                    <div key={b.id} className="booking-item">
                      <div>
                        <strong>{b.venue_name}</strong> <span className={`status-badge status-${b.status}`}>{b.status}</span>{' '}
                        <span className="tag">{b.selected_seat || b.space_type}</span>
                        {b.study_pass && <span className="tag safe">Study Pass</span>}
                        {b.student_discount_amt > 0 && <span className="tag offer">Student Saved ₹{b.student_discount_amt}</span>}
                        <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 4 }}>
                          ID: {b.id} · {b.booking_datetime} · {b.guests} Guests · Est. ₹{b.est_bill} · Guardian Timer: {b.guardian_timer_mins || 120}m
                        </div>
                        {b.store_addons?.length > 0 && (
                          <div style={{ fontSize: '0.78rem', color: 'var(--rose)', marginTop: 4 }}>
                            <Gift size={13} /> Store Bundle: {b.store_addons.map((a) => a.name).join(', ')}
                          </div>
                        )}
                        {b.wingman_note && <div className="wingman-note">Silent Wingman: {b.wingman_note}</div>}
                        <span className="guardian-pin">Guardian Safety Pin: {b.guardian_pin}</span>
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {['pending', 'approved'].includes(b.status) && (
                          <button className="btn-ghost btn-sm" type="button" onClick={async () => {
                            try {
                              await api(`/api/bookings/${b.id}/cancel`, { method: 'PATCH' });
                              await loadMyBookings();
                              notify(`Booking ${b.id} cancelled and seat freed.`);
                            } catch (err) { notify(err.message); }
                          }}>Cancel</button>
                        )}
                        <button className="btn-mint btn-sm" type="button" onClick={async () => {
                          await api('/api/safety/checkin', { method: 'POST', body: { booking_id: b.id, status: 'okay', note: 'Checked in safely' } });
                          notify('Safety Check-In logged ("Everything is okay").');
                        }}>Safety Check-In ✓</button>
                        <button className="btn-danger btn-sm" type="button" onClick={async () => {
                          const reason = window.prompt('Describe the safety concern or issue:');
                          if (!reason) return;
                          await api('/api/safety/report', { method: 'POST', body: { target_type: 'booking', target_name: b.venue_name, reason } });
                          notify('Safety report logged for Admin review.');
                        }}><AlertTriangle size={13} /> Report</button>
                        {b.status === 'approved' && !b.rated && (
                          <button className="btn-soft btn-sm" type="button" onClick={() => setReviewBooking(b)}>Leave 5-Pillar Review</button>
                        )}
                        {b.rated && <span className="tag safe"><CheckCircle2 size={13} /> Reviewed</span>}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Experience Passport + Memory Capsule + Wallet Ledger */}
                {user && (
                  <div className="two-col-grid" style={{ marginTop: 22 }}>
                    <div className="card-panel panel-box">
                      <div className="panel-head">
                        <div>
                          <div className="eyebrow">Private Timeline</div>
                          <h3>Heart Memory Capsule</h3>
                        </div>
                      </div>
                      <form className="form-grid" style={{ marginBottom: 14 }} onSubmit={async (e) => {
                        e.preventDefault();
                        const res = await api('/api/memories', { method: 'POST', body: memForm });
                        setMemories((m) => [res.memory, ...m]);
                        setMemForm({ venue_name: '', occasion: 'Solo Comfort', mood: 'Peaceful', note: '' });
                        notify('Memory saved to your private capsule!');
                      }}>
                        <div className="form-row-2">
                          <div><label>Venue / Place</label><input type="text" value={memForm.venue_name} onChange={(e) => setMemForm({ ...memForm, venue_name: e.target.value })} placeholder="Cafe or personal moment" /></div>
                          <div><label>Mood</label><input type="text" value={memForm.mood} onChange={(e) => setMemForm({ ...memForm, mood: e.target.value })} placeholder="Peaceful, Grateful..." /></div>
                        </div>
                        <div><label>Memory / Journal Note *</label><textarea rows={2} required value={memForm.note} onChange={(e) => setMemForm({ ...memForm, note: e.target.value })} placeholder="Write a moment worth keeping..." /></div>
                        <button className="btn-primary btn-sm" type="submit">Save Memory</button>
                      </form>
                      <div className="bookings-list">
                        {memories.map((m) => (
                          <div key={m.id} className="booking-item" style={{ padding: '10px 14px' }}>
                            <div>
                              <strong>{m.venue_name}</strong> <span className="tag">{m.mood}</span> <small className="helper-note">{m.memory_date}</small>
                              <div style={{ fontSize: '0.82rem', marginTop: 4 }}>{m.note}</div>
                            </div>
                            <button className="btn-ghost btn-sm" type="button" onClick={async () => {
                              await api(`/api/memories/${m.id}`, { method: 'DELETE' });
                              setMemories((prev) => prev.filter((x) => x.id !== m.id));
                            }}>Delete</button>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                      <div className="card-panel panel-box">
                        <div className="panel-head">
                          <div>
                            <div className="eyebrow">Real Verified Milestones</div>
                            <h3><Award size={18} style={{ verticalAlign: 'middle' }} /> Experience Passport</h3>
                          </div>
                        </div>
                        <div className="tag-list">
                          <span className={`tag ${user.student_verified ? 'safe' : ''}`}>{user.student_verified ? '✓ Verified Student Stamp' : 'Student Stamp Locked'}</span>
                          <span className={`tag ${myBookings.length > 0 ? 'safe' : ''}`}>{myBookings.length > 0 ? `✓ ${myBookings.length} Real Reservation(s)` : 'First Reservation Stamp'}</span>
                          <span className={`tag ${memories.length > 0 ? 'offer' : ''}`}>{memories.length > 0 ? `✓ ${memories.length} Saved Memory(s)` : 'Memory Capsule Stamp'}</span>
                        </div>
                      </div>

                      <div className="card-panel panel-box">
                        <div className="panel-head">
                          <div>
                            <div className="eyebrow">Transparent Audit Trail</div>
                            <h3>Heart Coins Ledger ({user.heart_coins} Coins)</h3>
                          </div>
                        </div>
                        {walletLedger.length === 0 ? (
                          <p className="helper-note">Every booking fee cashback creates a verified ledger entry here.</p>
                        ) : walletLedger.slice(0, 8).map((tx) => (
                          <div key={tx.id} className="fee-line" style={{ padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: '0.8rem' }}>
                            <span>{tx.reason}</span>
                            <strong style={{ color: 'var(--sage)' }}>+{tx.amount}</strong>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {user && (
                  <div className="two-col-grid" style={{ marginTop: 18 }}>
                    <div className="card-panel panel-box">
                      <div className="panel-head">
                        <div>
                          <div className="eyebrow">Gift Cards, Registry &amp; Memberships</div>
                          <h3><CreditCard size={18} style={{ verticalAlign: 'middle' }} /> Gifting &amp; Plans</h3>
                        </div>
                      </div>
                      <form className="form-row-2" style={{ marginBottom: 10 }} onSubmit={async (e) => {
                        e.preventDefault();
                        const res = await api('/api/giftcards', { method: 'POST', body: { amount: giftForm.amount, recipient_name: giftForm.recipient_name, message: giftForm.message } });
                        setGiftCards((g) => [res.giftcard, ...g]);
                        notify(`Gift Card ${res.giftcard.code} created for ₹${res.giftcard.amount}!`);
                      }}>
                        <div><label>Gift Card Amount (₹)</label><input type="number" min={100} value={giftForm.amount} onChange={(e) => setGiftForm({ ...giftForm, amount: Number(e.target.value) })} /></div>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'end' }}>
                          <div style={{ flex: 1 }}><label>Recipient</label><input type="text" value={giftForm.recipient_name} onChange={(e) => setGiftForm({ ...giftForm, recipient_name: e.target.value })} placeholder="Partner / Friend..." /></div>
                          <button className="btn-primary btn-sm" type="submit">Issue Card</button>
                        </div>
                      </form>
                      <form className="form-row-2" style={{ marginBottom: 10 }} onSubmit={async (e) => {
                        e.preventDefault();
                        try {
                          const res = await api('/api/giftcards/redeem', { method: 'POST', body: { code: giftForm.redeem_code } });
                          setGiftForm({ ...giftForm, redeem_code: '' });
                          await syncSession();
                          await loadMyBookings();
                          notify(`Redeemed! New Coins balance: ${res.balance}`);
                        } catch (err) { notify(err.message); }
                      }}>
                        <div><label>Redeem Gift Code</label><input type="text" value={giftForm.redeem_code} onChange={(e) => setGiftForm({ ...giftForm, redeem_code: e.target.value })} placeholder="GIFT-XXXXXX" /></div>
                        <div style={{ display: 'flex', alignItems: 'end', gap: 6 }}>
                          <button className="btn-soft btn-sm" type="submit">Redeem</button>
                          <button className="btn-mint btn-sm" type="button" onClick={async () => {
                            const res = await api('/api/memberships', { method: 'POST', body: { plan: 'HEART Moments Plus' } });
                            setMemberships([res.membership]);
                            notify('HEART Moments Plus membership activated!');
                          }}>Join Moments Plus</button>
                        </div>
                      </form>
                      {memberships.length > 0 && <span className="tag safe">Active Plan: {memberships[0].plan}</span>}
                      {giftCards.map((gc) => (
                        <div key={gc.id} className="fee-line" style={{ fontSize: '0.78rem', padding: '4px 0' }}>
                          <span>{gc.code} ({gc.recipient_name || 'Gift'})</span>
                          <strong>₹{gc.amount} · {gc.status}</strong>
                        </div>
                      ))}

                      <form className="form-row-2" style={{ marginTop: 12 }} onSubmit={async (e) => {
                        e.preventDefault();
                        const res = await api('/api/registry', { method: 'POST', body: { item_name: regItemName } });
                        setRegistry((r) => [res.item, ...r]);
                        setRegItemName('');
                        notify('Added to Gift Registry!');
                      }}>
                        <div><label>Gift Registry Wishlist</label><input type="text" value={regItemName} onChange={(e) => setRegItemName(e.target.value)} placeholder="Handwritten journal, rose bouquet..." /></div>
                        <div style={{ display: 'flex', alignItems: 'end' }}><button className="btn-ghost btn-sm" type="submit">+ Save to Registry</button></div>
                      </form>
                      <div className="tag-list" style={{ marginTop: 8 }}>{registry.map((r) => <span key={r.id} className="tag offer">{r.item_name}</span>)}</div>
                    </div>

                    <div className="card-panel panel-box">
                      <div className="panel-head">
                        <div>
                          <div className="eyebrow">Future-Self Letters, Queue Passes &amp; Lost/Found</div>
                          <h3><Mail size={18} style={{ verticalAlign: 'middle' }} /> Letters &amp; Venue Support</h3>
                        </div>
                      </div>
                      <form className="form-grid" style={{ marginBottom: 12 }} onSubmit={async (e) => {
                        e.preventDefault();
                        const res = await api('/api/memories/letters', { method: 'POST', body: letterForm });
                        setLetters((l) => [res.letter, ...l]);
                        setLetterForm({ title: '', unlock_date: '2027-01-01', body: '' });
                        notify('Future-self letter sealed!');
                      }}>
                        <div className="form-row-2">
                          <div><label>Future Letter Title</label><input type="text" value={letterForm.title} onChange={(e) => setLetterForm({ ...letterForm, title: e.target.value })} placeholder="To me next year..." /></div>
                          <div><label>Unlock Date</label><input type="text" value={letterForm.unlock_date} onChange={(e) => setLetterForm({ ...letterForm, unlock_date: e.target.value })} /></div>
                        </div>
                        <div><label>Letter Message</label><textarea rows={2} required value={letterForm.body} onChange={(e) => setLetterForm({ ...letterForm, body: e.target.value })} placeholder="Write a message for your future self..." /></div>
                        <button className="btn-soft btn-sm" type="submit">Seal Future-Self Letter</button>
                      </form>
                      {letters.map((l) => <div key={l.id} className="wingman-note"><strong>{l.title}</strong> ({l.unlock_date}): {l.body}</div>)}

                      {waitlists.length > 0 && (
                        <div style={{ marginTop: 10 }}>
                          <strong style={{ fontSize: '0.8rem' }}>Active Queue Passes:</strong>
                          {waitlists.map((w) => <div key={w.id} className="helper-note">#{w.position} at {w.venue_name} ({w.status})</div>)}
                        </div>
                      )}

                      <form className="form-row-2" style={{ marginTop: 12 }} onSubmit={async (e) => {
                        e.preventDefault();
                        const res = await api('/api/lostfound', { method: 'POST', body: lfForm });
                        setLostFoundList((x) => [res.item, ...x]);
                        setLfForm({ venue_name: '', description: '' });
                        notify('Lost & Found report logged.');
                      }}>
                        <div><label>Lost &amp; Found Venue</label><input type="text" value={lfForm.venue_name} onChange={(e) => setLfForm({ ...lfForm, venue_name: e.target.value })} placeholder="Cafe name..." /></div>
                        <div style={{ display: 'flex', gap: 6, alignItems: 'end' }}>
                          <div style={{ flex: 1 }}><label>Item Description</label><input type="text" required value={lfForm.description} onChange={(e) => setLfForm({ ...lfForm, description: e.target.value })} placeholder="Keys, scarf..." /></div>
                          <button className="btn-ghost btn-sm" type="submit">Report</button>
                        </div>
                      </form>
                      {lostFoundList.slice(0, 3).map((lf) => <div key={lf.id} className="helper-note" style={{ marginTop: 4 }}>Lost at {lf.venue_name}: {lf.description}</div>)}
                    </div>
                  </div>
                )}

                {user && (
                  <div className="two-col-grid" style={{ marginTop: 18 }}>
                    <div className="card-panel panel-box">
                      <div className="panel-head">
                        <div>
                          <div className="eyebrow">Scheduled Future Unlock</div>
                          <h3>HEART Time Capsules</h3>
                        </div>
                      </div>
                      <form className="form-grid" onSubmit={async (e) => {
                        e.preventDefault();
                        const res = await api('/api/capsules', { method: 'POST', body: capsuleForm });
                        setCapsules((c) => [res.capsule, ...c]);
                        setCapsuleForm({ title: '', unlock_date: '2027-12-19', shared_with: '', content: '' });
                        notify(`Time Capsule sealed until ${res.capsule.unlock_date}!`);
                      }}>
                        <div className="form-row-2">
                          <div><label>Capsule Title</label><input type="text" required value={capsuleForm.title} onChange={(e) => setCapsuleForm({ ...capsuleForm, title: e.target.value })} placeholder="First Date / 5-Year Wish..." /></div>
                          <div><label>Unlock Date (YYYY-MM-DD)</label><input type="text" required value={capsuleForm.unlock_date} onChange={(e) => setCapsuleForm({ ...capsuleForm, unlock_date: e.target.value })} /></div>
                        </div>
                        <div><label>Memory / Letter Inside</label><textarea rows={2} required value={capsuleForm.content} onChange={(e) => setCapsuleForm({ ...capsuleForm, content: e.target.value })} placeholder="Write something for future unlock..." /></div>
                        <button className="btn-primary btn-sm" type="submit">Seal Time Capsule</button>
                      </form>
                      <div className="bookings-list" style={{ marginTop: 10 }}>
                        {capsules.map((c) => (
                          <div key={c.id} className="booking-item" style={{ padding: '8px 12px' }}>
                            <div>
                              <strong>{c.title}</strong> <span className={`tag ${c.unlocked ? 'safe' : 'offer'}`}>{c.unlocked ? 'Unlocked' : `Unlocks ${c.unlock_date}`}</span>
                              <div className="helper-note">{c.content}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="card-panel panel-box">
                      <div className="panel-head">
                        <div>
                          <div className="eyebrow">Life Chapters &amp; Random Acts of Love</div>
                          <h3>Chapters, Generations &amp; Kindness</h3>
                        </div>
                      </div>
                      <form className="form-grid" onSubmit={async (e) => {
                        e.preventDefault();
                        const res = await api('/api/chapters', { method: 'POST', body: chapterForm });
                        setChapters((ch) => [res.item, ...ch]);
                        setChapterForm({ ...chapterForm, title: '', story: '' });
                        notify('Added to Life Chapter!');
                      }}>
                        <div className="form-row-2">
                          <div>
                            <label>Life Chapter</label>
                            <select value={chapterForm.chapter} onChange={(e) => setChapterForm({ ...chapterForm, chapter: e.target.value })}>
                              {['School Days', 'College Life', 'First Love', 'Friendship', 'Marriage', 'Parenthood', 'Golden Years', 'Grandparents Story'].map((ch) => <option key={ch}>{ch}</option>)}
                            </select>
                          </div>
                          <div><label>Story Title</label><input type="text" required value={chapterForm.title} onChange={(e) => setChapterForm({ ...chapterForm, title: e.target.value })} placeholder="Mussoorie Evening..." /></div>
                        </div>
                        <div><label>Story / Memory</label><input type="text" required value={chapterForm.story} onChange={(e) => setChapterForm({ ...chapterForm, story: e.target.value })} placeholder="Write a memory from this chapter..." /></div>
                        <button className="btn-soft btn-sm" type="submit">Save to Chapter</button>
                      </form>
                      {chapters.slice(0, 3).map((ch) => <div key={ch.id} className="wingman-note"><strong>{ch.chapter}:</strong> {ch.title} — {ch.story}</div>)}

                      <form className="form-row-2" style={{ marginTop: 12 }} onSubmit={async (e) => {
                        e.preventDefault();
                        const res = await api('/api/acts-of-love', { method: 'POST', body: actForm });
                        setActsOfLove((a) => [res.act, ...a]);
                        setActForm({ ...actForm, recipient_name: '', message: '' });
                        notify('Random Act of Love scheduled!');
                      }}>
                        <div><label>Send Random Act of Love (Recipient)</label><input type="text" required value={actForm.recipient_name} onChange={(e) => setActForm({ ...actForm, recipient_name: e.target.value })} placeholder="Friend / Parent..." /></div>
                        <div style={{ display: 'flex', gap: 6, alignItems: 'end' }}>
                          <div style={{ flex: 1 }}><label>Gesture</label><input type="text" value={actForm.gesture} onChange={(e) => setActForm({ ...actForm, gesture: e.target.value })} /></div>
                          <button className="btn-mint btn-sm" type="submit">Send</button>
                        </div>
                      </form>
                      {actsOfLove.slice(0, 2).map((a) => <div key={a.id} className="helper-note" style={{ marginTop: 4 }}>💌 {a.gesture} for {a.recipient_name} ({a.anonymous ? 'Anonymous' : 'Signed'})</div>)}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 1B: HEART CONNECT & RELATIONSHIP CIRCLES (Couples, Friends, Family, Golden Years, Long-Distance) */}
            {userTab === 'circles' && (
              <div className="two-col-grid">
                <div className="card-panel panel-box">
                  <div className="panel-head">
                    <div>
                      <div className="eyebrow">Consent-Based Private Spaces</div>
                      <h2>Create a HEART Circle</h2>
                    </div>
                  </div>
                  <p className="helper-note" style={{ marginBottom: 12 }}>
                    Private shared spaces for Couples (Our Story &amp; Anniversary Calendar), Friends, Family, Golden Years, or Long-Distance partners. Shared data is visible only to invited members.
                  </p>
                  <form className="form-grid" onSubmit={async (e) => {
                    e.preventDefault();
                    if (!user) { setAuthModalOpen(true); return; }
                    const res = await api('/api/circles', { method: 'POST', body: circleForm });
                    setCircles((c) => [res.circle, ...c]);
                    setCircleForm({ ...circleForm, title: '', partner_city: '' });
                    notify(`Circle created! Share Invite Code: ${res.circle.invite_code}`);
                  }}>
                    <div className="form-row-2">
                      <div>
                        <label>Circle Type</label>
                        <select value={circleForm.type} onChange={(e) => setCircleForm({ ...circleForm, type: e.target.value })}>
                          <option value="couple">Couple (Our Story &amp; Dates)</option>
                          <option value="golden_years">Golden Years (Heritage &amp; Comfort)</option>
                          <option value="friends">Best Friends Circle</option>
                          <option value="family">Family Circle</option>
                          <option value="long_distance">Long-Distance (Virtual &amp; Cross-City)</option>
                        </select>
                      </div>
                      <div>
                        <label>Love Language / Preference</label>
                        <select value={circleForm.love_language} onChange={(e) => setCircleForm({ ...circleForm, love_language: e.target.value })}>
                          <option>Quality Time</option>
                          <option>Thoughtful Gifts</option>
                          <option>Words of Appreciation</option>
                          <option>Acts of Service</option>
                          <option>Peaceful Outings</option>
                        </select>
                      </div>
                    </div>
                    <div className="form-row-2">
                      <div><label>Circle Name *</label><input type="text" required value={circleForm.title} onChange={(e) => setCircleForm({ ...circleForm, title: e.target.value })} placeholder="Our Story / Parents 25th / Squad..." /></div>
                      <div><label>Partner / Reunion City (Optional)</label><input type="text" value={circleForm.partner_city} onChange={(e) => setCircleForm({ ...circleForm, partner_city: e.target.value })} placeholder="City for cross-city surprises..." /></div>
                    </div>
                    <button className="btn-primary btn-sm" type="submit">Create Private Circle</button>
                  </form>

                  <form className="form-row-2" style={{ marginTop: 16 }} onSubmit={async (e) => {
                    e.preventDefault();
                    if (!user) { setAuthModalOpen(true); return; }
                    try {
                      const res = await api('/api/circles/join', { method: 'POST', body: { invite_code: circleForm.invite_code } });
                      setCircles((c) => [res.circle, ...c.filter((x) => x.id !== res.circle.id)]);
                      setCircleForm({ ...circleForm, invite_code: '' });
                      notify(`Joined ${res.circle.title}!`);
                    } catch (err) { notify(err.message); }
                  }}>
                    <div><label>Join via Invite Code</label><input type="text" value={circleForm.invite_code} onChange={(e) => setCircleForm({ ...circleForm, invite_code: e.target.value })} placeholder="HEART-XXXXXX" /></div>
                    <div style={{ display: 'flex', alignItems: 'end' }}><button className="btn-soft btn-sm" type="submit">Accept &amp; Join Circle</button></div>
                  </form>
                </div>

                <div className="card-panel panel-box">
                  <div className="panel-head"><h3>Your Private Circles ({circles.length})</h3></div>
                  {circles.length === 0 ? (
                    <p className="helper-note">No circles yet. Create one or enter an invite code to share calendars, milestones, and surprises.</p>
                  ) : circles.map((c) => (
                    <div key={c.id} className="booking-item" style={{ flexDirection: 'column', alignItems: 'stretch', marginBottom: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                        <div>
                          <strong>{c.title}</strong> <span className="tag offer">{c.type.replace('_', ' ')}</span> <span className="tag">{c.love_language}</span>
                        </div>
                        <span className="guardian-pin">Invite: {c.invite_code}</span>
                      </div>
                      <small className="helper-note">Members ({c.members.length}): {c.members.map((m) => m.name).join(', ')} {c.partner_city ? `· Cross-City: ${c.partner_city}` : ''}</small>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                        <button className="btn-soft btn-sm" type="button" onClick={async () => {
                          const title = window.prompt('Calendar event (e.g., Anniversary Dinner):');
                          const event_date = title ? window.prompt('Date (YYYY-MM-DD):', '2026-12-25') : null;
                          if (!title) return;
                          const res = await api(`/api/circles/${c.id}/events`, { method: 'POST', body: { title, event_date } });
                          setCircles((prev) => prev.map((x) => (x.id === c.id ? res.circle : x)));
                          notify('Calendar event added!');
                        }}>+ Add Calendar Date</button>
                        <button className="btn-mint btn-sm" type="button" onClick={async () => {
                          const title = window.prompt('Milestone (e.g., First Coffee Together / 25th Anniversary):');
                          if (!title) return;
                          const res = await api(`/api/circles/${c.id}/milestones`, { method: 'POST', body: { title } });
                          setCircles((prev) => prev.map((x) => (x.id === c.id ? res.circle : x)));
                          notify('Milestone saved!');
                        }}>+ Add Milestone</button>
                      </div>
                      {c.events?.length > 0 && (
                        <div className="wingman-note">Calendar: {c.events.map((ev) => `${ev.title} (${ev.event_date})`).join(' · ')}</div>
                      )}
                      {c.milestones?.length > 0 && (
                        <div className="tag-list">{c.milestones.map((ms) => <span key={ms.id} className="tag safe">★ {ms.title}</span>)}</div>
                      )}
                    </div>
                  ))}
                </div>

                <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '24px 0' }} />

                <div className="two-col-grid">
                  <div>
                    <div className="eyebrow">City Exploration</div>
                    <h3>Real-World Treasure Hunt (+25 Coins)</h3>
                    <form className="form-grid" style={{ marginTop: 8 }} onSubmit={async (e) => {
                      e.preventDefault();
                      if (!user) { setAuthModalOpen(true); return; }
                      try {
                        const res = await api('/api/treasure-hunt', { method: 'POST', body: treasureForm });
                        setTreasureClaims((t) => [res.claim, ...t]);
                        setTreasureForm({ ...treasureForm, venue_code: '' });
                        await syncSession();
                        notify(`Challenge verified! +25 Coins (Balance: ${res.balance})`);
                      } catch (err) { notify(err.message); }
                    }}>
                      <div>
                        <label>Challenge</label>
                        <select value={treasureForm.challenge} onChange={(e) => setTreasureForm({ ...treasureForm, challenge: e.target.value })}>
                          <option>Discover a Hidden Cafe</option>
                          <option>Visit a Local Bookstore</option>
                          <option>Try a New Dessert</option>
                          <option>Explore a Heritage Location</option>
                        </select>
                      </div>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'end' }}>
                        <div style={{ flex: 1 }}><label>Venue Partner QR / Code</label><input type="text" required value={treasureForm.venue_code} onChange={(e) => setTreasureForm({ ...treasureForm, venue_code: e.target.value })} placeholder="CAFE-2026..." /></div>
                        <button className="btn-primary btn-sm" type="submit">Verify</button>
                      </div>
                    </form>
                    {treasureClaims.map((tc) => <div key={tc.id} className="helper-note" style={{ marginTop: 6 }}>✓ {tc.challenge} ({tc.venue_code}) · +{tc.coins_awarded} Coins</div>)}
                  </div>

                  <div>
                    <div className="eyebrow">Music, Poetry &amp; Workshops</div>
                    <h3>HEART Live Event Universe</h3>
                    <form className="form-grid" style={{ marginTop: 8 }} onSubmit={async (e) => {
                      e.preventDefault();
                      if (!user) { setAuthModalOpen(true); return; }
                      const res = await api('/api/events', { method: 'POST', body: eventForm });
                      setLiveEvents((ev) => [res.event, ...ev]);
                      setEventForm({ ...eventForm, title: '', venue_name: '' });
                      notify('Live Event published!');
                    }}>
                      <div className="form-row-2">
                        <div><label>Event Title</label><input type="text" required value={eventForm.title} onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })} placeholder="Acoustic Poetry Night..." /></div>
                        <div><label>Venue</label><input type="text" required value={eventForm.venue_name} onChange={(e) => setEventForm({ ...eventForm, venue_name: e.target.value })} placeholder="Partner Cafe..." /></div>
                      </div>
                      <button className="btn-soft btn-sm" type="submit">Publish Community Event</button>
                    </form>
                    {liveEvents.map((ev) => (
                      <div key={ev.id} className="booking-item" style={{ marginTop: 8, padding: '8px 12px' }}>
                        <div><strong>{ev.title}</strong> <span className="tag">{ev.venue_name}</span> <small className="helper-note">{ev.attendees.length} going</small></div>
                        <button className="btn-mint btn-sm" type="button" onClick={async () => {
                          if (!user) { setAuthModalOpen(true); return; }
                          const res = await api(`/api/events/${ev.id}/rsvp`, { method: 'POST' });
                          setLiveEvents((prev) => prev.map((x) => (x.id === ev.id ? res.event : x)));
                          notify(`RSVP confirmed for ${ev.title}!`);
                        }}>RSVP</button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* PORTAL 2: VENUE PARTNER DESK */}
        {portal === 'cafe' && (
          <div className="card-panel panel-box">
            <div className="panel-head"><h2>Venue Partner Desk</h2></div>
            {!user || !['cafe_partner', 'admin'].includes(user.role) ? (
              <p className="helper-note">Sign in with a Venue Partner account to claim real cafes, hotels, restaurants, or stores and manage bookings.</p>
            ) : (
              <div className="two-col-grid">
                <div className="queue-list">
                  {partnerData.bookings.length === 0 ? <p className="helper-note">No incoming bookings yet.</p> : partnerData.bookings.map((b) => (
                    <div key={b.id} className="booking-item">
                      <div>
                        <strong>{b.guest_name}</strong> ({b.guest_phone || 'No phone'}) · <span className={`status-badge status-${b.status}`}>{b.status}</span>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{b.venue_name} · {b.selected_seat || b.space_type} · {b.guests} Guests · Est. ₹{b.est_bill}</div>
                        {b.wingman_note && <div className="wingman-note">{b.wingman_note}</div>}
                      </div>
                      {b.status === 'pending' && (
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button className="btn-mint btn-sm" type="button" onClick={async () => { await api(`/api/bookings/${b.id}/status`, { method: 'PATCH', body: { status: 'approved' } }); loadPartnerPortal(); }}>Approve</button>
                          <button className="btn-danger btn-sm" type="button" onClick={async () => { await api(`/api/bookings/${b.id}/status`, { method: 'PATCH', body: { status: 'declined' } }); loadPartnerPortal(); }}>Decline</button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <form className="card-panel panel-box form-grid" onSubmit={async (e) => {
                  e.preventDefault();
                  const pid = partnerMenuForm.place_id || partnerData.venues[0]?.place_id;
                  if (!pid) { notify('Claim a venue first to manage its Digital Menu.'); return; }
                  await api('/api/menus', { method: 'POST', body: { ...partnerMenuForm, place_id: pid } });
                  setPartnerMenuForm({ ...partnerMenuForm, name: '', ingredients: '' });
                  notify('Digital Menu item published to partner inventory!');
                }}>
                  <h3>Digital Menu Inventory</h3>
                  <div>
                    <label>Select Claimed Venue</label>
                    <select value={partnerMenuForm.place_id || partnerData.venues[0]?.place_id || ''} onChange={(e) => setPartnerMenuForm({ ...partnerMenuForm, place_id: e.target.value })}>
                      {partnerData.venues.map((v) => <option key={v.place_id} value={v.place_id}>{v.name}</option>)}
                    </select>
                  </div>
                  <div className="form-row-2">
                    <div><label>Item Name *</label><input type="text" required value={partnerMenuForm.name} onChange={(e) => setPartnerMenuForm({ ...partnerMenuForm, name: e.target.value })} placeholder="Artisan Rose Latte..." /></div>
                    <div><label>Price (₹)</label><input type="number" min={10} value={partnerMenuForm.price} onChange={(e) => setPartnerMenuForm({ ...partnerMenuForm, price: Number(e.target.value) })} /></div>
                  </div>
                  <div className="form-row-2">
                    <div><label>Ingredients</label><input type="text" value={partnerMenuForm.ingredients} onChange={(e) => setPartnerMenuForm({ ...partnerMenuForm, ingredients: e.target.value })} placeholder="Espresso, rose petals, oat milk" /></div>
                    <div><label>Allergens</label><input type="text" value={partnerMenuForm.allergens} onChange={(e) => setPartnerMenuForm({ ...partnerMenuForm, allergens: e.target.value })} placeholder="Dairy / Nuts / None" /></div>
                  </div>
                  <button className="btn-primary btn-sm" type="submit">Add Menu Item</button>
                </form>

                {partnerData.venues.length > 0 && (
                  <form className="card-panel panel-box form-grid" style={{ gridColumn: '1 / -1' }} onSubmit={async (e) => {
                    e.preventDefault();
                    const pid = partnerVenueEdit.place_id || partnerData.venues[0].place_id;
                    await api(`/api/venues/${encodeURIComponent(pid)}`, { method: 'PATCH', body: partnerVenueEdit });
                    await loadPartnerPortal();
                    notify('Venue pricing, hours & availability updated!');
                  }}>
                    <h3>Manage Venue Pricing, Offers &amp; Availability</h3>
                    <div className="form-row-2">
                      <div>
                        <label>Claimed Venue</label>
                        <select value={partnerVenueEdit.place_id || partnerData.venues[0].place_id} onChange={(e) => {
                          const v = partnerData.venues.find((x) => x.place_id === e.target.value);
                          if (v) setPartnerVenueEdit({ place_id: v.place_id, price_per_person: v.price_per_person, offer_text: v.offer_text || '', student_perk: v.student_perk || '', opening_hours: v.opening_hours || '09:00-23:00', accepting_bookings: v.accepting_bookings !== false });
                        }}>
                          {partnerData.venues.map((v) => <option key={v.place_id} value={v.place_id}>{v.name}</option>)}
                        </select>
                      </div>
                      <div><label>Price / Guest (₹)</label><input type="number" min={100} value={partnerVenueEdit.price_per_person} onChange={(e) => setPartnerVenueEdit({ ...partnerVenueEdit, price_per_person: Number(e.target.value) })} /></div>
                    </div>
                    <div className="form-row-2">
                      <div><label>Special Offer</label><input type="text" value={partnerVenueEdit.offer_text} onChange={(e) => setPartnerVenueEdit({ ...partnerVenueEdit, offer_text: e.target.value })} placeholder="Candlelit corner available..." /></div>
                      <div><label>Opening Hours</label><input type="text" value={partnerVenueEdit.opening_hours} onChange={(e) => setPartnerVenueEdit({ ...partnerVenueEdit, opening_hours: e.target.value })} /></div>
                    </div>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                      <input type="checkbox" style={{ width: 'auto', minHeight: 'auto' }} checked={partnerVenueEdit.accepting_bookings} onChange={(e) => setPartnerVenueEdit({ ...partnerVenueEdit, accepting_bookings: e.target.checked })} />
                      <span>Accepting New Reservations</span>
                    </label>
                    <button className="btn-soft btn-sm" type="submit">Save Venue Settings</button>
                  </form>
                )}
              </div>
            )}
          </div>
        )}

        {/* PORTAL 3: MASTER CONTROL ADMIN */}
        {portal === 'admin' && (
          <div>
            {!user || user.role !== 'admin' ? (
              <div className="card-panel panel-box">
                <h3>Master Control Sign-In Required</h3>
                <p className="helper-note" style={{ margin: '8px 0 12px' }}>Sign in as Master Admin (<code>admin@heart.local</code> / <code>HeartAdmin@123</code>) to review Student IDs, member details, and fees.</p>
                <button className="btn-primary btn-sm" type="button" onClick={() => setAuthModalOpen(true)}>Sign In as Admin</button>
              </div>
            ) : adminData && (
              <>
                <div className="kpi-row">
                  <div className="kpi-card"><span>Members</span><strong>{adminData.metrics.users_count}</strong><small>{adminData.metrics.pending_student_verifications} Pending Student IDs</small></div>
                  <div className="kpi-card"><span>Cached Venues</span><strong>{adminData.metrics.venues_count}</strong><small>Multi-Platform</small></div>
                  <div className="kpi-card"><span>Bookings</span><strong>{adminData.metrics.total_bookings}</strong><small>GMV ₹{adminData.metrics.total_gmv}</small></div>
                  <div className="kpi-card"><span>Revenue</span><strong>₹{adminData.metrics.total_user_fees + adminData.metrics.total_cafe_fees}</strong><small>Guest + Partner</small></div>
                </div>

                <div className="card-panel panel-box" style={{ marginBottom: 18 }}>
                  <div className="panel-head"><h3>Full Member Directory &amp; Student ID Verification</h3></div>
                  <div className="admin-table-wrap">
                    <table className="data-table">
                      <thead><tr><th>Member &amp; Contact</th><th>Role &amp; Plan</th><th>City</th><th>Student ID Review</th><th>Activity</th></tr></thead>
                      <tbody>
                        {adminData.users.map((u) => (
                          <tr key={u.id}>
                            <td><strong>{u.name}</strong><br /><small style={{ color: 'var(--gold)' }}>{u.email}</small><br /><small>{u.phone || 'No phone'}</small></td>
                            <td>{u.role} · {u.segment}</td>
                            <td>{u.city || '-'}</td>
                            <td>
                              {u.student_id_number ? (
                                <>
                                  <strong>{u.student_id_number}</strong> ({u.institution})<br />
                                  <span className={`status-badge ${u.student_verification_status === 'verified' ? 'status-approved' : 'status-pending'}`}>{u.student_verification_status}</span>
                                  {u.student_id_image && <div><img src={u.student_id_image} alt="ID" style={{ maxHeight: 44, marginTop: 4, borderRadius: 6 }} /></div>}
                                  <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                                    <button className="btn-mint btn-sm" type="button" onClick={async () => { await api(`/api/admin/students/${u.id}`, { method: 'PATCH', body: { decision: 'verified' } }); loadAdminPortal(); }}>Approve</button>
                                    <button className="btn-danger btn-sm" type="button" onClick={async () => { await api(`/api/admin/students/${u.id}`, { method: 'PATCH', body: { decision: 'rejected' } }); loadAdminPortal(); }}>Reject</button>
                                  </div>
                                </>
                              ) : <small style={{ color: 'var(--text-muted)' }}>None</small>}
                            </td>
                            <td>{u.bookings_count} Bookings<br /><small>{u.heart_coins} Coins</small></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="card-panel panel-box">
                  <div className="panel-head"><h3>Platform Settings &amp; Live API Keys</h3></div>
                  <form className="form-grid" onSubmit={async (e) => {
                    e.preventDefault();
                    await api('/api/admin/settings', { method: 'PATCH', body: adminKeys });
                    await syncSession();
                    notify('Admin settings saved.');
                  }}>
                    <div className="form-row-2">
                      <div><label>Guest Fee (₹)</label><input type="number" value={adminKeys.user_convenience_fee} onChange={(e) => setAdminKeys({ ...adminKeys, user_convenience_fee: Number(e.target.value) })} /></div>
                      <div><label>Partner Fee (%)</label><input type="number" value={adminKeys.cafe_commission_pct} onChange={(e) => setAdminKeys({ ...adminKeys, cafe_commission_pct: Number(e.target.value) })} /></div>
                    </div>
                    <div><label>Verified Student Discount (%)</label><input type="number" value={adminKeys.student_discount_pct} onChange={(e) => setAdminKeys({ ...adminKeys, student_discount_pct: Number(e.target.value) })} /></div>
                    <div><label>Google Places API Key</label><input type="password" value={adminKeys.google_places_api_key} onChange={(e) => setAdminKeys({ ...adminKeys, google_places_api_key: e.target.value })} placeholder="Optional..." /></div>
                    <div><label>Gemini API Key</label><input type="password" value={adminKeys.gemini_api_key} onChange={(e) => setAdminKeys({ ...adminKeys, gemini_api_key: e.target.value })} placeholder="Optional..." /></div>
                    <button className="btn-primary btn-sm" type="submit">Save Settings</button>
                  </form>
                </div>
              </>
            )}
          </div>
        )}
      </main>

      {/* Mobile Dock */}
      <nav className="mobile-dock" aria-label="Mobile Navigation">
        {[['book', 'Venues'], ['student', 'Campus'], ['spark', 'Spark'], ['ai', 'Ruh'], ['mybookings', 'Saved']].map(([id, lbl]) => (
          <button key={id} type="button" className={`dock-btn ${userTab === id ? 'active' : ''}`} onClick={() => { setPortal('user'); setUserTab(id); }}>{lbl}</button>
        ))}
      </nav>

      {/* 3D RESERVATION MODAL (Interactive 3D Floorplan + Store Add-ons + Study Pass) */}
      {bookingVenue && (
        <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && setBookingVenue(null)}>
          <div className="modal-card card-panel">
            <button className="modal-close" type="button" onClick={() => setBookingVenue(null)}>✕</button>
            <div className="eyebrow">3D Spatial Reservation · {bookingVenue.category}</div>
            <h2>{bookingVenue.name}</h2>
            <p className="helper-note" style={{ marginBottom: 12 }}>{bookingVenue.address}</p>

            <div style={{ marginBottom: 12 }}>
              <span className="field-label">1. Drag, Light &amp; Click Your 3D Table Seat: <strong style={{ color: 'var(--rose)' }}>{bkForm.selected_seat}</strong></span>
              <Suspense fallback={<div style={{ height: 260, display: 'grid', placeItems: 'center' }}>Loading 3D Floorplan...</div>}>
                <Floorplan3D selectedSeat={bkForm.selected_seat} onSelectSeat={(seat) => setBkForm({ ...bkForm, selected_seat: seat })} />
              </Suspense>
              {(() => {
                const sz = SEAT_ZONES.find((z) => z.id === bkForm.selected_seat) || SEAT_ZONES[0];
                return (
                  <div className="fee-summary-box" style={{ marginTop: 8 }}>
                    <strong style={{ fontSize: '0.78rem' }}>Seat Experience Preview (Estimated spatial layout)</strong>
                    <div className="form-row-2" style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                      <span>Privacy: <strong>{sz.privacy}</strong></span>
                      <span>View: <strong>{sz.windowView}</strong></span>
                      <span>Noise: <strong>{sz.noiseEst}</strong></span>
                      <span>Access: <strong>{sz.accessibility}</strong></span>
                    </div>
                  </div>
                );
              })()}
            </div>

            <form className="form-grid" onSubmit={submitBooking}>
              <div className="form-row-2">
                <div>
                  <label>Occasion</label>
                  <select value={bkForm.occasion} onChange={(e) => setBkForm({ ...bkForm, occasion: e.target.value })}>
                    {['Private Moment', 'Birthday', 'Anniversary', 'Family Dinner', 'Single Meet', 'Study & Coffee'].map((o) => <option key={o}>{o}</option>)}
                  </select>
                </div>
                <div>
                  <label>Guest Plan</label>
                  <select value={bkForm.guest_segment} onChange={(e) => setBkForm({ ...bkForm, guest_segment: e.target.value })}>
                    <option value="student">Student ({user?.student_verified ? `Verified ${bookingDiscPct}% Off` : 'ID Required'})</option>
                    <option value="single">Single</option>
                    <option value="couple">Couple</option>
                    <option value="general">Adult / Family / Group</option>
                  </select>
                </div>
              </div>

              <div className="form-row-2">
                <div><label>Guests</label><input type="number" min={1} max={30} value={bkForm.guests} onChange={(e) => setBkForm({ ...bkForm, guests: Number(e.target.value) })} /></div>
                <div><label>Date &amp; Time</label><input type="text" value={bkForm.booking_datetime} onChange={(e) => {
                  const dt = e.target.value;
                  setBkForm({ ...bkForm, booking_datetime: dt });
                  if (bookingVenue) checkVenueAvailability(bookingVenue.place_id, dt);
                }} /></div>
              </div>

              <div className="form-row-2">
                <div>
                  <label>Off-Peak Study Pass (2–6 PM)</label>
                  <select value={bkForm.study_pass ? '1' : '0'} onChange={(e) => setBkForm({ ...bkForm, study_pass: e.target.value === '1' })}>
                    <option value="0">Standard Dining / Meetup</option>
                    <option value="1">Quiet Study-Pod Pass (+15% Off Verified)</option>
                  </select>
                </div>
                <div>
                  <label>Guardian Check-Out Safety Timer</label>
                  <select value={bkForm.guardian_timer_mins} onChange={(e) => setBkForm({ ...bkForm, guardian_timer_mins: Number(e.target.value) })}>
                    <option value={60}>60 Minutes</option>
                    <option value={120}>120 Minutes</option>
                    <option value={180}>180 Minutes</option>
                  </select>
                </div>
              </div>

              <div>
                <span className="field-label">2. Interactive 3D Date Box · Local Partner Store Surprises</span>
                <Suspense fallback={<div style={{ height: 190, display: 'grid', placeItems: 'center' }}>Loading 3D Date Box...</div>}>
                  <DateBox3D selectedIds={bkForm.store_addons.map((x) => x.id)} />
                </Suspense>
                <div className="addon-grid" style={{ marginTop: 8 }}>
                  {STORE_ADDONS.map((ad) => {
                    const active = bkForm.store_addons.some((x) => x.id === ad.id);
                    return (
                      <button
                        key={ad.id}
                        type="button"
                        className={`addon-card ${active ? 'active' : ''}`}
                        onClick={() => setBkForm((prev) => ({
                          ...prev,
                          store_addons: active ? prev.store_addons.filter((x) => x.id !== ad.id) : [...prev.store_addons, ad],
                        }))}
                      >
                        <strong>{ad.name}</strong>
                        <span>+ ₹{ad.price}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label>Silent Wingman Note</label>
                <input type="text" value={bkForm.wingman_note} onChange={(e) => setBkForm({ ...bkForm, wingman_note: e.target.value })} placeholder="Secret candle cake, quiet corner, discreet bill split..." />
              </div>

              {(!venueAccepting || bookedSeats.includes(bkForm.selected_seat)) && (
                <div className="wingman-note" style={{ borderColor: 'var(--danger)', background: 'rgba(184,45,58,0.08)', color: 'var(--danger)' }}>
                  {!venueAccepting
                    ? 'This venue is currently paused by its partner.'
                    : `${bkForm.selected_seat} is already reserved at ${bkForm.booking_datetime}. Please pick another 3D seat or time.`}
                </div>
              )}

              <div className="fee-summary-box">
                <div className="fee-line"><span>Venue Estimate ({bkForm.guests} × ₹{bookingVenue.price_per_person})</span><strong>₹{bookingGross}</strong></div>
                {bookingAddonsTotal > 0 && <div className="fee-line"><span>Local Store Surprise Bundle</span><strong>+₹{bookingAddonsTotal}</strong></div>}
                {bookingStuDisc > 0 && <div className="fee-line" style={{ color: 'var(--sage)' }}><span>Verified Student Savings</span><strong>−₹{bookingStuDisc}</strong></div>}
                <div className="fee-line"><span>Estimated Total + ₹{fees.user_convenience_fee} Fee (100% Coin Back)</span><strong>₹{bookingNetTotal}</strong></div>
                <small className="helper-note">Payment: Pay at Venue (Online card/UPI checkout awaits payment gateway configuration).</small>
              </div>

              <button className="btn-primary" type="submit" disabled={!venueAccepting || bookedSeats.includes(bkForm.selected_seat)}>
                {bookedSeats.includes(bkForm.selected_seat) ? 'Seat Already Reserved' : 'Confirm 3D Reservation'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* DIGITAL MENU MODAL */}
      {menuVenue && (
        <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && setMenuVenue(null)}>
          <div className="modal-card card-panel">
            <button className="modal-close" type="button" onClick={() => setMenuVenue(null)}>✕</button>
            <div className="eyebrow">Partner-Managed Digital Menu</div>
            <h2>{menuVenue.name}</h2>
            <p className="helper-note" style={{ marginBottom: 12 }}>{menuVenue.address}</p>
            {menuItems.length === 0 ? (
              <div className="fee-summary-box">
                <strong>Menu not yet published by venue partner.</strong>
                <small className="helper-note">Claimed venue owners can publish live items, ingredients, and allergens from Venue Desk.</small>
              </div>
            ) : (
              <div className="bookings-list">
                {menuItems.map((it) => (
                  <div key={it.id} className="booking-item">
                    <div>
                      <strong>{it.name}</strong> <span className="tag offer">₹{it.price}</span>
                      <div className="helper-note">{it.ingredients} · Allergens: {it.allergens}</div>
                    </div>
                    <span className={`tag ${it.available ? 'safe' : ''}`}>{it.available ? 'Available' : 'Sold Out'}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SHARE MODAL (100% Free Hotspot / Wi-Fi) */}
      {shareModalOpen && (
        <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && setShareModalOpen(false)}>
          <div className="modal-card card-panel">
            <button className="modal-close" type="button" onClick={() => setShareModalOpen(false)}>✕</button>
            <div className="eyebrow">100% Free Sharing</div>
            <h2>Mobile Hotspot / Same Wi-Fi Share</h2>
            <div className="form-grid">
              <div className="fee-summary-box">
                <strong>Same Mobile Hotspot / Wi-Fi Link</strong>
                <p className="helper-note">Connect your PC and partner&apos;s phone to the same Mobile Hotspot and open:</p>
                {network.lan_urls?.length ? network.lan_urls.map((u) => (
                  <div key={u} style={{ display: 'flex', gap: 8 }}>
                    <input type="text" readOnly value={u} />
                    <button className="btn-primary btn-sm" type="button" onClick={() => { navigator.clipboard?.writeText(u); notify('Hotspot link copied!'); }}>Copy</button>
                  </div>
                )) : <small className="helper-note">Connect to Wi-Fi/Hotspot to see LAN link.</small>}
              </div>
              <div>
                <label>Localhost (This PC)</label>
                <input type="text" readOnly value={network.local_url} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* AUTH MODAL */}
      {authModalOpen && (
        <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && setAuthModalOpen(false)}>
          <div className="modal-card card-panel">
            <button className="modal-close" type="button" onClick={() => setAuthModalOpen(false)}>✕</button>
            <div className="eyebrow">HEART Account</div>
            <h2>{authMode === 'login' ? 'Sign In' : 'Create Account'}</h2>
            <div className="toggle-row" style={{ margin: '12px 0' }}>
              <button className={`mini-toggle ${authMode === 'login' ? 'active' : ''}`} type="button" onClick={() => setAuthMode('login')}>Sign In</button>
              <button className={`mini-toggle ${authMode === 'register' ? 'active' : ''}`} type="button" onClick={() => setAuthMode('register')}>Create Account</button>
            </div>

            {authMode === 'login' ? (
              <form className="form-grid" onSubmit={async (e) => {
                e.preventDefault();
                try {
                  const res = await api('/api/auth/login', { method: 'POST', body: loginForm });
                  setStoredToken(res.token);
                  setAuthModalOpen(false);
                  await syncSession();
                  loadMyBookings();
                  loadAIHistory();
                  notify(`Welcome back, ${res.user.name}!`);
                } catch (err) { notify(err.message); }
              }}>
                <div><label>Email</label><input type="email" required value={loginForm.email} onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })} /></div>
                <div><label>Password</label><input type="password" required value={loginForm.password} onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })} /></div>
                <button className="btn-primary" type="submit">Sign In</button>
              </form>
            ) : (
              <form className="form-grid" onSubmit={async (e) => {
                e.preventDefault();
                try {
                  const res = await api('/api/auth/register', { method: 'POST', body: regForm });
                  setStoredToken(res.token);
                  setAuthModalOpen(false);
                  await syncSession();
                  notify(`Welcome to HEART, ${res.user.name}!`);
                } catch (err) { notify(err.message); }
              }}>
                <div className="form-row-2">
                  <div><label>Full Name *</label><input type="text" required value={regForm.name} onChange={(e) => setRegForm({ ...regForm, name: e.target.value })} /></div>
                  <div><label>Mobile Number *</label><input type="text" required value={regForm.phone} onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })} /></div>
                </div>
                <div className="form-row-2">
                  <div>
                    <label>Role</label>
                    <select value={regForm.role} onChange={(e) => setRegForm({ ...regForm, role: e.target.value })}>
                      <option value="user">Guest / Member</option>
                      <option value="cafe_partner">Venue / Store Partner</option>
                    </select>
                  </div>
                  <div>
                    <label>Journey</label>
                    <select value={regForm.segment} onChange={(e) => setRegForm({ ...regForm, segment: e.target.value })}>
                      <option value="general">Adult / Family</option>
                      <option value="student">Student</option>
                      <option value="single">Single (Spark)</option>
                      <option value="couple">Couple</option>
                    </select>
                  </div>
                </div>
                <div className="form-row-2">
                  <div><label>City</label><input type="text" value={regForm.city} onChange={(e) => setRegForm({ ...regForm, city: e.target.value })} /></div>
                  <div><label>Age</label><input type="number" value={regForm.age} onChange={(e) => setRegForm({ ...regForm, age: Number(e.target.value) })} /></div>
                </div>
                <div className="form-row-2">
                  <div><label>Email *</label><input type="email" required value={regForm.email} onChange={(e) => setRegForm({ ...regForm, email: e.target.value })} /></div>
                  <div><label>Password (4+ chars) *</label><input type="password" minLength={4} required value={regForm.password} onChange={(e) => setRegForm({ ...regForm, password: e.target.value })} /></div>
                </div>
                <button className="btn-primary" type="submit">Create Account</button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* 5-PILLAR REVIEW MODAL */}
      {reviewBooking && (
        <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && setReviewBooking(null)}>
          <div className="modal-card card-panel">
            <button className="modal-close" type="button" onClick={() => setReviewBooking(null)}>✕</button>
            <div className="eyebrow">5-Pillar Hospitality Review</div>
            <h2>{reviewBooking.venue_name}</h2>
            <form className="form-grid" onSubmit={async (e) => {
              e.preventDefault();
              await api('/api/reviews', { method: 'POST', body: { booking_id: reviewBooking.id, ...reviewForm } });
              setReviewBooking(null);
              await syncSession();
              await loadMyBookings();
              notify('Review submitted! +20 Heart Coins.');
            }}>
              {[['omg', 'OMG Experience'], ['food', 'Food'], ['smell', 'Scent'], ['ambi', 'Ambience'], ['safe', 'Safety']].map(([k, l]) => (
                <div key={k}><label>{l}: {reviewForm[k]}/5</label><input type="range" min={1} max={5} step={0.5} value={reviewForm[k]} onChange={(e) => setReviewForm({ ...reviewForm, [k]: Number(e.target.value) })} /></div>
              ))}
              <input type="text" placeholder="Review note..." value={reviewForm.comment} onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })} />
              <button className="btn-primary" type="submit">Submit Review (+20 Coins)</button>
            </form>
          </div>
        </div>
      )}

      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}
