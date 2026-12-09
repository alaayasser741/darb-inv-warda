
(function () {
  'use strict';

  var C = window.INVITE || {};
  var body = document.body;
  var params = new URLSearchParams(window.location.search);
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- اسم المدعو من الرابط ---------- */
  var raw = (params.get('to') || '').replace(/[<>{}]/g, '').trim().slice(0, 60);
  var guest = raw || 'دعوة عامة';
  Array.prototype.forEach.call(document.querySelectorAll('[data-guest]'), function (el) {
    el.textContent = guest;
  });

  if (params.get('og') === '1') body.classList.add('og-mode');

  /* ---------- فتح الدعوة ---------- */
  var invitation = document.getElementById('invitation');
  var opened = false;
  function openInvitation() {
    if (opened) return;
    opened = true;
    body.classList.remove('is-locked');
    body.classList.add('is-open');
    if (invitation) {
      invitation.hidden = false;
      var heading = invitation.querySelector('[data-focus-target]') || invitation.querySelector('h2');
      if (heading) {
        heading.setAttribute('tabindex', '-1');
        try { heading.focus({ preventScroll: true }); } catch (e) { heading.focus(); }
      }
    }
    window.scrollTo(0, 0);
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-open]'), function (btn) {
    btn.addEventListener('click', openInvitation);
  });
  if (params.get('open') === '1') openInvitation();

  /* ---------- العد التنازلي ---------- */
  var target = C.date ? new Date(C.date) : null;
  var cd = document.querySelector('[data-countdown]');
  if (cd && target && !isNaN(target.getTime())) {
    var cells = {
      days: cd.querySelector('[data-unit="days"]'),
      hours: cd.querySelector('[data-unit="hours"]'),
      minutes: cd.querySelector('[data-unit="minutes"]'),
      seconds: cd.querySelector('[data-unit="seconds"]')
    };
    var doneEl = document.querySelector('[data-countdown-done]');
    var timer = null;
    var pad = function (n) { return n < 10 ? '0' + n : String(n); };
    var tick = function () {
      var diff = target.getTime() - Date.now();
      if (diff <= 0) {
        if (timer) window.clearInterval(timer);
        cd.hidden = true;
        if (doneEl) doneEl.hidden = false;
        return;
      }
      var total = Math.floor(diff / 1000);
      if (cells.days) cells.days.textContent = pad(Math.floor(total / 86400));
      if (cells.hours) cells.hours.textContent = pad(Math.floor((total % 86400) / 3600));
      if (cells.minutes) cells.minutes.textContent = pad(Math.floor((total % 3600) / 60));
      if (cells.seconds) cells.seconds.textContent = pad(total % 60);
    };
    tick();
    timer = window.setInterval(tick, 1000);
  }

  /* ---------- شاشة تأكيد الحضور ---------- */
  var modal = document.getElementById('rsvp');
  var lastFocus = null;
  function openModal() {
    if (!modal) return;
    lastFocus = document.activeElement;
    modal.hidden = false;
    body.classList.add('modal-open');
    var first = modal.querySelector('[data-close]');
    if (first) first.focus();
  }
  function closeModal() {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    body.classList.remove('modal-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-rsvp]'), function (btn) {
    btn.addEventListener('click', openModal);
  });
  if (modal) {
    Array.prototype.forEach.call(modal.querySelectorAll('[data-close]'), function (btn) {
      btn.addEventListener('click', closeModal);
    });
    modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeModal();
      if (e.key === 'Tab' && !modal.hidden) {
        var f = modal.querySelectorAll('button, [href], input, [tabindex]:not([tabindex="-1"])');
        if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  }

  /* ---------- إضافة الموعد للتقويم (.ics) ---------- */
  function stamp(d) {
    var p = function (n) { return n < 10 ? '0' + n : String(n); };
    return d.getUTCFullYear() + p(d.getUTCMonth() + 1) + p(d.getUTCDate()) + 'T' +
      p(d.getUTCHours()) + p(d.getUTCMinutes()) + '00Z';
  }
  function esc(v) {
    return String(v).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-ics]'), function (btn) {
    btn.addEventListener('click', function () {
      if (!target || isNaN(target.getTime())) return;
      var end = new Date(target.getTime() + 4 * 3600 * 1000);
      var lines = [
        'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Darb//Wedding Invitation//AR',
        'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
        'UID:' + target.getTime() + '@darb-invitation',
        'DTSTAMP:' + stamp(new Date()),
        'DTSTART:' + stamp(target),
        'DTEND:' + stamp(end),
        'SUMMARY:' + esc(C.icsTitle || 'حفل زفاف'),
        'LOCATION:' + esc(C.icsLocation || ''),
        'DESCRIPTION:' + esc(C.icsDescription || ''),
        'BEGIN:VALARM', 'TRIGGER:-PT3H', 'ACTION:DISPLAY',
        'DESCRIPTION:' + esc(C.icsTitle || 'حفل زفاف'), 'END:VALARM',
        'END:VEVENT', 'END:VCALENDAR'
      ];
      var blob = new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/calendar;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = (C.icsFile || 'invitation') + '.ics';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    });
  });

  /* ---------- مشاركة على واتساب ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('[data-share]'), function (btn) {
    btn.addEventListener('click', function () {
      var text = C.shareText || '';
      var url = 'https://wa.me/?text=' + encodeURIComponent(text + '\n' + window.location.href);
      window.open(url, '_blank', 'noopener');
    });
  });

  /* ---------- الموسيقى (اختيارية، مش بتشتغل لوحدها) ---------- */
  var audio = document.getElementById('music');
  Array.prototype.forEach.call(document.querySelectorAll('[data-music]'), function (btn) {
    if (!audio) { btn.hidden = true; return; }
    var on = btn.querySelector('[data-icon="on"]');
    var off = btn.querySelector('[data-icon="off"]');
    var label = btn.querySelector('[data-music-label]');
    function paint(playing) {
      btn.setAttribute('aria-pressed', playing ? 'true' : 'false');
      if (on) on.hidden = !playing;
      if (off) off.hidden = playing;
      if (label) label.textContent = playing ? 'إيقاف الموسيقى' : 'تشغيل الموسيقى';
    }
    paint(false);
    btn.addEventListener('click', function () {
      if (audio.paused) {
        var p = audio.play();
        if (p && p.catch) p.catch(function () { paint(false); });
        else paint(true);
      } else {
        audio.pause();
        paint(false);
      }
    });
    audio.addEventListener('play', function () { paint(true); });
    audio.addEventListener('pause', function () { paint(false); });
  });

})();
