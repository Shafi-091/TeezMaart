(function (global) {
  const TSmart = (global.TSmart = global.TSmart || {});
  const TOKEN_KEY = 'tsmart_auth_token';

  function getBaseUrl() {
  const env = global.TSMART_ENV || {};

  return String(
    env.API_BASE_URL || 'https://teezmaart.onrender.com/api'
  ).replace(/\/+$/, '');
}

  function getToken() {
    try {
      return global.localStorage.getItem(TOKEN_KEY) || '';
    } catch (_err) {
      return '';
    }
  }

  function setToken(token) {
    try {
      if (token) {
        global.localStorage.setItem(TOKEN_KEY, token);
      } else {
        global.localStorage.removeItem(TOKEN_KEY);
      }
    } catch (_err) {
      // Ignore storage errors
    }
  }

  async function request(path, options = {}) {
    const url = `${getBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`;
    const token = getToken();
    const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

    const headers = {
      ...(options.headers || {})
    };

    if (!isFormData && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(url, {
      method: options.method || 'GET',
      headers,
      body: options.body
        ? isFormData
          ? options.body
          : typeof options.body === 'string'
            ? options.body
            : JSON.stringify(options.body)
        : undefined
    });

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await response.json() : null;

    if (!response.ok) {
      const msg = data?.error || data?.message || `Request failed (${response.status})`;
      const err = new Error(msg);
      err.status = response.status;
      throw err;
    }

    return data;
  }

  TSmart.apiClient = {
    getBaseUrl,
    getToken,
    setToken,
    request,
    get: (path) => request(path, { method: 'GET' }),
    post: (path, body) => request(path, { method: 'POST', body }),
    put: (path, body) => request(path, { method: 'PUT', body }),
    patch: (path, body) => request(path, { method: 'PATCH', body }),
    del: (path) => request(path, { method: 'DELETE' })
  };
})(window);
