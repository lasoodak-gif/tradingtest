/* TradingTest site runtime.
   Draws the site's screens from the same .dc.html files as the TradingTest design,
   with React, so every screen keeps its exact look and behaviour. */
(function () {
  'use strict';
  try { var hn = location.hostname; if (!/claude\.ai$|claudeusercontent\.com$|^localhost$|^127\./.test(hn) && location.protocol.indexOf('http') === 0) window.TT_SITE = location.origin + location.pathname.replace(/index\.html$/, ''); if (!window.TT_DATA) window.TT_DATA = { oanda: window.TT_OANDA_URL || '', label: window.TT_DATA_LABEL || '', poll: window.TT_DATA_POLL || 0, quotePoll: window.TT_DATA_QUOTES || 0 }; } catch (e) {}
  var R = window.React, RD = window.ReactDOM, h = R.createElement, Fragment = R.Fragment;
  var VOID = { area: 1, base: 1, br: 1, col: 1, embed: 1, hr: 1, img: 1, input: 1, link: 1, meta: 1, param: 1, source: 1, track: 1, wbr: 1 };
  var RAW = { style: 1, script: 1 };
  var ATTR = { 'class': 'className', 'for': 'htmlFor', tabindex: 'tabIndex', readonly: 'readOnly', maxlength: 'maxLength', minlength: 'minLength', colspan: 'colSpan', rowspan: 'rowSpan', autocomplete: 'autoComplete', autofocus: 'autoFocus', inputmode: 'inputMode', contenteditable: 'contentEditable', crossorigin: 'crossOrigin', srcset: 'srcSet', enterkeyhint: 'enterKeyHint', spellcheck: 'spellCheck', novalidate: 'noValidate', allowfullscreen: 'allowFullScreen', playsinline: 'playsInline', autoplay: 'autoPlay', datetime: 'dateTime', frameborder: 'frameBorder', 'accept-charset': 'acceptCharset', 'http-equiv': 'httpEquiv' };
  var SVGCASE = { viewbox: 'viewBox', preserveaspectratio: 'preserveAspectRatio', gradientunits: 'gradientUnits', gradienttransform: 'gradientTransform', patternunits: 'patternUnits', stddeviation: 'stdDeviation', markerwidth: 'markerWidth', markerheight: 'markerHeight', refx: 'refX', refy: 'refY', textlength: 'textLength', lengthadjust: 'lengthAdjust', pathlength: 'pathLength' };
  var SVGTAG = { lineargradient: 'linearGradient', radialgradient: 'radialGradient', clippath: 'clipPath', foreignobject: 'foreignObject', textpath: 'textPath', fegaussianblur: 'feGaussianBlur', feoffset: 'feOffset', femerge: 'feMerge', femergenode: 'feMergeNode', fecolormatrix: 'feColorMatrix', feblend: 'feBlend', fedropshadow: 'feDropShadow', fecomposite: 'feComposite', feflood: 'feFlood' };

  var entEl = document.createElement('textarea'), entCache = {};
  function decode(s) { if (s.indexOf('&') < 0) return s; if (entCache[s] != null) return entCache[s]; entEl.innerHTML = s; return (entCache[s] = entEl.value); }

  // ---------- HTML parser that keeps custom tags in place ----------
  function parse(src) {
    var root = { tag: '#root', attrs: [], kids: [] }, stack = [root], i = 0, n = src.length;
    function top() { return stack[stack.length - 1]; }
    while (i < n) {
      var lt = src.indexOf('<', i); if (lt < 0) lt = n;
      if (lt > i) top().kids.push({ text: src.slice(i, lt) });
      if (lt >= n) break;
      if (src.startsWith('<!--', lt)) { var ce = src.indexOf('-->', lt + 4); i = ce < 0 ? n : ce + 3; continue; }
      if (src[lt + 1] === '!' || src[lt + 1] === '?') { var de = src.indexOf('>', lt); i = de < 0 ? n : de + 1; continue; }
      if (src[lt + 1] === '/') { var ge = src.indexOf('>', lt), name = src.slice(lt + 2, ge).trim().toLowerCase(); for (var k = stack.length - 1; k > 0; k--) if (stack[k].tag === name) { stack.length = k; break; } i = ge + 1; continue; }
      var j = lt + 1, m = /^[a-zA-Z][\w:-]*/.exec(src.slice(j, j + 64));
      if (!m) { top().kids.push({ text: '<' }); i = lt + 1; continue; }
      var tagRaw = m[0], tag = tagRaw.toLowerCase(); j += tagRaw.length;
      var attrs = [], selfClose = false;
      while (j < n) {
        while (j < n && /\s/.test(src[j])) j++;
        if (src[j] === '>') { j++; break; }
        if (src[j] === '/' && src[j + 1] === '>') { selfClose = true; j += 2; break; }
        var an = /^[^\s=>\/]+/.exec(src.slice(j, j + 200)); if (!an) { j++; continue; }
        var key = an[0]; j += key.length; var val = null;
        while (j < n && /\s/.test(src[j])) j++;
        if (src[j] === '=') { j++; while (j < n && /\s/.test(src[j])) j++; var q = src[j];
          if (q === '"' || q === "'") { var e2 = src.indexOf(q, j + 1); val = src.slice(j + 1, e2); j = e2 + 1; }
          else { var uv = /^[^\s>]+/.exec(src.slice(j)); val = uv ? uv[0] : ''; j += val.length; } }
        attrs.push([key, val]);
      }
      var node = { tag: tag, rawTag: tagRaw, attrs: attrs, kids: [] };
      top().kids.push(node);
      if (RAW[tag]) { var re = src.toLowerCase().indexOf('</' + tag, j); node.kids.push({ text: src.slice(j, re < 0 ? n : re), raw: true }); i = re < 0 ? n : src.indexOf('>', re) + 1; continue; }
      if (!VOID[tag] && !selfClose) stack.push(node);
      i = j;
    }
    return root;
  }

  // ---------- holes ----------
  var HOLE = /\{\{\s*([^}]*?)\s*\}\}/g;
  function lookup(expr, sc) {
    if (expr === 'true') return true; if (expr === 'false') return false; if (expr === 'null') return null; if (expr === 'undefined') return undefined;
    if (/^-?\d+(\.\d+)?$/.test(expr)) return +expr;
    if (/^'.*'$|^".*"$/.test(expr)) return expr.slice(1, -1);
    var parts = expr.split('.'), v = sc[parts[0]];
    for (var i = 1; i < parts.length && v != null; i++) v = v[parts[i]];
    return v;
  }
  function compileValue(s) {
    if (s == null) return function () { return true; };
    var raw = decode(s), whole = /^\s*\{\{\s*([^}]*?)\s*\}\}\s*$/.exec(raw);
    if (whole) { var ex = whole[1]; return function (sc) { return lookup(ex, sc); }; }
    if (raw.indexOf('{{') < 0) return function () { return raw; };
    var segs = [], last = 0, mm; HOLE.lastIndex = 0;
    while ((mm = HOLE.exec(raw))) { segs.push(raw.slice(last, mm.index)); segs.push({ ex: mm[1] }); last = mm.index + mm[0].length; }
    segs.push(raw.slice(last));
    return function (sc) { var o = ''; for (var i = 0; i < segs.length; i++) { var x = segs[i]; if (typeof x === 'string') o += x; else { var v = lookup(x.ex, sc); o += v == null || v === false ? '' : v; } } return o; };
  }
  function camel(s) { return s.replace(/-([a-z])/g, function (_, c) { return c.toUpperCase(); }); }
  var styleCache = {};
  function styleObj(s) {
    if (typeof s !== 'string') return s; if (styleCache[s]) return styleCache[s];
    var o = {}, parts = [], depth = 0, cur = '', qch = '';
    for (var i = 0; i < s.length; i++) { var c = s[i]; if (qch) { if (c === qch) qch = ''; cur += c; continue; } if (c === '"' || c === "'") { qch = c; cur += c; continue; } if (c === '(') depth++; if (c === ')') depth--; if (c === ';' && depth <= 0) { parts.push(cur); cur = ''; continue; } cur += c; }
    parts.push(cur);
    parts.forEach(function (p) { var k = p.indexOf(':'); if (k < 0) return; var name = p.slice(0, k).trim(), val = p.slice(k + 1).trim(); if (!name || val === '') return; if (name.indexOf('--') === 0) o[name] = val; else o[name.toLowerCase().replace(/^-ms-/, 'ms-').replace(/-([a-z])/g, function (_, c) { return c.toUpperCase(); })] = val; });
    if (Object.keys(styleCache).length > 4000) styleCache = {};
    return (styleCache[s] = o);
  }

  // ---------- compile ----------
  var helmets = {};
  function compileKids(kids, file, svg) { var fns = []; kids.forEach(function (k) { var f = compileNode(k, file, svg); if (f) fns.push(f); }); return function (sc) { var out = []; for (var i = 0; i < fns.length; i++) { var r = fns[i](sc, i); if (r != null && r !== '') out.push(r); } return out; }; }
  function compileNode(node, file, svg) {
    if (node.text != null) {
      if (node.raw) { var t = node.text; return function () { return t; }; }
      var txt = node.text;
      if (txt.indexOf('{{') < 0) { var d = decode(txt); return function () { return d; }; }
      var fv = compileValue(txt);
      return function (sc) { var v = fv(sc); if (v == null || v === false || v === true) return ''; return typeof v === 'object' ? '' : String(v); };
    }
    var tag = node.tag, A = {}; node.attrs.forEach(function (a) { A[a[0]] = a[1]; });
    if (tag === 'helmet') {
      if (!helmets[file]) { helmets[file] = 1; node.kids.forEach(function (k) { if (!k.tag) return; if (k.tag === 'link') { var href = decode(k.attrs.filter(function (a) { return a[0] === 'href'; }).map(function (a) { return a[1]; })[0] || ''); if (document.querySelector('link[href="' + href.replace(/"/g, '\\"') + '"]')) return; } var el = document.createElement(k.tag); k.attrs.forEach(function (a) { el.setAttribute(a[0], a[1] == null ? '' : decode(a[1])); }); if (k.kids[0] && k.kids[0].text != null) el.textContent = k.kids[0].text; el.setAttribute('data-dc-file', file); document.head.appendChild(el); }); }
      return null;
    }
    if (tag === 'sc-if') { var cv = compileValue(A.value), ck = compileKids(node.kids, file, svg); return function (sc, ix) { return cv(sc) ? h(Fragment, { key: 'i' + ix }, ck(sc)) : null; }; }
    if (tag === 'sc-for') {
      var lv = compileValue(A.list), as = A.as || 'item', fk = compileKids(node.kids, file, svg);
      return function (sc, ix) { var list = lv(sc); if (!list || !list.length) return null; var out = []; for (var i = 0; i < list.length; i++) { var s2 = Object.create(sc); s2[as] = list[i]; s2.$index = i; out.push(h(Fragment, { key: i }, fk(s2))); } return h(Fragment, { key: 'f' + ix }, out); };
    }
    if (tag === 'dc-import') {
      var nm = A.name, pf = []; node.attrs.forEach(function (a) { if (a[0] === 'name' || /^hint-/.test(a[0])) return; pf.push([camel(a[0]), compileValue(a[1])]); });
      var hint = (A['hint-size'] || '').split(',');
      return function (sc, ix) { var props = { key: 'd' + ix }; pf.forEach(function (p) { props[p[0]] = p[1](sc); }); var C = DC.get(nm); if (!C) { DC.load(nm); return h('div', { key: 'd' + ix, style: { width: hint[0] || '100%', minHeight: hint[1] || '40px' } }); } return h(C, props); };
    }
    var inSvg = svg || tag === 'svg', props = [];
    node.attrs.forEach(function (a) {
      var k = a[0]; if (/^hint-/.test(k)) return;
      var lk = k.toLowerCase();
      if (ATTR[lk]) k = ATTR[lk]; else if (inSvg && SVGCASE[lk]) k = SVGCASE[lk];
      props.push([k, compileValue(a[1])]);
    });
    var kidsF = VOID[tag] || tag === 'textarea' ? null : compileKids(node.kids, file, inSvg && tag !== 'foreignobject');
    var elTag = SVGTAG[tag] || tag;
    if (tag === 'textarea' && node.kids[0] && node.kids[0].text && node.kids[0].text.trim() && !A.value) props.push(['defaultValue', compileValue(node.kids[0].text)]);
    return function (sc, ix) {
      var o = { key: ix };
      for (var i = 0; i < props.length; i++) {
        var k = props[i][0], v = props[i][1](sc);
        if (/^on[A-Z]/.test(k)) { if (typeof v === 'function') o[k] = v; continue; }
        if (k === 'style') { o.style = styleObj(v); continue; }
        if (k === 'ref') { if (typeof v === 'function' || (v && typeof v === 'object')) o.ref = v; continue; }
        if ((k === 'checked' || k === 'disabled' || k === 'selected' || k === 'readOnly' || k === 'hidden' || k === 'open' || k === 'required' || k === 'multiple' || k === 'autoFocus') && typeof v === 'string') v = v !== 'false';
        if (k === 'value' && v == null) v = '';
        o[k] = v;
      }
      if (o.value !== undefined && (tag === 'input' || tag === 'textarea' || tag === 'select') && !o.onChange && !o.onInput && !o.readOnly) { o.defaultValue = o.value; delete o.value; }
      if (o.checked !== undefined && tag === 'input' && !o.onChange && !o.onClick) { o.defaultChecked = o.checked; delete o.checked; }
      if (tag === 'a' && typeof o.href === 'string' && /\.dc\.html(#.*)?$/.test(o.href)) { o['data-dc-link'] = '1'; o.href = '#' + o.href.replace(/^.*\//, '').replace(/\.dc\.html.*$/, '').replace(/Mobile$/, '').toLowerCase(); }
      return h(elTag, o, kidsF ? kidsF(sc) : undefined);
    };
  }


  // ---------- Real calls (our own WebRTC: video goes straight between browsers; Firebase only passes the hand-shake) ----------
  window.TTDaily = (function () {
    var ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
    var ST = 45000, cur = null;
    function nm() { try { var se = JSON.parse(window.localStorage.getItem('tradingtest_session') || 'null'); if (se && se.username) return se.username; } catch (e) {} return 'Guest'; }
    function E(tag, css, txt) { var d = document.createElement(tag); if (css) d.style.cssText = css; if (txt != null) d.textContent = txt; return d; }
    function ini(n) { return String(n || '?').trim().split(/\s+/).map(function (w) { return w[0]; }).join('').slice(0, 2).toUpperCase() || '?'; }
    function gather(pc) { return new Promise(function (res) { if (pc.iceGatheringState === 'complete') return res(); var t = setTimeout(res, 2500); pc.addEventListener('icegatheringstatechange', function () { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } }); }); }
    var BTN = 'min-width:48px;height:44px;padding:0 14px;border-radius:22px;border:1px solid #2A3342;background:#151B26;color:#E8ECF2;font:600 13px Inter,sans-serif;cursor:pointer;display:inline-flex;align-items:center;gap:6px';

    function Call(el, room, o) {
      var C = this; C.o = o; C.room = room; C.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      C.name = o.name || nm(); C.mic = !o.audioOff; C.cam = !o.videoOff; C.sh = false; C.peers = {}; C.info = {}; C.dead = false;
      C.live = !!(window.TT_DAILY && window.TT_DAILY.live && String(window.TT_DAILY.live).replace(/.*\//, '') === room);
      C.viewer = C.live && o.videoOff && o.audioOff;
      C.tracks = { a: null, v: null, s: null };
      var root = C.root = E('div', 'position:absolute;inset:0;display:flex;flex-direction:column;background:#0A0D12;font-family:Inter,sans-serif;color:#E8ECF2;z-index:3');
      C.note = E('div', 'position:absolute;left:50%;top:12px;transform:translateX(-50%);padding:6px 12px;border-radius:14px;background:rgba(21,27,38,.9);font-size:12px;color:#C9D1DE;z-index:2;white-space:nowrap;max-width:92%;overflow:hidden;text-overflow:ellipsis', 'Connecting…');
      C.grid = E('div', 'flex:1;min-height:0;display:grid;gap:8px;padding:10px');
      var bar = E('div', 'display:flex;justify-content:center;flex-wrap:wrap;gap:8px;padding:8px 10px 12px');
      function b(lbl, fn, red) { var x = E('button', BTN + (red ? ';background:#C8372D;border-color:#C8372D' : ''), lbl); x.type = 'button'; x.onclick = fn; bar.appendChild(x); return x; }
      C.bMic = b('', function () { C.setMic(!C.mic); });
      C.bCam = b('', function () { C.setCam(!C.cam); });
      if (navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia && !(C.live && C.viewer)) C.bSh = b('Share screen', function () { C.sh ? C.stopShare() : C.share(); });
      b(C.live ? 'Copy live link' : 'Copy invite link', function (ev) { var u = location.origin + location.pathname + (C.live ? '#live' : '#meeting'), t = ev.currentTarget, old = t.textContent; (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(function () { t.textContent = 'Link copied ✓'; }, function () { window.prompt('Copy this link', u); }).then(function () { setTimeout(function () { t.textContent = old; }, 1800); }); });
      b('Full screen', function () { if (document.fullscreenElement) document.exitFullscreen(); else if (root.requestFullscreen) root.requestFullscreen().catch(function () {}); });
      b('Leave', function () { C.end(); if (o.onLeave) o.onLeave(); }, true);
      root.appendChild(C.note); root.appendChild(C.grid); root.appendChild(bar); el.appendChild(root);
      C.localV = E('video'); C.localV.muted = true; C.localV.playsInline = true; C.localV.autoplay = true;
      C.paintBtns();
    }
    var P = Call.prototype;
    P.paintBtns = function () { this.bMic.textContent = this.mic ? '🎤 Mute' : '🔇 Unmute'; this.bCam.textContent = this.cam ? '📷 Camera off' : '📷 Camera on'; if (this.bSh) { this.bSh.textContent = this.sh ? 'Stop sharing' : '🖥 Share screen'; this.bSh.style.background = this.sh ? '#1E6B45' : '#151B26'; } };
    P.err = function (m) { if (this.dead) return; this.end(); if (this.o.onError) this.o.onError(m); };
    P.start = function () {
      var C = this;
      if (!window.RTCPeerConnection) return Promise.reject(C.err('this browser cannot make video calls') || new Error('no webrtc'));
      if (!window.TTCloud || !window.TTCloud.ready) { C.err('the call needs the TradingTest database (Firebase), which is not set up on this site'); return Promise.reject(new Error('no cloud')); }
      return window.TTCloud.ready.then(function () {
        if (C.dead) return;
        C.db = firebase.firestore(); C.R = C.db.collection('rtc').doc(C.room);
        return C.getMedia(C.mic, C.cam).then(function () {
          if (C.dead) return;
          C.me().catch(function (e) { C.fail(e); });
          C.hb = setInterval(function () { C.me().catch(function () {}); C.prune(); }, 15000);
          C.u1 = C.R.collection('peers').onSnapshot(function (s) { C.onPeers(s); }, function (e) { C.fail(e); });
          C.u2 = C.R.collection('sig').where('to', '==', C.id).onSnapshot(function (s) { s.docChanges().forEach(function (ch) { if (ch.type === 'added') { var d = ch.doc.data(); ch.doc.ref.delete().catch(function () {}); C.onSig(d); } }); }, function (e) { C.fail(e); });
          C.render();
        });
      });
    };
    P.fail = function (e) { var m = (e && (e.code || e.message)) || String(e); this.err(m === 'permission-denied' ? 'permission-denied (update the Firestore rules for "rtc")' : m); };
    P.me = function () { return this.R.collection('peers').doc(this.id).set({ n: this.name, t: Date.now(), mic: this.mic, cam: this.cam || this.sh, sh: this.sh, v: !!this.viewer }); };
    P.getMedia = function (a, v) {
      var C = this; if (!a && !v) return Promise.resolve();
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { C.say('Camera and microphone are not available here'); return Promise.resolve(); }
      return navigator.mediaDevices.getUserMedia({ audio: !!a, video: v ? { width: { ideal: 1280 }, height: { ideal: 720 } } : false }).then(function (s) {
        if (C.dead) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
        s.getAudioTracks().forEach(function (t) { C.tracks.a = t; }); s.getVideoTracks().forEach(function (t) { C.tracks.v = t; });
      }, function () { if (a) C.mic = false; if (v) C.cam = false; C.paintBtns(); C.say('Allow the camera and microphone in your browser to be seen and heard'); });
    };
    P.say = function (t) { var C = this; C._said = t; C.note.textContent = t; clearTimeout(C._st); C._st = setTimeout(function () { C._said = ''; C.render(); }, 6000); };
    P.vTrack = function () { return this.sh ? this.tracks.s : (this.cam ? this.tracks.v : null); };
    P.push = function () { var C = this; Object.keys(C.peers).forEach(function (k) { var tr = C.peers[k].pc.getTransceivers(); if (tr[0]) tr[0].sender.replaceTrack(C.mic ? C.tracks.a : null).catch(function () {}); if (tr[1]) tr[1].sender.replaceTrack(C.vTrack()).catch(function () {}); }); C.me().catch(function () {}); C.paintBtns(); C.render(); };
    P.setMic = function (on) { var C = this; if (on && !C.tracks.a) return C.getMedia(true, false).then(function () { if (C.tracks.a) { C.mic = true; C.push(); } }); if (!on && C.tracks.a) { C.tracks.a.stop(); C.tracks.a = null; } C.mic = on; C.push(); };
    P.setCam = function (on) { var C = this; if (on && !C.tracks.v) return C.getMedia(false, true).then(function () { if (C.tracks.v) { C.cam = true; C.push(); } }); if (!on && C.tracks.v) { C.tracks.v.stop(); C.tracks.v = null; } C.cam = on; C.push(); };
    P.share = function () { var C = this; navigator.mediaDevices.getDisplayMedia({ video: true, audio: false }).then(function (s) { var t = s.getVideoTracks()[0]; if (!t || C.dead) return; C.tracks.s = t; C.sh = true; t.onended = function () { C.stopShare(); }; C.push(); }, function () {}); };
    P.stopShare = function () { if (this.tracks.s) { this.tracks.s.onended = null; this.tracks.s.stop(); } this.tracks.s = null; this.sh = false; this.push(); };
    P.alive = function (d) { return d && Date.now() - (d.t || 0) < ST; };
    P.want = function (id) { var d = this.info[id]; return this.alive(d) && !(this.live && this.viewer && d.v); };
    P.onPeers = function (s) {
      var C = this; C.info = {};
      s.forEach(function (d) { if (d.id !== C.id) C.info[d.id] = d.data(); });
      C.prune();
      Object.keys(C.info).forEach(function (id) { if (C.want(id) && !C.peers[id] && C.id > id) C.offer(id); });
      C.render();
    };
    P.prune = function () { var C = this; Object.keys(C.peers).forEach(function (id) { if (!C.want(id)) C.drop(id); }); C.render(); };
    P.mk = function (id) {
      var C = this; if (C.peers[id]) C.drop(id);
      var pc = new RTCPeerConnection({ iceServers: ICE }), ms = new MediaStream(), p = C.peers[id] = { pc: pc, ms: ms, el: null };
      pc.ontrack = function (e) { if (ms.getTracks().indexOf(e.track) < 0) ms.addTrack(e.track); C.render(); };
      pc.onconnectionstatechange = function () { if (pc.connectionState === 'failed' && C.peers[id] && C.peers[id].pc === pc) { C.drop(id); if (C.id > id && C.want(id)) setTimeout(function () { if (!C.dead && !C.peers[id] && C.want(id)) C.offer(id); }, 2000); } C.render(); };
      return p;
    };
    P.send = function (to, type, sdp) { return this.R.collection('sig').add({ to: to, from: this.id, type: type, sdp: sdp, t: Date.now() }); };
    P.offer = function (id) {
      var C = this, p = C.mk(id), pc = p.pc;
      pc.addTransceiver('audio', { direction: 'sendrecv' }); pc.addTransceiver('video', { direction: 'sendrecv' });
      var tr = pc.getTransceivers(); tr[0].sender.replaceTrack(C.mic ? C.tracks.a : null); tr[1].sender.replaceTrack(C.vTrack());
      pc.createOffer().then(function (d) { return pc.setLocalDescription(d); }).then(function () { return gather(pc); }).then(function () { if (C.peers[id] && C.peers[id].pc === pc) return C.send(id, 'offer', pc.localDescription.sdp); }).catch(function (e) { console.warn('[TradingTest call] offer', e); });
    };
    P.onSig = function (d) {
      var C = this; if (!d || !d.from || C.dead) return;
      if (d.type === 'offer') {
        var p = C.mk(d.from), pc = p.pc;
        pc.setRemoteDescription({ type: 'offer', sdp: d.sdp }).then(function () {
          var tr = pc.getTransceivers(); tr.forEach(function (t) { t.direction = 'sendrecv'; });
          if (tr[0]) tr[0].sender.replaceTrack(C.mic ? C.tracks.a : null); if (tr[1]) tr[1].sender.replaceTrack(C.vTrack());
          return pc.createAnswer();
        }).then(function (a) { return pc.setLocalDescription(a); }).then(function () { return gather(pc); }).then(function () { if (C.peers[d.from] && C.peers[d.from].pc === pc) return C.send(d.from, 'answer', pc.localDescription.sdp); }).catch(function (e) { console.warn('[TradingTest call] answer', e); });
      } else if (d.type === 'answer') {
        var q = C.peers[d.from]; if (q && q.pc.signalingState === 'have-local-offer') q.pc.setRemoteDescription({ type: 'answer', sdp: d.sdp }).catch(function (e) { console.warn('[TradingTest call] answer in', e); });
      }
    };
    P.drop = function (id) { var p = this.peers[id]; if (!p) return; delete this.peers[id]; try { p.pc.close(); } catch (e) {} };
    P.tile = function (key, name, stream, showVid, mirror, contain, micOn, state) {
      var C = this; C.tiles = C.tiles || {};
      var t = C.tiles[key];
      if (!t) {
        t = C.tiles[key] = { box: E('div', 'position:relative;min-height:0;min-width:0;border-radius:12px;overflow:hidden;background:#121823;border:1px solid #1C2330') };
        t.v = key === 'me' ? C.localV : E('video'); t.v.autoplay = true; t.v.playsInline = true; t.v.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;background:#000';
        t.av = E('div', 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:84px;height:84px;border-radius:50%;background:#1E6B45;display:flex;align-items:center;justify-content:center;font:700 30px Inter,sans-serif;color:#fff');
        t.lb = E('div', 'position:absolute;left:8px;bottom:8px;padding:3px 9px;border-radius:8px;background:rgba(0,0,0,.6);font-size:12px;max-width:80%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap');
        t.box.appendChild(t.v); t.box.appendChild(t.av); t.box.appendChild(t.lb);
      }
      if (t.v.srcObject !== stream) t.v.srcObject = stream || null;
      t.v.style.display = showVid ? 'block' : 'none'; t.v.style.objectFit = contain ? 'contain' : 'cover'; t.v.style.transform = mirror ? 'scaleX(-1)' : 'none';
      if (stream && t.v.paused) { var pr = t.v.play(); if (pr && pr.catch) pr.catch(function () {}); }
      t.av.style.display = showVid ? 'none' : 'flex'; t.av.textContent = ini(name);
      t.lb.textContent = (micOn ? '' : '🔇 ') + name + (state ? ' · ' + state : '');
      return t.box;
    };
    P.render = function () {
      var C = this; if (C.dead) return;
      var list = [], seen = {};
      if (!C.viewer || C.cam || C.sh) {
        var lt = C.vTrack(); if (lt) { if (!C._ls || C._ls.getVideoTracks()[0] !== lt) C._ls = new MediaStream([lt]); } else C._ls = null;
        list.push(C.tile('me', C.name + ' (you)', C._ls, !!lt, !C.sh, C.sh, C.mic)); seen.me = 1;
      }
      Object.keys(C.info).forEach(function (id) {
        var d = C.info[id]; if (!C.want(id)) return; if (C.live && d.v && !C.viewer) return;
        var p = C.peers[id], st = !p ? 'connecting…' : (p.pc.connectionState === 'connected' ? '' : p.pc.connectionState === 'failed' ? 'could not connect' : 'connecting…');
        var hasV = !!(p && d.cam && p.ms.getVideoTracks().length);
        list.push(C.tile(id, d.n || 'Guest', p ? p.ms : null, hasV, false, !!d.sh, d.mic !== false, st)); seen[id] = 1;
      });
      Object.keys(C.tiles || {}).forEach(function (k) { if (!seen[k]) { var t = C.tiles[k]; if (t.box.parentNode) t.box.parentNode.removeChild(t.box); if (k !== 'me') t.v.srcObject = null; delete C.tiles[k]; } });
      var n = Math.max(1, list.length), nar = (window.innerWidth || 1200) < 700, cols = nar ? (n <= 2 ? 1 : 2) : (n <= 1 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : 4);
      C.grid.style.gridTemplateColumns = 'repeat(' + cols + ',minmax(0,1fr))'; C.grid.style.gridTemplateRows = 'repeat(' + Math.ceil(n / cols) + ',minmax(0,1fr))';
      list.forEach(function (bx, i) { if (C.grid.children[i] !== bx) C.grid.insertBefore(bx, C.grid.children[i] || null); });
      var others = Object.keys(C.info).filter(function (id) { return C.want(id); }).length;
      if (!C._said) C.note.textContent = C.live ? (C.viewer ? (others ? 'Watching the live' : 'The host is not live yet') : (others ? 'You are live · ' + others + ' watching' : 'You are live · waiting for viewers')) : (others ? 'In the meeting · ' + (others + 1) + ' people' : 'Waiting for others… copy the invite link and send it');
      if (!list.length) { C.note.textContent = C._said || 'The host is not live yet'; }
    };
    P.end = function () {
      var C = this; if (C.dead) return; C.dead = true;
      clearInterval(C.hb); clearTimeout(C._st); if (C.u1) C.u1(); if (C.u2) C.u2();
      Object.keys(C.peers).forEach(function (id) { C.drop(id); });
      ['a', 'v', 's'].forEach(function (k) { if (C.tracks[k]) C.tracks[k].stop(); });
      if (C.R) C.R.collection('peers').doc(C.id).delete().catch(function () {});
      if (document.fullscreenElement === C.root) document.exitFullscreen().catch(function () {});
      if (C.root.parentNode) C.root.parentNode.removeChild(C.root);
      if (cur === C) cur = null;
    };
    window.addEventListener('pagehide', function () { if (cur) cur.end(); });
    window.addEventListener('resize', function () { if (cur) cur.render(); });
    return {
      cfg: function () { return window.TT_DAILY || null; },
      name: nm,
      mount: function (el, url, o) { if (cur) cur.end(); var room = String(url || 'room').replace(/[?#].*$/, '').replace(/\/+$/, '').replace(/.*\//, '').replace(/[^\w-]/g, '') || 'room'; cur = new Call(el, room, o || {}); return cur.start(); },
      leave: function () { if (cur) cur.end(); }
    };
  })();
  // ---------- logic + host ----------
  function DCLogic(props) { this.props = props || {}; this.state = {}; }
  DCLogic.prototype.setState = function (u, cb) { var s = this.state || {}, p = typeof u === 'function' ? u(s, this.props) : u; this.state = Object.assign({}, s, p || {}); if (this.__host && this.__host.__mounted) this.__host.forceUpdate(cb); else if (cb) setTimeout(cb, 0); };
  DCLogic.prototype.forceUpdate = function (cb) { if (this.__host && this.__host.__mounted) this.__host.forceUpdate(cb); };
  DCLogic.prototype.componentDidMount = function () {}; DCLogic.prototype.componentDidUpdate = function () {}; DCLogic.prototype.componentWillUnmount = function () {};
  window.DCLogic = DCLogic;

  function makeHost(name, Logic, tpl) {
    function Host(props) { R.Component.call(this, props); this.__mounted = false; try { this.logic = new Logic(props); } catch (e) { console.error('[dc] ' + name + ' constructor', e); this.logic = new DCLogic(props); } this.logic.props = props; this.logic.__host = this; if (window.TT_DEBUG) (window.__dc = window.__dc || {})[name] = this.logic; }
    Host.prototype = Object.create(R.Component.prototype); Host.prototype.constructor = Host; Host.displayName = name;
    Host.prototype.componentDidMount = function () { this.__mounted = true; try { this.logic.componentDidMount(); } catch (e) { console.error('[dc] ' + name, e); } };
    Host.prototype.componentDidUpdate = function (pp) { this.logic.props = this.props; try { this.logic.componentDidUpdate(pp); } catch (e) { console.error('[dc] ' + name, e); } };
    Host.prototype.componentWillUnmount = function () { this.__mounted = false; try { this.logic.componentWillUnmount(); } catch (e) { console.error('[dc] ' + name, e); } };
    Host.prototype.render = function () { var L = this.logic; L.props = this.props; var vals; try { vals = Object.assign({}, this.props, L.renderVals ? L.renderVals() || {} : {}); } catch (e) { console.error('[dc] ' + name + '.renderVals()', e); return h('div', { style: { padding: '20px', color: '#FF8A7A' } }, name + ': ' + e.message); } return h(Fragment, null, tpl(vals)); };
    return Host;
  }

  var reg = {}, loading = {}, waiters = [], BOOT = Date.now().toString(36);
  if (!window.TT_ROOT_PAGES && /github\.io$/.test(location.hostname)) window.TT_ROOT_PAGES = ['Meeting', 'Live', 'Journal', 'Chart'];
  var DC = window.DC = {
    get: function (n) { return reg[n]; },
    load: function (n) {
      if (reg[n]) return Promise.resolve(reg[n]); if (loading[n]) return loading[n];
      loading[n] = fetch((window.TT_PAGES != null ? window.TT_PAGES : (window.TT_ROOT_PAGES && window.TT_ROOT_PAGES.indexOf(n) >= 0 ? '' : 'pages/')) + n + '.dc.html?v=' + BOOT, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('missing ' + n); return r.text(); }).then(function (src) {
        var xs = src.indexOf('<x-dc>'), xe = src.lastIndexOf('</x-dc>'), tree = parse(src.slice(xs + 6, xe));
        var sm = /<script[^>]*data-dc-script[^>]*>([\s\S]*?)<\/script>/.exec(src), Logic = null;
        try { Logic = sm ? new Function('DCLogic', sm[1] + '\n;return typeof Component !== "undefined" ? Component : null;')(DCLogic) : null; } catch (e) { console.error('[dc] script error in ' + n, e); }
        reg[n] = makeHost(n, Logic || DCLogic, compileKids(tree.kids, n, false));
        waiters.forEach(function (f) { f(); }); return reg[n];
      });
      return loading[n];
    },
    onLoad: function (f) { waiters.push(f); }
  };

  // ---------- pages ----------
  var PAGES = { main: 'Main', home: 'Main', chart: 'Chart', auth: 'Auth', live: 'Live', meeting: 'Meeting', dashboard: 'Dashboard', newaccount: 'NewAccount', journal: 'Journal' };
  var MOB = { Main: 'HomeMobile', Chart: 'ChartMobile', Auth: 'AuthMobile', Live: 'LiveMobile', Meeting: 'MeetingMobile', Dashboard: 'DashboardMobile', NewAccount: 'NewAccountMobile', Journal: 'JournalMobile' };
  function narrow() { return Math.min(window.innerWidth || 9999, (screen && screen.width) || 9999) < 760; }
  function current() { var k = (location.hash || '').replace(/^#/, '').toLowerCase(), n = PAGES[k] || 'Main'; return narrow() && MOB[n] ? MOB[n] : n; }
  function App(p) { R.Component.call(this, p); this.state = { page: current(), n: 0 }; }
  App.prototype = Object.create(R.Component.prototype); App.prototype.constructor = App;
  App.prototype.componentDidMount = function () { var self = this; DC.onLoad(function () { self.setState(function (s) { return { n: s.n + 1 }; }); }); var re = function () { var p = current(); if (p !== self.state.page) self.setState({ page: p }); }; window.addEventListener('resize', re); setInterval(function () { var li = loggedIn(), p = self.state.page; if (GATED[p]) { if (li !== self._li) self.forceUpdate(); } else if (li && /^Auth/.test(p)) { var b = ''; try { b = window.sessionStorage.getItem('tt_back') || ''; } catch (e) {} if (b) { try { window.sessionStorage.removeItem('tt_back'); } catch (e) {} setTimeout(function () { location.hash = b; }, 1200); } } self._li = li; }, 1500); window.addEventListener('hashchange', function () { var p = current(); if (p !== self.state.page) { self.setState({ page: p }); try { window.scrollTo(0, 0); } catch (e) {} } }); };
  // ---------- members only: Journal and Meeting need a TradingTest account ----------
  var GATED = { Journal: 'the Journal', JournalMobile: 'the Journal', Meeting: 'Meeting', MeetingMobile: 'Meeting' };
  function loggedIn() {
    try {
      var C = window.TTCloud; if (C && C.enabled && !C.failed) return !!C.user;
      var se = JSON.parse(window.localStorage.getItem('tradingtest_session') || 'null'); if (se && se.username && (!se.expires || se.expires > Date.now())) return true;
      var tb = JSON.parse(window.sessionStorage.getItem('tradingtest_tab') || 'null'); return !!(tb && tb.username);
    } catch (e) { return false; }
  }
  window.TTLoggedIn = loggedIn;
  function Gate(props) {
    try { window.sessionStorage.setItem('tt_back', location.hash || ''); } catch (e) {}
    var btn = 'display:inline-flex;align-items:center;justify-content:center;min-height:46px;padding:0 20px;border-radius:12px;font:600 15px Inter,sans-serif;text-decoration:none;';
    return h('main', { style: { minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px', background: '#0A0D12', color: '#E8ECF2', fontFamily: 'Inter, sans-serif' } },
      h('section', { 'aria-labelledby': 'gate-h', style: { maxWidth: '440px', width: '100%', textAlign: 'center', padding: '32px 24px', borderRadius: '20px', background: '#0f1623', border: '1px solid #1e2a3d' } },
        h('div', { 'aria-hidden': 'true', style: { fontSize: '40px', marginBottom: '8px' } }, '🔒'),
        h('h1', { id: 'gate-h', style: { margin: '0 0 8px', font: '700 22px Sora, Inter, sans-serif' } }, 'Members only'),
        h('p', { style: { margin: '0 0 22px', color: '#a9b3c4', fontSize: '15px', lineHeight: '1.5' } }, 'Log in or create a free TradingTest account to open ' + props.what + '. You come back here after you log in.'),
        h('div', { style: { display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' } },
          h('a', { href: '#auth', style: cssObj(btn + 'background:#14e0b4;color:#03121a') }, 'Log in or register'),
          h('a', { href: '#main', style: cssObj(btn + 'background:#151e2e;color:#E8ECF2;border:1px solid #2a3850') }, 'Home'))));
  }
  function cssObj(str) { var o = {}; str.split(';').forEach(function (d) { var i = d.indexOf(':'); if (i < 1) return; var k = d.slice(0, i).trim().replace(/-([a-z])/g, function (m, c) { return c.toUpperCase(); }); o[k] = d.slice(i + 1).trim(); }); return o; }
  App.prototype.render = function () { if (GATED[this.state.page] && !loggedIn()) return h(Gate, { what: GATED[this.state.page] }); var C = DC.get(this.state.page); if (!C) { DC.load(this.state.page); return h('div', { className: 'dc-wait' }, 'Loading…'); } return h(C, { key: this.state.page }); };

  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[data-dc-link]'); if (!a) return; e.preventDefault(); var name = a.getAttribute('href'); if (location.hash !== name) location.hash = name; else try { window.scrollTo(0, 0); } catch (x) {} });

  var cloudWait = window.TTCloud && window.TTCloud.ready ? Promise.race([window.TTCloud.ready, new Promise(function (r) { setTimeout(r, 8000); })]) : Promise.resolve();
  cloudWait.then(function () { return DC.load(current()); }).then(function () { var mount = document.getElementById('app'); RD.createRoot(mount).render(h(App)); }).catch(function (e) { document.getElementById('app').textContent = 'Could not load TradingTest: ' + e.message; });
})();
