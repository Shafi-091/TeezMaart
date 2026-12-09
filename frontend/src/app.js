(function (global) {
  const TSmart = (global.TSmart = global.TSmart || {});

  const PUBLIC_ROUTES = ['login', 'forgot-password', 'reset-password', 'onboarding'];

  function getRouteFromPath() {
    const raw = (global.location.pathname || '/').replace(/^\/+|\/+$/g, '').split('?')[0].trim().toLowerCase();
    if (!raw) {
      return TSmart.auth.isAuthenticated() ? (TSmart.auth.isOwner() ? 'dashboard' : 'billing') : 'login';
    }
    return TSmart.pages[raw] ? raw : 'dashboard';
  }

  function navigate(path, options) {
    const target = path.startsWith('/') ? path : `/${path}`;
    const current = global.location.pathname + global.location.search;
    if (current !== target) {
      if (options && options.replace) {
        global.history.replaceState(null, '', target);
      } else {
        global.history.pushState(null, '', target);
      }
    }
    renderActiveRoute();
  }

  TSmart.navigate = navigate;

  function renderActiveRoute() {
    let route = getRouteFromPath();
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
      if (global.location.pathname !== `/${route}`) {
        navigate(`/${route}`, { replace: true });
        return;
      }
    }

    // Redirect authenticated users away from login/forgot-password
    if ((route === 'login' || route === 'forgot-password') && authed) {
      route = TSmart.auth.isOwner() ? 'dashboard' : 'billing';
      navigate(`/${route}`, { replace: true });
      return;
    }

    // Role-based route guard (Owner vs Cashier)
    if (!isPublic && !TSmart.auth.canAccessRoute(route)) {
      TSmart.utils.showToast('Owner access required for that section.');
      route = 'billing';
      navigate('/billing', { replace: true });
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

    if (global.location.hash && global.location.hash.startsWith('#/')) {
      global.history.replaceState(null, '', global.location.hash.slice(1));
    } else if (global.location.pathname === '/' || !global.location.pathname) {
      const initialRoute = TSmart.auth.isAuthenticated() ? (TSmart.auth.isOwner() ? '/dashboard' : '/billing') : '/login';
      global.history.replaceState(null, '', initialRoute);
    }

    document.addEventListener('click', (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = e.target.closest('a[href]');
      if (!link || link.target === '_blank' || link.hasAttribute('download')) return;
      if (link.origin === global.location.origin && link.pathname.startsWith('/')) {
        e.preventDefault();
        navigate(link.pathname + link.search);
      }
    });

    renderActiveRoute();
    global.addEventListener('popstate', renderActiveRoute);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})(window);
