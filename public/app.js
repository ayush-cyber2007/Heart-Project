(function () {
  const TOKEN_KEY = 'heart_auth_token';
  const LANG_KEY = 'heart_site_lang';
  const COMFORT_KEY = 'heart_comfort_mode';

  let authToken = localStorage.getItem(TOKEN_KEY) || '';
  let siteLang = localStorage.getItem(LANG_KEY) || 'en';
  let comfortMode = localStorage.getItem(COMFORT_KEY) === '1';
  let currentUser = null;
  let platformFees = { user_convenience_fee: 29, cafe_commission_pct: 6, student_discount_pct: 15 };
  let networkInfo = { local_url: 'http://127.0.0.1:8000', lan_urls: [] };
  let capabilities = { google_places: false, gemini_ai: false };
  let searchResults = [];
  let showingFavoritesOnly = false;
  let aiMood = 'breakup';
  let aiLang = siteLang === 'hinglish' ? 'hinglish' : 'en';

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(msg) {
    const c = $('#toast-container');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    c.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 3400);
  }

  async function api(url, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
    if (options.body && typeof options.body !== 'string') {
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(options.body);
    }
    const resp = await fetch(url, { ...options, headers });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const err = new Error(data.error || `Request failed (${resp.status})`);
      err.status = resp.status;
      throw err;
    }
    return data;
  }

  function readFileAsCompressedDataUrl(file, maxWidth = 900) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read selected file.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Invalid image file.'));
        img.onload = () => {
          const scale = Math.min(1, maxWidth / (img.width || maxWidth));
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.8));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function closeModals() {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    $$('.modal-backdrop').forEach((m) => {
      m.classList.remove('open');
      m.setAttribute('aria-hidden', 'true');
    });
  }

  function openModal(id) {
    const el = $(`#${id}`);
    el.classList.add('open');
    el.setAttribute('aria-hidden', 'false');
  }

  // ==================== COMFORT MODE & I18N ====================
  function applyComfortMode(enabled) {
    comfortMode = Boolean(enabled);
    localStorage.setItem(COMFORT_KEY, comfortMode ? '1' : '0');
    document.body.classList.toggle('comfort-mode', comfortMode);
    const btn = $('#comfort-mode-btn');
    if (btn) {
      btn.setAttribute('aria-pressed', comfortMode ? 'true' : 'false');
      btn.classList.toggle('btn-soft', comfortMode);
      btn.classList.toggle('btn-ghost', !comfortMode);
    }
  }

  function applyLanguage(lang) {
    siteLang = lang === 'hinglish' ? 'hinglish' : 'en';
    localStorage.setItem(LANG_KEY, siteLang);
    const dict = (window.HEART_I18N && window.HEART_I18N[siteLang]) || window.HEART_I18N.en;

    $$('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (dict[key]) el.textContent = dict[key];
    });
    $$('[data-i18n-placeholder]').forEach((el) => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (dict[key]) el.setAttribute('placeholder', dict[key]);
    });
    $$('.lang-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.siteLang === siteLang);
    });
    renderAuthHeader();
  }

  function initHeaderTools() {
    applyComfortMode(comfortMode);
    $('#comfort-mode-btn').addEventListener('click', () => {
      applyComfortMode(!comfortMode);
      showToast(comfortMode ? 'Easy Large-Text View enabled.' : 'Standard View restored.');
    });

    $$('.lang-btn').forEach((btn) => {
      btn.addEventListener('click', () => applyLanguage(btn.dataset.siteLang));
    });
    applyLanguage(siteLang);

    $('#close-share-modal').addEventListener('click', closeModals);
    $('#open-share-btn').addEventListener('click', openShareModal);
  }

  async function openShareModal() {
    const q = $('#live-search-input').value.trim();
    const suffix = q ? `/?city=${encodeURIComponent(q)}` : '/';

    // Re-query /api/health so newly connected Mobile Hotspot / Wi-Fi IP appears immediately
    try {
      const h = await api('/api/health');
      networkInfo = { local_url: h.local_url || networkInfo.local_url, lan_urls: h.lan_urls || [] };
    } catch {}

    const localFull = `${networkInfo.local_url}${suffix}`;
    const lanList = (networkInfo.lan_urls || []).map((u) => `${u}${suffix}`);

    $('#share-modal-body').innerHTML = `
      <div class="fee-summary-box" style="border-color:var(--border-warm); background:rgba(216,167,106,0.08);">
        <strong>1. Free Mobile Hotspot / Same Wi-Fi Link (Use Together Anytime)</strong>
        <p class="helper-note">
          Turn on your phone's <strong>Mobile Hotspot</strong>, connect your PC and your partner's phone/laptop to that same hotspot, then open this link on both devices (100% Free, no third-party fees).
        </p>
        ${lanList.length ? lanList.map((url) => `
          <div style="display:flex; gap:8px; margin-top:6px;">
            <input type="text" readonly value="${esc(url)}" />
            <button class="btn-primary btn-sm copy-link-btn" data-copy="${esc(url)}" type="button">Copy Link</button>
          </div>
        `).join('') : `<p class="helper-note" style="margin-top:6px;">No Wi-Fi / Hotspot IP detected yet. Connect PC to your Mobile Hotspot and reopen Share.</p>`}
      </div>

      <div>
        <span class="field-label">2. Localhost Link (This Computer Only)</span>
        <div style="display:flex; gap:8px;">
          <input id="share-local-inp" type="text" readonly value="${esc(localFull)}" />
          <button class="btn-soft btn-sm copy-link-btn" data-copy="${esc(localFull)}" type="button">Copy</button>
        </div>
      </div>

      <div class="fee-summary-box">
        <strong>3. Free 24/7 Cloud Hosting (GitHub + Render Free Tier)</strong>
        <p class="helper-note">
          When you push this Git repository to GitHub and connect it to <strong>Render.com</strong> (free web service using the included <code>render.yaml</code>), both of you get a permanent free HTTPS URL from anywhere.
        </p>
      </div>
    `;

    $$('.copy-link-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(btn.dataset.copy);
          showToast('Hotspot/Wi-Fi link copied! Open it on your connected device.');
        } catch {
          showToast('Select and copy the link from the box.');
        }
      });
    });

    openModal('share-modal');
  }

  // ==================== AUTH ====================
  function openAuthModal(mode = 'login') {
    const isLogin = mode === 'login';
    $('#tab-login-btn').classList.toggle('active', isLogin);
    $('#tab-register-btn').classList.toggle('active', !isLogin);
    $('#login-form').style.display = isLogin ? 'grid' : 'none';
    $('#register-form').style.display = isLogin ? 'none' : 'grid';
    openModal('auth-modal');
  }

  function renderAuthHeader() {
    const area = $('#auth-header-area');
    const dict = (window.HEART_I18N && window.HEART_I18N[siteLang]) || window.HEART_I18N.en;
    if (!currentUser) {
      area.innerHTML = `<button class="btn-primary btn-sm" id="open-auth-btn" type="button">${esc(dict.signInBtn)}</button>`;
      $('#open-auth-btn').addEventListener('click', () => openAuthModal('login'));
      return;
    }
    const badge = currentUser.student_verified
      ? 'Verified Student'
      : currentUser.segment === 'student'
        ? `Student (${currentUser.student_verification_status})`
        : currentUser.role.replace('_', ' ');
    area.innerHTML = `
      <div class="user-pill">
        <span class="avatar-mini">${esc(currentUser.name[0]?.toUpperCase() || 'H')}</span>
        <div class="user-pill-text">
          <strong>${esc(currentUser.name)}</strong>
          <small>${esc(badge)} · ${currentUser.heart_coins} Coins</small>
        </div>
      </div>
      <button class="btn-ghost btn-sm" id="logout-btn" type="button">${esc(dict.signOutBtn)}</button>
    `;
    $('#logout-btn').addEventListener('click', async () => {
      try { await api('/api/auth/logout', { method: 'POST' }); } catch {}
      authToken = '';
      currentUser = null;
      localStorage.removeItem(TOKEN_KEY);
      renderAuthHeader();
      refreshAuthedViews();
      showToast('Signed out.');
    });
  }

  function initAuth() {
    $('#close-auth-modal').addEventListener('click', closeModals);
    $('#tab-login-btn').addEventListener('click', () => openAuthModal('login'));
    $('#tab-register-btn').addEventListener('click', () => openAuthModal('register'));

    $('#reg-segment').addEventListener('change', (e) => {
      $('#reg-student-box').style.display = e.target.value === 'student' ? 'block' : 'none';
    });

    $('#login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const res = await api('/api/auth/login', {
          method: 'POST',
          body: { email: $('#login-email').value, password: $('#login-password').value },
        });
        authToken = res.token;
        localStorage.setItem(TOKEN_KEY, authToken);
        currentUser = res.user;
        closeModals();
        await syncSession();
        await refreshAuthedViews();
        if (currentUser.last_search_city && !$('#live-search-input').value.trim()) {
          $('#live-search-input').value = currentUser.last_search_city;
          await runLiveSearch({ q: currentUser.last_search_city, category: $('#live-search-category').value });
        } else {
          renderVenueCards();
        }
        showToast(`Welcome back, ${currentUser.name}. Your saved data is restored.`);
      } catch (err) {
        showToast(err.message);
      }
    });

    $('#register-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const seg = $('#reg-segment').value;
        let stuImg = '';
        const fileInp = $('#reg-stu-photo');
        if (seg === 'student' && fileInp.files && fileInp.files[0]) {
          stuImg = await readFileAsCompressedDataUrl(fileInp.files[0]);
        }
        const res = await api('/api/auth/register', {
          method: 'POST',
          body: {
            name: $('#reg-name').value,
            phone: $('#reg-phone').value,
            role: $('#reg-role').value,
            segment: seg,
            city: $('#reg-city').value,
            age: Number($('#reg-age').value) || 21,
            institution: $('#reg-institution').value,
            student_id_number: $('#reg-stu-id').value,
            student_id_image: stuImg,
            email: $('#reg-email').value,
            password: $('#reg-password').value,
          },
        });
        authToken = res.token;
        localStorage.setItem(TOKEN_KEY, authToken);
        currentUser = res.user;
        closeModals();
        await syncSession();
        await refreshAuthedViews();
        renderVenueCards();
        showToast(`Account created & saved, ${currentUser.name}!`);
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  async function syncSession() {
    try {
      const data = await api('/api/auth/me');
      currentUser = data.user;
      platformFees = data.fees || platformFees;
      networkInfo = data.network || networkInfo;
      capabilities = data.capabilities || capabilities;
      $('#hero-user-fee').textContent = `₹${platformFees.user_convenience_fee}`;
      $('#hero-student-pct').textContent = `${platformFees.student_discount_pct}% Off`;
      $('#student-plan-pct-big').textContent = `${platformFees.student_discount_pct}% OFF`;
      $('#fav-count-pill').textContent = currentUser ? (currentUser.favorites || []).length : 0;
      $('#places-provider-badge').textContent = capabilities.google_places
        ? 'Live Google Places Discovery · Students, Adults, Seniors, Singles & Couples'
        : 'Live Multi-Platform Discovery · Students, Adults, Seniors, Singles & Couples';
    } catch {
      currentUser = null;
    }
    renderAuthHeader();
    updateStudentPlanBadgeUI();
  }

  // ==================== NAVIGATION & GUIDED CARDS ====================
  function initNavigation() {
    $$('.portal-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.portal;
        $$('.portal-btn').forEach((b) => b.classList.toggle('active', b === btn));
        $$('.portal-view').forEach((v) => v.classList.toggle('active', v.id === `portal-${target}`));
        if (target === 'cafe') renderCafePartnerPortal();
        if (target === 'admin') renderAdminPortal();
      });
    });

    $$('.subtab').forEach((btn) => {
      btn.addEventListener('click', () => switchUserTab(btn.dataset.usertab));
    });

    $$('.guided-card').forEach((card) => {
      card.addEventListener('click', () => switchUserTab(card.dataset.guideTab));
    });

    $$('.dock-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        $$('.portal-btn').forEach((b) => b.classList.toggle('active', b.dataset.portal === 'user'));
        $$('.portal-view').forEach((v) => v.classList.toggle('active', v.id === 'portal-user'));
        switchUserTab(btn.dataset.mobileTab);
      });
    });

    $('#close-booking-modal').addEventListener('click', closeModals);
    $('#close-feedback-modal').addEventListener('click', closeModals);
    $$('.modal-backdrop').forEach((bg) => {
      bg.addEventListener('click', (e) => {
        if (e.target === bg) closeModals();
      });
    });
  }

  function switchUserTab(tabName) {
    $$('.subtab').forEach((b) => {
      const active = b.dataset.usertab === tabName;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    $$('.dock-btn').forEach((b) => b.classList.toggle('active', b.dataset.mobileTab === tabName));
    $$('.user-subview').forEach((v) => v.classList.toggle('active', v.id === `usertab-${tabName}`));
    if (tabName === 'spark') loadSparkProfiles();
    if (tabName === 'ai') loadAIHistory();
    if (tabName === 'mybookings') loadMyBookings();
    if (tabName === 'student') updateStudentPlanBadgeUI();
  }

  // ==================== LIVE SEARCH & FAVORITES ====================
  function initLiveSearch() {
    $('#live-search-form').addEventListener('submit', (e) => {
      e.preventDefault();
      showingFavoritesOnly = false;
      $('#view-all-results-btn').classList.add('active');
      $('#view-favorites-btn').classList.remove('active');
      const q = $('#live-search-input').value.trim();
      if (!q) {
        showToast('Enter any city, area, hotel, or cafe—or tap Near Me.');
        $('#live-search-input').focus();
        return;
      }
      runLiveSearch({ q, category: $('#live-search-category').value });
    });

    $('#view-all-results-btn').addEventListener('click', () => {
      showingFavoritesOnly = false;
      $('#view-all-results-btn').classList.add('active');
      $('#view-favorites-btn').classList.remove('active');
      if (searchResults.length) renderVenueCards();
      else renderInitialSearchPrompt();
    });

    $('#view-favorites-btn').addEventListener('click', async () => {
      if (!currentUser) {
        showToast('Sign in to view your saved favorite venues.');
        openAuthModal('login');
        return;
      }
      showingFavoritesOnly = true;
      $('#view-all-results-btn').classList.remove('active');
      $('#view-favorites-btn').classList.add('active');
      try {
        const res = await api('/api/user/favorites');
        searchResults = res.venues || [];
        $('#search-status-bar').innerHTML = `<span>Showing <strong>${searchResults.length}</strong> saved favorite venues from your account.</span>`;
        renderVenueCards();
      } catch (err) {
        showToast(err.message);
      }
    });

    $('#near-me-btn').addEventListener('click', () => {
      if (!navigator.geolocation) {
        showToast('Geolocation is not supported in this browser. Please type your city.');
        return;
      }
      showingFavoritesOnly = false;
      $('#search-status-bar').textContent = 'Requesting your location to discover nearby cafes and hotels...';
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          runLiveSearch({
            q: '',
            category: $('#live-search-category').value,
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          });
        },
        () => {
          $('#search-status-bar').textContent = 'Location access was declined. Type any city or neighborhood above to search.';
          showToast('Location access declined—search any city manually.');
        },
        { timeout: 8000 }
      );
    });
  }

  async function runLiveSearch({ q = '', category = 'all', lat = null, lng = null }) {
    $('#search-status-bar').innerHTML = `<span>Searching real venues${q ? ` in <strong>${esc(q)}</strong>` : ' near you'}...</span>`;
    $('#live-search-btn').disabled = true;
    try {
      const params = new URLSearchParams({ category });
      if (q) params.set('q', q);
      if (lat !== null && lng !== null) {
        params.set('lat', String(lat));
        params.set('lng', String(lng));
      }
      const res = await api(`/api/places/search?${params.toString()}`);
      searchResults = res.places || [];
      $('#hero-venue-count').textContent = searchResults.length;
      const sourceLabel = res.provider || 'Live Discovery';
      $('#search-status-bar').innerHTML = `
        <span>Showing <strong>${searchResults.length}</strong> real venues via <span class="tag live">${esc(sourceLabel)}</span></span>
        ${res.warning ? `<span style="color:var(--gold); font-size:0.78rem;">${esc(res.warning)}</span>` : ''}
      `;
      renderLandmarks(res.landmarks || []);
      renderVenueCards();
    } catch (err) {
      $('#search-status-bar').innerHTML = `<span style="color:var(--danger);">${esc(err.message)}</span>`;
    } finally {
      $('#live-search-btn').disabled = false;
    }
  }

  function renderLandmarks(landmarks) {
    let strip = $('#landmarks-strip');
    if (!strip) {
      strip = document.createElement('div');
      strip.id = 'landmarks-strip';
      strip.className = 'landmarks-strip';
      $('#cafe-grid').parentNode.insertBefore(strip, $('#cafe-grid'));
    }
    if (!landmarks || !landmarks.length) {
      strip.style.display = 'none';
      strip.innerHTML = '';
      return;
    }
    strip.style.display = 'flex';
    strip.innerHTML = `<span>Nearby Landmarks (Wikimedia):</span> ` + landmarks.map((l) =>
      `<a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.title)}</a>`
    ).join('');
  }

  function renderInitialSearchPrompt() {
    $('#hero-venue-count').textContent = '0';
    $('#search-status-bar').textContent = 'Ready to search any city, neighborhood, cafe, or boutique hotel worldwide.';
    $('#cafe-grid').innerHTML = `
      <div class="card-panel" style="padding:28px; grid-column:1/-1;">
        <div class="eyebrow">Live Real-World Discovery</div>
        <h2 style="font-family:var(--serif); font-size:1.75rem; margin-bottom:8px;">Find real cafes, lounges &amp; hotels anywhere</h2>
        <p style="color:var(--text-muted); max-width:660px; margin-bottom:16px;">
          Type any city or neighborhood above, or tap <strong>Near Me</strong> to pull live hospitality venues with real addresses, map links, opening hours, verified Student Plan savings, and 5-pillar community reviews.
        </p>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          <button class="btn-primary" id="prompt-near-me" type="button">Use Near Me</button>
          <button class="btn-soft" id="prompt-focus-search" type="button">Search a City</button>
        </div>
      </div>
    `;
    $('#prompt-near-me').addEventListener('click', () => $('#near-me-btn').click());
    $('#prompt-focus-search').addEventListener('click', () => $('#live-search-input').focus());
  }

  function renderVenueCards() {
    const grid = $('#cafe-grid');
    if (!searchResults.length) {
      grid.innerHTML = `<div class="card-panel" style="padding:26px; grid-column:1/-1;">${showingFavoritesOnly ? 'You have not saved any favorite venues yet. Tap Save on any cafe or hotel card.' : 'No matching real venues found. Try a broader city name or switch category to All.'}</div>`;
      return;
    }

    const canClaim = currentUser && (currentUser.role === 'cafe_partner' || currentUser.role === 'admin');
    const isVerifiedStu = currentUser && currentUser.student_verified;
    const favSet = new Set((currentUser && currentUser.favorites) || []);

    grid.innerHTML = searchResults.map((v) => {
      const ratingBadge = v.external_rating
        ? `★ ${v.external_rating} (${v.external_rating_count})`
        : v.heart_avg_rating
          ? `♥ ${v.heart_avg_rating} (${v.heart_reviews_count})`
          : 'Live Venue';
      const canUserClaim = canClaim && (!v.owner_user_id || currentUser.role === 'admin');
      const isFav = favSet.has(v.place_id);

      return `
        <article class="cafe-card">
          <div class="cafe-hero">
            <div>
              <div class="cafe-title">${esc(v.name)}</div>
              <div class="cafe-area">${esc(v.address || v.city || 'Location via Map')}</div>
            </div>
            <div class="rating-pill">${esc(ratingBadge)}</div>
          </div>

          <div class="cafe-body">
            <div class="tag-list">
              <span class="tag live">${esc(v.category)}</span>
              ${isVerifiedStu ? `<span class="tag offer">Verified Student ${platformFees.student_discount_pct}% Off</span>` : ''}
              ${v.owner_name ? `<span class="tag safe">Partner: ${esc(v.owner_name)}</span>` : ''}
              ${v.offer_text ? `<span class="tag offer">${esc(v.offer_text)}</span>` : ''}
              ${v.student_perk ? `<span class="tag offer">${esc(v.student_perk)}</span>` : ''}
              ${v.vip_available ? '<span class="tag">Private VIP Suite</span>' : ''}
            </div>

            ${v.pillars ? `
              <div class="pillar-mini-row" aria-label="5 Pillar Community Ratings">
                <div><span>OMG</span><strong>${v.pillars.omg}</strong></div>
                <div><span>Food</span><strong>${v.pillars.food}</strong></div>
                <div><span>Scent</span><strong>${v.pillars.smell}</strong></div>
                <div><span>Ambience</span><strong>${v.pillars.ambi}</strong></div>
                <div><span>Safety</span><strong>${v.pillars.safe}</strong></div>
              </div>
            ` : `<div style="font-size:0.78rem; color:var(--text-muted);">No HEART community reviews yet—reserve and share the first 5-pillar rating.</div>`}

            <div style="font-size:0.79rem; color:var(--text-muted);">
              ${v.opening_hours ? `Hours: ${esc(v.opening_hours)}<br />` : ''}
              ${v.phone ? `Phone: ${esc(v.phone)}<br />` : ''}
              ${v.special_event ? `<span style="color:var(--gold);">Event: ${esc(v.special_event)}</span>` : ''}
            </div>

            <div class="venue-links">
              ${v.platform_links?.google_maps ? `<a href="${esc(v.platform_links.google_maps)}" target="_blank" rel="noopener noreferrer">Google Maps</a>` : ''}
              ${v.platform_links?.openstreetmap ? `<a href="${esc(v.platform_links.openstreetmap)}" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>` : ''}
              ${v.platform_links?.zomato ? `<a href="${esc(v.platform_links.zomato)}" target="_blank" rel="noopener noreferrer">Zomato</a>` : ''}
              ${v.platform_links?.tripadvisor ? `<a href="${esc(v.platform_links.tripadvisor)}" target="_blank" rel="noopener noreferrer">TripAdvisor</a>` : ''}
              ${v.platform_links?.booking_com ? `<a href="${esc(v.platform_links.booking_com)}" target="_blank" rel="noopener noreferrer">Booking.com</a>` : ''}
              ${v.platform_links?.uber ? `<a href="${esc(v.platform_links.uber)}" target="_blank" rel="noopener noreferrer">Ride (Uber)</a>` : ''}
            </div>
          </div>

          <div class="cafe-footer">
            <div class="price-block">
              <strong>Est. ₹${v.price_per_person} / guest</strong>
              <small>+ ₹${platformFees.user_convenience_fee} fee (100% Coin Back)</small>
            </div>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              <button class="${isFav ? 'btn-mint' : 'btn-ghost'} btn-sm btn-fav-venue" data-place-id="${esc(v.place_id)}" type="button">${isFav ? 'Saved ♥' : 'Save'}</button>
              ${canUserClaim ? `<button class="btn-soft btn-sm btn-claim-venue" data-place-id="${esc(v.place_id)}" type="button">Claim</button>` : ''}
              <button class="btn-primary btn-sm btn-book-venue" data-place-id="${esc(v.place_id)}" type="button">Reserve</button>
            </div>
          </div>
        </article>
      `;
    }).join('');

    $$('.btn-book-venue').forEach((btn) => btn.addEventListener('click', () => openBookingModal(btn.dataset.placeId)));
    $$('.btn-claim-venue').forEach((btn) => btn.addEventListener('click', () => claimVenue(btn.dataset.placeId)));
    $$('.btn-fav-venue').forEach((btn) => btn.addEventListener('click', () => toggleFavorite(btn.dataset.placeId)));
  }

  async function toggleFavorite(placeId) {
    if (!currentUser) {
      showToast('Sign in to save favorite venues to your profile.');
      openAuthModal('login');
      return;
    }
    try {
      const res = await api('/api/user/favorites', { method: 'POST', body: { place_id: placeId } });
      currentUser.favorites = res.favorites || [];
      $('#fav-count-pill').textContent = currentUser.favorites.length;
      renderVenueCards();
      showToast(res.saved ? 'Saved to your favorites!' : 'Removed from favorites.');
    } catch (err) {
      showToast(err.message);
    }
  }

  async function claimVenue(placeId) {
    try {
      await api('/api/venues/claim', { method: 'POST', body: { place_id: placeId } });
      showToast('Venue claimed! Manage it inside Venue Desk.');
      renderVenueCards();
      renderCafePartnerPortal();
    } catch (err) {
      showToast(err.message);
    }
  }

  function openBookingModal(placeId, preset = {}) {
    if (!currentUser) {
      showToast('Sign in or create an account to reserve a table.');
      openAuthModal('login');
      return;
    }
    const v = searchResults.find((x) => x.place_id === placeId) || preset.venue;
    if (!v) return;

    const spaces = v.spaces && v.spaces.length ? v.spaces : ['Lounge', 'Private Table', 'Rooftop'];
    const defaultSeg = preset.guestSegment || currentUser.segment || 'general';
    const defaultSpace = currentUser.preferred_space || spaces[0];
    const defaultGuests = preset.guests || currentUser.preferred_guests || 2;
    const defaultNote = preset.wingmanNote || currentUser.preferred_wingman_note || '';

    $('#booking-modal-content').innerHTML = `
      <div class="eyebrow">HEART Reservation · ${esc(v.category)}</div>
      <h2>${esc(v.name)}</h2>
      <p style="font-size:0.82rem; color:var(--text-muted);">${esc(v.address)}</p>

      <form id="confirm-booking-form" class="form-grid">
        <div class="form-row-2">
          <div>
            <label for="bk-occasion">Occasion</label>
            <select id="bk-occasion">
              ${['Private Moment', 'Birthday', 'Anniversary', 'Family Dinner', 'Single Meet', 'Friends & Celebration', 'Study & Coffee']
                .map((o) => `<option value="${o}" ${o === preset.occasion ? 'selected' : ''}>${o}</option>`).join('')}
            </select>
          </div>
          <div>
            <label for="bk-segment">Guest Plan</label>
            <select id="bk-segment">
              <option value="student" ${defaultSeg === 'student' ? 'selected' : ''}>Student Plan (${currentUser.student_verified ? `Verified: ${platformFees.student_discount_pct}% Off` : 'ID Verification Required'})</option>
              <option value="single" ${defaultSeg === 'single' ? 'selected' : ''}>Single</option>
              <option value="couple" ${defaultSeg === 'couple' ? 'selected' : ''}>Couple</option>
              <option value="general" ${defaultSeg === 'general' ? 'selected' : ''}>Adult / Family / Group</option>
            </select>
          </div>
        </div>

        <div class="form-row-2">
          <div>
            <label for="bk-space">Space Preference</label>
            <select id="bk-space">
              ${spaces.map((s) => `<option value="${esc(s)}" ${s === defaultSpace ? 'selected' : ''}>${esc(s)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label for="bk-guests">Guests</label>
            <input id="bk-guests" type="number" min="1" max="30" value="${defaultGuests}" required />
          </div>
        </div>

        <div>
          <label for="bk-datetime">Date &amp; Time</label>
          <input id="bk-datetime" type="text" value="2026-12-12 19:30" required />
        </div>

        <div>
          <label for="bk-wingman">Silent Wingman Note (Private hospitality cue)</label>
          <input id="bk-wingman" type="text" value="${esc(defaultNote)}" placeholder="Quiet corner, surprise cake at 8 PM, wheel-chair easy seating..." />
        </div>

        <div>
          <label for="bk-friends">Group Names / Bill Split Helper (Optional)</label>
          <input id="bk-friends" type="text" placeholder="Alex, Sam, Maya" />
        </div>

        <div class="fee-summary-box" id="bk-fee-summary"></div>
        <button class="btn-primary" type="submit">Confirm Reservation</button>
      </form>
    `;

    function updateSummary() {
      const guests = Math.max(1, Number($('#bk-guests').value) || 1);
      const seg = $('#bk-segment').value;
      const gross = guests * (v.price_per_person || 450);
      const stuDisc = (seg === 'student' && currentUser.student_verified)
        ? Math.round((gross * platformFees.student_discount_pct) / 100)
        : 0;
      const netBill = Math.max(100, gross - stuDisc);
      const uFee = platformFees.user_convenience_fee;
      const cFee = Math.round((netBill * platformFees.cafe_commission_pct) / 100);
      const perGuest = Math.round((netBill + uFee) / guests);

      $('#bk-fee-summary').innerHTML = `
        <div class="fee-line"><span>Estimated Bill (${guests} × ₹${v.price_per_person})</span><strong>₹${gross}</strong></div>
        ${stuDisc > 0
          ? `<div class="fee-line" style="color:var(--sage);"><span>Verified Student Discount (${platformFees.student_discount_pct}% Off)</span><strong>−₹${stuDisc}</strong></div>`
          : (seg === 'student' ? `<div class="fee-line" style="color:var(--gold); font-size:0.76rem;"><span>Verify your Student ID Card in Student Plan tab to unlock ${platformFees.student_discount_pct}% off.</span></div>` : '')}
        <div class="fee-line"><span>Net Estimated Venue Total (~₹${perGuest}/guest)</span><strong>₹${netBill}</strong></div>
        <div class="fee-line"><span>HEART Convenience Fee</span><strong>₹${uFee}</strong></div>
        <div class="fee-line" style="color:var(--gold);"><span>Reward on Reservation</span><strong>+${uFee} Heart Coins</strong></div>
        <div class="fee-line" style="color:var(--text-muted); font-size:0.74rem;"><span>Partner Lead Fee (${platformFees.cafe_commission_pct}%)</span><span>₹${cFee}</span></div>
      `;
    }
    updateSummary();
    $('#bk-guests').addEventListener('input', updateSummary);
    $('#bk-segment').addEventListener('change', updateSummary);

    $('#confirm-booking-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const res = await api('/api/bookings', {
          method: 'POST',
          body: {
            place_id: v.place_id,
            occasion: $('#bk-occasion').value,
            guest_segment: $('#bk-segment').value,
            space_type: $('#bk-space').value,
            guests: Number($('#bk-guests').value),
            booking_datetime: $('#bk-datetime').value,
            wingman_note: $('#bk-wingman').value,
            friends_list: $('#bk-friends').value,
            spark_partner_id: preset.sparkPartnerId || null,
          },
        });
        closeModals();
        await syncSession();
        await loadMyBookings();
        switchUserTab('mybookings');
        showToast(`Reservation ${res.booking_id} confirmed! Guardian Pin: ${res.guardian_pin}`);
      } catch (err) {
        showToast(err.message);
      }
    });

    openModal('booking-modal');
  }

  // ==================== VERIFIED STUDENT PLAN ====================
  function updateStudentPlanBadgeUI() {
    const badge = $('#student-verify-badge');
    const lbl = $('#student-status-label');
    if (!badge || !lbl) return;
    if (!currentUser) {
      badge.textContent = 'Sign In Required';
      badge.className = 'status-badge status-pending';
      lbl.textContent = 'Sign in to verify your Student ID';
      return;
    }
    const st = currentUser.student_verification_status || 'unverified';
    $('#stu-institution').value = currentUser.institution || '';
    $('#stu-id-number').value = currentUser.student_id_number || '';
    $('#stu-city').value = currentUser.city || '';

    if (st === 'verified') {
      badge.textContent = 'Verified ✓';
      badge.className = 'status-badge status-approved';
      lbl.textContent = `Verified · ${currentUser.institution} (${currentUser.student_id_number})`;
    } else if (st === 'pending') {
      badge.textContent = 'Pending Admin Check';
      badge.className = 'status-badge status-pending';
      lbl.textContent = `ID ${currentUser.student_id_number} submitted for review`;
    } else if (st === 'rejected') {
      badge.textContent = 'Rejected — Re-upload';
      badge.className = 'status-badge status-declined';
      lbl.textContent = 'Please upload a clearer Student ID card';
    } else {
      badge.textContent = 'Unverified';
      badge.className = 'status-badge status-pending';
      lbl.textContent = 'ID Card & Number Required';
    }
  }

  function initStudentPlan() {
    const fileInput = $('#stu-id-photo');
    fileInput.addEventListener('change', async () => {
      if (fileInput.files && fileInput.files[0]) {
        try {
          const url = await readFileAsCompressedDataUrl(fileInput.files[0]);
          $('#stu-photo-preview').src = url;
          $('#stu-photo-preview-wrap').style.display = 'block';
        } catch (err) {
          showToast(err.message);
        }
      }
    });

    $('#student-plan-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!currentUser) {
        showToast('Sign in or create an account to submit your Student ID.');
        openAuthModal('register');
        return;
      }
      if (!fileInput.files || !fileInput.files[0]) {
        showToast('Please upload a photo of your Student ID card.');
        return;
      }
      try {
        const imgData = await readFileAsCompressedDataUrl(fileInput.files[0]);
        const res = await api('/api/student/verify', {
          method: 'POST',
          body: {
            institution: $('#stu-institution').value.trim(),
            student_id_number: $('#stu-id-number').value.trim(),
            city: $('#stu-city').value.trim(),
            student_id_image: imgData,
          },
        });
        currentUser = res.user;
        renderAuthHeader();
        updateStudentPlanBadgeUI();
        renderVenueCards();
        showToast(res.message);
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  // ==================== SPARK ====================
  function initSpark() {
    $('#spark-segment-filter').addEventListener('change', loadSparkProfiles);
    $('#spark-intent-filter').addEventListener('change', loadSparkProfiles);
    $('#spark-city-filter').addEventListener('input', loadSparkProfiles);

    $('#toggle-my-spark-btn').addEventListener('click', () => {
      if (!currentUser) { openAuthModal('login'); return; }
      const ed = $('#my-spark-editor');
      ed.style.display = ed.style.display === 'none' ? 'block' : 'none';
      $('#sp-enabled').value = currentUser.spark_enabled ? '1' : '0';
      $('#sp-intent').value = currentUser.spark_intent || 'Coffee & Conversation';
      $('#sp-city').value = currentUser.city || '';
      $('#sp-tags').value = (currentUser.spark_tags || []).join(', ');
      $('#sp-bio').value = currentUser.spark_bio || '';
    });
    $('#close-spark-editor').addEventListener('click', () => { $('#my-spark-editor').style.display = 'none'; });

    $('#my-spark-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const res = await api('/api/spark/profile', {
          method: 'PATCH',
          body: {
            spark_enabled: $('#sp-enabled').value === '1',
            spark_intent: $('#sp-intent').value,
            city: $('#sp-city').value,
            spark_tags: $('#sp-tags').value,
            spark_bio: $('#sp-bio').value,
            segment: currentUser.segment === 'general' ? 'single' : currentUser.segment,
          },
        });
        currentUser = res.user;
        $('#my-spark-editor').style.display = 'none';
        renderAuthHeader();
        await loadSparkProfiles();
        showToast('Spark profile saved.');
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  async function loadSparkProfiles() {
    const segment = $('#spark-segment-filter').value;
    const intent = $('#spark-intent-filter').value;
    const city = $('#spark-city-filter').value.trim();
    try {
      const qs = new URLSearchParams({ segment, intent, city });
      const res = await api(`/api/spark/profiles?${qs.toString()}`);
      const profiles = res.profiles || [];
      const grid = $('#spark-grid');
      if (!profiles.length) {
        grid.innerHTML = `<div class="card-panel" style="padding:26px; grid-column:1/-1;">No opt-in members match this filter yet. Enable your own Spark profile to connect over coffee.</div>`;
        return;
      }
      grid.innerHTML = profiles.map((p) => `
        <article class="spark-card">
          <div class="spark-head">
            <div class="spark-avatar">${esc(p.name[0]?.toUpperCase() || 'H')}</div>
            <div>
              <h3>${esc(p.name)}, ${p.age} <span class="verified-tick">${p.student_verified ? 'Student Verified' : 'Verified'}</span></h3>
              <small style="color:var(--text-muted);">${esc(p.intent)} · ${esc(p.city)}</small>
            </div>
          </div>
          <p style="font-size:0.86rem; color:var(--text-muted);">${esc(p.bio || 'Open to a relaxed, genuine conversation over coffee.')}</p>
          <div class="tag-list">${p.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div>
          <button class="btn-primary btn-spark-invite" data-id="${p.id}" data-name="${esc(p.name)}" type="button">Invite to a Safe Table</button>
        </article>
      `).join('');

      $$('.btn-spark-invite').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (!searchResults.length) {
            showToast('Search a venue in Venues tab first so you can pick a table.');
            switchUserTab('book');
            return;
          }
          openBookingModal(searchResults[0].place_id, {
            occasion: 'Single Meet',
            guestSegment: 'single',
            guests: 2,
            sparkPartnerId: Number(btn.dataset.id),
            wingmanNote: `HEART Spark introduction with ${btn.dataset.name}. Quiet, comfortable table.`,
          });
        });
      });
    } catch (err) {
      showToast(err.message);
    }
  }

  // ==================== RUH AI COMPANION ====================
  function initAI() {
    $$('#ai-mood-grid .mood-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        $$('#ai-mood-grid .mood-btn').forEach((b) => b.classList.toggle('active', b === btn));
        aiMood = btn.dataset.mood;
      });
    });

    $$('#ai-lang-toggle .mini-toggle').forEach((btn) => {
      btn.addEventListener('click', () => {
        $$('#ai-lang-toggle .mini-toggle').forEach((b) => b.classList.toggle('active', b === btn));
        aiLang = btn.dataset.lang;
      });
    });

    $$('.quick-prompt').forEach((btn) => {
      btn.addEventListener('click', () => {
        $('#ai-chat-input').value = btn.dataset.prompt;
        $('#ai-chat-form').dispatchEvent(new Event('submit'));
      });
    });

    $('#ai-chat-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!currentUser) {
        showToast('Sign in to speak privately with Ruh.');
        openAuthModal('login');
        return;
      }
      const inp = $('#ai-chat-input');
      const msg = inp.value.trim();
      if (!msg) return;
      inp.value = '';
      appendChatBubble('user', msg);
      $('#ai-typing-status').textContent = 'Ruh is reading thoughtfully...';

      try {
        const res = await api('/api/ai/chat', {
          method: 'POST',
          body: { message: msg, mood: aiMood, lang: aiLang },
        });
        appendChatBubble('ai', res.reply);
        $('#ai-engine-badge').textContent = `Engine: ${res.engine}`;
      } catch (err) {
        showToast(err.message);
      } finally {
        $('#ai-typing-status').textContent = 'Private & saved in your account';
      }
    });
  }

  function appendChatBubble(sender, text, timeStr = '') {
    const box = $('#ai-chat-messages');
    const row = document.createElement('div');
    row.className = `msg-row ${sender}`;
    const t = timeStr || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    row.innerHTML = `<div class="msg-bubble">${esc(text)}</div><span class="msg-time">${sender === 'ai' ? 'Ruh' : 'You'} · ${esc(t)}</span>`;
    box.appendChild(row);
    box.scrollTop = box.scrollHeight;
  }

  async function loadAIHistory() {
    const box = $('#ai-chat-messages');
    box.innerHTML = '';
    if (!currentUser) {
      appendChatBubble('ai', 'Sign in whenever you want to talk—your conversations stay private and remembered across sessions.');
      return;
    }
    try {
      const res = await api('/api/ai/history');
      if (!res.messages.length) {
        const first = currentUser.name.split(' ')[0];
        appendChatBubble('ai', aiLang === 'hinglish'
          ? `Sun ${first}, koi formality nahi. Jo dil mein chal raha hai bol de, main yahin hoon.`
          : `Hey ${first}. No forced positivity here—tell me honestly what's sitting heaviest on your mind right now.`);
      } else {
        res.messages.forEach((m) => appendChatBubble(m.sender, m.content, m.created_at?.slice(11, 16) || ''));
      }
    } catch {}
  }

  // ==================== MY RESERVATIONS & SAVED PREFERENCES ====================
  function initUserPreferences() {
    $('#user-prefs-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!currentUser) return;
      try {
        const res = await api('/api/user/preferences', {
          method: 'PATCH',
          body: {
            phone: $('#pref-phone').value,
            city: $('#pref-city').value,
            preferred_space: $('#pref-space').value,
            preferred_guests: Number($('#pref-guests').value),
            preferred_wingman_note: $('#pref-wingman').value,
          },
        });
        currentUser = res.user;
        renderAuthHeader();
        showToast('Preferences saved! You never need to re-enter them.');
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  async function loadMyBookings() {
    const list = $('#user-bookings-list');
    const prefsCard = $('#saved-profile-card');
    if (!currentUser) {
      prefsCard.style.display = 'none';
      $('#user-bookings-count').textContent = '0';
      list.innerHTML = `<div class="card-panel" style="padding:24px;">Sign in once to save your details, favorites, and reservations permanently.</div>`;
      return;
    }
    prefsCard.style.display = 'block';
    $('#pref-phone').value = currentUser.phone || '';
    $('#pref-city').value = currentUser.city || '';
    $('#pref-space').value = currentUser.preferred_space || 'Lounge';
    $('#pref-guests').value = currentUser.preferred_guests || 2;
    $('#pref-wingman').value = currentUser.preferred_wingman_note || '';

    try {
      const res = await api('/api/bookings/mine');
      const items = res.bookings || [];
      $('#user-bookings-count').textContent = items.length;
      if (!items.length) {
        list.innerHTML = `<div class="card-panel" style="padding:24px;">You have no reservations yet. Search a venue to reserve your first table.</div>`;
        return;
      }
      list.innerHTML = items.map((b) => `
        <div class="booking-item">
          <div>
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <strong>${esc(b.venue_name)}</strong>
              <span class="status-badge status-${esc(b.status)}">${esc(b.status)}</span>
              <span class="tag">${esc(b.occasion)} · ${esc(b.space_type)}</span>
              ${b.student_discount_amt > 0 ? `<span class="tag offer">Student Saved ₹${b.student_discount_amt}</span>` : ''}
            </div>
            <div style="font-size:0.82rem; color:var(--text-muted); margin-top:4px;">
              ID: ${esc(b.id)} · ${esc(b.booking_datetime)} · ${b.guests} Guests · Est. ₹${b.est_bill}
            </div>
            ${b.wingman_note ? `<div class="wingman-note">Silent Wingman: ${esc(b.wingman_note)}</div>` : ''}
            <span class="guardian-pin">Guardian Pin: ${esc(b.guardian_pin)}</span>
          </div>
          <div>
            ${b.status === 'approved' && !b.rated
              ? `<button class="btn-soft btn-sm btn-rate-bk" data-id="${esc(b.id)}" data-name="${esc(b.venue_name)}" type="button">Leave 5-Pillar Review</button>`
              : b.rated
                ? `<span class="tag safe">Reviewed</span>`
                : `<span style="font-size:0.78rem; color:var(--text-muted);">Awaiting Venue Desk</span>`}
          </div>
        </div>
      `).join('');

      $$('.btn-rate-bk').forEach((btn) => btn.addEventListener('click', () => openReviewModal(btn.dataset.id, btn.dataset.name)));
    } catch (err) {
      showToast(err.message);
    }
  }

  function openReviewModal(bookingId, venueName) {
    $('#feedback-modal-content').innerHTML = `
      <div class="eyebrow">5-Pillar Hospitality Review</div>
      <h2>${esc(venueName)}</h2>
      <form id="submit-review-form" class="form-grid">
        ${[['omg', 'OMG Experience'], ['food', 'Food & Drinks'], ['smell', 'Scent & Freshness'], ['ambi', 'Ambience & Lighting'], ['safe', 'Safety & Hospitality']]
          .map(([k, l]) => `<div><label for="rv-${k}">${l}: <strong id="rv-${k}-v">5</strong>/5</label><input id="rv-${k}" type="range" min="1" max="5" step="0.5" value="5" /></div>`).join('')}
        <div><label for="rv-comment">Review Note</label><input id="rv-comment" type="text" placeholder="Share an honest note about your visit..." /></div>
        <button class="btn-primary" type="submit">Submit Review (+20 Coins)</button>
      </form>
    `;
    ['omg', 'food', 'smell', 'ambi', 'safe'].forEach((k) => {
      $(`#rv-${k}`).addEventListener('input', (e) => { $(`#rv-${k}-v`).textContent = e.target.value; });
    });
    $('#submit-review-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await api('/api/reviews', {
          method: 'POST',
          body: {
            booking_id: bookingId,
            omg: Number($('#rv-omg').value),
            food: Number($('#rv-food').value),
            smell: Number($('#rv-smell').value),
            ambi: Number($('#rv-ambi').value),
            safe: Number($('#rv-safe').value),
            comment: $('#rv-comment').value,
          },
        });
        closeModals();
        await syncSession();
        await loadMyBookings();
        showToast('Thank you! Your 5-pillar review is now live.');
      } catch (err) {
        showToast(err.message);
      }
    });
    openModal('feedback-modal');
  }

  // ==================== VENUE PARTNER PORTAL ====================
  async function renderCafePartnerPortal() {
    const body = $('#cafe-partner-body');
    if (!currentUser) {
      body.innerHTML = `<div class="card-panel panel-box">Sign in with a Venue Partner account to claim and manage your cafe or hotel.</div>`;
      return;
    }
    if (currentUser.role !== 'cafe_partner' && currentUser.role !== 'admin') {
      body.innerHTML = `<div class="card-panel panel-box">You are currently signed in as a Guest member. Sign in with a Cafe / Hotel Partner account to manage venue reservations.</div>`;
      return;
    }

    try {
      const [vRes, bRes] = await Promise.all([api('/api/venues/claimed'), api('/api/bookings/partner')]);
      const venues = vRes.venues || [];
      const bookings = bRes.bookings || [];
      const pending = bookings.filter((b) => b.status === 'pending').length;
      $('#nav-cafe-pending').textContent = pending;

      if (!venues.length) {
        body.innerHTML = `<div class="card-panel panel-box">You have not claimed any real venue yet. Search your cafe or hotel in <strong>Explore</strong> and select <strong>Claim</strong>.</div>`;
        return;
      }

      body.innerHTML = `
        <div class="kpi-row">
          <div class="kpi-card"><span>Claimed Venues</span><strong>${venues.length}</strong><small>Synced</small></div>
          <div class="kpi-card"><span>Pending Requests</span><strong>${pending}</strong><small>Action needed</small></div>
          <div class="kpi-card"><span>Total Reservations</span><strong>${bookings.length}</strong><small>All time</small></div>
          <div class="kpi-card"><span>Partner Fee</span><strong>${platformFees.cafe_commission_pct}%</strong><small>Minimal HEART fee</small></div>
        </div>

        <div class="two-col-grid">
          <div class="card-panel panel-box">
            <div class="panel-head"><h3>Incoming Reservations</h3></div>
            <div class="queue-list">
              ${bookings.length ? bookings.map((b) => `
                <div class="booking-item">
                  <div>
                    <strong>${esc(b.guest_name)}</strong> ${b.guest_phone ? `(${esc(b.guest_phone)})` : ''} · <span class="status-badge status-${esc(b.status)}">${esc(b.status)}</span>
                    <div style="font-size:0.8rem; color:var(--text-muted);">${esc(b.venue_name)} · ${esc(b.occasion)} (${esc(b.guest_segment)}) · ${b.guests} Guests · ${esc(b.booking_datetime)}</div>
                    ${b.wingman_note ? `<div class="wingman-note">Silent Wingman: ${esc(b.wingman_note)}</div>` : ''}
                  </div>
                  ${b.status === 'pending' ? `
                    <div style="display:flex; gap:8px;">
                      <button class="btn-mint btn-sm btn-partner-act" data-id="${esc(b.id)}" data-st="approved" type="button">Approve</button>
                      <button class="btn-danger btn-sm btn-partner-act" data-id="${esc(b.id)}" data-st="declined" type="button">Decline</button>
                    </div>
                  ` : ''}
                </div>
              `).join('') : '<p style="color:var(--text-muted);">No reservations yet.</p>'}
            </div>
          </div>

          <div class="card-panel panel-box">
            <div class="panel-head"><h3>Manage Venue Offers &amp; Student Perks</h3></div>
            ${venues.map((v) => `
              <form class="form-grid partner-venue-form" data-id="${esc(v.place_id)}" style="margin-bottom:18px; padding-bottom:14px; border-bottom:1px solid var(--border);">
                <strong>${esc(v.name)}</strong>
                <div><label>Featured Offer</label><input name="offer_text" type="text" value="${esc(v.offer_text)}" /></div>
                <div><label>Student Plan Extra Perk</label><input name="student_perk" type="text" value="${esc(v.student_perk)}" /></div>
                <div><label>Special Event</label><input name="special_event" type="text" value="${esc(v.special_event)}" /></div>
                <div class="form-row-2">
                  <div><label>Est. Price / Guest (₹)</label><input name="price_per_person" type="number" value="${v.price_per_person}" /></div>
                  <div>
                    <label>VIP Private Suite</label>
                    <select name="vip_available">
                      <option value="1" ${v.vip_available ? 'selected' : ''}>Available</option>
                      <option value="0" ${!v.vip_available ? 'selected' : ''}>Not Available</option>
                    </select>
                  </div>
                </div>
                <button class="btn-primary btn-sm" type="submit">Save Venue Updates</button>
              </form>
            `).join('')}
          </div>
        </div>
      `;

      $$('.btn-partner-act').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await api(`/api/bookings/${encodeURIComponent(btn.dataset.id)}/status`, { method: 'PATCH', body: { status: btn.dataset.st } });
            showToast(`Reservation ${btn.dataset.id} marked ${btn.dataset.st}.`);
            renderCafePartnerPortal();
          } catch (err) { showToast(err.message); }
        });
      });

      $$('.partner-venue-form').forEach((form) => {
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(form);
          try {
            await api(`/api/venues/${encodeURIComponent(form.dataset.id)}`, {
              method: 'PATCH',
              body: {
                offer_text: fd.get('offer_text'),
                student_perk: fd.get('student_perk'),
                special_event: fd.get('special_event'),
                price_per_person: Number(fd.get('price_per_person')),
                vip_available: fd.get('vip_available') === '1',
              },
            });
            showToast('Venue details updated.');
          } catch (err) { showToast(err.message); }
        });
      });
    } catch (err) {
      body.innerHTML = `<div class="card-panel panel-box">${esc(err.message)}</div>`;
    }
  }

  // ==================== MASTER ADMIN PORTAL ====================
  async function renderAdminPortal() {
    const body = $('#admin-body');
    if (!currentUser || currentUser.role !== 'admin') {
      body.innerHTML = `
        <div class="card-panel panel-box">
          <h3>Master Control Authentication Required</h3>
          <p style="color:var(--text-muted); margin-top:6px;">
            Sign in with administrator credentials (default <code>admin@heart.local</code> / <code>HeartAdmin@123</code>) to inspect full member contact details, review Student ID cards, and manage fees.
          </p>
          <button class="btn-primary btn-sm" id="admin-login-trigger" style="margin-top:12px;" type="button">Sign In as Admin</button>
        </div>
      `;
      $('#admin-login-trigger').addEventListener('click', () => openAuthModal('login'));
      return;
    }

    try {
      const data = await api('/api/admin/overview');
      const m = data.metrics;
      const s = data.settings;

      body.innerHTML = `
        <div class="kpi-row">
          <div class="kpi-card"><span>Registered Members</span><strong>${m.users_count}</strong><small>${m.student_count} Students (${m.pending_student_verifications} Pending ID)</small></div>
          <div class="kpi-card"><span>Cached Real Venues</span><strong>${m.venues_count}</strong><small>Multi-Platform Directory</small></div>
          <div class="kpi-card"><span>Reservations</span><strong>${m.total_bookings}</strong><small>Est. GMV ₹${m.total_gmv}</small></div>
          <div class="kpi-card"><span>Platform Revenue</span><strong>₹${m.total_user_fees + m.total_cafe_fees}</strong><small>Guest ₹${m.total_user_fees} + Partner ₹${m.total_cafe_fees}</small></div>
        </div>

        <div class="card-panel panel-box" style="margin-bottom:18px;">
          <div class="panel-head">
            <h3>Full Member Directory &amp; Student ID Card Verification (${data.users.length})</h3>
            <button class="btn-soft btn-sm" id="export-users-csv" type="button">Export CSV</button>
          </div>
          <div class="admin-table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Name &amp; Contact</th>
                  <th>Role &amp; Plan</th>
                  <th>City &amp; Age</th>
                  <th>Student ID Verification</th>
                  <th>Activity</th>
                </tr>
              </thead>
              <tbody>
                ${data.users.map((u) => `
                  <tr>
                    <td>
                      <strong>${esc(u.name)}</strong><br />
                      <small style="color:var(--gold);">${esc(u.email)}</small><br />
                      <small style="color:var(--text-muted);">Phone: ${esc(u.phone || 'Not provided')}</small>
                    </td>
                    <td>${esc(u.role)}<br /><small style="color:var(--text-muted);">${esc(u.segment)}</small></td>
                    <td>${esc(u.city || '-')}<br /><small style="color:var(--text-muted);">Age ${u.age}</small></td>
                    <td>
                      ${u.student_id_number ? `
                        <strong>ID: ${esc(u.student_id_number)}</strong><br />
                        <small>${esc(u.institution)}</small><br />
                        <span class="status-badge ${u.student_verification_status === 'verified' ? 'status-approved' : u.student_verification_status === 'rejected' ? 'status-declined' : 'status-pending'}">${esc(u.student_verification_status)}</span>
                        ${u.student_id_image ? `<div style="margin-top:6px;"><img src="${esc(u.student_id_image)}" alt="Student ID" style="max-height:48px; border-radius:6px; border:1px solid var(--border);" /></div>` : ''}
                        <div style="display:flex; gap:6px; margin-top:6px;">
                          <button class="btn-mint btn-sm btn-stu-decide" data-uid="${u.id}" data-dec="verified" type="button">Approve ID</button>
                          <button class="btn-danger btn-sm btn-stu-decide" data-uid="${u.id}" data-dec="rejected" type="button">Reject</button>
                        </div>
                      ` : `<small style="color:var(--text-muted);">No ID submitted</small>`}
                    </td>
                    <td>${u.bookings_count} Bookings<br /><small>${u.heart_coins} Coins</small></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="two-col-grid">
          <div class="card-panel panel-box">
            <div class="panel-head"><h3>Pricing, Student Plan &amp; Live API Keys</h3></div>
            <form id="admin-settings-form" class="form-grid">
              <div class="form-row-2">
                <div><label for="adm-ufee">Guest Fee (₹)</label><input id="adm-ufee" type="number" min="0" value="${s.user_convenience_fee}" /></div>
                <div><label for="adm-cfee">Partner Commission (%)</label><input id="adm-cfee" type="number" min="1" max="30" value="${s.cafe_commission_pct}" /></div>
              </div>
              <div><label for="adm-studisc">Verified Student Plan Discount (%)</label><input id="adm-studisc" type="number" min="0" max="50" value="${s.student_discount_pct}" /></div>
              <div><label for="adm-gplaces">Google Places API Key ${s.has_google_key ? '(Configured)' : '(Optional)'}</label><input id="adm-gplaces" type="password" placeholder="Paste Google Places API key..." /></div>
              <div><label for="adm-fsq">Foursquare API Key ${s.has_foursquare_key ? '(Configured)' : '(Optional)'}</label><input id="adm-fsq" type="password" placeholder="Paste Foursquare API v3 key..." /></div>
              <div><label for="adm-gemini">Gemini API Key ${s.has_gemini_key ? '(Configured)' : '(Optional)'}</label><input id="adm-gemini" type="password" placeholder="Paste Gemini API key..." /></div>
              <button class="btn-primary btn-sm" type="submit">Save Configuration</button>
            </form>
          </div>

          <div class="card-panel panel-box">
            <div class="panel-head"><h3>All Reservations (${data.bookings.length})</h3></div>
            <div class="admin-table-wrap">
              <table class="data-table">
                <thead><tr><th>ID</th><th>Guest Contact</th><th>Venue &amp; Bill</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  ${data.bookings.map((b) => `
                    <tr>
                      <td>${esc(b.id)}</td>
                      <td>${esc(b.guest_name)}<br /><small style="color:var(--text-muted);">${esc(b.guest_email)} ${esc(b.guest_phone)}</small></td>
                      <td>${esc(b.venue_name)}<br /><small>${esc(b.occasion)} · ₹${b.est_bill}</small></td>
                      <td><span class="status-badge status-${esc(b.status)}">${esc(b.status)}</span></td>
                      <td><button class="btn-mint btn-sm btn-adm-approve" data-id="${esc(b.id)}" type="button">Approve</button></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;

      $$('.btn-stu-decide').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await api(`/api/admin/students/${btn.dataset.uid}`, {
              method: 'PATCH',
              body: { decision: btn.dataset.dec },
            });
            showToast(`Student ID marked ${btn.dataset.dec}.`);
            renderAdminPortal();
          } catch (err) { showToast(err.message); }
        });
      });

      $('#export-users-csv').addEventListener('click', () => {
        const rows = [['ID', 'Name', 'Email', 'Phone', 'Role', 'Segment', 'City', 'Age', 'Institution', 'Student ID', 'Verification', 'Coins', 'Bookings']];
        data.users.forEach((u) => {
          rows.push([u.id, u.name, u.email, u.phone, u.role, u.segment, u.city, u.age, u.institution, u.student_id_number, u.student_verification_status, u.heart_coins, u.bookings_count]);
        });
        const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'heart_members.csv';
        a.click();
      });

      $('#admin-settings-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
          user_convenience_fee: Number($('#adm-ufee').value),
          cafe_commission_pct: Number($('#adm-cfee').value),
          student_discount_pct: Number($('#adm-studisc').value),
        };
        const gp = $('#adm-gplaces').value.trim();
        const fsq = $('#adm-fsq').value.trim();
        const gm = $('#adm-gemini').value.trim();
        if (gp) payload.google_places_api_key = gp;
        if (fsq) payload.foursquare_api_key = fsq;
        if (gm) payload.gemini_api_key = gm;

        try {
          await api('/api/admin/settings', { method: 'PATCH', body: payload });
          await syncSession();
          showToast('Platform settings saved.');
          renderAdminPortal();
        } catch (err) { showToast(err.message); }
      });

      $$('.btn-adm-approve').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await api(`/api/bookings/${encodeURIComponent(btn.dataset.id)}/status`, { method: 'PATCH', body: { status: 'approved' } });
          showToast(`Approved ${btn.dataset.id}`);
          renderAdminPortal();
        });
      });
    } catch (err) {
      body.innerHTML = `<div class="card-panel panel-box">${esc(err.message)}</div>`;
    }
  }

  async function refreshAuthedViews() {
    await loadMyBookings();
    await loadSparkProfiles();
    await loadAIHistory();
    renderCafePartnerPortal();
    renderAdminPortal();
  }

  // Boot
  (async function boot() {
    if (window.Heart3D) {
      window.Heart3D.initHeart3D('heart-3d-canvas');
      window.Heart3D.enable3DCardTilt('#cafe-grid');
      window.Heart3D.enable3DCardTilt('#spark-grid');
    }
    initHeaderTools();
    initNavigation();
    initAuth();
    initLiveSearch();
    initStudentPlan();
    initSpark();
    initAI();
    initUserPreferences();
    await syncSession();

    const urlParams = new URLSearchParams(window.location.search);
    const sharedCity = urlParams.get('city') || (currentUser && currentUser.last_search_city) || '';
    if (sharedCity) {
      $('#live-search-input').value = sharedCity;
      await runLiveSearch({ q: sharedCity, category: 'all' });
    } else {
      renderInitialSearchPrompt();
    }
    await refreshAuthedViews();
  })();
})();
