(function (global) {
  const TSmart = (global.TSmart = global.TSmart || {});

  const PUBLIC_ROUTES = ['login', 'forgot-password', 'reset-password', 'onboarding'];

  function getRouteFromHash() {
    const raw = (global.location.hash || '#/login').replace(/^#\/?/, '').split('?')[0].trim().toLowerCase();
    return TSmart.pages[raw] ? raw : 'dashboard';
  }

  function renderActiveRoute() {
    let route = getRouteFromHash();
    const container = document.getElementById('page-content');
    if (!container) return;

    const isPublic = PUBLIC_ROUTES.includes(route);
    const authed = TSmart.auth.isAuthenticated();

    // Protected route enforcement
    if (!isPublic && !authed) {
      if (TSmart.store.auth.session && !TSmart.store.auth.profile) {
        route = 'onboarding';
      } else {
        route = 'login';
      }
      if (global.location.hash !== `#/${route}`) {
        global.location.hash = `#/${route}`;
        return;
      }
    }

    // Redirect authenticated users away from login/forgot-password
    if ((route === 'login' || route === 'forgot-password') && authed) {
      route = TSmart.auth.isOwner() ? 'dashboard' : 'billing';
      global.location.hash = `#/${route}`;
      return;
    }

    // Role-based route guard (Owner vs Cashier)
    if (!isPublic && !TSmart.auth.canAccessRoute(route)) {
      TSmart.utils.showToast('Owner access required for that section.');
      route = 'billing';
      global.location.hash = '#/billing';
      return;
    }

    TSmart.Layout.setAuthShellMode(PUBLIC_ROUTES.includes(route));
    if (!PUBLIC_ROUTES.includes(route)) {
      TSmart.Layout.updateHeaderForRoute(route);
      TSmart.Layout.syncBrandAndProfile();
    }

    container.innerHTML = '';
    TSmart.pages[route](container);
    container.focus({ preventScroll: true });
  }

  async function bootstrap() {
    TSmart.Layout.init();
    const container = document.getElementById('page-content');

    if (TSmart.apiClient.getToken()) {
      if (container) {
        container.innerHTML = `<div class="card empty-state"><i data-lucide="loader-2"></i><div class="empty-state-title">Loading your shop workspace...</div></div>`;
        TSmart.icons.refresh(container);
      }
      try {
        const res = await TSmart.auth.loadCurrentSessionProfile();
        if (res && res.profile) {
          await TSmart.api.syncAllShopData();
        }
      } catch (err) {
        console.error('Session initialization failed:', err);
      }
    }

    if (!global.location.hash) {
      global.location.hash = TSmart.auth.isAuthenticated() ? '#/dashboard' : '#/login';
    }

    renderActiveRoute();
    global.addEventListener('hashchange', renderActiveRoute);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})(window);
