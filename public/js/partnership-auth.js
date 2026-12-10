(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const gate = $('partnerAuthGate');
  const content = $('partnerApplicationContent');
  const loginForm = $('partnerLoginForm');
  const signupForm = $('partnerSignupForm');
  const loginMode = $('partnerLoginMode');
  const signupMode = $('partnerSignupMode');
  const authStatus = $('partnerAuthStatus');
  const authMessage = $('partnerAuthMessage');
  const accountEmail = $('partnerAccountEmail');
  const loginEmail = $('partnerLoginEmail');
  const loginPassword = $('partnerLoginPassword');
  const signupName = $('partnerSignupName');
  const signupEmail = $('partnerSignupEmail');
  const signupPassword = $('partnerSignupPassword');

  if (!gate || !content || typeof firebase === 'undefined') return;

  const setMessage = (message, type = 'error') => {
    if (!authMessage) return;
    authMessage.textContent = message || '';
    authMessage.dataset.type = type;
    authMessage.classList.toggle('show', Boolean(message));
  };

  const setBusy = (form, busy, label) => {
    const button = form?.querySelector('button[type="submit"]');
    if (!button) return;
    if (busy) {
      button.dataset.defaultLabel = button.textContent;
      button.textContent = label;
      button.disabled = true;
    } else {
      button.textContent = button.dataset.defaultLabel || button.textContent;
      button.disabled = false;
    }
  };

  const switchMode = mode => {
    const signup = mode === 'signup';
    loginMode?.classList.toggle('hidden', signup);
    signupMode?.classList.toggle('hidden', !signup);
    setMessage('');
    (signup ? signupName : loginEmail)?.focus();
  };

  const showAuthenticated = user => {
    gate.classList.add('hidden');
    content.classList.remove('hidden');
    content.removeAttribute('aria-hidden');
    if (accountEmail) accountEmail.textContent = user?.email || '';
    setMessage('');
  };

  const showUnauthenticated = () => {
    gate.classList.remove('hidden');
    content.classList.add('hidden');
    content.setAttribute('aria-hidden', 'true');
  };

  const friendlyError = error => {
    const code = error?.code || '';
    const messages = {
      'auth/invalid-credential': 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
      'auth/invalid-email': 'أدخلي بريدًا إلكترونيًا صحيحًا.',
      'auth/email-already-in-use': 'هذا البريد مسجل بالفعل. سجّلي الدخول بدلًا من إنشاء حساب جديد.',
      'auth/weak-password': 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.',
      'auth/too-many-requests': 'تم إيقاف المحاولات مؤقتًا. حاولي مرة أخرى بعد قليل.',
      'auth/popup-closed-by-user': 'أغلقتِ نافذة Google قبل اكتمال الدخول.'
    };
    return messages[code] || error?.message || 'تعذر إتمام العملية. حاولي مرة أخرى.';
  };

  loginMode?.querySelector('[data-switch="signup"]')?.addEventListener('click', () => switchMode('signup'));
  signupMode?.querySelector('[data-switch="login"]')?.addEventListener('click', () => switchMode('login'));

  loginMode?.querySelector('[data-action="forgot"]')?.addEventListener('click', async event => {
    event.preventDefault();
    const email = loginEmail?.value.trim();
    if (!email) return setMessage('اكتبي بريدك الإلكتروني أولًا لإرسال رابط الاستعادة.');
    try {
      await firebase.auth().sendPasswordResetEmail(email);
      setMessage('أرسلنا رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني.', 'success');
    } catch (error) {
      setMessage(friendlyError(error));
    }
  });

  loginForm?.addEventListener('submit', async event => {
    event.preventDefault();
    setMessage('');
    setBusy(loginForm, true, 'جارٍ تسجيل الدخول…');
    try {
      await firebase.auth().signInWithEmailAndPassword(loginEmail.value.trim(), loginPassword.value);
    } catch (error) {
      setMessage(friendlyError(error));
      setBusy(loginForm, false);
    }
  });

  signupForm?.addEventListener('submit', async event => {
    event.preventDefault();
    setMessage('');
    setBusy(signupForm, true, 'جارٍ إنشاء الحساب…');
    try {
      const credential = await firebase.auth().createUserWithEmailAndPassword(signupEmail.value.trim(), signupPassword.value);
      const displayName = signupName.value.trim();
      if (displayName) await credential.user.updateProfile({ displayName });
      await firebase.firestore().collection('users').doc(credential.user.uid).set({
        email: credential.user.email || signupEmail.value.trim(),
        displayName: displayName || credential.user.email?.split('@')[0] || '',
        role: 'user',
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
    } catch (error) {
      setMessage(friendlyError(error));
      setBusy(signupForm, false);
    }
  });

  document.querySelectorAll('[data-partner-google]').forEach(button => {
    button.addEventListener('click', async () => {
      setMessage('');
      button.disabled = true;
      try {
        await firebase.auth().signInWithPopup(new firebase.auth.GoogleAuthProvider());
      } catch (error) {
        setMessage(friendlyError(error));
        button.disabled = false;
      }
    });
  });

  firebase.auth().onAuthStateChanged(user => {
    if (user) {
      showAuthenticated(user);
      if (authStatus) authStatus.classList.add('show');
    } else {
      showUnauthenticated();
      if (authStatus) authStatus.classList.remove('show');
    }
  });
})();
