(function (global) {
  const TSmart = (global.TSmart = global.TSmart || {});

  function authShellHtml(title, subtitle, bodyHtml) {
    const { escapeHtml } = TSmart.utils;
    return `
      <div class="auth-page-wrap">
        <div class="card auth-card" style="box-shadow:0 16px 40px -12px rgba(15, 23, 42, 0.14);border:1px solid var(--border);">
          <div class="card-body" style="padding:30px 28px;">
            <div style="display:flex;align-items:center;gap:12px;margin-bottom:22px;padding-bottom:16px;border-bottom:1px solid var(--border);">
              <span class="brand-mark" style="width:40px;height:40px;">
                <i data-lucide="shirt"></i>
              </span>
              <div>
                <div style="font-size:17px;font-weight:700;letter-spacing:-0.01em;color:var(--text-primary);">T SMART</div>
                <div style="font-size:12px;color:var(--text-muted);">Retail Billing & Inventory Suite</div>
              </div>
            </div>

            <h1 style="font-size:20px;font-weight:700;letter-spacing:-0.01em;color:var(--text-primary);">${escapeHtml(title)}</h1>
            <p style="font-size:13px;color:var(--text-muted);margin-top:4px;margin-bottom:20px;line-height:1.45;">${escapeHtml(subtitle)}</p>

            ${bodyHtml}
          </div>
        </div>
      </div>
    `;
  }

  function renderLoginPage(container) {
    let mode = 'login';
    const f = TSmart.forms;

    function draw() {
      const formHtml =
        mode === 'login'
          ? `
            <div class="tabs-row" style="margin-bottom:18px;">
              <button type="button" class="tab-btn active" data-auth-mode="login">Sign In</button>
              <button type="button" class="tab-btn" data-auth-mode="signup">Create Shop Account</button>
            </div>
            <form id="auth-login-form" style="display:flex;flex-direction:column;gap:14px;">
              ${f.renderInput({ name: 'email', label: 'Email Address', type: 'email', placeholder: 'owner@yourshop.com', required: true })}
              ${f.renderInput({ name: 'password', label: 'Password', type: 'password', placeholder: 'Enter your password', required: true })}
              <div id="auth-error-box" style="display:none;padding:10px 12px;border-radius:8px;background:var(--danger-soft);color:var(--danger);font-size:12.5px;font-weight:500;"></div>
              <button type="submit" id="auth-submit-btn" class="btn btn-primary" style="width:100%;margin-top:4px;height:40px;font-weight:600;">Sign In to POS</button>
              <div style="text-align:center;margin-top:4px;">
                <a href="/forgot-password" style="font-size:12.5px;color:var(--primary);font-weight:500;">Forgot your password?</a>
              </div>
            </form>
          `
          : `
            <div class="tabs-row" style="margin-bottom:18px;">
              <button type="button" class="tab-btn" data-auth-mode="login">Sign In</button>
              <button type="button" class="tab-btn active" data-auth-mode="signup">Create Shop Account</button>
            </div>
            <form id="auth-signup-form" style="display:flex;flex-direction:column;gap:14px;">
              ${f.renderInput({ name: 'shopName', label: 'Shop Name', placeholder: 'e.g. Urban Tees Studio', required: true })}
              ${f.renderInput({ name: 'fullName', label: 'Owner Name', placeholder: 'e.g. Arjun Kumar', required: true })}
              ${f.renderInput({ name: 'email', label: 'Owner Email', type: 'email', placeholder: 'owner@yourshop.com', required: true })}
              ${f.renderInput({ name: 'password', label: 'Password (min 6 chars)', type: 'password', placeholder: 'Create strong password', required: true })}
              <div id="auth-error-box" style="display:none;padding:10px 12px;border-radius:8px;background:var(--danger-soft);color:var(--danger);font-size:12.5px;font-weight:500;"></div>
              <button type="submit" id="auth-submit-btn" class="btn btn-primary" style="width:100%;margin-top:4px;height:40px;font-weight:600;">Create Shop & Sign In</button>
            </form>
          `;

      container.innerHTML = authShellHtml(
        mode === 'login' ? 'Welcome back' : 'Set up your shop',
        mode === 'login'
          ? 'Sign in to access counter billing, inventory, and sales reports.'
          : 'Create an isolated shop workspace with an Owner account.',
        formHtml
      );

      TSmart.icons.refresh(container);

      container.querySelectorAll('[data-auth-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          mode = btn.dataset.authMode;
          draw();
        });
      });

      const errBox = container.querySelector('#auth-error-box');
      const submitBtn = container.querySelector('#auth-submit-btn');
      const showError = (msg) => {
        errBox.style.display = 'block';
        errBox.textContent = msg;
      };

      const loginForm = container.querySelector('#auth-login-form');
      if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          errBox.style.display = 'none';
          const fd = new FormData(loginForm);
          const originalLabel = submitBtn.textContent;
          submitBtn.disabled = true;
          submitBtn.textContent = 'Signing in...';
          try {
            await TSmart.auth.login(fd.get('email'), fd.get('password'));
            await TSmart.api.syncAllShopData();
            TSmart.Layout.syncBrandAndProfile();
            TSmart.navigate(TSmart.auth.isOwner() ? '/dashboard' : '/billing');
          } catch (err) {
            showError(err?.message || 'Sign in failed.');
          } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = originalLabel;
          }
        });
      }

      const signupForm = container.querySelector('#auth-signup-form');
      if (signupForm) {
        signupForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          errBox.style.display = 'none';
          const fd = new FormData(signupForm);
          const originalLabel = submitBtn.textContent;
          submitBtn.disabled = true;
          submitBtn.textContent = 'Creating shop...';
          try {
            await TSmart.auth.registerShopOwner({
              shopName: fd.get('shopName'),
              fullName: fd.get('fullName'),
              email: fd.get('email'),
              password: fd.get('password')
            });
            await TSmart.api.syncAllShopData();
            TSmart.Layout.syncBrandAndProfile();
            TSmart.navigate('/dashboard');
          } catch (err) {
            showError(err?.message || 'Could not create shop account.');
          } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = originalLabel;
          }
        });
      }
    }

    draw();
  }

  function renderForgotPasswordPage(container) {
    const f = TSmart.forms;
    container.innerHTML = authShellHtml(
      'Reset your password',
      'Enter your registered email to request a password reset.',
      `
        <form id="forgot-form" style="display:flex;flex-direction:column;gap:14px;">
          ${f.renderInput({ name: 'email', label: 'Registered Email', type: 'email', placeholder: 'owner@yourshop.com', required: true })}
          <div id="forgot-msg" style="display:none;padding:10px 12px;border-radius:8px;font-size:12.5px;font-weight:500;"></div>
          <button type="submit" class="btn btn-primary" style="width:100%;height:40px;font-weight:600;">Send Reset Request</button>
          <div style="text-align:center;">
            <a href="/login" style="font-size:12.5px;color:var(--primary);font-weight:500;">Back to Sign In</a>
          </div>
        </form>
      `
    );
    TSmart.icons.refresh(container);

    const form = container.querySelector('#forgot-form');
    const msg = container.querySelector('#forgot-msg');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = new FormData(form).get('email');
      try {
        await TSmart.auth.requestPasswordReset(email);
        msg.style.display = 'block';
        msg.style.background = 'var(--success-soft)';
        msg.style.color = 'var(--success)';
        msg.textContent = 'Password reset instructions prepared. Contact your administrator or check your email.';
      } catch (err) {
        msg.style.display = 'block';
        msg.style.background = 'var(--danger-soft)';
        msg.style.color = 'var(--danger)';
        msg.textContent = err?.message || 'Could not process reset request.';
      }
    });
  }

  function renderResetPasswordPage(container) {
    const f = TSmart.forms;
    container.innerHTML = authShellHtml(
      'Set new password',
      'Choose a new password for your T SMART account.',
      `
        <form id="reset-form" style="display:flex;flex-direction:column;gap:14px;">
          ${f.renderInput({ name: 'password', label: 'New Password (min 6 chars)', type: 'password', required: true })}
          <div id="reset-msg" style="display:none;padding:10px 12px;border-radius:8px;font-size:12.5px;font-weight:500;"></div>
          <button type="submit" class="btn btn-primary" style="width:100%;height:40px;font-weight:600;">Update Password</button>
        </form>
      `
    );
    TSmart.icons.refresh(container);

    const form = container.querySelector('#reset-form');
    const msg = container.querySelector('#reset-msg');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const pw = new FormData(form).get('password');
      try {
        const searchParams = new URLSearchParams(global.location.search || (global.location.hash.split('?')[1] || ''));
        const token = searchParams.get('token') || '';
        await TSmart.auth.updatePassword(pw, token);
        TSmart.utils.showToast('Password updated. Please sign in.');
        await TSmart.auth.logout();
        TSmart.navigate('/login');
      } catch (err) {
        msg.style.display = 'block';
        msg.style.background = 'var(--danger-soft)';
        msg.style.color = 'var(--danger)';
        msg.textContent = err?.message || 'Password update failed.';
      }
    });
  }

  TSmart.pages = TSmart.pages || {};
  TSmart.pages.login = renderLoginPage;
  TSmart.pages['forgot-password'] = renderForgotPasswordPage;
  TSmart.pages['reset-password'] = renderResetPasswordPage;
  TSmart.pages.onboarding = renderLoginPage;
})(window);
