import React, { Suspense, lazy } from 'react';
import {
  Heart, Sparkles, Compass, Gift, GraduationCap, Users, Clock,
  Calendar, MessageCircleHeart, ShieldCheck, ArrowRight, Award, MapPin,
} from 'lucide-react';
import { MOMENT_WHYS, RELATIONSHIP_WORLDS, STORE_ADDONS } from '../i18n.js';

const Floorplan3D = lazy(() => import('./Floorplan3D.jsx'));
const DateBox3D = lazy(() => import('./DateBox3D.jsx'));

const WORLD_CATEGORIES = [
  { title: 'Romantic Escapes', query: 'romantic rooftop cafe', badge: 'Couples' },
  { title: 'Beautiful Cafes', query: 'aesthetic cafe', badge: 'Dates & Coffee' },
  { title: 'Luxury Dining', query: 'fine dining restaurant', badge: 'Celebrations' },
  { title: 'Peaceful Corners', query: 'quiet garden cafe', badge: 'Solo & Calm' },
  { title: 'Rooftop Experiences', query: 'rooftop lounge', badge: 'Evenings' },
  { title: 'Family Restaurants', query: 'family restaurant', badge: 'All Ages' },
  { title: 'Student Hangouts', query: 'student coffee cafe', badge: 'Study Pass' },
  { title: 'Weekend Getaways', query: 'boutique resort hotel', badge: 'Escapes' },
  { title: 'Art & Culture', query: 'art gallery cafe', badge: 'Community' },
  { title: 'Live Music', query: 'live music lounge', badge: 'Nights' },
  { title: 'Hidden Local Gems', query: 'artisan bakery cafe', badge: 'Local' },
];

const CELEBRATE_CARDS = [
  { label: 'Birthday', cat: 'Birthdays', occ: 'Birthday Party' },
  { label: 'Anniversary', cat: 'Couples', occ: 'Wedding Anniversary' },
  { label: 'Proposal', cat: 'Couples', occ: 'Proposal' },
  { label: 'Party', cat: 'Friends', occ: 'Get-Together' },
  { label: 'Family', cat: 'Family', occ: 'Family Reunion' },
  { label: 'Graduation', cat: 'Friends', occ: 'Graduation' },
  { label: 'Reunion', cat: 'Friends', occ: 'College Reunion' },
  { label: 'Surprise', cat: 'Couples', occ: 'Surprise Celebration' },
];

const RUH_PROMPTS = [
  'Help me plan something special.',
  'I need someone to talk to.',
  'Find a peaceful place.',
  'Help me surprise someone.',
  'Plan a weekend with friends.',
];

export default function HomepageShowcase({
  user,
  fees,
  places,
  liveEvents,
  memories,
  activeWorld,
  seniorComfort,
  setSeniorComfort,
  momentForm,
  setMomentForm,
  momentPlan,
  generateMomentPlan,
  bkForm,
  setBkForm,
  applyRelationshipWorld,
  runSearch,
  setSearchQuery,
  setUserTab,
  setPortal,
  openReserveModal,
  setAuthModalOpen,
  setAiInput,
}) {
  const studioAddonsTotal = bkForm.store_addons.reduce((s, a) => s + (Number(a.price) || 0), 0);
  const baseVenueEst = places[0] ? (places[0].price_per_person || 450) * 2 : 900;

  return (
    <div className="showcase-flow">
      {/* 04 EXPLORE YOUR WORLD — Horizontal Visual Carousel */}
      <section className="band band-champagne">
        <div className="band-head">
          <div>
            <div className="eyebrow">HEART Event Studio · All Occasions</div>
            <h2>What Are We Celebrating?</h2>
          </div>
          <button className="btn-primary btn-sm" type="button" onClick={() => { setUserTab('events'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
            Plan Your Entire Event <ArrowRight size={14} />
          </button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(145px, 1fr))', gap: 10 }}>
          {CELEBRATE_CARDS.map((c) => (
            <button
              key={c.label}
              type="button"
              className="addon-card"
              onClick={() => { setUserTab('events'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            >
              <strong>{c.label}</strong>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 500 }}>{c.occ}</span>
            </button>
          ))}
        </div>
      </section>

      <section id="sec-discover" className="band band-ivory">
        <div className="band-head">
          <div>
            <div className="eyebrow">04 · Explore Your World</div>
            <h2>Curated Real-World Atmospheres</h2>
          </div>
          <span className="helper-note">Click any atmosphere to search real local venues</span>
        </div>
        <div className="h-carousel">
          {WORLD_CATEGORIES.map((cat) => (
            <button
              key={cat.title}
              type="button"
              className="carousel-card"
              onClick={() => {
                setSearchQuery(cat.query);
                runSearch(cat.query, 'all');
                document.getElementById('sec-venues')?.scrollIntoView({ behavior: 'smooth' });
              }}
            >
              <span className="tag offer">{cat.badge}</span>
              <strong>{cat.title}</strong>
              <small>Search live places <ArrowRight size={12} style={{ verticalAlign: 'middle' }} /></small>
            </button>
          ))}
        </div>
      </section>

      {/* 05 EXPERIENCES FOR EVERY RELATIONSHIP (Personalized Editorial Grid) */}
      <section className="band band-rose">
        <div className="band-head">
          <div>
            <div className="eyebrow">05 · Tailored To You</div>
            <h2>{user ? `Designed for ${user.name.split(' ')[0]}'s Moments` : 'Experiences for Every Relationship'}</h2>
          </div>
        </div>
        <div className="bento-grid">
          <div className="bento-card bento-large">
            <span className="tag safe">Active Focus: {RELATIONSHIP_WORLDS.find((w) => w.id === activeWorld)?.label || 'My Partner'}</span>
            <h3>Turn ordinary evenings into lasting stories</h3>
            <p className="helper-note">
              Whether it is a quiet morning coffee, a surprise birthday cake from a neighborhood bakery, or a comfortable family dinner for your parents, every piece connects into one reservation.
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
              <button className="btn-primary btn-sm" type="button" onClick={() => document.getElementById('sec-moment-creator')?.scrollIntoView({ behavior: 'smooth' })}>
                Create Your Moment
              </button>
              <button className="btn-soft btn-sm" type="button" onClick={() => setUserTab('circles')}>
                Open Connect &amp; Circles
              </button>
            </div>
          </div>
          <div className="bento-card">
            <Users size={20} color="var(--rose)" />
            <strong>Friends &amp; Reunions</strong>
            <p className="helper-note">Create a Group Decision Room, vote on venues, and split costs transparently.</p>
            <button className="btn-ghost btn-sm" type="button" onClick={() => setUserTab('student')}>Open Group Room</button>
          </div>
          <div className="bento-card">
            <Award size={20} color="var(--gold)" />
            <strong>Students &amp; Study Pods</strong>
            <p className="helper-note">Verified Student IDs unlock {fees.student_discount_pct}%+ off &amp; quiet 2–6 PM Study Passes.</p>
            <button className="btn-ghost btn-sm" type="button" onClick={() => setUserTab('student')}>Verify Student ID</button>
          </div>
        </div>
      </section>

      {/* 07 3D VENUE SHOWCASE (Interactive Floorplan3D Preview) */}
      <section id="sec-spatial" className="band band-ivory">
        <div className="two-col-grid">
          <div>
            <div className="eyebrow">08 · 3D Venue Showcase</div>
            <h2 style={{ fontFamily: 'var(--serif)', fontSize: '2rem', marginBottom: 10 }}>Inspect Your Table Before You Arrive</h2>
            <p className="helper-note" style={{ marginBottom: 14 }}>
              Rotate the room, test 6 lighting atmospheres from Morning Sunlight to Candlelight, and choose between Window Booth, Candlelit Private Corner, Rooftop Lounge, or Quiet Study Pod.
            </p>
            <div className="tag-list" style={{ marginBottom: 14 }}>
              <span className="tag">Selected: {bkForm.selected_seat}</span>
              <span className="tag safe">6 Lighting Presets</span>
            </div>
            <button
              className="btn-primary btn-sm"
              type="button"
              onClick={() => {
                if (places.length) openReserveModal(places[0]);
                else {
                  setSearchQuery('cafe');
                  runSearch('cafe', 'cafe');
                  document.getElementById('sec-venues')?.scrollIntoView({ behavior: 'smooth' });
                }
              }}
            >
              {places.length ? `Reserve ${places[0].name} in 3D` : 'Find a Venue to Reserve'}
            </button>
          </div>
          <div className="card-panel" style={{ padding: 14 }}>
            <Suspense fallback={<div style={{ height: 260, display: 'grid', placeItems: 'center' }}>Loading 3D Venue Showcase...</div>}>
              <Floorplan3D selectedSeat={bkForm.selected_seat} onSelectSeat={(s) => setBkForm((prev) => ({ ...prev, selected_seat: s }))} />
            </Suspense>
          </div>
        </div>
      </section>

      {/* 09 DATE & CELEBRATION STUDIO + 13 GIFTS & SURPRISES */}
      <section id="sec-studio" className="band band-champagne">
        <div className="two-col-grid">
          <div className="card-panel" style={{ padding: 16 }}>
            <div className="eyebrow">13 · Interactive 3D Gift Box</div>
            <h3 style={{ fontFamily: 'var(--serif)', fontSize: '1.45rem', marginBottom: 10 }}>Bundle Local Florists, Bakeries &amp; Keepsakes</h3>
            <Suspense fallback={<div style={{ height: 190, display: 'grid', placeItems: 'center' }}>Loading 3D Date Box...</div>}>
              <DateBox3D selectedIds={bkForm.store_addons.map((x) => x.id)} />
            </Suspense>
          </div>
          <div>
            <div className="eyebrow">09 · Date &amp; Celebration Studio</div>
            <h2 style={{ fontFamily: 'var(--serif)', fontSize: '1.9rem', marginBottom: 10 }}>Customize Your Celebration Package</h2>
            <div className="addon-grid" style={{ marginBottom: 12 }}>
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
            <div className="fee-summary-box">
              <div className="fee-line"><span>Estimated Venue (2 Guests) + Selected Bundle</span><strong>₹{baseVenueEst + studioAddonsTotal}</strong></div>
            </div>
          </div>
        </div>
      </section>

      {/* 10 HEART TOGETHER + 12 FAMILY & GOLDEN YEARS */}
      <section id="sec-together" className="band band-ivory">
        <div className="band-head">
          <div>
            <div className="eyebrow">10 &amp; 12 · HEART Together &amp; Golden Years</div>
            <h2>Built for Every Generation</h2>
          </div>
        </div>
        <div className="three-col-cards">
          <div className="card-panel panel-box">
            <Users size={20} color="var(--rose)" />
            <h3 style={{ fontFamily: 'var(--serif)', margin: '8px 0 6px' }}>Group Decision Room</h3>
            <p className="helper-note" style={{ marginBottom: 12 }}>Invite friends, vote on venues &amp; seats, and calculate equal splits.</p>
            <button className="btn-soft btn-sm" type="button" onClick={() => setUserTab('student')}>Open Group Room</button>
          </div>
          <div className="card-panel panel-box">
            <ShieldCheck size={20} color="var(--sage)" />
            <h3 style={{ fontFamily: 'var(--serif)', margin: '8px 0 6px' }}>Open Table Meetups</h3>
            <p className="helper-note" style={{ marginBottom: 12 }}>Verified 18+ public-venue gatherings with host approval &amp; safety check-ins.</p>
            <button className="btn-soft btn-sm" type="button" onClick={() => setUserTab('spark')}>Explore Open Tables</button>
          </div>
          <div className="card-panel panel-box">
            <Heart size={20} color="var(--gold)" />
            <h3 style={{ fontFamily: 'var(--serif)', margin: '8px 0 6px' }}>Family &amp; Golden Years</h3>
            <p className="helper-note" style={{ marginBottom: 12 }}>Prioritize comfortable seating, peaceful dining, and parent anniversary surprises.</p>
            <button className="btn-primary btn-sm" type="button" onClick={() => {
              setSeniorComfort(true);
              applyRelationshipWorld(RELATIONSHIP_WORLDS.find((w) => w.id === 'parents'));
            }}>Enable Golden Years Mode</button>
          </div>
        </div>
      </section>

      {/* 14 MEMORY UNIVERSE + 15 LIVE EVENTS */}
      <section id="sec-memories" className="band band-rose">
        <div className="two-col-grid">
          <div className="card-panel panel-box">
            <div className="eyebrow">14 · Memory Universe</div>
            <h2 style={{ fontFamily: 'var(--serif)', fontSize: '1.75rem', marginBottom: 8 }}>Some Moments Deserve to Stay Forever.</h2>
            <p className="helper-note" style={{ marginBottom: 12 }}>
              Preserve private Life Chapters, scheduled Time Capsules, and Future-Self Letters—never published without your consent.
            </p>
            <div className="tag-list" style={{ marginBottom: 12 }}>
              <span className="tag safe">{memories.length} Saved Memories</span>
              <span className="tag offer">Time Capsules</span>
              <span className="tag">Experience Passport</span>
            </div>
            <button className="btn-primary btn-sm" type="button" onClick={() => user ? setUserTab('mybookings') : setAuthModalOpen(true)}>
              {user ? 'Open My Memory Vault' : 'Sign In to Open Memory Vault'}
            </button>
          </div>

          <div className="card-panel panel-box">
            <div className="eyebrow">15 · Live Events</div>
            <h2 style={{ fontFamily: 'var(--serif)', fontSize: '1.75rem', marginBottom: 8 }}>Music, Poetry &amp; Workshops</h2>
            {liveEvents.length === 0 ? (
              <p className="helper-note" style={{ marginBottom: 12 }}>Discover or host community poetry nights, acoustic evenings, and book clubs in Campus &amp; Squads.</p>
            ) : liveEvents.slice(0, 2).map((ev) => (
              <div key={ev.id} className="wingman-note" style={{ marginBottom: 8 }}>
                <strong>{ev.title}</strong> at {ev.venue_name} · {ev.event_date} ({ev.attendees.length} going)
              </div>
            ))}
            <button className="btn-soft btn-sm" type="button" onClick={() => setUserTab('student')}>Explore Live Events</button>
          </div>
        </div>
      </section>

      {/* 16 RUH COMPANION INTRODUCTION */}
      <section className="band band-ivory">
        <div className="card-panel panel-box" style={{ textAlign: 'center', maxWidth: 880, margin: '0 auto' }}>
          <div className="eyebrow">16 · Warm Conversational Companion</div>
          <h2 style={{ fontFamily: 'var(--serif)', fontSize: '2.1rem', marginBottom: 8 }}>Sometimes, You Just Need Someone Who Understands.</h2>
          <p className="helper-note" style={{ maxWidth: 620, margin: '0 auto 16px' }}>
            Talk, reflect, plan celebrations, or sit in Quiet Mode with RUH—an emotionally considerate companion in English and natural Hinglish.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginBottom: 16 }}>
            {RUH_PROMPTS.map((p) => (
              <button
                key={p}
                type="button"
                className="chip"
                onClick={() => {
                  setAiInput(p);
                  setUserTab('ai');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                {p}
              </button>
            ))}
          </div>
          <button className="btn-primary" type="button" onClick={() => { setUserTab('ai'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
            <MessageCircleHeart size={16} /> Talk to RUH
          </button>
        </div>
      </section>

      {/* 17 FEATURED LOCAL PARTNERS & HEART COINS */}
      <section className="band band-champagne">
        <div className="two-col-grid">
          <div className="card-panel panel-box">
            <div className="eyebrow">17 · Local Hospitality &amp; Store Network</div>
            <h3 style={{ fontFamily: 'var(--serif)', fontSize: '1.55rem', marginBottom: 8 }}>Partner With HEART</h3>
            <p className="helper-note" style={{ marginBottom: 12 }}>
              Cafes, boutique hotels, florists, and bakeries claim real venues, manage Digital Menus, fill off-peak 2–6 PM seats, and pay just {fees.cafe_commission_pct}% commission.
            </p>
            <button className="btn-primary btn-sm" type="button" onClick={() => setPortal('cafe')}>Open Venue Desk</button>
          </div>
          <div className="card-panel panel-box">
            <div className="eyebrow">Rewards &amp; Gift Cards</div>
            <h3 style={{ fontFamily: 'var(--serif)', fontSize: '1.55rem', marginBottom: 8 }}>Heart Coins &amp; Moments Plus</h3>
            <p className="helper-note" style={{ marginBottom: 12 }}>
              Every ₹{fees.user_convenience_fee} booking convenience fee returns 100% as Heart Coins in your auditable wallet ledger, alongside shareable Gift Cards.
            </p>
            <button className="btn-soft btn-sm" type="button" onClick={() => user ? setUserTab('mybookings') : setAuthModalOpen(true)}>View Wallet &amp; Gift Cards</button>
          </div>
        </div>
      </section>

      {/* 18 FINAL EMOTIONAL CTA */}
      <section className="band band-rose" style={{ textAlign: 'center', borderRadius: 24, marginBottom: 26 }}>
        <div className="eyebrow">18 · Begin Your Story</div>
        <h2 style={{ fontFamily: 'var(--serif)', fontSize: 'clamp(1.9rem, 3.5vw, 2.8rem)', marginBottom: 8 }}>
          Your Next Beautiful Memory Starts Here.
        </h2>
        <p className="helper-note" style={{ marginBottom: 18 }}>Find the place. Bring your people. Make the moment.</p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          <button className="btn-primary" type="button" onClick={() => document.getElementById('sec-moment-creator')?.scrollIntoView({ behavior: 'smooth' })}>
            Create Your Moment
          </button>
          <button className="btn-soft" type="button" onClick={() => document.getElementById('sec-venues')?.scrollIntoView({ behavior: 'smooth' })}>
            Explore HEART
          </button>
        </div>
      </section>

      {/* MULTI-COLUMN FOOTER */}
      <footer className="heart-footer">
        <div>
          <strong className="brand-name" style={{ fontSize: '1.25rem' }}>HEART</strong>
          <p className="helper-note" style={{ marginTop: 6 }}>From your first coffee together to your golden anniversary.</p>
        </div>
        <div>
          <strong>Discover</strong>
          <button type="button" onClick={() => document.getElementById('sec-discover')?.scrollIntoView({ behavior: 'smooth' })}>Experiences</button>
          <button type="button" onClick={() => document.getElementById('sec-venues')?.scrollIntoView({ behavior: 'smooth' })}>Real Venues</button>
          <button type="button" onClick={() => setUserTab('student')}>Live Events</button>
        </div>
        <div>
          <strong>Community</strong>
          <button type="button" onClick={() => setUserTab('circles')}>Couples &amp; Families</button>
          <button type="button" onClick={() => setUserTab('student')}>Students &amp; Squads</button>
          <button type="button" onClick={() => setUserTab('spark')}>Open Table</button>
        </div>
        <div>
          <strong>Partners &amp; Support</strong>
          <button type="button" onClick={() => setPortal('cafe')}>Venue Desk</button>
          <button type="button" onClick={() => setUserTab('mybookings')}>Safety &amp; Privacy</button>
          <button type="button" onClick={() => setUserTab('ai')}>Talk to RUH</button>
        </div>
      </footer>

      {/* Sticky Mobile Create Your Moment CTA */}
      <button
        type="button"
        className="sticky-moment-fab btn-primary"
        onClick={() => document.getElementById('sec-moment-creator')?.scrollIntoView({ behavior: 'smooth' })}
      >
        <Sparkles size={15} /> Create Moment
      </button>
    </div>
  );
}
