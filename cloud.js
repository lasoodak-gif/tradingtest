/* TradingTest cloud: real log in (Firebase Authentication) and a database (Cloud Firestore).
   It turns on only when window.TT_FIREBASE holds your Firebase web config (see index.html).
   Every page keeps saving to the browser as before; this file copies the saved data of the
   signed-in person to their own place in the database and brings it back on any device. */
(function () {
  'use strict';
  var CFG = window.TT_FIREBASE;
  if (!CFG || !CFG.apiKey || !CFG.projectId) { window.TTCloud = null; return; }
  var V = '10.12.2', BASE = 'https://www.gstatic.com/firebasejs/' + V + '/';
  var SYNC = /^(tradingtest_users$|tradingtest_connected_|tt_accounts_v1$|tt_closed_v1$|tjdc_|tt_newkind$)/;
  var LS = window.localStorage, origSet = Storage.prototype.setItem, origRemove = Storage.prototype.removeItem;
  var auth = null, db = null, pending = {}, flushT = null, muted = 0;
  var C = window.TTCloud = { enabled: true, user: null, failed: false, lastError: '' };

  function load(src) { return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.async = false; s.onload = res; s.onerror = function () { rej(new Error('Could not load ' + src)); }; document.head.appendChild(s); }); }
  function localKeys() { var out = []; for (var i = 0; i < LS.length; i++) { var k = LS.key(i); if (k && SYNC.test(k)) out.push(k); } return out; }
  function kv(uid) { return db.collection('users').doc(uid).collection('kv'); }
  function setLocal(k, v) { muted++; try { origSet.call(LS, k, v); } finally { muted--; } }
  function removeLocal(k) { muted++; try { origRemove.call(LS, k); } finally { muted--; } }
  function clean(k, v) {
    if (k !== 'tradingtest_users' || v == null) return v;
    try { var a = JSON.parse(v) || []; a = a.filter(function (x) { return !C.user || !x.email || String(x.email).toLowerCase() === String(C.user.email || '').toLowerCase(); }).map(function (x) { var y = Object.assign({}, x); delete y.password; return y; }); return JSON.stringify(a); } catch (e) { return v; }
  }

  // Copy changes to the database a moment after they happen
  Storage.prototype.setItem = function (k, v) { origSet.call(this, k, v); if (this === LS && !muted && C.user && SYNC.test(k)) queue(k); };
  Storage.prototype.removeItem = function (k) { origRemove.call(this, k); if (this === LS && !muted && C.user && SYNC.test(k)) queue(k); };
  function queue(k) { pending[k] = 1; clearTimeout(flushT); flushT = setTimeout(flush, 1200); }
  function flush() {
    var u = C.user; if (!u) return Promise.resolve();
    var keys = Object.keys(pending); pending = {};
    return Promise.all(keys.map(function (k) {
      var v = clean(k, LS.getItem(k)), ref = kv(u.uid).doc(k);
      if (v == null) return ref.delete();
      if (v.length > 900000) { C.lastError = 'Too much data in "' + k + '" to save online.'; console.warn('[TradingTest cloud]', C.lastError); return null; }
      return ref.set({ v: v, t: firebase.firestore.FieldValue.serverTimestamp() });
    })).catch(function (e) { C.lastError = String(e && e.message || e); console.warn('[TradingTest cloud] save failed', e); });
  }
  window.addEventListener('pagehide', function () { if (Object.keys(pending).length) flush(); });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden' && Object.keys(pending).length) flush(); });

  // Bring the person's data to this browser. A first log in on a device with no online data uploads what is here.
  function pull(u) {
    return kv(u.uid).get().then(function (snap) {
      if (snap.empty) { localKeys().forEach(function (k) { pending[k] = 1; }); return flush(); }
      localKeys().forEach(removeLocal);
      snap.forEach(function (d) { var x = d.data(); if (x && typeof x.v === 'string') setLocal(d.id, x.v); });
    });
  }

  var bootDone;
  C.ready = load(BASE + 'firebase-app-compat.js').then(function () { return Promise.all([load(BASE + 'firebase-auth-compat.js'), load(BASE + 'firebase-firestore-compat.js')]); }).then(function () {
    firebase.initializeApp(CFG); auth = firebase.auth(); db = firebase.firestore();
    return new Promise(function (res) {
      var first = true;
      auth.onAuthStateChanged(function (u) {
        C.user = u || null;
        if (first) { first = false; (u ? pull(u).catch(function () {}) : Promise.resolve()).then(res, res); }
      });
    });
  }).catch(function (e) { C.failed = true; C.lastError = String(e && e.message || e); console.warn('[TradingTest cloud] off:', e); });

  function nice(e) {
    var c = e && e.code || '';
    var M = {
      'auth/email-already-in-use': 'This Gmail already has a TradingTest account. Log in instead.',
      'auth/invalid-email': 'Enter a valid Gmail address.',
      'auth/weak-password': 'Choose a stronger password (at least 8 characters with a letter and a number).',
      'auth/invalid-credential': 'Username or password is incorrect.',
      'auth/wrong-password': 'Username or password is incorrect.',
      'auth/user-not-found': 'Username or password is incorrect.',
      'auth/too-many-requests': 'Too many tries. Wait a few minutes, then try again.',
      'auth/network-request-failed': 'No internet connection. Check your network and try again.',
      'tt/username-taken': 'That username is taken. Choose another.',
      'tt/no-user': 'Username or password is incorrect.'
    };
    return M[c] || (e && e.message) || 'Something went wrong. Try again.';
  }
  function fail(code) { var e = new Error(code); e.code = code; return Promise.reject(e); }
  C.nice = nice;

  C.register = function (o) {
    var name = String(o.username || '').trim().toLowerCase(), ref;
    return C.ready.then(function () {
      if (C.failed) throw new Error('Online accounts are not available right now.');
      ref = db.collection('usernames').doc(name);
      return ref.get();
    }).then(function (d) {
      if (d.exists) return fail('tt/username-taken');
      return auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).then(function () { return auth.createUserWithEmailAndPassword(o.email, o.password); });
    }).then(function (cred) {
      C.user = cred.user;
      return ref.set({ uid: cred.user.uid, email: o.email.toLowerCase() }).catch(function (e) { return cred.user.delete().then(function () { C.user = null; throw (e.code === 'permission-denied' ? Object.assign(new Error('x'), { code: 'tt/username-taken' }) : e); }); })
        .then(function () { try { cred.user.sendEmailVerification(); } catch (x) {} return cred.user; });
    });
  };
  C.login = function (id, password, remember) {
    var email;
    return C.ready.then(function () {
      if (C.failed) throw new Error('Online accounts are not available right now.');
      id = String(id || '').trim();
      if (id.indexOf('@') > 0) return id.toLowerCase();
      return db.collection('usernames').doc(id.toLowerCase()).get().then(function (d) { if (!d.exists) return fail('tt/no-user'); return d.data().email; });
    }).then(function (em) {
      email = em;
      return auth.setPersistence(remember ? firebase.auth.Auth.Persistence.LOCAL : firebase.auth.Auth.Persistence.SESSION);
    }).then(function () { return auth.signInWithEmailAndPassword(email, password); }).then(function (cred) {
      C.user = cred.user; return pull(cred.user).then(function () { return cred.user; });
    });
  };
  C.reset = function (email) { return C.ready.then(function () { return auth.sendPasswordResetEmail(String(email).trim().toLowerCase()); }); };
  C.logout = function () {
    return flush().then(function () { return auth ? auth.signOut() : null; }).then(function () { C.user = null; localKeys().forEach(removeLocal); });
  };
  C.save = function () { localKeys().forEach(function (k) { pending[k] = 1; }); return flush(); };
})();
