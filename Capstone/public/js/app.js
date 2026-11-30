// BookMyShow Full Stack Capstone Client App
class BookMyShowApp {
  constructor() {
    this.token = localStorage.getItem('bms_token') || null;
    this.user = JSON.parse(localStorage.getItem('bms_user') || 'null');
    this.socket = null;
    this.shows = [];
    this.currentCategory = '';
    this.activeShow = null;
    this.selectedSeats = [];
    this.authMode = 'login'; // 'login' or 'register'
    this.isChatOpen = false;

    this.init();
  }

  async init() {
    this.checkUrlForOAuthToken();
    this.setupSocket();
    this.updateAuthUI();
    await this.loadShows();
  }

  // Pick up JWT token if redirected back from GitHub OAuth callback
  checkUrlForOAuthToken() {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token');
    const authType = params.get('auth');

    if (token) {
      this.token = token;
      localStorage.setItem('bms_token', token);

      const userObj = {
        id: params.get('userId'),
        name: params.get('name'),
        role: params.get('role') || 'user',
        avatar: 'https://avatars.githubusercontent.com/u/583231?v=4'
      };
      this.user = userObj;
      localStorage.setItem('bms_user', JSON.stringify(userObj));

      // Clean URL bar
      window.history.replaceState({}, document.title, window.location.pathname);
      this.showToast('Authentication Successful', `Welcome, ${userObj.name}! Logged in via GitHub.`, 'success');
    }
  }

  // Setup Real-Time Socket.IO Connection
  setupSocket() {
    try {
      this.socket = io();

      this.socket.on('connect', () => {
        const dot = document.querySelector('.status-dot');
        const text = document.getElementById('socketStatusText');
        if (dot) dot.classList.add('connected');
        if (text) text.textContent = 'Socket.IO Live';
        console.log('[Socket.IO] Connected to real-time engine');

        // Join live audience chat
        const username = this.user ? this.user.name : 'Guest_' + Math.floor(Math.random() * 900 + 100);
        this.socket.emit('chat:join', { username, room: 'general' });
      });

      this.socket.on('disconnect', () => {
        const dot = document.querySelector('.status-dot');
        const text = document.getElementById('socketStatusText');
        if (dot) dot.classList.remove('connected');
        if (text) text.textContent = 'Reconnecting...';
      });

      // Real-Time Global Notification Ticker
      this.socket.on('live-notification', (data) => {
        const ticker = document.getElementById('liveTickerText');
        if (ticker) {
          ticker.textContent = `[${new Date(data.timestamp).toLocaleTimeString()}] ${data.message}`;
        }
        this.showToast(data.title, data.message);
      });

      // Real-Time Seat Availability Sync
      this.socket.on('seats:updated', (payload) => {
        console.log('[Socket.IO] Seat update received:', payload);
        // If modal for this show is open, update seat matrix in real time!
        if (this.activeShow && (this.activeShow._id === payload.showId || this.activeShow.id === payload.showId)) {
          this.activeShow.bookedSeats = payload.bookedSeats;
          this.activeShow.availableSeats = payload.availableSeats;
          this.renderSeatMatrix(this.activeShow);
        }

        // Update show card count in main view
        const showInList = this.shows.find((s) => (s._id || s.id) === payload.showId);
        if (showInList) {
          showInList.bookedSeats = payload.bookedSeats;
          showInList.availableSeats = payload.availableSeats;
          this.renderShowsGrid();
        }
      });

      // Real-Time Chat Message Handler
      this.socket.on('chat:message', (msg) => {
        this.appendChatMessage(msg);
      });

      this.socket.on('chat:system', (msg) => {
        this.appendChatMessage(msg, true);
      });
    } catch (err) {
      console.warn('[Socket.IO] Could not initialize client socket:', err);
    }
  }

  // Load Shows from API
  async loadShows(searchQuery = '') {
    try {
      let url = '/api/shows?status=ACTIVE';
      if (this.currentCategory) {
        url += `&category=${encodeURIComponent(this.currentCategory)}`;
      }
      if (searchQuery) {
        url += `&search=${encodeURIComponent(searchQuery)}`;
      }

      const res = await fetch(url);
      const data = await res.json();
      if (data.success) {
        this.shows = data.shows;
        this.renderShowsGrid();
      }
    } catch (error) {
      console.error('Failed to load shows:', error);
    }
  }

  // Render Shows Grid
  renderShowsGrid() {
    const grid = document.getElementById('showsGrid');
    const badge = document.getElementById('showsCountBadge');
    if (!grid) return;

    if (badge) badge.textContent = `${this.shows.length} Available`;

    if (this.shows.length === 0) {
      grid.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 60px 20px; color: #9aa0a6;">
          <i class="fa fa-film" style="font-size: 40px; margin-bottom: 12px;"></i>
          <p>No shows found matching your criteria.</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = this.shows
      .map((show) => {
        const id = show._id || show.id;
        const genres = Array.isArray(show.genre) ? show.genre : [];
        const venueName = show.venue ? show.venue.name : 'PVR Cinemas';
        const city = show.venue ? show.venue.city : 'Bengaluru';
        const timeStr = show.showTime ? new Date(show.showTime).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Upcoming';

        return `
          <div class="show-card" onclick="app.openSeatModal('${id}')">
            <div class="card-poster-wrapper">
              <img class="card-poster" src="${show.posterUrl || 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=600&q=80'}" alt="${show.title}">
              <span class="category-tag">${show.category}</span>
            </div>
            <div class="card-details">
              <h4 class="card-title">${show.title}</h4>
              <p class="card-venue"><i class="fa fa-map-marker-alt"></i> ${venueName}, ${city} &bull; ${timeStr}</p>
              <div class="card-genres">
                ${genres.map((g) => `<span class="genre-pill">${g}</span>`).join('')}
              </div>
              <div class="card-footer-row">
                <span class="card-price">₹${show.ticketPrice}</span>
                <span class="seats-status-text">
                  <i class="fa fa-chair"></i> ${show.availableSeats} / ${show.totalSeats} left
                </span>
              </div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  // Filter Categories
  filterCategory(category) {
    this.currentCategory = category;
    document.querySelectorAll('.cat-pill').forEach((pill) => {
      pill.classList.remove('active');
    });
    event.target.classList.add('active');
    this.loadShows();
  }

  handleSearch(val) {
    this.loadShows(val.trim());
  }

  showHome() {
    this.currentCategory = '';
    document.getElementById('searchInput').value = '';
    this.loadShows();
  }

  // Open Seat Booking Modal
  async openSeatModal(showId) {
    try {
      const res = await fetch(`/api/shows/${showId}`);
      const data = await res.json();
      if (!data.success) {
        alert(data.message);
        return;
      }

      this.activeShow = data.show;
      this.selectedSeats = [];

      document.getElementById('modalShowTitle').textContent = this.activeShow.title;
      const venueStr = `${this.activeShow.venue.name}, ${this.activeShow.venue.city} (${this.activeShow.venue.screen || 'Audi 1'})`;
      const timeStr = new Date(this.activeShow.showTime).toLocaleString();
      document.getElementById('modalShowVenue').textContent = `${venueStr} • ${timeStr}`;

      this.updateBookingSummary();
      this.renderSeatMatrix(this.activeShow);

      // Join Socket room for this specific show
      if (this.socket) {
        this.socket.emit('join-show', showId);
      }

      document.getElementById('seatBookingModal').style.display = 'flex';
    } catch (err) {
      console.error(err);
    }
  }

  // Close Seat Booking Modal
  closeSeatModal() {
    if (this.activeShow && this.socket) {
      this.socket.emit('leave-show', this.activeShow._id || this.activeShow.id);
    }
    this.activeShow = null;
    this.selectedSeats = [];
    document.getElementById('seatBookingModal').style.display = 'none';
  }

  // Render 40-Seat Matrix (Rows A to E, Columns 1 to 8)
  renderSeatMatrix(show) {
    const container = document.getElementById('seatMatrix');
    if (!container) return;

    const rows = ['A', 'B', 'C', 'D', 'E'];
    const cols = 8;
    const booked = show.bookedSeats || [];

    let html = '';
    rows.forEach((row) => {
      for (let c = 1; c <= cols; c++) {
        const seatId = `${row}${c}`;
        const isBooked = booked.includes(seatId);
        const isSelected = this.selectedSeats.includes(seatId);

        let classes = 'seat-btn';
        if (isBooked) classes += ' booked';
        else if (isSelected) classes += ' selected';

        html += `
          <button 
            type="button" 
            class="${classes}" 
            ${isBooked ? 'disabled' : ''} 
            onclick="app.toggleSeatSelection('${seatId}')"
          >
            ${seatId}
          </button>
        `;
      }
    });

    container.innerHTML = html;
  }

  // Toggle Seat Selection
  toggleSeatSelection(seatId) {
    if (!this.activeShow) return;
    if ((this.activeShow.bookedSeats || []).includes(seatId)) return;

    const idx = this.selectedSeats.indexOf(seatId);
    if (idx === -1) {
      this.selectedSeats.push(seatId);
    } else {
      this.selectedSeats.splice(idx, 1);
    }

    this.renderSeatMatrix(this.activeShow);
    this.updateBookingSummary();
  }

  // Update Summary Calculation
  updateBookingSummary() {
    const count = this.selectedSeats.length;
    const price = this.activeShow ? this.activeShow.ticketPrice : 0;
    const total = count * price;

    document.getElementById('selectedSeatsLabel').textContent = count > 0 ? this.selectedSeats.join(', ') : 'None';
    document.getElementById('ticketPriceLabel').textContent = `₹${price}`;
    document.getElementById('totalPriceLabel').textContent = `₹${total}`;
  }

  // Confirm Ticket Booking
  async confirmBooking() {
    if (!this.token) {
      this.openAuthModal('login');
      this.showToast('Sign In Required', 'Please log in to complete your booking.', 'warning');
      return;
    }

    if (this.selectedSeats.length === 0) {
      alert('Please select at least one seat before confirming booking!');
      return;
    }

    const paymentMethod = document.getElementById('paymentMethodSelect').value;
    const confirmBtn = document.getElementById('confirmBookBtn');
    confirmBtn.disabled = true;
    confirmBtn.innerHTML = `<i class="fa fa-spinner fa-spin"></i> Processing...`;

    try {
      const showId = this.activeShow._id || this.activeShow.id;
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.token}`
        },
        body: JSON.stringify({
          showId,
          seatsBooked: this.selectedSeats,
          paymentMethod
        })
      });

      const data = await res.json();
      confirmBtn.disabled = false;
      confirmBtn.innerHTML = `<i class="fa fa-check-circle"></i> Confirm Booking`;

      if (data.success) {
        this.showToast('🎉 Booking Confirmed!', `Ref: ${data.booking.bookingReference}. Confirmation email dispatched to your inbox!`, 'success');
        this.closeSeatModal();
        this.loadShows();
      } else {
        alert(data.message || 'Booking failed');
      }
    } catch (err) {
      confirmBtn.disabled = false;
      confirmBtn.innerHTML = `<i class="fa fa-check-circle"></i> Confirm Booking`;
      console.error(err);
      alert('An error occurred while booking. Please try again.');
    }
  }

  // Authentication UI
  updateAuthUI() {
    const loginBtn = document.getElementById('loginBtn');
    const logoutBtn = document.getElementById('logoutBtn');
    const myBookingsBtn = document.getElementById('myBookingsBtn');
    const adminPanelBtn = document.getElementById('adminPanelBtn');
    const userGreeting = document.getElementById('userGreeting');
    const userNameDisplay = document.getElementById('userNameDisplay');
    const userRoleBadge = document.getElementById('userRoleBadge');
    const userAvatar = document.getElementById('userAvatar');

    if (this.token && this.user) {
      if (loginBtn) loginBtn.style.display = 'none';
      if (logoutBtn) logoutBtn.style.display = 'inline-flex';
      if (myBookingsBtn) myBookingsBtn.style.display = 'inline-flex';
      if (userGreeting) userGreeting.style.display = 'flex';
      if (userNameDisplay) userNameDisplay.textContent = this.user.name;
      if (userRoleBadge) {
        userRoleBadge.textContent = this.user.role;
        userRoleBadge.style.background = this.user.role === 'admin' ? '#ef4444' : '#2563eb';
      }
      if (userAvatar) userAvatar.src = this.user.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80';

      // Admin button
      if (adminPanelBtn) {
        adminPanelBtn.style.display = this.user.role === 'admin' ? 'inline-flex' : 'none';
      }
    } else {
      if (loginBtn) loginBtn.style.display = 'inline-flex';
      if (logoutBtn) logoutBtn.style.display = 'none';
      if (myBookingsBtn) myBookingsBtn.style.display = 'none';
      if (adminPanelBtn) adminPanelBtn.style.display = 'none';
      if (userGreeting) userGreeting.style.display = 'none';
    }
  }

  openAuthModal(mode = 'login') {
    this.authMode = mode;
    const title = document.getElementById('authModalTitle');
    const nameGroup = document.getElementById('nameGroup');
    const roleGroup = document.getElementById('roleGroup');
    const submitBtn = document.getElementById('authSubmitBtn');
    const toggleText = document.getElementById('authToggleText');
    const toggleLink = document.getElementById('authToggleLink');

    if (mode === 'register') {
      title.textContent = 'Create an Account';
      nameGroup.style.display = 'block';
      roleGroup.style.display = 'block';
      submitBtn.textContent = 'Create Account';
      toggleText.textContent = 'Already have an account?';
      toggleLink.textContent = 'Sign In';
    } else {
      title.textContent = 'Sign In';
      nameGroup.style.display = 'none';
      roleGroup.style.display = 'none';
      submitBtn.textContent = 'Sign In';
      toggleText.textContent = "Don't have an account?";
      toggleLink.textContent = 'Sign Up';
    }

    document.getElementById('authModal').style.display = 'flex';
  }

  closeAuthModal() {
    document.getElementById('authModal').style.display = 'none';
  }

  toggleAuthMode() {
    this.openAuthModal(this.authMode === 'login' ? 'register' : 'login');
  }

  async handleAuthSubmit(e) {
    e.preventDefault();
    const email = document.getElementById('authEmailInput').value;
    const password = document.getElementById('authPasswordInput').value;
    const endpoint = this.authMode === 'register' ? '/api/auth/register' : '/api/auth/login';

    const payload = { email, password };
    if (this.authMode === 'register') {
      payload.name = document.getElementById('authNameInput').value;
      payload.role = document.getElementById('authRoleSelect').value;
    }

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (data.success) {
        this.token = data.token;
        this.user = data.user;
        localStorage.setItem('bms_token', data.token);
        localStorage.setItem('bms_user', JSON.stringify(data.user));

        this.updateAuthUI();
        this.closeAuthModal();
        this.showToast('Authentication Success', `Welcome back, ${data.user.name}!`, 'success');
      } else {
        alert(data.message || 'Authentication failed');
      }
    } catch (err) {
      console.error(err);
      alert('Authentication network error');
    }
  }

  handleLogout() {
    this.token = null;
    this.user = null;
    localStorage.removeItem('bms_token');
    localStorage.removeItem('bms_user');
    this.updateAuthUI();
    this.showToast('Logged Out', 'You have been signed out successfully.', 'info');
  }

  // View User's Bookings
  async openMyBookings() {
    if (!this.token) return;
    const container = document.getElementById('myBookingsList');
    container.innerHTML = '<p style="color: #9aa0a6;">Loading tickets...</p>';
    document.getElementById('myBookingsModal').style.display = 'flex';

    try {
      const res = await fetch('/api/bookings/my', {
        headers: { Authorization: `Bearer ${this.token}` }
      });
      const data = await res.json();

      if (data.success && data.bookings.length > 0) {
        container.innerHTML = data.bookings
          .map((b) => {
            const isCancelled = b.bookingStatus === 'CANCELLED';
            const showTitle = b.show ? b.show.title : 'Movie / Event';
            const venue = b.show && b.show.venue ? `${b.show.venue.name}, ${b.show.venue.city}` : 'PVR';
            const time = b.show && b.show.showTime ? new Date(b.show.showTime).toLocaleString() : '';

            return `
              <div style="background: #222531; border: 1px solid #2e3244; border-radius: 10px; padding: 18px; margin-bottom: 14px;">
                <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 10px;">
                  <div>
                    <h4 style="font-size: 17px; color: #fff; margin-bottom: 4px;">${showTitle}</h4>
                    <p style="font-size: 12px; color: #9aa0a6;">Ref: <strong>${b.bookingReference}</strong> &bull; ${venue} &bull; ${time}</p>
                  </div>
                  <span style="background: ${isCancelled ? '#7f1d1d' : '#14532d'}; color: ${isCancelled ? '#fca5a5' : '#86efac'}; padding: 4px 10px; border-radius: 4px; font-size: 11px; font-weight: bold;">
                    ${b.bookingStatus}
                  </span>
                </div>
                <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid #2e3244; padding-top: 10px; font-size: 13px;">
                  <div>
                    <span>Seats: <strong style="color: #38bdf8;">${b.seatsBooked.join(', ')}</strong> (${b.numberOfSeats} Seats)</span>
                    <span style="margin-left: 16px;">Paid: <strong style="color: #22c55e;">₹${b.totalAmount}</strong> via ${b.paymentMethod}</span>
                  </div>
                  ${
                    !isCancelled
                      ? `<button class="btn btn-outline" style="border-color: #ef4444; color: #ef4444; font-size: 12px; padding: 4px 10px;" onclick="app.cancelBooking('${b._id || b.id}')">Cancel & Refund</button>`
                      : '<span style="color: #94a3b8; font-size: 12px;">Refunded</span>'
                  }
                </div>
              </div>
            `;
          })
          .join('');
      } else {
        container.innerHTML = '<p style="text-align: center; color: #9aa0a6; padding: 40px 0;">You have no active bookings yet.</p>';
      }
    } catch (err) {
      console.error(err);
    }
  }

  closeMyBookings() {
    document.getElementById('myBookingsModal').style.display = 'none';
  }

  async cancelBooking(bookingId) {
    if (!confirm('Are you sure you want to cancel this booking? Seats will be returned to the availability pool.')) return;

    try {
      const res = await fetch(`/api/bookings/${bookingId}/cancel`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${this.token}` }
      });
      const data = await res.json();
      if (data.success) {
        this.showToast('Booking Cancelled', 'Seats have been released and refund processed.', 'info');
        this.openMyBookings();
        this.loadShows();
      } else {
        alert(data.message);
      }
    } catch (err) {
      console.error(err);
    }
  }

  // Admin Modal
  openAdminModal() {
    document.getElementById('adminPanelModal').style.display = 'flex';
    this.switchAdminTab('newShow');
  }

  closeAdminModal() {
    document.getElementById('adminPanelModal').style.display = 'none';
  }

  switchAdminTab(tab) {
    document.querySelectorAll('.admin-tab-nav .tab-btn').forEach((b, i) => {
      b.classList.remove('active');
    });
    document.getElementById('adminNewShowTab').style.display = tab === 'newShow' ? 'block' : 'none';
    document.getElementById('adminAllBookingsTab').style.display = tab === 'allBookings' ? 'block' : 'none';
    document.getElementById('adminAllUsersTab').style.display = tab === 'allUsers' ? 'block' : 'none';

    if (tab === 'allBookings') this.loadAdminBookings();
    if (tab === 'allUsers') this.loadAdminUsers();
  }

  async handleCreateShow(e) {
    e.preventDefault();
    const title = document.getElementById('newShowTitle').value;
    const category = document.getElementById('newShowCategory').value;
    const description = document.getElementById('newShowDesc').value;
    const language = document.getElementById('newShowLang').value;
    const ticketPrice = document.getElementById('newShowPrice').value;
    const totalSeats = document.getElementById('newShowSeats').value;
    const venueName = document.getElementById('newShowVenueName').value;
    const city = document.getElementById('newShowCity').value;
    const posterUrl = document.getElementById('newShowPoster').value;

    try {
      const res = await fetch('/api/shows', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.token}`
        },
        body: JSON.stringify({
          title,
          category,
          description,
          language,
          ticketPrice: Number(ticketPrice),
          totalSeats: Number(totalSeats),
          venue: { name: venueName, city, screen: 'Audi 1' },
          posterUrl,
          showTime: new Date(Date.now() + 86400000 * 2)
        })
      });

      const data = await res.json();
      if (data.success) {
        this.showToast('Show Published!', `"${title}" is now live and bookable.`, 'success');
        this.closeAdminModal();
        this.loadShows();
      } else {
        alert(data.message);
      }
    } catch (err) {
      console.error(err);
    }
  }

  async loadAdminBookings() {
    const container = document.getElementById('adminBookingsList');
    try {
      const res = await fetch('/api/bookings', {
        headers: { Authorization: `Bearer ${this.token}` }
      });
      const data = await res.json();
      if (data.success) {
        container.innerHTML = `
          <table style="width: 100%; border-collapse: collapse; font-size: 13px; text-align: left;">
            <tr style="border-bottom: 1px solid #2e3244; color: #9aa0a6;">
              <th style="padding: 8px;">Ref ID</th>
              <th style="padding: 8px;">Show</th>
              <th style="padding: 8px;">User</th>
              <th style="padding: 8px;">Seats</th>
              <th style="padding: 8px;">Amount</th>
              <th style="padding: 8px;">Status</th>
            </tr>
            ${data.bookings.map(b => `
              <tr style="border-bottom: 1px solid #2e3244;">
                <td style="padding: 8px;">${b.bookingReference}</td>
                <td style="padding: 8px;">${b.show ? b.show.title : 'Show'}</td>
                <td style="padding: 8px;">${b.user ? (b.user.name || b.user.email) : 'User'}</td>
                <td style="padding: 8px;">${b.seatsBooked.join(', ')}</td>
                <td style="padding: 8px;">₹${b.totalAmount}</td>
                <td style="padding: 8px;"><strong>${b.bookingStatus}</strong></td>
              </tr>
            `).join('')}
          </table>
        `;
      }
    } catch (err) {
      container.innerHTML = '<p>Error loading bookings</p>';
    }
  }

  async loadAdminUsers() {
    const container = document.getElementById('adminUsersList');
    try {
      const res = await fetch('/api/auth/users', {
        headers: { Authorization: `Bearer ${this.token}` }
      });
      const data = await res.json();
      if (data.success) {
        container.innerHTML = `
          <table style="width: 100%; border-collapse: collapse; font-size: 13px; text-align: left;">
            <tr style="border-bottom: 1px solid #2e3244; color: #9aa0a6;">
              <th style="padding: 8px;">Name</th>
              <th style="padding: 8px;">Email</th>
              <th style="padding: 8px;">Role</th>
              <th style="padding: 8px;">Auth Provider</th>
            </tr>
            ${data.users.map(u => `
              <tr style="border-bottom: 1px solid #2e3244;">
                <td style="padding: 8px;">${u.name}</td>
                <td style="padding: 8px;">${u.email}</td>
                <td style="padding: 8px;"><span style="color: ${u.role === 'admin' ? '#ef4444' : '#38bdf8'}">${u.role}</span></td>
                <td style="padding: 8px;">${u.githubId ? 'GitHub OAuth' : 'Email/Password'}</td>
              </tr>
            `).join('')}
          </table>
        `;
      }
    } catch (err) {
      container.innerHTML = '<p>Error loading users</p>';
    }
  }

  // Real-Time Chat
  toggleChatBox() {
    this.isChatOpen = !this.isChatOpen;
    document.getElementById('chatBody').style.display = this.isChatOpen ? 'flex' : 'none';
    document.getElementById('chatToggleIcon').className = this.isChatOpen ? 'fa fa-chevron-down' : 'fa fa-chevron-up';
  }

  handleSendMessage(e) {
    e.preventDefault();
    const input = document.getElementById('chatInputText');
    const text = input.value.trim();
    if (!text || !this.socket) return;

    const username = this.user ? this.user.name : 'Guest';
    this.socket.emit('chat:message', {
      username,
      text,
      room: 'general'
    });
    input.value = '';
  }

  appendChatMessage(msg, isSystem = false) {
    const container = document.getElementById('chatMessages');
    if (!container) return;

    const bubble = document.createElement('div');
    if (isSystem) {
      bubble.className = 'chat-bubble system';
      bubble.textContent = msg.text;
    } else {
      const isMe = this.user && msg.sender === this.user.name;
      bubble.className = `chat-bubble ${isMe ? 'outgoing' : 'incoming'}`;
      bubble.innerHTML = `<strong>${msg.sender}:</strong> ${msg.text}`;
    }

    container.appendChild(bubble);
    container.scrollTop = container.scrollHeight;
  }

  // Toast Notification
  showToast(title, message, type = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `
      <div class="toast-title">${title}</div>
      <div class="toast-message">${message}</div>
    `;

    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 300);
    }, 4500);
  }
}

const app = new BookMyShowApp();
window.app = app;
