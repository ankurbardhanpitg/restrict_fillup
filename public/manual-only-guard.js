/**
 * Installed as early as possible (beforeInteractive).
 * Blocks Playwright fill() / programmatic credential injection.
 * Sets human_verified proof only after real trusted keystrokes.
 */
(function () {
  "use strict";

  if (window.__manualOnlyGuardInstalled) return;
  window.__manualOnlyGuardInstalled = true;

  /** Match by name OR id — autofill/injection blocked either way. */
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

  /** @type {WeakMap<HTMLInputElement, { keydowns: number, trusted: boolean, blocked: boolean }>} */
  var state = new WeakMap();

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
      s = { keydowns: 0, trusted: false, blocked: false };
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
    var proof = form.querySelector('input[name="human_verified"]');
    if (proof) nativeValueSetter.call(proof, "");
  }

  function markProof(form) {
    if (!form) return;
    var challenge = form.getAttribute("data-manual-challenge") || "";
    var proof = form.querySelector('input[name="human_verified"]');
    if (proof && challenge) nativeValueSetter.call(proof, challenge);
  }

  function clearInjected(el, reason) {
    var s = getState(el);
    s.blocked = true;
    s.trusted = false;
    s.keydowns = 0;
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

  Object.defineProperty(HTMLInputElement.prototype, "value", {
    configurable: true,
    enumerable: true,
    get: function () {
      return nativeValueGetter.call(this);
    },
    set: function (next) {
      // Never allow scripts to forge the proof field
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

  document.addEventListener(
    "keydown",
    function (e) {
      if (!e.isTrusted) return;
      var el = e.target;
      if (!isSensitive(el)) return;
      if (
        e.key === "Shift" ||
        e.key === "Control" ||
        e.key === "Alt" ||
        e.key === "Meta"
      ) {
        return;
      }
      var s = getState(el);
      s.keydowns += 1;
      s.trusted = true;
      s.blocked = false;
      var msg = document.getElementById("autofill-blocked");
      if (msg) msg.style.display = "none";
    },
    true,
  );

  document.addEventListener(
    "beforeinput",
    function (e) {
      var el = e.target;
      if (!isSensitive(el)) return;
      var data = e.data || "";
      var s = getState(el);

      if (e.inputType === "insertFromPaste" && data.length > 1) {
        e.preventDefault();
        clearInjected(el, "paste_blocked");
        return;
      }

      // Playwright fill() usually dumps the whole string in one insertText
      if (e.inputType === "insertText" && data.length > 1) {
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

      if (s.trusted && s.keydowns >= Math.max(1, val.length)) {
        markProof(el.form);
      } else {
        clearProof(el.form);
      }
    },
    true,
  );

  document.addEventListener(
    "submit",
    function (e) {
      var form = e.target;
      if (!form || !form.querySelectorAll) return;

      var challenge = form.getAttribute("data-manual-challenge") || "";
      var proof = form.querySelector('input[name="human_verified"]');
      var proofValue = proof ? nativeValueGetter.call(proof) : "";

      var fields = getSensitiveFields(form);
      for (var i = 0; i < fields.length; i++) {
        var el = fields[i];
        var s = state.get(el);
        var val = nativeValueGetter.call(el);
        if (!val) continue;

        if (
          (s && s.blocked) ||
          !s ||
          !s.trusted ||
          s.keydowns < Math.max(1, val.length - 1) ||
          !challenge ||
          proofValue !== challenge
        ) {
          e.preventDefault();
          e.stopImmediatePropagation();
          clearInjected(el, "submit_untyped_credentials");
          return;
        }
      }
    },
    true,
  );
})();
