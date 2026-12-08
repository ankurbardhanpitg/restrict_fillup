/**
 * Installed as early as possible (beforeInteractive).
 * Blocks Playwright fill(), extension autofill, and Chrome debugger (CDP)
 * credential injection. Proof is gated in a closure WeakMap — setting the
 * hidden input alone cannot authorize submit.
 */
(function () {
  "use strict";

  if (window.__manualOnlyGuardInstalled) return;
  window.__manualOnlyGuardInstalled = true;

  var MIN_AVG_KEY_MS = 28;
  var BURST_MS = 10;
  var MAX_BURST = 2;
  var MIN_TYPE_MS = 180;

  var SENSITIVE_KEYS = {
    user_id: true,
    userid: true,
    username: true,
    user: true,
    login: true,
    email: true,
    password: true,
    pass: true,
    pwd: true,
  };

  /** @type {WeakMap<HTMLInputElement, object>} */
  var state = new WeakMap();
  /** @type {WeakMap<HTMLFormElement, boolean>} */
  var proofAuthorized = new WeakMap();

  function isSensitive(el) {
    if (!el || el.tagName !== "INPUT") return false;
    if (el.type === "password") return true;
    var id = (el.id || "").toLowerCase();
    var name = (el.name || "").toLowerCase();
    return !!(SENSITIVE_KEYS[id] || SENSITIVE_KEYS[name]);
  }

  function getSensitiveFields(form) {
    var inputs = form.querySelectorAll("input");
    var out = [];
    for (var i = 0; i < inputs.length; i++) {
      if (isSensitive(inputs[i])) out.push(inputs[i]);
    }
    return out;
  }

  function getState(el) {
    var s = state.get(el);
    if (!s) {
      s = {
        keydowns: 0,
        keyups: 0,
        trusted: false,
        blocked: false,
        unlocked: false,
        times: [],
        firstKeyAt: 0,
        lastKeyAt: 0,
      };
      state.set(el, s);
    }
    return s;
  }

  var descriptor = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  );
  var nativeValueGetter = descriptor.get;
  var nativeValueSetter = descriptor.set;

  function installValueTrap() {
    Object.defineProperty(HTMLInputElement.prototype, "value", {
      configurable: true,
      enumerable: true,
      get: function () {
        return nativeValueGetter.call(this);
      },
      set: function (next) {
        if (this && this.name === "human_verified") {
          return;
        }
        if (isSensitive(this)) {
          var s = getState(this);
          var str = next == null ? "" : String(next);
          if (str.length > 0 && !s.trusted) {
            clearInjected(this, "programmatic_value_setter");
            return;
          }
        }
        return nativeValueSetter.call(this, next);
      },
    });
  }

  installValueTrap();
  setInterval(installValueTrap, 1500);

  function showMessage(text) {
    var el = document.getElementById("autofill-blocked");
    if (!el) {
      el = document.createElement("p");
      el.id = "autofill-blocked";
      el.className = "error";
      el.setAttribute("role", "alert");
      var card = document.querySelector(".card") || document.body;
      card.insertBefore(el, card.firstChild);
    }
    el.textContent = text;
    el.style.display = "block";
  }

  function clearProof(form) {
    if (!form) return;
    proofAuthorized.delete(form);
    var proof = form.querySelector('input[name="human_verified"]');
    if (proof) nativeValueSetter.call(proof, "");
  }

  function typingLooksHuman(s, valLen) {
    if (!s || !s.unlocked || !s.trusted) return false;
    if (s.keydowns < Math.max(1, valLen)) return false;
    if (s.keyups < Math.max(1, valLen - 1)) return false;
    if (!s.firstKeyAt || !s.lastKeyAt) return false;

    var duration = s.lastKeyAt - s.firstKeyAt;
    if (valLen >= 3 && duration < MIN_TYPE_MS) return false;

    var times = s.times;
    if (times.length >= 2) {
      var gaps = [];
      var burst = 0;
      for (var i = 1; i < times.length; i++) {
        var gap = times[i] - times[i - 1];
        gaps.push(gap);
        if (gap < BURST_MS) {
          burst += 1;
          if (burst >= MAX_BURST) return false;
        } else {
          burst = 0;
        }
      }
      if (gaps.length >= 3) {
        var sum = 0;
        for (var j = 0; j < gaps.length; j++) sum += gaps[j];
        if (sum / gaps.length < MIN_AVG_KEY_MS) return false;
      }
    } else if (valLen >= 3) {
      return false;
    }

    return true;
  }

  function markProof(form) {
    if (!form) return;
    var challenge = form.getAttribute("data-manual-challenge") || "";
    var proof = form.querySelector('input[name="human_verified"]');
    if (!proof || !challenge) return;

    var fields = getSensitiveFields(form);
    for (var i = 0; i < fields.length; i++) {
      var el = fields[i];
      var val = nativeValueGetter.call(el) || "";
      if (!val) continue;
      var s = state.get(el);
      if (!typingLooksHuman(s, val.length)) {
        clearProof(form);
        return;
      }
    }

    nativeValueSetter.call(proof, challenge);
    proofAuthorized.set(form, true);
  }

  function clearInjected(el, reason) {
    var s = getState(el);
    s.blocked = true;
    s.trusted = false;
    s.keydowns = 0;
    s.keyups = 0;
    s.times = [];
    s.firstKeyAt = 0;
    s.lastKeyAt = 0;
    nativeValueSetter.call(el, "");
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    clearProof(el.form);
    showMessage(
      'Automatic fill blocked on “' +
        (el.id || el.name || el.type) +
        "” (" +
        reason +
        "). Type credentials manually.",
    );
  }

  function lockSensitive(el) {
    if (!isSensitive(el)) return;
    var s = getState(el);
    if (!s.unlocked) {
      el.setAttribute("readonly", "readonly");
      el.setAttribute("autocomplete", "off");
    }
  }

  function unlockSensitive(el) {
    var s = getState(el);
    s.unlocked = true;
    el.removeAttribute("readonly");
  }

  function scanAndLock(root) {
    var inputs = (root || document).querySelectorAll("input");
    for (var i = 0; i < inputs.length; i++) lockSensitive(inputs[i]);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      scanAndLock(document);
    });
  } else {
    scanAndLock(document);
  }

  var mo = new MutationObserver(function (mutations) {
    for (var i = 0; i < mutations.length; i++) {
      var nodes = mutations[i].addedNodes;
      for (var j = 0; j < nodes.length; j++) {
        var n = nodes[j];
        if (n.nodeType !== 1) continue;
        if (n.tagName === "INPUT") lockSensitive(n);
        else if (n.querySelectorAll) scanAndLock(n);
      }
    }
  });
  mo.observe(document.documentElement, { childList: true, subtree: true });

  document.addEventListener(
    "pointerdown",
    function (e) {
      if (!e.isTrusted) return;
      var el = e.target;
      if (!isSensitive(el)) return;
      unlockSensitive(el);
    },
    true,
  );

  // Delayed focus unlock: blocks load-time autofill (still readonly), allows
  // normal typing after click/tab/autofocus without requiring a mouse click.
  document.addEventListener(
    "focusin",
    function (e) {
      var el = e.target;
      if (!isSensitive(el)) return;
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          unlockSensitive(el);
        });
      });
    },
    true,
  );

  document.addEventListener(
    "keydown",
    function (e) {
      var el = e.target;
      if (!isSensitive(el)) return;

      if (!e.isTrusted || document.hidden) {
        e.preventDefault();
        clearInjected(el, "untrusted_or_hidden_keydown");
        return;
      }

      var s = getState(el);
      if (!s.unlocked) {
        e.preventDefault();
        return;
      }

      if (
        e.key === "Shift" ||
        e.key === "Control" ||
        e.key === "Alt" ||
        e.key === "Meta" ||
        e.key === "Tab" ||
        e.key === "Escape"
      ) {
        return;
      }

      var now = performance.now();
      s.keydowns += 1;
      s.trusted = true;
      s.blocked = false;
      if (!s.firstKeyAt) s.firstKeyAt = now;
      s.lastKeyAt = now;
      s.times.push(now);
      if (s.times.length > 128) s.times.shift();

      var msg = document.getElementById("autofill-blocked");
      if (msg) msg.style.display = "none";
    },
    true,
  );

  document.addEventListener(
    "keyup",
    function (e) {
      if (!e.isTrusted) return;
      var el = e.target;
      if (!isSensitive(el)) return;
      if (
        e.key === "Shift" ||
        e.key === "Control" ||
        e.key === "Alt" ||
        e.key === "Meta" ||
        e.key === "Tab" ||
        e.key === "Escape"
      ) {
        return;
      }
      getState(el).keyups += 1;
    },
    true,
  );

  document.addEventListener(
    "beforeinput",
    function (e) {
      var el = e.target;
      if (!isSensitive(el)) return;
      var s = getState(el);
      var data = e.data || "";
      var type = e.inputType || "";

      if (!s.unlocked || !e.isTrusted) {
        e.preventDefault();
        clearInjected(el, "input_before_unlock");
        return;
      }

      if (
        type === "insertFromPaste" ||
        type === "insertFromDrop" ||
        type === "insertReplacementText" ||
        type === "insertFromYank"
      ) {
        e.preventDefault();
        clearInjected(el, type || "paste_blocked");
        return;
      }

      if (type === "insertText" && data.length > 1) {
        if (!s.trusted || s.keydowns < data.length) {
          e.preventDefault();
          clearInjected(el, "bulk_insertText");
        }
      }
    },
    true,
  );

  document.addEventListener(
    "input",
    function (e) {
      var el = e.target;
      if (!isSensitive(el)) return;
      var s = getState(el);
      var val = nativeValueGetter.call(el) || "";

      if (val.length > 1 && s.keydowns < Math.max(1, val.length - 1)) {
        clearInjected(el, "value_without_keystrokes");
        return;
      }

      if (typingLooksHuman(s, val.length)) {
        markProof(el.form);
      } else {
        clearProof(el.form);
      }
    },
    true,
  );

  document.addEventListener(
    "animationstart",
    function (e) {
      if (e.animationName !== "mog-on-autofill") return;
      var el = e.target;
      if (!isSensitive(el)) return;
      clearInjected(el, "browser_or_extension_autofill");
    },
    true,
  );

  function blockSubmit(form, el, reason) {
    clearInjected(el || getSensitiveFields(form)[0] || form, reason);
  }

  function validateForm(form) {
    if (!form || !form.querySelectorAll) return true;

    var challenge = form.getAttribute("data-manual-challenge") || "";
    var proof = form.querySelector('input[name="human_verified"]');
    var proofValue = proof ? nativeValueGetter.call(proof) : "";

    if (!proofAuthorized.get(form)) {
      return false;
    }

    var fields = getSensitiveFields(form);
    for (var i = 0; i < fields.length; i++) {
      var el = fields[i];
      var s = state.get(el);
      var val = nativeValueGetter.call(el);
      if (!val) continue;

      if (
        (s && s.blocked) ||
        !typingLooksHuman(s, val.length) ||
        !challenge ||
        proofValue !== challenge
      ) {
        blockSubmit(form, el, "submit_untyped_credentials");
        return false;
      }
    }
    return true;
  }

  document.addEventListener(
    "submit",
    function (e) {
      var form = e.target;
      if (!validateForm(form)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true,
  );

  var nativeFormSubmit = HTMLFormElement.prototype.submit;
  HTMLFormElement.prototype.submit = function () {
    if (!validateForm(this)) return;
    return nativeFormSubmit.call(this);
  };

  document.addEventListener(
    "click",
    function (e) {
      var t = e.target;
      if (!t || t.type !== "submit") return;
      var form = t.form;
      if (!form) return;
      if (!validateForm(form) && e.isTrusted === false) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true,
  );
})();
