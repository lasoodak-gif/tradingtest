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


  // ---------- Real calls (Daily.co Prebuilt) ----------
  window.TTDaily = {
    cfg: function () { return window.TT_DAILY || null; },
    name: function () { try { var se = JSON.parse(window.localStorage.getItem('tradingtest_session') || 'null'); if (se && se.username) return se.username; } catch (e) {} return 'Guest'; },
    load: function () {
      if (window.DailyIframe) return Promise.resolve(window.DailyIframe);
      if (this._p) return this._p;
      var me = this;
      this._p = new Promise(function (res, rej) { var sc = document.createElement('script'); sc.src = 'https://unpkg.com/@daily-co/daily-js'; sc.crossOrigin = 'anonymous'; sc.onload = function () { window.DailyIframe ? res(window.DailyIframe) : rej(new Error('Daily did not load')); }; sc.onerror = function () { me._p = null; rej(new Error('Daily did not load')); }; document.head.appendChild(sc); });
      return this._p;
    },
    mount: function (el, url, o) {
      o = o || {}; var me = this;
      return this.load().then(function (D) {
        if (me.frame) { me.frame._ttClosing = true; try { me.frame.destroy(); } catch (e) {} me.frame = null; }
        var f = D.createFrame(el, { iframeStyle: { position: 'absolute', top: '0', left: '0', width: '100%', height: '100%', border: '0', background: '#0A0D12' }, showLeaveButton: true, showFullscreenButton: true });
        me.frame = f;
        var joined = false, lastErr = '';
        f.on('joined-meeting', function () { joined = true; });
        f.on('error', function (e) { lastErr = (e && (e.errorMsg || (e.error && e.error.msg) || e.error)) || 'unknown error'; try { console.warn('[TradingTest call] error', e); } catch (x) {} if (o.onError) o.onError(String(lastErr)); });
        f.on('left-meeting', function () { if (f._ttClosing) return; if (me.frame === f) { me.frame = null; setTimeout(function () { try { f.destroy(); } catch (e) {} }, 0); } if (!joined && o.onError) { o.onError(lastErr || 'The call closed before it started.'); return; } if (o.onLeave) o.onLeave(); });
        return f.join({ url: url, userName: o.name || me.name(), startVideoOff: !!o.videoOff, startAudioOff: !!o.audioOff }).then(function () { return f; }, function (e) { var m = (e && (e.errorMsg || e.message)) || String(e); if (o.onError) o.onError(m); throw e; });
      });
    },
    leave: function () { var f = this.frame; this.frame = null; if (f) { f._ttClosing = true; try { f.destroy(); } catch (e) {} } }
  };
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
  if (!window.TT_ROOT_PAGES && /github\.io$/.test(location.hostname)) window.TT_ROOT_PAGES = ['Meeting', 'Live'];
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
  App.prototype.componentDidMount = function () { var self = this; DC.onLoad(function () { self.setState(function (s) { return { n: s.n + 1 }; }); }); var re = function () { var p = current(); if (p !== self.state.page) self.setState({ page: p }); }; window.addEventListener('resize', re); window.addEventListener('hashchange', function () { var p = current(); if (p !== self.state.page) { self.setState({ page: p }); try { window.scrollTo(0, 0); } catch (e) {} } }); };
  App.prototype.render = function () { var C = DC.get(this.state.page); if (!C) { DC.load(this.state.page); return h('div', { className: 'dc-wait' }, 'Loading…'); } return h(C, { key: this.state.page }); };

  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[data-dc-link]'); if (!a) return; e.preventDefault(); var name = a.getAttribute('href'); if (location.hash !== name) location.hash = name; else try { window.scrollTo(0, 0); } catch (x) {} });

  var cloudWait = window.TTCloud && window.TTCloud.ready ? Promise.race([window.TTCloud.ready, new Promise(function (r) { setTimeout(r, 8000); })]) : Promise.resolve();
  cloudWait.then(function () { return DC.load(current()); }).then(function () { var mount = document.getElementById('app'); RD.createRoot(mount).render(h(App)); }).catch(function (e) { document.getElementById('app').textContent = 'Could not load TradingTest: ' + e.message; });
})();
