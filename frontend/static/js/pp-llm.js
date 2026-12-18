/* Comments written by a language model, laid over the template comments in the chart data.
 *
 * Chart JSON (from pathogensportal-db) carries each comment block as `facts` + `comment`, where
 * the comment is composed by a template. Texts written by the language model live apart, in
 * /data/llm/comments.json (tools/llm_comments, reviewed in a pull request before they reach
 * main), keyed by `facts.sha`: the fingerprint of the facts they were written from.
 *
 * `ppLLM.apply(data)` replaces a block's comment only when the store has an approved text for
 * exactly that fingerprint and the page's language. New data with other facts, a missing store,
 * a failed request: the template stays. A model text therefore never sits next to numbers it was
 * not written for.
 *
 * The renderers (pp-charts.js, pp-resp.js, pp-genomics.js, pp-isin.js) call it after loading a
 * JSON and draw the comment as before; `comment.origin` = "model" switches their badge.
 * The text is put in with textContent / escaped, like the template.
 */
(function (window, document) {
  "use strict";

  var EN = (document.documentElement.lang || "").indexOf("en") === 0;
  var LANG = EN ? "en" : "cs";
  var me = document.currentScript;
  var STORE = (me && me.getAttribute("data-store")) || "/data/llm/comments.json";
  var pending = null;

  function load() {
    if (!pending) {
      pending = fetch(STORE)
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (doc) { return doc && doc.schema === 1 && doc.comments ? doc.comments : {}; })
        .catch(function () { return {}; });
    }
    return pending;
  }

  function overlay(node, comments) {
    var sha = node.facts.sha;
    var entry = sha && comments[sha] && comments[sha][LANG];
    if (!entry || entry.status !== "model" || typeof entry.text !== "string") return;
    var comment = {};
    Object.keys(node.comment).forEach(function (k) { comment[k] = node.comment[k]; });
    comment.origin = "model";
    comment[LANG] = entry.text;
    comment.sentences = (entry.sentences || []).map(function (s) {
      var out = { facts: s.facts || [] };
      out[LANG] = s.text;
      return out;
    });
    node.comment = comment;
  }

  function walk(node, comments) {
    if (!node || typeof node !== "object") return;
    if (node.facts && typeof node.facts === "object" && node.comment && typeof node.comment === "object") {
      overlay(node, comments);
    }
    Object.keys(node).forEach(function (k) {
      if (k !== "facts" && k !== "comment") walk(node[k], comments);
    });
  }

  window.ppLLM = {
    /* Resolves to the same object, with approved model texts in place of template comments. */
    apply: function (data) {
      return load().then(function (comments) {
        try { walk(data, comments); } catch (e) { /* keep the templates */ }
        return data;
      });
    }
  };
})(window, document);
