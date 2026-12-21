/* Weekly overview (layouts/partials/weekly-issue.html).
 *
 * The page is complete without this script: the week picker falls back to the
 * archive list and the previous / next links. Here only: picking a week in the
 * <select> opens it, and in the preview the A / B / C buttons switch the variant.
 */
(function (document) {
  "use strict";

  function init() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-pp-wk-select]"), function (sel) {
      sel.addEventListener("change", function () { if (sel.value) window.location.href = sel.value; });
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-pp-wk]"), function (root) {
      var buttons = root.querySelectorAll(".pp-wk-variants button");
      var saved = null;
      try { saved = window.localStorage.getItem("pp-wk-variant"); } catch (e) { saved = null; }
      function pick(v) {
        root.setAttribute("data-variant", v);
        Array.prototype.forEach.call(buttons, function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-v") === v)); });
        try { window.localStorage.setItem("pp-wk-variant", v); } catch (e) { /* private mode */ }
      }
      Array.prototype.forEach.call(buttons, function (b) {
        b.addEventListener("click", function () { pick(b.getAttribute("data-v")); });
      });
      if (buttons.length && saved) pick(saved);
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})(document);
