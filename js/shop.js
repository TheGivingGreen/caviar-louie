/* Caviar Louie shop page: renders products from shop-config.js,
   handles Build Your Own, the on-site bag (localStorage) and the
   Shopify cart permalink. Plain ES5. */
(function () {
  'use strict';

  var CFG = window.CL_SHOP_CONFIG;
  var MAX_QTY = 20;      /* per line. Larger orders go through a message to the girls. */
  var bag = [];          /* [{ key, type: 'tin'|'byo'|'kit', id, tins, qty }] */
  var byoPicks = [];     /* ordered list of tin ids, length 0 to 3 */
  var kitPicks = [];     /* different tin ids picked for the kit, 0 to CFG.kit.max */

  /* ---------- helpers ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(n) {
    if (n === null || n === undefined) return '';
    var s = (Math.round(n * 100) / 100).toFixed(2);
    if (s.slice(-3) === '.00') s = s.slice(0, -3);
    return '$' + s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function clampQty(n) {
    n = Math.floor(Number(n));
    if (!(n > 0)) return 0;
    return n > MAX_QTY ? MAX_QTY : n;
  }
  function tinById(id) {
    for (var i = 0; i < CFG.tins.length; i++) if (CFG.tins[i].id === id) return CFG.tins[i];
    return null;
  }
  function productById(id) {
    var t = tinById(id);
    if (t) return t;
    if (CFG.kit && CFG.kit.id === id) return CFG.kit;
    return null;
  }
  function hasPrice(p) { return !!p && p.price !== null && p.price !== undefined; }
  function kitTotal(tins) { return byoPrice(tins) + CFG.kit.essentialsPrice; }
  function byoPrice(tins) {
    var total = 0;
    tins.forEach(function (id) { var t = tinById(id); if (t) total += t.price; });
    return total;
  }

  /* ---------- storage ---------- */
  function lineKey(l) {
    if (l.tins) return l.type + ':' + l.tins.slice().sort().join('+');
    return l.type + ':' + l.id;
  }
  function validLine(l) {
    if (!l || typeof l !== 'object') return false;
    if (l.type === 'byo') {
      return Array.isArray(l.tins) && l.tins.length === CFG.byo.count &&
        l.tins.every(function (id) { return !!tinById(id); });
    }
    if (l.type === 'tin') return !!tinById(l.id);
    if (l.type === 'kit') {
      if (!Array.isArray(l.tins) || l.tins.length < CFG.kit.min || l.tins.length > CFG.kit.max) return false;
      var seen = {};
      return l.tins.every(function (id) {
        if (!tinById(id) || seen[id]) return false;
        seen[id] = true;
        return true;
      });
    }
    return false;
  }
  /* Anything saved on the device is re-checked against the current config, so a
     removed product, a changed bundle size or a tampered quantity cannot reach checkout. */
  function loadBag() {
    try {
      var raw = window.localStorage.getItem(CFG.storageKey);
      var data = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(data)) return [];
      var out = [], index = {};
      data.forEach(function (l) {
        if (!validLine(l)) return;
        var qty = clampQty(l.qty);
        if (!qty) return;
        var clean = { type: l.type, qty: qty };
        if (l.tins) clean.tins = l.tins.slice().sort(); else clean.id = l.id;
        clean.key = lineKey(clean);
        if (index[clean.key] !== undefined) {
          out[index[clean.key]].qty = clampQty(out[index[clean.key]].qty + clean.qty);
        } else {
          index[clean.key] = out.length;
          out.push(clean);
        }
      });
      return out;
    } catch (e) { return []; }
  }
  function saveBag() {
    try { window.localStorage.setItem(CFG.storageKey, JSON.stringify(bag)); } catch (e) { /* ignore */ }
  }

  /* ---------- bag math ---------- */
  function lineUnitPrice(line) {
    if (line.type === 'byo') return byoPrice(line.tins);
    if (line.type === 'kit') return kitTotal(line.tins);
    var p = productById(line.id);
    return hasPrice(p) ? p.price : 0;
  }
  function lineCount() {
    var n = 0;
    bag.forEach(function (l) { n += l.qty; });
    return n;
  }
  function subtotal() {
    var n = 0;
    bag.forEach(function (l) { n += lineUnitPrice(l) * l.qty; });
    return n;
  }

  /* Returns true when the quantity had to be capped at MAX_QTY. */
  function addLine(line) {
    var capped = false;
    for (var i = 0; i < bag.length; i++) {
      if (bag[i].key === line.key) {
        var want = bag[i].qty + line.qty;
        bag[i].qty = clampQty(want);
        capped = want > MAX_QTY;
        saveBag();
        return capped;
      }
    }
    line.qty = clampQty(line.qty);
    capped = false;
    bag.push(line);
    saveBag();
    return capped;
  }
  function addTin(id, qty) {
    return addLine({ key: 'tin:' + id, type: 'tin', id: id, qty: qty || 1 });
  }
  function addByo(tins) {
    var sorted = tins.slice().sort();
    return addLine({ key: 'byo:' + sorted.join('+'), type: 'byo', tins: sorted, qty: 1 });
  }

  function addKit(tins) {
    var sorted = tins.slice().sort();
    return addLine({ key: 'kit:' + sorted.join('+'), type: 'kit', tins: sorted, qty: 1 });
  }

  /* ---------- toast ---------- */
  var toastTimer = null;
  function toast(msg) {
    var el = $('#bag-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2600);
  }
  function capToast() {
    toast('Up to ' + MAX_QTY + ' of each item per order. Message us for larger orders.');
  }

  /* ---------- render: tins ---------- */
  function renderTins() {
    var grid = $('#tin-grid');
    if (!grid) return;
    grid.innerHTML = CFG.tins.map(function (t) {
      return '<article class="tin-card reveal" data-tin="' + esc(t.id) + '">' +
        '<div class="tin-photo"><img src="' + esc(t.image) + '" alt="' + esc(t.name) + ' tin, ' + esc(t.size) + '" loading="lazy" width="592" height="592"></div>' +
        '<div class="tin-body">' +
          '<h3 class="tin-name">' + esc(t.name) + '</h3>' +
          '<p class="tin-size">' + esc(t.size) + '</p>' +
          '<p class="tin-note">' + esc(t.note) + '</p>' +
          '<p class="tin-desc">' + esc(t.description) + '</p>' +
          '<div class="tin-buy">' +
            '<p class="tin-price">' + money(t.price) + '</p>' +
            '<div class="tin-actions">' +
              '<div class="qty" role="group" aria-label="Quantity for ' + esc(t.name) + '">' +
                '<button type="button" data-qty-minus aria-label="Decrease quantity">&minus;</button>' +
                '<output class="qty-val" data-qty>1</output>' +
                '<button type="button" data-qty-plus aria-label="Increase quantity">+</button>' +
              '</div>' +
              '<button type="button" class="btn-primary" data-add-tin="' + esc(t.id) + '">Add to Bag</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</article>';
    }).join('');
  }

  /* ---------- render: Build Your Own ---------- */
  function renderByoOptions() {
    var list = $('#byo-options');
    if (!list) return;
    list.innerHTML = CFG.tins.map(function (t) {
      return '<li class="byo-option">' +
        '<img src="' + esc(t.image) + '" alt="" loading="lazy" width="64" height="64">' +
        '<div><p class="byo-option-name">' + esc(t.name) + '</p>' +
        '<p class="byo-option-meta">' + esc(t.size) + '<span class="sep">&middot;</span>' + esc(t.note) + '<span class="sep">&middot;</span>' + money(t.price) + '</p></div>' +
        '<button type="button" class="byo-add" data-byo-add="' + esc(t.id) + '" aria-label="Add ' + esc(t.name) + ' to your three">Add</button>' +
      '</li>';
    }).join('');
  }
  function renderByo() {
    var slots = $('#byo-slots');
    if (!slots) return;
    var html = '';
    for (var i = 0; i < CFG.byo.count; i++) {
      var id = byoPicks[i];
      if (id) {
        var t = tinById(id);
        html += '<li class="byo-slot filled">' +
          '<img src="' + esc(t.image) + '" alt="' + esc(t.name) + '">' +
          '<span class="byo-slot-name">' + esc(t.name) + '</span>' +
          '<span class="byo-slot-price">' + money(t.price) + '</span>' +
          '<button type="button" class="byo-slot-remove" data-byo-remove="' + i + '" aria-label="Remove ' + esc(t.name) + '">&times;</button>' +
        '</li>';
      } else {
        html += '<li class="byo-slot"><span class="byo-slot-num">' + (i + 1) + '</span><span class="byo-slot-name">Pick a tin</span></li>';
      }
    }
    slots.innerHTML = html;

    var total = byoPrice(byoPicks);
    var left = CFG.byo.count - byoPicks.length;
    $('#byo-total').textContent = money(total);
    var prog = $('#byo-progress');
    if (left > 0) prog.textContent = left === 1 ? 'Pick 1 more tin.' : 'Pick ' + left + ' more tins.';
    else prog.textContent = 'Your three tins are set.';
    var btn = $('#byo-add-bag');
    btn.disabled = left !== 0;
    $all('[data-byo-add]').forEach(function (b) { b.disabled = left === 0; });
  }

  /* ---------- render: kit builder ---------- */
  function kitLowest() {
    var prices = CFG.tins.map(function (t) { return t.price; }).sort(function (a, b) { return a - b; });
    var sum = 0;
    for (var i = 0; i < CFG.kit.min; i++) sum += prices[i];
    return sum + CFG.kit.essentialsPrice;
  }
  function renderKits() {
    var k = CFG.kit;
    var inc = $('#kit-includes');
    if (inc) inc.innerHTML = k.includes.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');
    var img = $('#kit-image');
    if (img && k.image) img.src = k.image;

    $('#kit-options').innerHTML = CFG.tins.map(function (t) {
      var on = kitPicks.indexOf(t.id) !== -1;
      return '<li class="byo-option">' +
        '<img src="' + esc(t.image) + '" alt="" loading="lazy" width="52" height="52">' +
        '<div><p class="byo-option-name">' + esc(t.name) + '</p>' +
        '<p class="byo-option-meta">' + esc(t.size) + '<span class="sep">&middot;</span>' + money(t.price) + '</p></div>' +
        '<button type="button" class="byo-add' + (on ? ' is-on' : '') + '" data-kit-toggle="' + esc(t.id) + '" aria-pressed="' + (on ? 'true' : 'false') + '" aria-label="' + (on ? 'Remove ' : 'Add ') + esc(t.name) + (on ? ' from' : ' to') + ' your kit">' + (on ? 'Added' : 'Add') + '</button>' +
      '</li>';
    }).join('');

    var n = kitPicks.length;
    var ok = n >= k.min && n <= k.max;
    $('#kit-price').textContent = ok ? money(kitTotal(kitPicks)) : 'From ' + money(kitLowest());
    var note = $('#kit-note');
    if (n === 0) note.textContent = 'Pick ' + k.min + ' to ' + k.max + ' different tins. The ' + money(k.essentialsPrice) + ' kit essentials are added for you.';
    else if (n < k.min) note.textContent = 'Pick ' + (k.min - n) + ' more tin' + (k.min - n === 1 ? '' : 's') + '.';
    else note.textContent = n + ' tins plus the ' + money(k.essentialsPrice) + ' kit essentials.';
    $('#kit-add').disabled = !ok;
  }

  /* ---------- render: delivery ---------- */
  function renderDelivery() {
    var d = CFG.delivery;
    var grid = $('#dp-grid');
    if (!d || !grid) return;
    var html = '<div class="dp-cell"><p class="dp-label">' + esc(d.pickup.label) + '</p>' +
      '<p class="dp-price">' + esc(d.pickup.price) + '</p><p>' + esc(d.pickup.text) + '</p></div>';
    d.zones.forEach(function (z) {
      html += '<div class="dp-cell"><p class="dp-label">' + esc(z.label) + '</p>' +
        '<p class="dp-price">' + money(z.price) + '</p>' +
        '<ul class="dp-areas">' + z.areas.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul></div>';
    });
    grid.innerHTML = html;
    $('#dp-timing').textContent = d.timing;
    $('#dp-daytime').textContent = d.daytime + ' ' + d.tipping;

    /* Email always. Phone only when one has been confirmed in shop-config.js. */
    var c = CFG.contact || {};
    var out = esc(d.outside) + ' <a href="mailto:' + esc(c.email) + '">' + esc(c.email) + '</a>';
    if (c.phone && c.phoneHref) out += ' or <a href="' + esc(c.phoneHref) + '">' + esc(c.phone) + '</a>';
    $('#dp-outside').innerHTML = out + '.';
  }

  /* ---------- render: bag ---------- */
  function byoLabel(tins) {
    var counts = {}, order = [];
    tins.forEach(function (id) { if (!counts[id]) { counts[id] = 0; order.push(id); } counts[id]++; });
    return order.map(function (id) {
      var t = tinById(id);
      return (counts[id] > 1 ? counts[id] + ' x ' : '') + t.name;
    }).join(', ');
  }
  function renderBag() {
    var list = $('#bag-items');
    var empty = $('#bag-empty');
    var html = '';
    bag.forEach(function (l) {
      var name, sub = '', img;
      if (l.type === 'byo') {
        name = 'Build Your Own, ' + CFG.byo.count + ' tins';
        sub = byoLabel(l.tins);
        img = tinById(l.tins[0]).image;
      } else if (l.type === 'kit') {
        name = CFG.kit.name + ', ' + l.tins.length + ' tins';
        sub = byoLabel(l.tins) + ' plus kit essentials';
        img = CFG.kit.image;
      } else {
        var p = productById(l.id);
        name = p.name;
        if (l.type === 'tin') sub = p.size;
        img = p.image || (CFG.kit && CFG.kit.image) || '';
      }
      var thumb = img ? '<img src="' + esc(img) + '" alt="">' : '<span></span>';
      html += '<li class="bag-item" data-key="' + esc(l.key) + '">' + thumb +
        '<div><p class="bag-item-name">' + esc(name) + '</p>' +
        (sub ? '<p class="bag-item-sub">' + esc(sub) + '</p>' : '') +
        '<div class="bag-item-row">' +
          '<div class="qty" role="group" aria-label="Quantity for ' + esc(name) + '">' +
            '<button type="button" data-bag-minus aria-label="Decrease quantity">&minus;</button>' +
            '<output class="qty-val">' + l.qty + '</output>' +
            '<button type="button" data-bag-plus aria-label="Increase quantity">+</button>' +
          '</div>' +
          '<span class="bag-item-price">' + money(lineUnitPrice(l) * l.qty) + '</span>' +
        '</div>' +
        '<button type="button" class="bag-remove" data-bag-remove>Remove</button>' +
        '</div></li>';
    });
    list.innerHTML = html;
    var isEmpty = bag.length === 0;
    empty.hidden = !isEmpty;
    list.hidden = isEmpty;
    $('#bag-foot').hidden = isEmpty;
    $('#bag-subtotal').textContent = money(subtotal());

    var n = lineCount();
    $all('.bag-count').forEach(function (c) { c.textContent = n; c.hidden = n === 0; });
    $all('[data-bag-open]').forEach(function (b) {
      b.setAttribute('aria-label', n === 0 ? 'Open bag' : 'Open bag, ' + n + ' item' + (n === 1 ? '' : 's'));
    });

    var checkout = checkoutState();
    var btn = $('#bag-checkout');
    var soon = $('#bag-soon');
    if (checkout.ok) {
      btn.removeAttribute('aria-disabled');
      btn.setAttribute('href', checkout.url);
      btn.textContent = 'Checkout';
      soon.hidden = true;
    } else {
      btn.setAttribute('aria-disabled', 'true');
      btn.removeAttribute('href');
      btn.textContent = isEmpty ? 'Checkout' : 'Checkout Opens Soon';
      soon.hidden = isEmpty;
      soon.textContent = 'Online checkout is almost ready. Your bag is saved on this device.';
    }
  }

  /* ---------- Shopify cart permalink ----------
     Builds https://shop.caviarlouie.com/cart/ID:QTY,ID:QTY[?discount=CODE]
     BYO lines are expanded into their tins. */
  function checkoutState() {
    if (bag.length === 0) return { ok: false, url: null };
    var counts = {}, order = [], missing = false;
    function add(variantId, qty) {
      if (variantId === null || variantId === undefined || variantId === '') { missing = true; return; }
      var v = String(variantId);
      if (!counts[v]) { counts[v] = 0; order.push(v); }
      counts[v] += qty;
    }
    bag.forEach(function (l) {
      if (l.type === 'byo' || l.type === 'kit') {
        l.tins.forEach(function (id) { var t = tinById(id); add(t ? t.variantId : null, l.qty); });
        if (l.type === 'kit') add(CFG.kit.essentialsVariantId, l.qty);
      } else {
        var p = productById(l.id);
        add(p ? p.variantId : null, l.qty);
      }
    });
    if (missing || order.length === 0) return { ok: false, url: null };
    var path = order.map(function (v) { return encodeURIComponent(v) + ':' + counts[v]; }).join(',');
    var url = CFG.storeUrl.replace(/\/$/, '') + '/cart/' + path;
    var params = [];
    if (CFG.discountCode) params.push('discount=' + encodeURIComponent(CFG.discountCode));
    if (CFG.stopAtCart) params.push('storefront=true');
    if (params.length) url += '?' + params.join('&');
    return { ok: true, url: url };
  }

  /* ---------- drawer ---------- */
  var lastFocus = null;
  function openBag() {
    lastFocus = document.activeElement;
    $('#bag-drawer').classList.add('open');
    $('#bag-overlay').classList.add('open');
    $('#bag-drawer').setAttribute('aria-hidden', 'false');
    document.body.classList.add('bag-open');
    $('#bag-close').focus();
  }
  function closeBag() {
    $('#bag-drawer').classList.remove('open');
    $('#bag-overlay').classList.remove('open');
    $('#bag-drawer').setAttribute('aria-hidden', 'true');
    document.body.classList.remove('bag-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  /* ---------- events ---------- */
  function cardQty(el) {
    var out = el.closest('.tin-card');
    var q = out ? $('[data-qty]', out) : null;
    return q ? parseInt(q.textContent, 10) || 1 : 1;
  }
  function setCardQty(btn, delta) {
    var wrap = btn.closest('.qty');
    var q = $('.qty-val', wrap);
    var n = (parseInt(q.textContent, 10) || 1) + delta;
    if (n < 1) n = 1;
    if (n > MAX_QTY) n = MAX_QTY;
    q.textContent = n;
  }

  document.addEventListener('click', function (e) {
    /* The overlay is a plain div, so it has to be checked before the button and link filter. */
    if (e.target && e.target.id === 'bag-overlay') { closeBag(); return; }

    var t = e.target.closest('button, a');
    if (!t) return;

    if (t.hasAttribute('data-bag-open')) { e.preventDefault(); openBag(); return; }
    if (t.id === 'bag-close') { closeBag(); return; }

    if (t.hasAttribute('data-qty-plus')) { setCardQty(t, 1); return; }
    if (t.hasAttribute('data-qty-minus')) { setCardQty(t, -1); return; }

    if (t.hasAttribute('data-add-tin')) {
      var id = t.getAttribute('data-add-tin');
      var qty = cardQty(t);
      var capped = addTin(id, qty);
      renderBag();
      if (capped) capToast(); else toast(qty + ' x ' + tinById(id).name + ' added to your bag.');
      var qEl = $('[data-qty]', t.closest('.tin-card')); if (qEl) qEl.textContent = '1';
      return;
    }

    if (t.hasAttribute('data-byo-add')) {
      if (byoPicks.length < CFG.byo.count) { byoPicks.push(t.getAttribute('data-byo-add')); renderByo(); }
      return;
    }
    if (t.hasAttribute('data-byo-remove')) {
      byoPicks.splice(parseInt(t.getAttribute('data-byo-remove'), 10), 1);
      renderByo();
      return;
    }
    if (t.id === 'byo-add-bag') {
      if (byoPicks.length === CFG.byo.count) {
        var byoCapped = addByo(byoPicks);
        byoPicks = [];
        renderByo();
        renderBag();
        if (byoCapped) capToast(); else toast('Your Build Your Own was added to the bag.');
      }
      return;
    }
    if (t.hasAttribute('data-kit-toggle')) {
      var kid = t.getAttribute('data-kit-toggle');
      var at = kitPicks.indexOf(kid);
      if (at !== -1) kitPicks.splice(at, 1);
      else if (kitPicks.length < CFG.kit.max) kitPicks.push(kid);
      renderKits();
      return;
    }
    if (t.id === 'kit-add') {
      if (kitPicks.length >= CFG.kit.min && kitPicks.length <= CFG.kit.max) {
        var kitCapped = addKit(kitPicks);
        kitPicks = [];
        renderKits();
        renderBag();
        if (kitCapped) capToast(); else toast('Your kit was added to the bag.');
      }
      return;
    }

    var item = t.closest('.bag-item');
    if (item) {
      var key = item.getAttribute('data-key');
      var idx = -1;
      for (var i = 0; i < bag.length; i++) if (bag[i].key === key) idx = i;
      if (idx === -1) return;
      if (t.hasAttribute('data-bag-plus')) {
        if (bag[idx].qty < MAX_QTY) bag[idx].qty++; else capToast();
      }
      else if (t.hasAttribute('data-bag-minus')) { bag[idx].qty--; if (bag[idx].qty < 1) bag.splice(idx, 1); }
      else if (t.hasAttribute('data-bag-remove')) { bag.splice(idx, 1); }
      else { return; }
      saveBag();
      renderBag();
      return;
    }
    if (t.id === 'bag-clear') { bag = []; saveBag(); renderBag(); return; }
    if (t.id === 'bag-checkout' && t.getAttribute('aria-disabled') === 'true') { e.preventDefault(); }
  });

  /* Escape closes the drawer. Tab stays inside it while it is open. */
  document.addEventListener('keydown', function (e) {
    var drawer = $('#bag-drawer');
    if (!drawer.classList.contains('open')) return;
    if (e.key === 'Escape') { closeBag(); return; }
    if (e.key !== 'Tab') return;
    var focusable = $all('button, a[href]', drawer).filter(function (el) {
      return !el.disabled && el.offsetParent !== null;
    });
    if (!focusable.length) return;
    var first = focusable[0], last = focusable[focusable.length - 1];
    if (!drawer.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  /* ---------- site nav (same behavior as the other pages) ---------- */
  var nav = document.getElementById('site-nav');
  function onScroll() {
    if (window.scrollY > 16) nav.classList.add('scrolled');
    else nav.classList.remove('scrolled');
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  var hamburger = document.getElementById('nav-hamburger');
  var mobile = document.getElementById('nav-mobile');
  if (hamburger) {
    hamburger.addEventListener('click', function () {
      var open = mobile.classList.toggle('open');
      hamburger.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    mobile.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () {
        mobile.classList.remove('open');
        hamburger.setAttribute('aria-expanded', 'false');
      });
    });
  }

  /* ---------- start ---------- */
  bag = loadBag();
  saveBag();
  renderTins();
  renderByoOptions();
  renderByo();
  renderKits();
  renderDelivery();
  renderBag();

  /* ---------- reveals (design system section 10) ----------
     The head script adds html.reveal-ready only when IntersectionObserver exists and the
     visitor has not asked for reduced motion. Without it, everything is simply visible. */
  var revealEls = $all('.reveal');
  if ('IntersectionObserver' in window && document.documentElement.classList.contains('reveal-ready')) {
    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    revealEls.forEach(function (el) { revealObserver.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('visible'); });
  }
  $all('.shop-hero .reveal').forEach(function (el, i) {
    setTimeout(function () { el.classList.add('visible'); }, 80 + i * 120);
  });

  /* expose for testing */
  window.CLShop = { checkoutState: checkoutState, getBag: function () { return bag.slice(); } };
})();
