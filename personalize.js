/* ==========================================================================
   درب — طبقة التخصيص (صورة العميل + أغنيته)
   ملف مشترك بين كل صفحات darb-inv-*.

   القواعد الأساسية:
   - مفيش أي طلب شبكة: الصورة والأغنية بيتقروا من جهاز الزائر عبر Object URLs.
   - الصورة بتتصغّر على الكانفس قبل العرض، والأصل مش بيتخزن ولا بيتبعت.
   - الأغنية بتاخد مكان موسيقى الدعوة نفسها، بنفس الزرار الموجود في التصميم.
   - كل حاجة بترجع زي ما كانت لما الزائر يشيلها.
   ========================================================================== */

(function () {
  'use strict';

  var MAX_PHOTO = 15 * 1024 * 1024;
  var MAX_SONG = 25 * 1024 * 1024;
  var PHOTO_EDGE = 1600;

  var COVER_HOSTS = ['.cover__card', '.cover__frame', '.arch', '.cover__inner', '.cover'];
  var HERO_HOSTS = ['.invite__hero', '.hero', '.invite'];
  var MUSIC_BTNS = 'button[data-music], button#musicBtn, button#music, button.music';

  var ui = {};
  var state = { photoUrl: null, songUrl: null, audio: null, songName: '' };

  /* ------------------------------ أدوات صغيرة ------------------------------ */

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function el(tag, cls, attrs) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'text') node.textContent = attrs[k];
      else if (k === 'html') node.innerHTML = attrs[k];
      else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
    });
    return node;
  }

  function bytes(n) {
    if (n < 1024 * 1024) return Math.max(1, Math.round(n / 1024)) + ' كيلوبايت';
    return (n / (1024 * 1024)).toFixed(1) + ' ميجا';
  }

  /* ------------------------------ إطار الزهور ------------------------------ */

  function ringMarkup() {
    var petals = '';
    var i;
    for (i = 0; i < 18; i++) {
      var angle = (360 / 18) * i;
      petals +=
        '<g transform="rotate(' + angle + ' 60 60) translate(60 7)">' +
          '<path d="M0 0c3.4-1.4 5.2-4.4 4.9-7.6-3.7.6-5.6 3.6-4.9 7.6z" fill="currentColor" opacity=".3" stroke="currentColor" stroke-width=".5"/>' +
          '<path d="M0 0c-3.4-1.4-5.2-4.4-4.9-7.6 3.7.6 5.6 3.6 4.9 7.6z" fill="currentColor" opacity=".16" stroke="currentColor" stroke-width=".5"/>' +
        '</g>';
    }
    var flowers = '';
    for (i = 0; i < 4; i++) {
      var a = 45 + i * 90;
      var petalsFlower = '';
      for (var p = 0; p < 5; p++) {
        petalsFlower += '<ellipse cx="0" cy="-2.6" rx="1.9" ry="2.9" transform="rotate(' + (72 * p) + ')" fill="none" stroke="currentColor" stroke-width=".6" opacity=".75"/>';
      }
      flowers += '<g transform="rotate(' + a + ' 60 60) translate(60 2.2)"><g>' + petalsFlower +
        '<circle r="1.05" fill="currentColor" opacity=".6"/></g></g>';
    }
    return '<svg viewBox="0 0 120 120" fill="none" aria-hidden="true" focusable="false">' +
      '<circle cx="60" cy="60" r="55.5" stroke="currentColor" stroke-width=".5" opacity=".35"/>' +
      petals + flowers + '</svg>';
  }

  /* ------------------------------ خانات الصورة ------------------------------ */

  function buildSlot(hero, mono) {
    var slot = el('div', 'pslot' + (hero ? ' pslot--hero' : ''), {
      'data-photo-slot': hero ? 'hero' : 'cover'
    });
    if (hero) slot.hidden = true;
    slot.appendChild(el('div', 'pslot__media', { html: monogramMarkup(mono) }));
    slot.appendChild(el('div', 'pslot__frame'));
    slot.appendChild(el('div', 'pslot__ring', { html: ringMarkup() }));
    return slot;
  }

  /* الحالة الافتراضية من غير صورة: مونوجرام بحروف الأسماء، مش خانة فاضية */
  function monogramMarkup(mono) {
    var letters = (mono || '').trim();
    var body = letters
      ? '<b>' + letters.split('').map(function (ch) { return '<span>' + ch + '</span>'; }).join('<i aria-hidden="true">•</i>') + '</b>'
      : '<b><span>د</span></b>';
    return '<span class="pslot__mono">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true">' +
      '<path d="M12 21c0-6 0-9 0-12"/><path d="M12 13c-3.2-.4-5.6-2.6-6.2-5.6 3.2.4 5.6 2.6 6.2 5.6z"/>' +
      '<path d="M12 15c3.2-.4 5.6-2.6 6.2-5.6-3.2.4-5.6 2.6-6.2 5.6z"/></svg>' +
      body + '</span>';
  }

  function initials() {
    var explicit = $('[data-ps-mono]');
    if (explicit) return explicit.textContent.trim();

    var candidates = ['.cover__names', '.cover__name', '.names', '.arch__names',
      '.hero__names', '.hero__name', '.invite__names', '.cover__title'];
    var text = '';
    var i;
    for (i = 0; i < candidates.length; i++) {
      var node = $(candidates[i]);
      if (!node) continue;
      var kids = Array.prototype.filter.call(node.children, function (child) {
        var t = child.textContent.trim();
        return !child.hasAttribute('aria-hidden') && t.length > 1 && t !== 'و';
      });
      if (kids.length >= 2) {
        return kids[0].textContent.trim().charAt(0) + kids[1].textContent.trim().charAt(0);
      }
      text = node.textContent.replace(/\s+/g, ' ').trim();
      if (text) break;
    }
    var words = text.split(/[\s·]+/).filter(function (w) {
      return w && w !== 'و' && w !== '&' && w.length > 1;
    });
    if (words.length >= 2) return words[0].charAt(0) + words[1].charAt(0);
    if (words.length === 1) return words[0].charAt(0);
    return '';
  }

  function hydrateSlot(slot, mono) {
    if (!slot.classList.contains('pslot')) {
      slot.classList.add('pslot');
      if (slot.getAttribute('data-photo-slot') === 'hero') slot.classList.add('pslot--hero');
    }
    if (!$('.pslot__media', slot)) {
      slot.appendChild(el('div', 'pslot__media', { html: monogramMarkup(mono) }));
      slot.appendChild(el('div', 'pslot__frame'));
      slot.appendChild(el('div', 'pslot__ring', { html: ringMarkup() }));
    }
  }

  function mountSlots() {
    var mono = initials();
    var explicit = $$('[data-photo-slot]');
    explicit.forEach(function (slot) { hydrateSlot(slot, mono); });
    var hasCover = explicit.some(function (slot) { return slot.getAttribute('data-photo-slot') !== 'hero'; });
    var hasHero = explicit.some(function (slot) { return slot.getAttribute('data-photo-slot') === 'hero'; });
    var slots = explicit.slice();

    if (!hasCover) {
      var coverHost = null;
      COVER_HOSTS.some(function (sel) { coverHost = $(sel); return !!coverHost; });
      if (coverHost) {
        var coverSlot = buildSlot(false, mono);
        coverHost.insertBefore(coverSlot, coverHost.firstChild);
        slots.push(coverSlot);
      }
    }

    if (!hasHero) {
      var main = $('main');
      var heroHost = null;
      if (main) HERO_HOSTS.some(function (sel) { heroHost = $(sel, main); return !!heroHost; });
      if (heroHost) {
        var heroSlot = buildSlot(true, mono);
        heroHost.insertBefore(heroSlot, heroHost.firstChild);
        slots.push(heroSlot);
      }
    }

    state.slots = slots;
    paintPhoto();
  }

  function paintPhoto() {
    (state.slots || []).forEach(function (slot) {
      var media = $('.pslot__media', slot);
      if (!media) return;
      var isHero = slot.getAttribute('data-photo-slot') === 'hero';
      var img = $('img', media);

      if (isHero) slot.hidden = !state.photoUrl;

      if (!state.photoUrl) {
        if (img) img.remove();
        slot.classList.remove('is-filled');
        return;
      }
      if (!img) {
        img = el('img', null, { alt: 'صورة العروسين', decoding: 'async' });
        media.appendChild(img);
      }
      if (img.getAttribute('src') !== state.photoUrl) img.setAttribute('src', state.photoUrl);
      slot.classList.add('is-filled');
    });

    if (ui.thumb) {
      ui.thumb.style.backgroundImage = state.photoUrl ? 'url("' + state.photoUrl + '")' : '';
    }
    if (ui.photoName) {
      ui.photoName.textContent = state.photoUrl ? state.photoLabel : 'مفيش صورة';
    }
    if (ui.photoClear) ui.photoClear.hidden = !state.photoUrl;
    if (ui.fab) ui.fab.setAttribute('data-filled', String(!!(state.photoUrl || state.songUrl)));
  }

  /* ------------------------------ الصورة ------------------------------ */

  function applyPhoto(url, label) {
    if (state.photoUrl && state.photoUrl !== url) URL.revokeObjectURL(state.photoUrl);
    state.photoUrl = url;
    state.photoLabel = label || 'صورتك';
    paintPhoto();
    announce('الصورة اتحطت على الدعوة');
  }

  function clearPhoto() {
    if (state.photoUrl) URL.revokeObjectURL(state.photoUrl);
    state.photoUrl = null;
    state.photoLabel = '';
    paintPhoto();
    if (ui.photoInput) ui.photoInput.value = '';
    announce('الصورة اتشالت');
  }

  function shrink(file) {
    if (!window.createImageBitmap) return Promise.reject(new Error('no bitmap'));
    return window.createImageBitmap(file, { imageOrientation: 'from-image' }).then(function (bmp) {
      var edge = Math.max(bmp.width, bmp.height);
      var scale = Math.min(1, PHOTO_EDGE / edge);
      if (scale === 1 && file.size <= 2.5 * 1024 * 1024) {
        if (bmp.close) bmp.close();
        return Promise.reject(new Error('small enough'));
      }
      var canvas = document.createElement('canvas');
      canvas.width = Math.round(bmp.width * scale);
      canvas.height = Math.round(bmp.height * scale);
      canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
      if (bmp.close) bmp.close();
      return new Promise(function (resolve) {
        canvas.toBlob(function (blob) {
          resolve(blob ? URL.createObjectURL(blob) : URL.createObjectURL(file));
        }, 'image/jpeg', 0.9);
      });
    });
  }

  function onPhotoPick(event) {
    var file = event.target.files && event.target.files[0];
    if (!file) return;
    clearError();

    if (!/^image\//.test(file.type)) {
      fail('الملف ده مش صورة. اختار صورة JPG أو PNG أو WebP.');
      return;
    }
    if (file.size > MAX_PHOTO) {
      fail('الصورة كبيرة أوي (' + bytes(file.size) + '). اختار صورة أقل من ١٥ ميجا.');
      return;
    }

    var label = file.name.replace(/\.[^.]+$/, '').slice(0, 42);
    shrink(file).then(function (url) {
      applyPhoto(url, label);
    }).catch(function () {
      applyPhoto(URL.createObjectURL(file), label);
    });
  }

  /* ------------------------------ الأغنية ------------------------------ */

  function ensureAudio() {
    if (state.audio) return state.audio;
    var audio = new Audio();
    audio.loop = true;
    audio.preload = 'auto';
    audio.addEventListener('play', function () { paintSong(true); });
    audio.addEventListener('pause', function () { paintSong(false); });
    audio.addEventListener('ended', function () { paintSong(false); });
    state.audio = audio;
    return audio;
  }

  function musicButtons() {
    return $$(MUSIC_BTNS).filter(function (btn) {
      return !btn.closest('.pz__sheet') && !btn.closest('.pz__fab');
    });
  }

  function labelOf(btn) {
    return btn.querySelector('[data-music-label], #musicLabel, #music-label');
  }

  function paintSong(playing) {
    musicButtons().forEach(function (btn) {
      btn.setAttribute('aria-pressed', playing ? 'true' : 'false');
      btn.setAttribute('aria-label', playing ? 'إيقاف أغنيتك' : 'تشغيل أغنيتك');
      var label = labelOf(btn);
      if (label) label.textContent = playing ? 'إيقاف أغنيتك' : 'أغنيتك';
      var on = btn.querySelector('[data-icon="on"]');
      var off = btn.querySelector('[data-icon="off"]');
      if (on) on.hidden = !playing;
      if (off) off.hidden = playing;
    });
    if (ui.play) {
      ui.play.setAttribute('aria-pressed', playing ? 'true' : 'false');
      ui.play.textContent = playing ? '❚❚' : '▶';
      ui.play.setAttribute('aria-label', playing ? 'إيقاف الأغنية' : 'تجربة الأغنية');
    }
  }

  function toggleSong() {
    var audio = ensureAudio();
    if (!state.songUrl) return;
    if (audio.paused) {
      var playing = audio.play();
      if (playing && playing.catch) playing.catch(function () { paintSong(false); });
    } else {
      audio.pause();
    }
  }

  function applySong(url, name) {
    var audio = ensureAudio();
    if (state.songUrl && state.songUrl !== url) URL.revokeObjectURL(state.songUrl);
    stopPageMusic();
    state.songUrl = url;
    state.songName = name;
    audio.pause();
    audio.src = url;
    audio.load();
    paintSong(false);

    if (ui.songName) ui.songName.textContent = name;
    if (ui.songClear) ui.songClear.hidden = false;
    if (ui.play) ui.play.hidden = false;
    if (ui.fab) ui.fab.setAttribute('data-filled', 'true');
    announce('الأغنية بقت هي موسيقى الدعوة');
  }

  function clearSong() {
    if (state.audio) {
      state.audio.pause();
      state.audio.removeAttribute('src');
      state.audio.load();
    }
    if (state.songUrl) URL.revokeObjectURL(state.songUrl);
    state.songUrl = null;
    state.songName = '';
    if (ui.songInput) ui.songInput.value = '';
    if (ui.songName) ui.songName.textContent = 'مفيش أغنية';
    if (ui.songClear) ui.songClear.hidden = true;
    if (ui.play) { ui.play.hidden = true; ui.play.setAttribute('aria-pressed', 'false'); ui.play.textContent = '▶'; }
    musicButtons().forEach(function (btn) {
      btn.setAttribute('aria-pressed', 'false');
      btn.removeAttribute('aria-label');
      var label = labelOf(btn);
      if (label && label.dataset.psOriginal !== undefined) label.textContent = label.dataset.psOriginal;
    });
    if (ui.fab) ui.fab.setAttribute('data-filled', String(!!state.photoUrl));
    announce('الأغنية اتشالت، رجعت موسيقى الدعوة الأصلية');
  }

  function onSongPick(event) {
    var file = event.target.files && event.target.files[0];
    if (!file) return;
    clearError();

    if (!/^audio\//.test(file.type) && !/\.(mp3|m4a|aac|wav|ogg|opus)$/i.test(file.name)) {
      fail('الملف ده مش صوت. اختار أغنية MP3 أو M4A أو WAV.');
      return;
    }
    if (file.size > MAX_SONG) {
      fail('الأغنية كبيرة أوي (' + bytes(file.size) + '). اختار ملف أقل من ٢٥ ميجا.');
      return;
    }

    applySong(URL.createObjectURL(file), file.name.replace(/\.[^.]+$/, '').slice(0, 48));
  }

  /* --------------------- استلام زرار الموسيقى الموجود في التصميم --------------------- */

  function stopPageMusic() {
    musicButtons().forEach(function (btn) {
      if (btn.getAttribute('aria-pressed') === 'true') {
        try { btn.click(); } catch (err) { /* الزر مش متاح */ }
      }
    });
    var pageAudio = $('audio#music');
    if (pageAudio) { try { pageAudio.pause(); } catch (err) { /* متجاهل */ } }
  }

  function claimMusicButton() {
    musicButtons().forEach(function (btn) {
      var label = labelOf(btn);
      if (label && label.dataset.psOriginal === undefined) {
        label.dataset.psOriginal = label.textContent;
      }
    });
  }

  function onDocumentClick(event) {
    if (!state.songUrl) return;
    var btn = event.target.closest ? event.target.closest('button') : null;
    if (!btn || btn.closest('.pz__sheet') || btn.closest('.pz__fab')) return;
    var isMusic = musicButtons().some(function (b) { return b === btn; });
    if (!isMusic) return;
    event.preventDefault();
    event.stopPropagation();
    toggleSong();
  }

  /* ------------------------------ الرسائل ------------------------------ */

  function fail(message) {
    if (!ui.err) return;
    ui.err.textContent = message;
    ui.err.hidden = false;
  }

  function clearError() {
    if (ui.err) { ui.err.textContent = ''; ui.err.hidden = true; }
  }

  function announce(message) {
    if (ui.live) ui.live.textContent = message;
  }

  /* ------------------------------ اللوحة ------------------------------ */

  function buildPanel() {
    var fab = el('button', 'pz__fab', {
      type: 'button',
      'data-pz-open': '',
      'aria-haspopup': 'dialog',
      'aria-controls': 'pz-sheet',
      html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">' +
        '<path d="M4 20h4l10-10a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5 17.5 10.5"/></svg>' +
        '<span>خصص دعوتك</span>'
    });

    var sheet = el('dialog', 'pz__sheet', { id: 'pz-sheet', 'aria-labelledby': 'pz-title' });
    sheet.innerHTML =
      '<form method="dialog" class="pz__head">' +
        '<h2 class="pz__title" id="pz-title">خصص دعوتك</h2>' +
        '<button class="pz__close" value="close" aria-label="اقفل اللوحة">✕</button>' +
      '</form>' +
      '<p class="pz__sub">صورتك وأغنيتك تفضل على جهازك، ومفيش أي حاجة بتترفع على النت أو بتوصل لأي حد.</p>' +
      '<div class="pz__group">' +
        '<p class="pz__label">صورة العروسين</p>' +
        '<div class="pz__row">' +
          '<span class="pz__thumb" data-pz-thumb aria-hidden="true"></span>' +
          '<div class="pz__meta">' +
            '<p class="pz__name" data-pz-photo-name>مفيش صورة</p>' +
            '<div class="pz__actions">' +
              '<label class="pz__btn pz__btn--solid">اختار صورة<input type="file" accept="image/*" data-pz-photo hidden></label>' +
              '<button class="pz__btn" type="button" data-pz-photo-clear hidden>شيل</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="pz__group">' +
        '<p class="pz__label">أغنيتك</p>' +
        '<div class="pz__row">' +
          '<button class="pz__play" type="button" data-pz-play aria-pressed="false" aria-label="تجربة الأغنية" hidden>▶</button>' +
          '<div class="pz__meta">' +
            '<p class="pz__name" data-pz-song-name>مفيش أغنية</p>' +
            '<div class="pz__actions">' +
              '<label class="pz__btn pz__btn--solid">اختار أغنية<input type="file" accept="audio/*" data-pz-song hidden></label>' +
              '<button class="pz__btn" type="button" data-pz-song-clear hidden>شيل</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<p class="pz__note">لو قفلت الصفحة أو عملت تحديث، هتحتاج تختار الصورة والأغنية تاني.</p>' +
      '<p class="pz__err" role="alert" data-pz-err hidden></p>' +
      '<p class="pz__live" aria-live="polite" data-pz-live></p>';

    document.body.appendChild(fab);
    document.body.appendChild(sheet);

    ui.fab = fab;
    ui.sheet = sheet;
    ui.err = $('[data-pz-err]', sheet);
    ui.live = $('[data-pz-live]', sheet);
    ui.thumb = $('[data-pz-thumb]', sheet);
    ui.photoName = $('[data-pz-photo-name]', sheet);
    ui.songName = $('[data-pz-song-name]', sheet);
    ui.photoInput = $('[data-pz-photo]', sheet);
    ui.songInput = $('[data-pz-song]', sheet);
    ui.photoClear = $('[data-pz-photo-clear]', sheet);
    ui.songClear = $('[data-pz-song-clear]', sheet);
    ui.play = $('[data-pz-play]', sheet);

    fab.addEventListener('click', function () {
      clearError();
      if (typeof sheet.showModal === 'function') {
        if (!sheet.open) sheet.showModal();
      } else {
        sheet.setAttribute('open', '');
      }
    });

    ui.photoInput.addEventListener('change', onPhotoPick);
    ui.songInput.addEventListener('change', onSongPick);
    ui.photoClear.addEventListener('click', clearPhoto);
    ui.songClear.addEventListener('click', clearSong);
    ui.play.addEventListener('click', toggleSong);

    document.addEventListener('click', onDocumentClick, true);
  }

  /* ------------------------------ التشغيل ------------------------------ */

  /* لوحة التخصيص بتظهر افتراضيًا في كل التصميمات، وبتختفي خالص لما اللينك
     يبقى دعوة موجهة لضيف (?to=...): ساعتها مفيش زرار ولا لوحة في الـDOM. */
  function isGuestLink() {
    var params = new URLSearchParams(window.location.search);
    return ['to', 'guest', 'name'].some(function (key) {
      var value = params.get(key);
      return value !== null && value.trim() !== '';
    });
  }

  function showPanel() {
    return !isGuestLink();
  }

  function init() {
    mountSlots();
    if (!showPanel()) return;
    buildPanel();
    claimMusicButton();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
