(function (global) {
  const TSmart = (global.TSmart = global.TSmart || {});

  const NAV_ITEMS = [
    { route: 'dashboard', label: 'Dashboard', icon: 'layout-dashboard', subtitle: "Overview of today's shop activity" },
    { route: 'billing', label: 'Billing / POS', icon: 'receipt', subtitle: 'Fast counter billing for T-shirts' },
    { route: 'sales', label: 'Sales History', icon: 'history', subtitle: 'Completed invoices and receipts' },
    { route: 'products', label: 'Products', icon: 'shirt', subtitle: 'T-shirt catalog, sizes, and pricing' },
    { route: 'stock', label: 'Stock Management', icon: 'boxes', subtitle: 'Inventory levels and quick stock updates' },
    { route: 'customers', label: 'Customers', icon: 'users', subtitle: 'Repeat shoppers and contact list' },
    { route: 'expenses', label: 'Expenses', icon: 'wallet', subtitle: 'Track daily shop costs and restocks' },
    { route: 'reports', label: 'Reports', icon: 'bar-chart-3', subtitle: 'Simple sales, profit, and top-seller insights' },
    { route: 'settings', label: 'Settings', icon: 'settings', subtitle: 'Shop details, tax, and preferences' }
  ];

  function renderSidebarNav(activeRoute) {
    const nav = document.getElementById('sidebar-nav');
    if (!nav) return;

    const isOwner = TSmart.auth ? TSmart.auth.isOwner() : true;
    const ownerOnly = TSmart.auth ? TSmart.auth.OWNER_ONLY_ROUTES : [];
    const visibleItems = NAV_ITEMS.filter((item) => isOwner || !ownerOnly.includes(item.route));

    nav.innerHTML = visibleItems.map((item) => {
      const isActive = item.route === activeRoute;
      return `
        <a
          href="#/${item.route}"
          class="nav-item ${isActive ? 'active' : ''}"
          data-route="${item.route}"
          title="${item.label}"
        >
          <i data-lucide="${item.icon}"></i>
          <span class="nav-label">${item.label}</span>
        </a>
      `;
    }).join('');

    TSmart.icons.refresh(nav);
  }

  function renderNotifications() {
    const menu = document.getElementById('notifications-menu');
    const badge = document.getElementById('notifications-badge');
    const { notifications } = TSmart.store;
    const { escapeHtml } = TSmart.utils;

    const unreadCount = notifications.filter((n) => n.unread).length;
    if (badge) {
      badge.hidden = unreadCount === 0;
      badge.textContent = String(unreadCount);
    }

    if (!menu) return;
    const iconByType = {
      warning: 'alert-triangle',
      success: 'check-circle-2',
      info: 'info'
    };

    menu.innerHTML = `
      <div class="dropdown-header">
        <span>Notifications (${unreadCount})</span>
        <button type="button" class="dropdown-link-btn" id="mark-all-read-btn">Mark all read</button>
      </div>
      <div class="notif-list">
        ${notifications
          .map(
            (n) => `
          <div class="notif-item ${n.unread ? 'unread' : ''}">
            <span class="notif-icon ${escapeHtml(n.type)}">
              <i data-lucide="${iconByType[n.type] || 'bell'}"></i>
            </span>
            <div>
              <div class="notif-title">${escapeHtml(n.title)}</div>
              <div class="notif-time">${escapeHtml(n.time)}</div>
            </div>
          </div>
        `
          )
          .join('')}
      </div>
    `;
    TSmart.icons.refresh(menu);

    const markBtn = menu.querySelector('#mark-all-read-btn');
    if (markBtn) {
      markBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        TSmart.store.notifications.forEach((n) => {
          n.unread = false;
        });
        renderNotifications();
      });
    }
  }

  function renderProfileMenu() {
    const menu = document.getElementById('profile-menu');
    const { user, shop } = TSmart.store;
    const { escapeHtml } = TSmart.utils;
    const isOwner = TSmart.auth ? TSmart.auth.isOwner() : true;
    if (!menu) return;

    menu.innerHTML = `
      <div style="padding:12px 14px;border-bottom:1px solid var(--border);">
        <div style="font-weight:600;font-size:13px;">${escapeHtml(user.name)}</div>
        <div style="font-size:11.5px;color:var(--text-muted);">${escapeHtml(user.email)}</div>
        <div style="font-size:11.5px;color:var(--primary);margin-top:3px;">${escapeHtml(shop.name)} · ${escapeHtml(user.role)}</div>
      </div>
      ${
        isOwner
          ? `
        <button type="button" class="profile-menu-item" data-profile-nav="settings">
          <i data-lucide="store"></i>
          <span>Shop Settings</span>
        </button>
        <button type="button" class="profile-menu-item" data-profile-nav="reports">
          <i data-lucide="bar-chart-3"></i>
          <span>Daily Summary</span>
        </button>
      `
          : ''
      }
      <button type="button" class="profile-menu-item" id="profile-signout-btn">
        <i data-lucide="log-out"></i>
        <span>Sign Out</span>
      </button>
    `;
    TSmart.icons.refresh(menu);

    menu.querySelectorAll('[data-profile-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        menu.hidden = true;
        global.location.hash = `#/${btn.dataset.profileNav}`;
      });
    });

    const signOutBtn = menu.querySelector('#profile-signout-btn');
    if (signOutBtn) {
      signOutBtn.addEventListener('click', async () => {
        menu.hidden = true;
        await TSmart.auth.logout();
        TSmart.utils.showToast('Signed out.');
        global.location.hash = '#/login';
      });
    }
  }

  function syncBrandAndProfile() {
    const { shop, user } = TSmart.store;
    const set = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };
    set('sidebar-shop-name', shop.name);
    set('topbar-shop-name', shop.name);
    set('topbar-user-name', user.name);
    set('topbar-user-role', user.role);
    set('topbar-user-avatar', user.initials);
    renderProfileMenu();
  }

  function updateHeaderForRoute(route) {
    const item = NAV_ITEMS.find((n) => n.route === route) || NAV_ITEMS[0];
    const titleEl = document.getElementById('topbar-page-title');
    const subEl = document.getElementById('topbar-page-subtitle');
    if (titleEl) titleEl.textContent = item.label;
    if (subEl) subEl.textContent = item.subtitle;
    renderSidebarNav(item.route);
  }

  function initLayout() {
    const appEl = document.getElementById('app');
    const collapseBtn = document.getElementById('sidebar-collapse-btn');
    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    const backdrop = document.getElementById('sidebar-backdrop');
    const notifBtn = document.getElementById('notifications-btn');
    const notifMenu = document.getElementById('notifications-menu');
    const profileBtn = document.getElementById('profile-btn');
    const profileMenu = document.getElementById('profile-menu');

    // Restore sidebar collapsed state safely
    try {
      if (global.localStorage && localStorage.getItem('tsmart_sidebar_collapsed') === 'true') {
        appEl.classList.add('sidebar-collapsed');
      }
    } catch (_) {}

    function updateCollapseIcon() {
      const collapsed = appEl.classList.contains('sidebar-collapsed');
      collapseBtn.setAttribute('aria-expanded', String(!collapsed));
      collapseBtn.title = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
      collapseBtn.innerHTML = `<i data-lucide="${collapsed ? 'panel-left-open' : 'panel-left-close'}"></i>`;
      TSmart.icons.refresh(collapseBtn);
    }

    if (collapseBtn) {
      updateCollapseIcon();
      collapseBtn.addEventListener('click', () => {
        appEl.classList.toggle('sidebar-collapsed');
        const collapsed = appEl.classList.contains('sidebar-collapsed');
        try {
          if (global.localStorage) localStorage.setItem('tsmart_sidebar_collapsed', String(collapsed));
        } catch (_) {}
        updateCollapseIcon();
      });
    }

    const closeMobileSidebar = () => appEl.classList.remove('mobile-sidebar-open');
    if (mobileMenuBtn) {
      mobileMenuBtn.addEventListener('click', () => {
        appEl.classList.toggle('mobile-sidebar-open');
      });
    }
    if (backdrop) {
      backdrop.addEventListener('click', closeMobileSidebar);
    }
    document.getElementById('sidebar-nav').addEventListener('click', (e) => {
      if (e.target.closest('.nav-item')) closeMobileSidebar();
    });

    // Dropdown toggles
    function toggleMenu(btn, menu, otherBtn, otherMenu) {
      const opening = menu.hidden;
      otherMenu.hidden = true;
      otherBtn.setAttribute('aria-expanded', 'false');
      menu.hidden = !opening;
      btn.setAttribute('aria-expanded', String(opening));
    }

    notifBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleMenu(notifBtn, notifMenu, profileBtn, profileMenu);
    });

    profileBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleMenu(profileBtn, profileMenu, notifBtn, notifMenu);
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('#notifications-wrap')) {
        notifMenu.hidden = true;
        notifBtn.setAttribute('aria-expanded', 'false');
      }
      if (!e.target.closest('#profile-wrap')) {
        profileMenu.hidden = true;
        profileBtn.setAttribute('aria-expanded', 'false');
      }
    });

    syncBrandAndProfile();
    renderNotifications();
    TSmart.icons.refresh();
  }

  function setAuthShellMode(isAuthPage) {
    const appEl = document.getElementById('app');
    if (!appEl) return;
    appEl.classList.toggle('auth-mode', Boolean(isAuthPage));
  }

  TSmart.Layout = {
    NAV_ITEMS,
    init: initLayout,
    updateHeaderForRoute,
    syncBrandAndProfile,
    renderNotifications,
    setAuthShellMode
  };
})(window);
