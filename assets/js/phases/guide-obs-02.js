/* ==========================================================================
   Observability · Chapter 2 · Metrics and Prometheus — demos
   PromQL Playground: a small PromQL engine (a subset) over one hour of real
   scrapes written by Micrometer 1.18.1's Prometheus registry (Spring Boot
   4.2.1), every 30 s, for two instances. rate/increase/delta follow
   Prometheus's extrapolatedRate, irate/idelta its instantValue, and
   histogram_quantile its BucketQuantile (Prometheus 3.x source); ranges are
   left-open, the lookback is 5 minutes, and series that vanish from a scrape
   get staleness markers.
   Histogram Quantile Lab: 100,000 latencies per distribution, recorded into
   three bucket layouts by Micrometer; exact quantiles from the raw values.
   ========================================================================== */
(function () {
  "use strict";

  /* ======================================================================
     A small PromQL engine (a subset), written to follow Prometheus 3.x.
     - Instant selectors: latest sample in (T - 5m, T]; a staleness marker ends the series.
     - Range selectors: samples in (T - range, T] (left-open, as in Prometheus 3).
     - rate / increase / delta: a port of extrapolatedRate (promql/functions.go).
     - irate / idelta: a port of instantValue.
     - histogram_quantile: a port of BucketQuantile (promql/quantile.go).
     Supported: selectors with = != =~ !~, [range], rate irate increase delta idelta,
     avg/min/max/sum/count/last_over_time, histogram_quantile, abs, sum avg min max count
     with by/without, + - * / and comparisons (> < >= <= == !=) with on()/ignoring(),
     numbers and parentheses. Not supported: offset, @, subqueries, group_left/right, topk.
     ====================================================================== */
  var LOOKBACK = 300;

  function PromError(msg, pos) { this.message = msg; this.pos = pos; }

  /* ---------- data: samples and staleness markers ---------- */
  function prepare(raw) {
    var series = raw.map(function (s) {
      var t = s.t || s.v.map(function (_, i) { return s.t0 + 30 * i; });
      return { labels: s.l, t: t, v: s.v.slice(), stale: [] };
    });
    // Scrape times per instance (every target is scraped every 30 s from its first scrape).
    var first = {}, last = {};
    series.forEach(function (s) { var i = s.labels.instance; first[i] = Math.min(first[i] === undefined ? 1e9 : first[i], s.t[0]); last[i] = Math.max(last[i] || 0, s.t[s.t.length - 1]); });
    // A series missing from a scrape of its target, after having been present, gets a staleness marker.
    series.forEach(function (s) {
      var inst = s.labels.instance, have = {}; s.t.forEach(function (x) { have[x] = true; });
      var present = false;
      for (var x = first[inst]; x <= last[inst]; x += 30) {
        if (have[x]) present = true;
        else if (present) { s.stale.push(x); present = false; }
      }
    });
    return series;
  }

  /* ---------- lexer ---------- */
  var AGG = { sum: 1, avg: 1, min: 1, max: 1, count: 1 };
  var FUNCS = { rate: "m", irate: "m", increase: "m", delta: "m", idelta: "m", avg_over_time: "m", min_over_time: "m", max_over_time: "m",
    sum_over_time: "m", count_over_time: "m", histogram_quantile: "sv", abs: "v" };
  function lex(src) {
    var toks = [], i = 0, m;
    while (i < src.length) {
      var c = src[i];
      if (/\s/.test(c)) { i++; continue; }
      var rest = src.slice(i);
      if ((m = /^\d+(?:\.\d+)?(?:ms|[smhdwy])(?:\d+(?:ms|[smhdwy]))*/.exec(rest)) && toks.length && toks[toks.length - 1].v === "[") { toks.push({ k: "dur", v: m[0], p: i }); i += m[0].length; continue; }
      if ((m = /^(?:\d+\.?\d*(?:e[+-]?\d+)?|\.\d+)/i.exec(rest))) { toks.push({ k: "num", v: parseFloat(m[0]), p: i }); i += m[0].length; continue; }
      if ((m = /^[a-zA-Z_:][a-zA-Z0-9_:]*/.exec(rest))) { toks.push({ k: "id", v: m[0], p: i }); i += m[0].length; continue; }
      if (c === '"' || c === "'") {
        var j = i + 1, s = "";
        while (j < src.length && src[j] !== c) { if (src[j] === "\\") { j++; s += src[j] === "n" ? "\n" : src[j]; } else s += src[j]; j++; }
        if (j >= src.length) throw new PromError("unterminated string", i);
        toks.push({ k: "str", v: s, p: i }); i = j + 1; continue;
      }
      if ((m = /^(==|!=|=~|!~|>=|<=)/.exec(rest))) { toks.push({ k: "op", v: m[0], p: i }); i += 2; continue; }
      if ("+-*/><=(){}[],".indexOf(c) >= 0) { toks.push({ k: "op", v: c, p: i }); i++; continue; }
      throw new PromError("unexpected character '" + c + "'", i);
    }
    toks.push({ k: "eof", v: "", p: src.length });
    return toks;
  }
  function durSeconds(d) {
    var re = /(\d+(?:\.\d+)?)(ms|[smhdwy])/g, m, s = 0, U = { ms: 0.001, s: 1, m: 60, h: 3600, d: 86400, w: 604800, y: 31536000 };
    while ((m = re.exec(d))) s += parseFloat(m[1]) * U[m[2]];
    return s;
  }

  /* ---------- parser (precedence climbing) ---------- */
  var PREC = { "==": 1, "!=": 1, ">": 1, "<": 1, ">=": 1, "<=": 1, "+": 2, "-": 2, "*": 3, "/": 3 };
  function parse(src) {
    var toks = lex(src), pos = 0;
    function peek() { return toks[pos]; }
    function next() { return toks[pos++]; }
    function expect(v) { var t = next(); if (t.v !== v) throw new PromError("expected '" + v + "' but found '" + (t.v === "" ? "end of query" : t.v) + "'", t.p); return t; }
    function labelList() {
      expect("("); var out = [];
      while (peek().v !== ")") { var t = next(); if (t.k !== "id") throw new PromError("expected a label name", t.p); out.push(t.v); if (peek().v === ",") next(); }
      expect(")"); return out;
    }
    function expr(minPrec) {
      var lhs = unary();
      while (true) {
        var t = peek(), p = PREC[t.v];
        if (t.k !== "op" || !p || p < minPrec) break;
        next();
        var match = null;
        if (peek().k === "id" && (peek().v === "on" || peek().v === "ignoring")) { var kind = next().v; match = { kind: kind, labels: labelList() }; }
        if (peek().k === "id" && (peek().v === "group_left" || peek().v === "group_right")) throw new PromError(peek().v + " is not supported in this playground", peek().p);
        var rhs = expr(p + 1);
        lhs = { type: "bin", op: t.v, lhs: lhs, rhs: rhs, match: match, p: t.p };
      }
      return lhs;
    }
    function unary() {
      if (peek().v === "-") { var t = next(); return { type: "bin", op: "*", lhs: { type: "num", v: -1 }, rhs: unary(), p: t.p }; }
      if (peek().v === "+") { next(); return unary(); }
      return postfix(primary());
    }
    function postfix(node) {
      if (peek().v === "[") {
        var b = next();
        if (node.type !== "sel" || node.range) throw new PromError("ranges are only allowed on metric selectors (subqueries are not supported here)", b.p);
        var d = next(); if (d.k !== "dur") throw new PromError("expected a duration such as 5m", d.p);
        if (peek().v === ":") throw new PromError("subqueries are not supported in this playground", peek().p);
        expect("]"); node.range = durSeconds(d.v); node.rangeText = d.v;
      }
      if (peek().k === "id" && (peek().v === "offset" || peek().v === "@")) throw new PromError("offset and @ are not supported in this playground", peek().p);
      return node;
    }
    function selector(name, p) {
      var matchers = [];
      if (name) matchers.push({ l: "__name__", op: "=", v: name });
      if (peek().v === "{") {
        next();
        while (peek().v !== "}") {
          var l = next(); if (l.k !== "id") throw new PromError("expected a label name", l.p);
          var op = next(); if (["=", "!=", "=~", "!~"].indexOf(op.v) < 0) throw new PromError("expected =, !=, =~ or !~ after " + l.v, op.p);
          var v = next(); if (v.k !== "str") throw new PromError("label values must be quoted strings", v.p);
          var m = { l: l.v, op: op.v, v: v.v };
          if (op.v === "=~" || op.v === "!~") { try { m.re = new RegExp("^(?:" + v.v + ")$", "s"); } catch (e) { throw new PromError("invalid regular expression: " + v.v, v.p); } }
          matchers.push(m);
          if (peek().v === ",") next();
        }
        expect("}");
      }
      if (!matchers.some(function (m) { return !(m.op === "=" && m.v === "") && !(m.re && m.re.test("")); }))
        throw new PromError("a selector needs a metric name or at least one matcher that does not match the empty string", p);
      return { type: "sel", matchers: matchers, p: p };
    }
    function primary() {
      var t = next();
      if (t.k === "num") return { type: "num", v: t.v };
      if (t.v === "(") { var e = expr(1); expect(")"); return { type: "paren", e: e }; }
      if (t.v === "{") { pos--; return selector(null, t.p); }
      if (t.k === "id") {
        if (AGG[t.v]) {
          var grouping = null;
          if (peek().v === "by" || peek().v === "without") { var g = next().v; grouping = { kind: g, labels: labelList() }; }
          expect("("); var arg = expr(1); expect(")");
          if (!grouping && (peek().v === "by" || peek().v === "without")) { var g2 = next().v; grouping = { kind: g2, labels: labelList() }; }
          return { type: "agg", op: t.v, arg: arg, grouping: grouping, p: t.p };
        }
        if (FUNCS[t.v] && peek().v === "(") {
          next(); var args = [];
          while (peek().v !== ")") { args.push(expr(1)); if (peek().v === ",") next(); else break; }
          expect(")");
          var sig = FUNCS[t.v];
          if (args.length !== sig.length) throw new PromError(t.v + "() expects " + sig.length + " argument" + (sig.length > 1 ? "s" : ""), t.p);
          for (var i = 0; i < sig.length; i++) {
            if (sig[i] === "m" && !(args[i].type === "sel" && args[i].range)) throw new PromError(t.v + "() needs a range vector, such as metric[5m]", t.p);
            if (sig[i] === "v" && args[i].type === "sel" && args[i].range) throw new PromError(t.v + "() needs an instant vector, not a range", t.p);
            if (sig[i] === "s" && args[i].type !== "num") throw new PromError(t.v + "() needs a number as its first argument", t.p);
          }
          return { type: "call", fn: t.v, args: args, p: t.p };
        }
        if (peek().v === "(") throw new PromError("unknown or unsupported function " + t.v + "()", t.p);
        return selector(t.v, t.p);
      }
      throw new PromError("unexpected '" + (t.v === "" ? "end of query" : t.v) + "'", t.p);
    }
    var root = expr(1);
    if (peek().k !== "eof") throw new PromError("unexpected '" + peek().v + "'", peek().p);
    if (root.type === "sel" && root.range) root.rangeResult = true;
    return root;
  }

  /* ---------- evaluation ---------- */
  function sig(labels, keep, drop) {
    var ks = Object.keys(labels).filter(function (k) { return (keep ? keep.indexOf(k) >= 0 : true) && (!drop || drop.indexOf(k) < 0); }).sort();
    return ks.map(function (k) { return k + "=" + JSON.stringify(labels[k]); }).join(",");
  }
  function without(labels, names) { var o = {}; for (var k in labels) if (names.indexOf(k) < 0) o[k] = labels[k]; return o; }
  function only(labels, names) { var o = {}; names.forEach(function (k) { if (labels[k] !== undefined && labels[k] !== "") o[k] = labels[k]; }); return o; }
  function matches(s, ms) {
    return ms.every(function (m) {
      var v = s.labels[m.l]; if (v === undefined) v = "";
      if (m.op === "=") return v === m.v; if (m.op === "!=") return v !== m.v;
      if (m.op === "=~") return m.re.test(v); return !m.re.test(v);
    });
  }
  /* Latest sample in (T - lookback, T]; null if none or if a staleness marker is newer. */
  function instantSample(s, T) {
    var best = -1;
    for (var i = s.t.length - 1; i >= 0; i--) if (s.t[i] <= T) { best = i; break; }
    var st = -1; s.stale.forEach(function (x) { if (x <= T && x > st) st = x; });
    if (best < 0 || s.t[best] <= T - LOOKBACK) return null;
    if (st > s.t[best]) return null;
    return { t: s.t[best], v: s.v[best] };
  }
  function rangeSamples(s, T, r) {
    var out = [];
    for (var i = 0; i < s.t.length; i++) if (s.t[i] > T - r && s.t[i] <= T) out.push({ t: s.t[i], v: s.v[i] });
    return out;
  }

  /* Port of extrapolatedRate (float samples, no start timestamps). Times in seconds. */
  function extrapolatedRate(samples, rangeStart, rangeEnd, range, isCounter, isRate) {
    if (samples.length < 2) return null;
    var n1 = samples.length - 1, firstT = samples[0].t, lastT = samples[n1].t;
    var result = samples[n1].v - samples[0].v;
    if (isCounter) for (var i = 1; i < samples.length; i++) if (samples[i].v < samples[i - 1].v) result += samples[i - 1].v;
    var durationToStart = firstT - rangeStart, durationToEnd = rangeEnd - lastT;
    var sampledInterval = lastT - firstT, avg = sampledInterval / n1, threshold = avg * 1.1;
    if (durationToStart >= threshold) durationToStart = avg / 2;
    if (isCounter) {
      var durationToZero = durationToStart;
      if (result > 0 && samples[0].v >= 0) durationToZero = sampledInterval * (samples[0].v / result);
      if (durationToZero < durationToStart) durationToStart = durationToZero;
    }
    if (durationToEnd >= threshold) durationToEnd = avg / 2;
    var factor = sampledInterval !== 0 ? (sampledInterval + durationToStart + durationToEnd) / sampledInterval : 1;
    if (isRate) factor /= range;
    return result * factor;
  }
  /* Port of instantValue (irate / idelta), float samples. */
  function instantValue(samples, isRate) {
    if (samples.length < 2) return null;
    var a = samples[samples.length - 2], b = samples[samples.length - 1], dt = b.t - a.t;
    if (dt === 0) return null;
    var r = b.v;
    if (!isRate || !(b.v < a.v)) r = b.v - a.v;
    return isRate ? r / dt : r;
  }
  /* Port of BucketQuantile (classic buckets): buckets = [{ub, c}]. */
  function bucketQuantile(q, buckets) {
    if (isNaN(q)) return NaN; if (q < 0) return -Infinity; if (q > 1) return Infinity;
    if (!buckets.length) return NaN;
    buckets = buckets.slice().sort(function (a, b) { return a.ub - b.ub; });
    if (buckets[buckets.length - 1].ub !== Infinity) return NaN;
    var co = [buckets[0]].map(function (b) { return { ub: b.ub, c: b.c }; });
    for (var i = 1; i < buckets.length; i++) { var l = co[co.length - 1]; if (buckets[i].ub === l.ub) l.c += buckets[i].c; else co.push({ ub: buckets[i].ub, c: buckets[i].c }); }
    buckets = co;
    var prev = buckets[0].c;
    for (var k = 1; k < buckets.length; k++) {
      var curr = buckets[k].c;
      if (curr === prev) continue;
      if (Math.abs(prev - curr) <= 1e-12 * Math.max(Math.abs(prev), Math.abs(curr))) { buckets[k].c = prev; continue; }
      if (curr < prev) { buckets[k].c = prev; continue; }
      prev = curr;
    }
    if (buckets.length < 2) return NaN;
    var obs = buckets[buckets.length - 1].c;
    if (obs === 0) return NaN;
    var rank = q * obs, b = 0;
    while (b < buckets.length - 1 && !(buckets[b].c >= rank)) b++;
    if (b === buckets.length - 1) return buckets[buckets.length - 2].ub;
    if (b === 0 && buckets[0].ub <= 0) return buckets[0].ub;
    var start = 0, end = buckets[b].ub, count = buckets[b].c;
    if (b > 0) { start = buckets[b - 1].ub; count -= buckets[b - 1].c; rank -= buckets[b - 1].c; }
    return start + (end - start) * (rank / count);
  }

  /* Evaluate a node at time T. Returns {kind:"scalar", v} or {kind:"vector", items:[{labels, v}]}. */
  function evalAt(node, T, data) {
    switch (node.type) {
      case "num": return { kind: "scalar", v: node.v };
      case "paren": return evalAt(node.e, T, data);
      case "sel": {
        var items = [];
        data.forEach(function (s) {
          if (!matches(s, node.matchers)) return;
          if (node.range) { var r = rangeSamples(s, T, node.range); if (r.length) items.push({ labels: s.labels, samples: r }); }
          else { var x = instantSample(s, T); if (x) items.push({ labels: s.labels, v: x.v }); }
        });
        return { kind: node.range ? "matrix" : "vector", items: items };
      }
      case "call": return evalCall(node, T, data);
      case "agg": return evalAgg(node, T, data);
      case "bin": return evalBin(node, T, data);
    }
  }
  function evalCall(node, T, data) {
    var fn = node.fn, out = [];
    if (fn === "histogram_quantile") {
      var q = node.args[0].v, vec = evalAt(node.args[1], T, data), groups = {};
      vec.items.forEach(function (it) {
        var le = it.labels.le; if (le === undefined) return;
        var ub = le === "+Inf" ? Infinity : parseFloat(le);
        var lab = without(it.labels, ["le", "__name__"]), key = sig(lab);
        (groups[key] = groups[key] || { labels: lab, b: [] }).b.push({ ub: ub, c: it.v });
      });
      for (var k in groups) out.push({ labels: groups[k].labels, v: bucketQuantile(q, groups[k].b) });
      return { kind: "vector", items: out };
    }
    if (fn === "abs") { var v0 = evalAt(node.args[0], T, data); return { kind: "vector", items: v0.items.map(function (it) { return { labels: without(it.labels, ["__name__"]), v: Math.abs(it.v) }; }) }; }
    var sel = node.args[0], m = evalAt(sel, T, data), r = sel.range;
    m.items.forEach(function (it) {
      var s = it.samples, v = null;
      switch (fn) {
        case "rate": v = extrapolatedRate(s, T - r, T, r, true, true); break;
        case "increase": v = extrapolatedRate(s, T - r, T, r, true, false); break;
        case "delta": v = extrapolatedRate(s, T - r, T, r, false, false); break;
        case "irate": v = instantValue(s, true); break;
        case "idelta": v = instantValue(s, false); break;
        case "avg_over_time": v = s.reduce(function (a, x) { return a + x.v; }, 0) / s.length; break;
        case "sum_over_time": v = s.reduce(function (a, x) { return a + x.v; }, 0); break;
        case "min_over_time": v = Math.min.apply(null, s.map(function (x) { return x.v; })); break;
        case "max_over_time": v = Math.max.apply(null, s.map(function (x) { return x.v; })); break;
        case "count_over_time": v = s.length; break;
      }
      if (v !== null) out.push({ labels: without(it.labels, ["__name__"]), v: v });
    });
    return { kind: "vector", items: out };
  }
  function evalAgg(node, T, data) {
    var v = evalAt(node.arg, T, data);
    if (v.kind !== "vector") throw new PromError(node.op + "() needs an instant vector", node.p);
    var groups = {};
    v.items.forEach(function (it) {
      var lab = !node.grouping ? {} : node.grouping.kind === "by" ? only(it.labels, node.grouping.labels) : without(it.labels, node.grouping.labels.concat(["__name__"]));
      var key = sig(lab);
      (groups[key] = groups[key] || { labels: lab, vs: [] }).vs.push(it.v);
    });
    var out = [];
    for (var k in groups) {
      var vs = groups[k].vs, r;
      if (node.op === "sum") r = vs.reduce(function (a, b) { return a + b; }, 0);
      else if (node.op === "avg") r = vs.reduce(function (a, b) { return a + b; }, 0) / vs.length;
      else if (node.op === "min") r = Math.min.apply(null, vs);
      else if (node.op === "max") r = Math.max.apply(null, vs);
      else r = vs.length;
      out.push({ labels: groups[k].labels, v: r });
    }
    return { kind: "vector", items: out };
  }
  function arith(op, a, b) {
    switch (op) { case "+": return a + b; case "-": return a - b; case "*": return a * b; case "/": return a / b;
      case ">": return a > b; case "<": return a < b; case ">=": return a >= b; case "<=": return a <= b; case "==": return a === b; case "!=": return a !== b; }
  }
  function evalBin(node, T, data) {
    var L = evalAt(node.lhs, T, data), R = evalAt(node.rhs, T, data), op = node.op, cmp = /[<>=!]/.test(op);
    if (L.kind === "matrix" || R.kind === "matrix") throw new PromError("binary operators need instant vectors or numbers, not ranges", node.p);
    if (L.kind === "scalar" && R.kind === "scalar") {
      if (cmp) throw new PromError("comparisons between two numbers need the bool modifier, which this playground does not support", node.p);
      return { kind: "scalar", v: arith(op, L.v, R.v) };
    }
    if (L.kind === "scalar" || R.kind === "scalar") {
      var vec = L.kind === "vector" ? L : R, sc = L.kind === "scalar" ? L.v : R.v, out = [];
      vec.items.forEach(function (it) {
        var a = L.kind === "vector" ? it.v : sc, b = L.kind === "vector" ? sc : it.v, r = arith(op, a, b);
        if (cmp) { if (r) out.push({ labels: it.labels, v: it.v }); }
        else out.push({ labels: without(it.labels, ["__name__"]), v: r });
      });
      return { kind: "vector", items: out };
    }
    // vector-vector, one-to-one
    function key(lab) {
      if (node.match && node.match.kind === "on") return sig(lab, node.match.labels);
      return sig(lab, null, ["__name__"].concat(node.match ? node.match.labels : []));
    }
    var right = {};
    R.items.forEach(function (it) {
      var k = key(it.labels);
      if (right[k]) throw new PromError("found duplicate series for the match group {" + k + "} on the right-hand side: many-to-many matching is not allowed. Match on more labels, or aggregate both sides first", node.p);
      right[k] = it;
    });
    var seen = {}, res = [];
    L.items.forEach(function (it) {
      var k = key(it.labels), r = right[k];
      if (!r) return;
      if (seen[k]) throw new PromError("found duplicate series for the match group {" + k + "} on the left-hand side: many-to-one matching needs group_left, which this playground does not support", node.p);
      seen[k] = true;
      var v = arith(op, it.v, r.v);
      if (cmp) { if (v) res.push({ labels: it.labels, v: it.v }); return; }
      var lab = node.match && node.match.kind === "on" ? only(it.labels, node.match.labels) : without(it.labels, ["__name__"].concat(node.match ? node.match.labels : []));
      res.push({ labels: lab, v: v });
    });
    return { kind: "vector", items: res };
  }

  /* Range query: evaluate at start, start+step, ..., end. Returns {series:[{labels, points:[[t,v]]}]} or a scalar line. */
  function rangeQuery(src, data, start, end, step) {
    var ast = parse(src);
    if (ast.rangeResult) throw new PromError("a range vector cannot be graphed; wrap it in a function such as rate(...) or avg_over_time(...)", 0);
    var bySig = {}, order = [];
    for (var T = start; T <= end; T += step) {
      var r = evalAt(ast, T, data);
      if (r.kind === "scalar") { r = { kind: "vector", items: [{ labels: {}, v: r.v }] }; }
      if (r.kind === "matrix") throw new PromError("a range vector cannot be graphed", 0);
      r.items.forEach(function (it) {
        var k = sig(it.labels);
        if (!bySig[k]) { bySig[k] = { labels: it.labels, points: [] }; order.push(k); }
        bySig[k].points.push([T, typeof it.v === "boolean" ? +it.v : it.v]);
      });
    }
    return { series: order.map(function (k) { return bySig[k]; }) };
  }
  function instantQuery(src, data, T) {
    var ast = parse(src), r = evalAt(ast, T, data);
    if (r.kind === "scalar") return { kind: "scalar", v: r.v };
    if (r.kind === "matrix") return { kind: "matrix", items: r.items };
    return { kind: "vector", items: r.items };
  }

  /* ---------- Example queries ---------- */
  var PRESETS = [
    { label: "Raw counter", q: 'http_server_requests_seconds_count{uri="/checkout", status="200"}',
      note: "Counters only go up, except shop-2's, which falls to zero when the process restarts at 40:00. The raw value is rarely useful on its own." },
    { label: "Requests per second", q: 'sum by (instance) (rate(http_server_requests_seconds_count[5m]))',
      note: "rate() first, per series, so the reset is handled; then sum. About 22 requests per second per instance. The restart leaves only a dip of about 6% for 5 minutes: requests the old process counted after its last scrape were never scraped." },
    { label: "Error ratio", q: 'sum(rate(http_server_requests_seconds_count{status=~"5.."}[5m])) / sum(rate(http_server_requests_seconds_count[5m]))',
      note: "The availability SLI as a ratio of rates. It climbs during the incident, and the 5-minute window makes it lag the start and end by up to 5 minutes." },
    { label: "p99 checkout latency", q: 'histogram_quantile(0.99, sum by (instance, le) (rate(http_server_requests_seconds_bucket{uri="/checkout"}[5m])))',
      note: "During the incident shop-1's p99 sits at exactly 2.5 s: the true value is above the highest finite bucket, so histogram_quantile returns that bound." },
    { label: "Mean latency", q: 'sum by (instance) (rate(http_server_requests_seconds_sum[5m])) / sum by (instance) (rate(http_server_requests_seconds_count[5m]))',
      note: "Seconds per request: rate of the _sum divided by rate of the _count. The mean is cheap and exact, but hides the tail." },
    { label: "Latency SLI (under 0.5 s)", q: 'sum(rate(http_server_requests_seconds_bucket{uri="/checkout", le="0.5"}[5m])) / sum(rate(http_server_requests_seconds_count{uri="/checkout"}[5m]))',
      note: "Share of checkouts that finished within 0.5 s: a bucket boundary exactly at the threshold makes this exact, not an estimate." },
    { label: "rate vs irate", q: 'irate(http_server_requests_seconds_count{uri="/orders/{id}", status="200", instance="shop-1:8080"}[5m])',
      note: "irate uses only the last two samples, so it is jumpy. Compare with rate() over the same series: use irate for zoomed-in graphs, never for alerts." },
    { label: "Queue gauge", q: 'max_over_time(checkout_queue_size[10m])',
      note: "A gauge goes up and down; use *_over_time functions, never rate(). The shop-1 queue grows during the incident and drains afterwards." },
    { label: "Instant vector at a time", q: 'http_server_requests_seconds_count{uri="/orders/{id}", status="500"}', mode: "table",
      note: "In table mode the query is evaluated at one time. Move the slider past 40:12 to see shop-2's 500-series disappear (a staleness marker) until its next error." },
    { label: "Range vector", q: 'checkout_queue_size{instance="shop-1:8080"}[2m]', mode: "table",
      note: "A range vector holds raw samples, left-open: (T − 2m, T]. Four samples, 30 s apart. It cannot be graphed without a function." },
    { label: "A matching error", q: 'rate(http_server_requests_seconds_count[5m]) / on(instance) rate(http_server_requests_seconds_count[5m])',
      note: "" },
    { label: "Comparison as filter", q: 'sum by (instance, uri) (rate(http_server_requests_seconds_count{status="500"}[5m])) > 0.2',
      note: "A comparison drops the series that fail it: only shop-1's checkout errors during the incident pass. This is how alert expressions work." }
  ];

  /* ---------- Data: real Micrometer scrapes (Ob2Series.java) and bucket counts (Ob2Quantiles.java) ---------- */
  var SERIES = [{"l":{"__name__":"checkout_queue_size","job":"shop","instance":"shop-1:8080"},"t0":0,"v":[0,6,6,10,6,2,3,0,1,4,3,8,13,17,16,24,29,36,38,35,31,30,31,26,25,22,18,27,34,32,32,34,36,36,35,36,36,38,41,32,34,37,34,30,33,28,31,34,38,38,35,58,88,123,153,191,224,248,280,307,336,363,393,425,448,477,502,531,569,603,633,628,625,616,618,610,610,600,603,600,601,606,607,604,599,601,603,607,603,601,603,601,605,612,614,618,612,612,607,607,605,616,614,607,609,609,605,608,607,604,608,606,602,600,609,609,616,617,623,614,619]},{"l":{"__name__":"checkout_queue_size","job":"shop","instance":"shop-2:8080"},"t0":12,"v":[1,8,6,3,1,0,2,4,7,0,1,0,2,1,4,2,3,3,2,3,0,6,5,12,14,16,21,24,23,20,18,12,11,6,3,7,16,18,22,25,22,26,23,17,12,11,14,20,15,11,9,12,12,14,14,16,12,10,12,8,5,0,0,1,0,4,6,6,12,18,20,21,14,13,17,18,12,14,16,20,2,1,0,0,1,3,3,8,11,14,6,5,0,0,2,5,8,10,11,15,14,6,5,4,3,3,2,4,4,0,2,3,6,1,1,2,5,4,0,4]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"GET","outcome":"SUCCESS","status":"200","uri":"/orders/{id}","le":"0.05","job":"shop","instance":"shop-2:8080"},"t0":12,"v":[173,535,922,1326,1711,2096,2480,2884,3289,3708,4115,4460,4840,5222,5615,6026,6425,6774,7174,7569,7981,8363,8761,9151,9516,9907,10283,10632,11023,11424,11827,12226,12649,13051,13440,13812,14150,14565,14947,15347,15746,16129,16485,16854,17228,17647,18041,18392,18739,19151,19527,19893,20263,20636,21029,21403,21798,22159,22541,22958,23351,23744,24143,24532,24918,25340,25707,26068,26458,26845,27234,27627,27989,28371,28787,29147,29556,29969,30388,30785,169,548,936,1341,1752,2156,2576,2970,3384,3781,4173,4570,4976,5394,5784,6181,6534,6967,7365,7739,8146,8526,8900,9272,9654,10063,10417,10779,11156,11552,11937,12309,12685,13055,13448,13811,14193,14602,14987,15374]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"GET","outcome":"SUCCESS","status":"200","uri":"/orders/{id}","le":"0.1","job":"shop","instance":"shop-2:8080"},"t0":12,"v":[224,724,1235,1787,2303,2816,3319,3839,4353,4891,5426,5909,6414,6928,7440,7993,8529,9013,9556,10073,10608,11114,11635,12155,12656,13184,13700,14171,14675,15207,15737,16266,16813,17351,17869,18370,18834,19380,19896,20424,20956,21477,21973,22458,22950,23501,24025,24494,24961,25528,26032,26540,27052,27559,28079,28569,29088,29547,30068,30596,31117,31639,32153,32672,33183,33727,34215,34707,35214,35741,36262,36773,37251,37747,38307,38767,39326,39853,40416,40926,228,741,1255,1787,2315,2847,3395,3909,4454,4991,5507,6033,6563,7109,7622,8140,8606,9160,9687,10188,10723,11225,11721,12228,12734,13252,13737,14218,14731,15271,15780,16280,16770,17257,17790,18278,18771,19315,19814,20312]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"GET","outcome":"SUCCESS","status":"200","uri":"/orders/{id}","le":"0.25","job":"shop","instance":"shop-2:8080"},"t0":12,"v":[229,762,1293,1871,2400,2934,3454,3997,4539,5098,5651,6154,6678,7213,7745,8312,8865,9371,9936,10483,11040,11572,12109,12648,13164,13709,14249,14745,15271,15836,16397,16938,17504,18061,18605,19131,19615,20182,20714,21265,21817,22360,22881,23387,23905,24481,25031,25518,26002,26587,27119,27646,28186,28717,29259,29774,30309,30785,31333,31885,32435,32980,33518,34065,34596,35160,35668,36187,36709,37255,37807,38337,38847,39375,39951,40443,41024,41578,42157,42689,235,769,1318,1875,2417,2979,3548,4085,4648,5204,5742,6291,6845,7410,7949,8491,8968,9541,10096,10632,11185,11698,12224,12757,13284,13826,14340,14844,15376,15949,16487,17012,17532,18036,18582,19083,19604,20160,20685,21211]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"GET","outcome":"SUCCESS","status":"200","uri":"/orders/{id}","le":"0.5","job":"shop","instance":"shop-2:8080"},"t0":12,"v":[229,762,1293,1872,2401,2935,3456,3999,4542,5102,5655,6158,6682,7217,7749,8317,8870,9376,9942,10490,11047,11580,12117,12656,13172,13717,14257,14753,15280,15845,16406,16947,17513,18071,18616,19142,19626,20194,20726,21278,21831,22374,22896,23402,23920,24496,25046,25533,26017,26602,27134,27661,28201,28732,29274,29789,30324,30800,31348,31900,32450,32995,33534,34081,34612,35176,35684,36203,36725,37271,37823,38353,38863,39391,39967,40459,41042,41596,42176,42708,235,769,1318,1876,2418,2981,3550,4087,4650,5206,5745,6294,6848,7414,7953,8495,8972,9545,10100,10637,11190,11703,12230,12764,13291,13833,14348,14852,15384,15957,16495,17020,17540,18044,18591,19092,19614,20170,20695,21222]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"GET","outcome":"SUCCESS","status":"200","uri":"/orders/{id}","le":"1.0","job":"shop","instance":"shop-2:8080"},"t0":12,"v":[229,762,1293,1872,2401,2935,3456,3999,4542,5102,5655,6158,6682,7217,7749,8317,8870,9376,9942,10490,11047,11580,12117,12656,13172,13717,14257,14753,15280,15845,16406,16947,17513,18071,18616,19142,19626,20194,20726,21278,21831,22374,22896,23402,23920,24496,25046,25533,26017,26602,27134,27661,28201,28732,29274,29789,30324,30800,31348,31900,32450,32995,33534,34081,34612,35176,35684,36203,36725,37271,37823,38353,38863,39391,39967,40459,41042,41596,42176,42708,235,769,1318,1876,2418,2981,3550,4087,4650,5206,5745,6294,6848,7414,7953,8495,8972,9545,10100,10637,11190,11703,12230,12764,13291,13833,14348,14852,15384,15957,16495,17020,17540,18044,18591,19092,19614,20170,20695,21222]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"GET","outcome":"SUCCESS","status":"200","uri":"/orders/{id}","le":"2.5","job":"shop","instance":"shop-2:8080"},"t0":12,"v":[229,762,1293,1872,2401,2935,3456,3999,4542,5102,5655,6158,6682,7217,7749,8317,8870,9376,9942,10490,11047,11580,12117,12656,13172,13717,14257,14753,15280,15845,16406,16947,17513,18071,18616,19142,19626,20194,20726,21278,21831,22374,22896,23402,23920,24496,25046,25533,26017,26602,27134,27661,28201,28732,29274,29789,30324,30800,31348,31900,32450,32995,33534,34081,34612,35176,35684,36203,36725,37271,37823,38353,38863,39391,39967,40459,41042,41596,42176,42708,235,769,1318,1876,2418,2981,3550,4087,4650,5206,5745,6294,6848,7414,7953,8495,8972,9545,10100,10637,11190,11703,12230,12764,13291,13833,14348,14852,15384,15957,16495,17020,17540,18044,18591,19092,19614,20170,20695,21222]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"GET","outcome":"SUCCESS","status":"200","uri":"/orders/{id}","le":"+Inf","job":"shop","instance":"shop-2:8080"},"t0":12,"v":[229,762,1293,1872,2401,2935,3456,3999,4542,5102,5655,6158,6682,7217,7749,8317,8870,9376,9942,10490,11047,11580,12117,12656,13172,13717,14257,14753,15280,15845,16406,16947,17513,18071,18616,19142,19626,20194,20726,21278,21831,22374,22896,23402,23920,24496,25046,25533,26017,26602,27134,27661,28201,28732,29274,29789,30324,30800,31348,31900,32450,32995,33534,34081,34612,35176,35684,36203,36725,37271,37823,38353,38863,39391,39967,40459,41042,41596,42176,42708,235,769,1318,1876,2418,2981,3550,4087,4650,5206,5745,6294,6848,7414,7953,8495,8972,9545,10100,10637,11190,11703,12230,12764,13291,13833,14348,14852,15384,15957,16495,17020,17540,18044,18591,19092,19614,20170,20695,21222]},{"l":{"__name__":"http_server_requests_seconds_count","method":"GET","outcome":"SUCCESS","status":"200","uri":"/orders/{id}","job":"shop","instance":"shop-2:8080"},"t0":12,"v":[229,762,1293,1872,2401,2935,3456,3999,4542,5102,5655,6158,6682,7217,7749,8317,8870,9376,9942,10490,11047,11580,12117,12656,13172,13717,14257,14753,15280,15845,16406,16947,17513,18071,18616,19142,19626,20194,20726,21278,21831,22374,22896,23402,23920,24496,25046,25533,26017,26602,27134,27661,28201,28732,29274,29789,30324,30800,31348,31900,32450,32995,33534,34081,34612,35176,35684,36203,36725,37271,37823,38353,38863,39391,39967,40459,41042,41596,42176,42708,235,769,1318,1876,2418,2981,3550,4087,4650,5206,5745,6294,6848,7414,7953,8495,8972,9545,10100,10637,11190,11703,12230,12764,13291,13833,14348,14852,15384,15957,16495,17020,17540,18044,18591,19092,19614,20170,20695,21222]},{"l":{"__name__":"http_server_requests_seconds_sum","method":"GET","outcome":"SUCCESS","status":"200","uri":"/orders/{id}","job":"shop","instance":"shop-2:8080"},"t0":12,"v":[9.1895,33.4737,55.4097,80.5555,101.7845,123.9864,145.3799,167.6591,190.4562,213.5639,236.3722,257.7756,279.2165,301.9604,323.7729,347.2824,370.0863,391.5755,415.8803,439.5447,462.0418,485.3794,507.222,529.7156,551.3539,573.7694,596.9675,618.1281,639.8637,665.2014,689.69,711.7873,734.9035,758.5915,781.9781,805.1111,825.9988,849.6508,871.6175,895.3378,918.8631,942.0086,965.1541,986.5873,1008.3829,1032.0173,1056.3356,1076.9699,1096.7184,1121.2238,1144.5168,1166.9548,1190.3362,1212.3189,1234.9458,1256.576,1278.1292,1297.3908,1320.6157,1343.2866,1366.3124,1388.4578,1410.7167,1434.1166,1456.5137,1479.1689,1500.4703,1523.3656,1544.4969,1567.7465,1591.5132,1613.0458,1635.0544,1657.8016,1681.4528,1703.0366,1728.0454,1751.2293,1775.214,1796.936,9.3363,32.1236,56.1403,80.0581,101.5381,126.0947,149.6778,172.3032,195.2912,218.7036,241.1302,264.0948,286.8078,309.8466,332.4242,355.3391,374.7294,397.5094,421.2995,445.301,467.7735,488.2999,511.174,534.4875,556.3537,578.5549,601.4944,622.5375,645.0831,670.7101,693.6855,716.13,738.4058,759.0503,781.7222,802.1806,824.2252,846.6343,868.988,891.3227]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"POST","outcome":"SUCCESS","status":"200","uri":"/checkout","le":"0.05","job":"shop","instance":"shop-2:8080"},"t0":12,"v":[0,0,0,0,0,0,0,0,0,1,1,2,3,4,5,7,8,8,9,9,10,10,11,13,15,16,17,17,17,20,20,20,21,21,23,24,24,28,31,32,35,35,36,38,38,38,39,39,39,40,41,42,42,43,43,44,46,46,46,46,46,46,47,47,47,47,49,52,52,52,53,53,54,54,55,55,55,57,57,58,0,0,0,1,2,2,2,3,3,3,3,3,3,3,5,6,9,9,9,10,11,11,11,11,11,11,11,11,11,12,13,13,13,15,16,16,18,19,19,20]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"POST","outcome":"SUCCESS","status":"200","uri":"/checkout","le":"0.1","job":"shop","instance":"shop-2:8080"},"t0":12,"v":[2,13,28,44,54,65,84,96,109,121,131,142,156,173,185,203,214,229,242,253,269,277,295,313,327,353,369,386,404,419,428,440,448,466,481,495,509,524,535,548,562,578,592,606,617,628,640,665,681,694,710,724,740,758,769,789,808,830,838,853,861,874,891,907,921,939,953,971,983,998,1025,1040,1054,1069,1078,1094,1104,1118,1137,1157,9,24,33,47,63,78,86,101,113,130,150,164,176,183,198,210,220,234,250,261,272,286,305,318,338,356,375,381,394,405,417,433,447,462,477,491,510,526,536,553]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"POST","outcome":"SUCCESS","status":"200","uri":"/checkout","le":"0.25","job":"shop","instance":"shop-2:8080"},"t0":12,"v":[35,110,195,261,370,438,525,605,692,777,861,934,1021,1121,1205,1289,1379,1472,1548,1646,1730,1806,1909,1995,2081,2175,2264,2358,2457,2554,2638,2723,2806,2914,2999,3076,3168,3263,3362,3436,3534,3629,3724,3805,3879,3954,4036,4141,4227,4303,4393,4464,4542,4641,4740,4856,4944,5047,5126,5211,5291,5383,5466,5560,5661,5759,5851,5948,6030,6125,6237,6326,6417,6511,6587,6672,6757,6836,6923,7018,35,116,195,277,359,443,521,626,716,802,909,993,1069,1131,1218,1302,1384,1472,1569,1645,1738,1820,1909,2007,2100,2194,2287,2363,2452,2527,2621,2703,2781,2851,2932,3020,3119,3201,3295,3401]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"POST","outcome":"SUCCESS","status":"200","uri":"/checkout","le":"0.5","job":"shop","instance":"shop-2:8080"},"t0":12,"v":[42,146,256,344,493,581,696,804,922,1050,1164,1261,1376,1507,1622,1738,1858,1972,2072,2205,2307,2410,2543,2652,2765,2890,2998,3113,3240,3368,3484,3598,3707,3843,3955,4066,4193,4317,4442,4535,4664,4792,4911,5022,5124,5225,5332,5460,5575,5678,5794,5900,6009,6126,6259,6403,6514,6644,6752,6859,6974,7099,7215,7339,7474,7600,7723,7845,7953,8079,8226,8339,8456,8589,8691,8800,8914,9012,9140,9269,52,160,272,384,495,610,713,848,959,1073,1212,1328,1429,1514,1625,1747,1863,1973,2099,2217,2337,2445,2565,2689,2808,2931,3047,3152,3265,3371,3481,3588,3702,3796,3912,4025,4153,4268,4390,4527]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"POST","outcome":"SUCCESS","status":"200","uri":"/checkout","le":"1.0","job":"shop","instance":"shop-2:8080"},"t0":12,"v":[43,147,259,350,502,593,708,819,939,1068,1185,1284,1401,1533,1649,1767,1889,2012,2115,2249,2354,2459,2594,2704,2817,2943,3053,3172,3301,3432,3552,3668,3780,3918,4033,4145,4274,4398,4527,4622,4754,4884,5008,5122,5225,5333,5443,5573,5689,5798,5915,6023,6132,6252,6386,6531,6651,6784,6894,7003,7121,7248,7368,7496,7632,7759,7888,8015,8126,8252,8401,8515,8632,8767,8872,8982,9100,9199,9331,9464,52,161,275,390,506,624,732,869,982,1099,1239,1356,1460,1548,1659,1781,1901,2014,2143,2262,2384,2494,2615,2742,2861,2985,3102,3209,3325,3432,3543,3650,3766,3863,3983,4102,4235,4354,4480,4619]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"POST","outcome":"SUCCESS","status":"200","uri":"/checkout","le":"2.5","job":"shop","instance":"shop-2:8080"},"t0":12,"v":[43,147,259,350,502,593,708,819,939,1068,1185,1284,1401,1533,1649,1767,1889,2012,2115,2249,2354,2459,2594,2704,2817,2943,3053,3172,3301,3432,3552,3668,3780,3918,4033,4145,4274,4398,4527,4622,4754,4884,5008,5122,5225,5333,5443,5573,5689,5798,5915,6023,6132,6252,6386,6531,6651,6784,6894,7003,7121,7248,7368,7496,7632,7759,7888,8015,8126,8252,8401,8515,8632,8767,8872,8983,9101,9200,9332,9465,52,161,275,390,506,624,732,869,982,1099,1239,1356,1460,1548,1659,1781,1901,2014,2143,2262,2384,2494,2615,2742,2861,2987,3104,3211,3327,3434,3545,3652,3768,3865,3985,4104,4237,4356,4482,4621]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"POST","outcome":"SUCCESS","status":"200","uri":"/checkout","le":"+Inf","job":"shop","instance":"shop-2:8080"},"t0":12,"v":[43,147,259,350,502,593,708,819,939,1068,1185,1284,1401,1533,1649,1767,1889,2012,2115,2249,2354,2459,2594,2704,2817,2943,3053,3172,3301,3432,3552,3668,3780,3918,4033,4145,4274,4398,4527,4622,4754,4884,5008,5122,5225,5333,5443,5573,5689,5798,5915,6023,6132,6252,6386,6531,6651,6784,6894,7003,7121,7248,7368,7496,7632,7759,7888,8015,8126,8252,8401,8515,8632,8767,8872,8983,9101,9200,9332,9465,52,161,275,390,506,624,732,869,982,1099,1239,1356,1460,1548,1659,1781,1901,2014,2143,2262,2384,2494,2615,2742,2861,2987,3104,3211,3327,3434,3545,3652,3768,3865,3985,4104,4237,4356,4482,4621]},{"l":{"__name__":"http_server_requests_seconds_count","method":"POST","outcome":"SUCCESS","status":"200","uri":"/checkout","job":"shop","instance":"shop-2:8080"},"t0":12,"v":[43,147,259,350,502,593,708,819,939,1068,1185,1284,1401,1533,1649,1767,1889,2012,2115,2249,2354,2459,2594,2704,2817,2943,3053,3172,3301,3432,3552,3668,3780,3918,4033,4145,4274,4398,4527,4622,4754,4884,5008,5122,5225,5333,5443,5573,5689,5798,5915,6023,6132,6252,6386,6531,6651,6784,6894,7003,7121,7248,7368,7496,7632,7759,7888,8015,8126,8252,8401,8515,8632,8767,8872,8983,9101,9200,9332,9465,52,161,275,390,506,624,732,869,982,1099,1239,1356,1460,1548,1659,1781,1901,2014,2143,2262,2384,2494,2615,2742,2861,2987,3104,3211,3327,3434,3545,3652,3768,3865,3985,4104,4237,4356,4482,4621]},{"l":{"__name__":"http_server_requests_seconds_sum","method":"POST","outcome":"SUCCESS","status":"200","uri":"/checkout","job":"shop","instance":"shop-2:8080"},"t0":12,"v":[8.6852,29.3171,51.3312,70.5107,103.0999,122.2204,143.4216,166.5134,191.8148,219.024,243.6875,263.4477,287.7959,313.8017,337.8769,362.4723,387.6144,412.5766,433.5165,460.1134,480.2214,502.112,528.8527,549.9263,572.831,597.1267,618.7918,642.5044,668.305,695.4735,721.5828,745.0396,768.5609,794.8546,818.2344,841.4711,868.5209,892.8887,918.9226,937.9592,965.0926,991.9623,1017.7278,1041.7534,1063.1301,1087.9415,1110.2677,1134.0555,1156.7213,1181.3394,1203.4838,1226.2239,1247.7302,1270.4783,1297.828,1325.2032,1352.0597,1377.8762,1401.5305,1423.1311,1449.1708,1475.8064,1501.0172,1527.7771,1554.7636,1579.7058,1607.6016,1633.3107,1657.3475,1682.5333,1711.5386,1733.0159,1755.4047,1784.3892,1806.184,1828.1843,1853.1679,1871.558,1900.1679,1927.2488,10.1874,31.8889,56.3873,80.4909,105.641,129.9924,152.4175,180.4887,201.6477,225.0626,251.6,275.9805,297.4124,316.5303,337.9995,364.099,390.9408,413.7768,439.7803,466.629,490.5097,512.3916,536.3393,561.3394,583.5065,609.4111,631.5658,653.8791,678.4358,700.2237,720.8351,740.3388,765.3004,785.0807,811.2734,836.2691,862.9665,888.7645,914.894,941.4145]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"GET","outcome":"SERVER_ERROR","status":"500","uri":"/orders/{id}","le":"0.05","job":"shop","instance":"shop-1:8080"},"t0":30,"v":[0,1,2,2,3,3,3,3,3,6,7,7,8,10,11,12,14,14,14,16,16,17,18,19,21,22,23,27,27,28,28,31,31,31,32,32,35,35,36,37,38,38,38,39,40,40,42,43,44,45,47,49,49,50,52,52,53,54,55,56,56,56,57,57,57,60,60,61,62,63,64,65,67,69,69,69,69,70,70,70,72,72,72,73,75,76,77,79,79,79,79,79,80,80,80,80,83,83,83,84,86,88,88,89,90,91,91,91,92,92,92,92,93,93,93,93,93,93,95,96]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"GET","outcome":"SERVER_ERROR","status":"500","uri":"/orders/{id}","le":"0.1","job":"shop","instance":"shop-1:8080"},"t0":30,"v":[1,2,3,3,4,4,4,4,4,7,8,8,11,13,14,16,18,19,19,21,21,22,24,26,28,29,30,35,36,37,38,41,41,41,42,42,46,46,47,48,50,50,51,53,54,54,57,58,59,61,63,66,66,67,69,69,70,71,72,73,73,73,74,74,74,77,77,78,79,81,82,83,85,87,87,88,88,89,89,89,91,91,91,92,94,95,97,99,99,100,101,101,103,103,103,104,108,110,110,113,115,117,117,118,120,121,122,122,123,123,123,124,125,125,125,126,127,128,130,131]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"GET","outcome":"SERVER_ERROR","status":"500","uri":"/orders/{id}","le":"0.25","job":"shop","instance":"shop-1:8080"},"t0":30,"v":[1,2,3,3,4,4,4,4,4,7,8,8,11,13,14,16,18,19,19,21,21,22,24,26,28,29,30,35,36,37,38,41,41,41,42,42,46,46,47,48,50,50,51,53,55,55,58,59,60,62,64,67,67,68,70,70,71,73,75,76,76,76,77,77,77,80,80,81,82,84,85,86,89,91,91,92,92,93,93,93,95,95,95,96,98,99,101,103,103,104,105,105,107,107,107,108,112,114,114,117,119,121,121,122,124,125,126,126,127,127,127,128,130,130,130,131,132,133,135,136]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"GET","outcome":"SERVER_ERROR","status":"500","uri":"/orders/{id}","le":"0.5","job":"shop","instance":"shop-1:8080"},"t0":30,"v":[1,2,3,3,4,4,4,4,4,7,8,8,11,13,14,16,18,19,19,21,21,22,24,26,28,29,30,35,36,37,38,41,41,41,42,42,46,46,47,48,50,50,51,53,55,55,58,59,60,62,64,67,67,68,70,70,71,73,75,76,76,76,77,77,77,80,80,81,82,84,85,86,89,91,91,92,92,93,93,93,95,95,95,96,98,99,101,103,103,104,105,105,107,107,107,108,112,114,114,117,119,121,121,122,124,125,126,126,127,127,127,128,130,130,130,131,132,133,135,136]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"GET","outcome":"SERVER_ERROR","status":"500","uri":"/orders/{id}","le":"1.0","job":"shop","instance":"shop-1:8080"},"t0":30,"v":[1,2,3,3,4,4,4,4,4,7,8,8,11,13,14,16,18,19,19,21,21,22,24,26,28,29,30,35,36,37,38,41,41,41,42,42,46,46,47,48,50,50,51,53,55,55,58,59,60,62,64,67,67,68,70,70,71,73,75,76,76,76,77,77,77,80,80,81,82,84,85,86,89,91,91,92,92,93,93,93,95,95,95,96,98,99,101,103,103,104,105,105,107,107,107,108,112,114,114,117,119,121,121,122,124,125,126,126,127,127,127,128,130,130,130,131,132,133,135,136]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"GET","outcome":"SERVER_ERROR","status":"500","uri":"/orders/{id}","le":"2.5","job":"shop","instance":"shop-1:8080"},"t0":30,"v":[1,2,3,3,4,4,4,4,4,7,8,8,11,13,14,16,18,19,19,21,21,22,24,26,28,29,30,35,36,37,38,41,41,41,42,42,46,46,47,48,50,50,51,53,55,55,58,59,60,62,64,67,67,68,70,70,71,73,75,76,76,76,77,77,77,80,80,81,82,84,85,86,89,91,91,92,92,93,93,93,95,95,95,96,98,99,101,103,103,104,105,105,107,107,107,108,112,114,114,117,119,121,121,122,124,125,126,126,127,127,127,128,130,130,130,131,132,133,135,136]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"GET","outcome":"SERVER_ERROR","status":"500","uri":"/orders/{id}","le":"+Inf","job":"shop","instance":"shop-1:8080"},"t0":30,"v":[1,2,3,3,4,4,4,4,4,7,8,8,11,13,14,16,18,19,19,21,21,22,24,26,28,29,30,35,36,37,38,41,41,41,42,42,46,46,47,48,50,50,51,53,55,55,58,59,60,62,64,67,67,68,70,70,71,73,75,76,76,76,77,77,77,80,80,81,82,84,85,86,89,91,91,92,92,93,93,93,95,95,95,96,98,99,101,103,103,104,105,105,107,107,107,108,112,114,114,117,119,121,121,122,124,125,126,126,127,127,127,128,130,130,130,131,132,133,135,136]},{"l":{"__name__":"http_server_requests_seconds_count","method":"GET","outcome":"SERVER_ERROR","status":"500","uri":"/orders/{id}","job":"shop","instance":"shop-1:8080"},"t0":30,"v":[1,2,3,3,4,4,4,4,4,7,8,8,11,13,14,16,18,19,19,21,21,22,24,26,28,29,30,35,36,37,38,41,41,41,42,42,46,46,47,48,50,50,51,53,55,55,58,59,60,62,64,67,67,68,70,70,71,73,75,76,76,76,77,77,77,80,80,81,82,84,85,86,89,91,91,92,92,93,93,93,95,95,95,96,98,99,101,103,103,104,105,105,107,107,107,108,112,114,114,117,119,121,121,122,124,125,126,126,127,127,127,128,130,130,130,131,132,133,135,136]},{"l":{"__name__":"http_server_requests_seconds_sum","method":"GET","outcome":"SERVER_ERROR","status":"500","uri":"/orders/{id}","job":"shop","instance":"shop-1:8080"},"t0":30,"v":[0.0501,0.0691,0.1002,0.1002,0.1165,0.1165,0.1165,0.1165,0.1165,0.1823,0.2099,0.2099,0.3876,0.4623,0.5082,0.5957,0.6765,0.7458,0.7458,0.8034,0.8034,0.84,0.927,1.0095,1.07,1.0821,1.1053,1.2829,1.3333,1.3412,1.4078,1.502,1.502,1.502,1.5261,1.5261,1.7054,1.7054,1.7337,1.7463,1.8447,1.8447,1.9282,2.0313,2.1696,2.1696,2.2888,2.3162,2.35,2.4322,2.4979,2.6328,2.6328,2.6648,2.7086,2.7086,2.7501,2.9146,3.0752,3.1215,3.1215,3.1215,3.1476,3.1476,3.1476,3.2664,3.2664,3.2916,3.3042,3.4151,3.4403,3.4892,3.6778,3.717,3.717,3.8005,3.8005,3.8186,3.8186,3.8186,3.8667,3.8667,3.8667,3.8991,3.9772,3.9922,4.1006,4.1615,4.1615,4.2243,4.2906,4.2906,4.3644,4.3644,4.3644,4.4406,4.5703,4.693,4.693,4.8765,4.9294,4.9899,4.9899,5.0168,5.1013,5.137,5.2132,5.2132,5.225,5.225,5.225,5.3015,5.556,5.556,5.556,5.6191,5.6714,5.7257,5.7765,5.7981]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"GET","outcome":"SUCCESS","status":"200","uri":"/orders/{id}","le":"0.05","job":"shop","instance":"shop-1:8080"},"t0":30,"v":[381,783,1173,1541,1952,2328,2741,3114,3496,3902,4289,4679,5066,5451,5855,6225,6593,7003,7388,7808,8188,8593,8963,9357,9713,10087,10490,10876,11300,11691,12070,12440,12839,13229,13637,14032,14381,14793,15152,15528,15921,16323,16720,17090,17484,17876,18263,18661,19046,19464,19863,20286,20681,21056,21471,21868,22230,22652,23037,23417,23820,24228,24637,25013,25375,25768,26167,26606,26999,27399,27786,28154,28517,28915,29273,29682,30039,30425,30822,31225,31615,32001,32420,32817,33181,33540,33910,34294,34692,35051,35458,35876,36238,36624,37028,37419,37837,38229,38620,39021,39418,39804,40196,40576,40966,41369,41754,42144,42544,42903,43306,43724,44093,44487,44831,45223,45601,45963,46374,46807]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"GET","outcome":"SUCCESS","status":"200","uri":"/orders/{id}","le":"0.1","job":"shop","instance":"shop-1:8080"},"t0":30,"v":[484,1017,1544,2035,2565,3080,3613,4118,4631,5178,5686,6198,6733,7246,7771,8252,8747,9272,9774,10328,10827,11361,11853,12338,12818,13301,13819,14336,14887,15408,15896,16391,16901,17419,17954,18466,18941,19471,19967,20481,21002,21514,22024,22506,23059,23568,24078,24590,25097,25639,26169,26704,27219,27734,28274,28798,29292,29851,30384,30904,31423,31974,32495,33000,33479,33997,34519,35095,35610,36114,36619,37127,37622,38143,38619,39139,39609,40127,40648,41175,41696,42223,42756,43266,43756,44248,44732,45239,45760,46240,46753,47309,47768,48289,48824,49345,49883,50421,50938,51474,51981,52493,53021,53518,54031,54541,55060,55599,56144,56629,57163,57720,58211,58736,59190,59715,60199,60689,61226,61793]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"GET","outcome":"SUCCESS","status":"200","uri":"/orders/{id}","le":"0.25","job":"shop","instance":"shop-1:8080"},"t0":30,"v":[504,1058,1614,2121,2666,3203,3756,4283,4826,5390,5919,6447,7009,7536,8085,8585,9102,9648,10175,10762,11289,11845,12360,12858,13361,13860,14398,14937,15509,16050,16561,17082,17603,18135,18688,19225,19723,20273,20797,21326,21868,22401,22924,23423,23993,24523,25051,25588,26117,26681,27224,27777,28313,28846,29408,29953,30463,31047,31598,32141,32695,33266,33810,34333,34836,35382,35923,36511,37051,37584,38101,38625,39139,39676,40181,40722,41209,41748,42299,42857,43389,43931,44489,45021,45529,46041,46548,47084,47636,48133,48670,49250,49733,50270,50825,51364,51921,52472,53014,53568,54093,54626,55171,55686,56224,56756,57295,57854,58425,58936,59494,60068,60581,61129,61605,62151,62661,63174,63724,64302]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"GET","outcome":"SUCCESS","status":"200","uri":"/orders/{id}","le":"0.5","job":"shop","instance":"shop-1:8080"},"t0":30,"v":[504,1058,1614,2121,2667,3204,3757,4284,4829,5393,5922,6451,7013,7540,8089,8589,9106,9652,10179,10766,11293,11849,12365,12863,13366,13865,14403,14942,15514,16056,16568,17090,17611,18143,18697,19234,19732,20282,20806,21335,21878,22411,22935,23434,24004,24534,25062,25599,26129,26693,27236,27789,28325,28858,29420,29965,30476,31062,31613,32156,32711,33283,33827,34350,34853,35399,35940,36528,37068,37601,38118,38642,39156,39693,40198,40739,41226,41765,42318,42877,43409,43951,44509,45041,45549,46062,46569,47105,47657,48154,48691,49271,49755,50293,50848,51387,51945,52496,53039,53593,54118,54651,55198,55713,56251,56784,57323,57882,58453,58964,59522,60096,60609,61157,61633,62180,62690,63203,63753,64331]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"GET","outcome":"SUCCESS","status":"200","uri":"/orders/{id}","le":"1.0","job":"shop","instance":"shop-1:8080"},"t0":30,"v":[504,1058,1614,2121,2667,3204,3757,4284,4829,5393,5922,6451,7013,7540,8089,8590,9107,9653,10181,10768,11295,11851,12367,12865,13368,13867,14405,14944,15516,16058,16570,17092,17613,18145,18699,19236,19734,20284,20808,21337,21880,22413,22937,23436,24006,24536,25064,25601,26131,26695,27238,27791,28327,28860,29422,29967,30479,31065,31616,32159,32714,33286,33830,34353,34856,35402,35943,36532,37072,37605,38122,38646,39160,39697,40202,40743,41230,41769,42322,42881,43413,43955,44513,45045,45553,46066,46573,47109,47661,48158,48695,49275,49759,50297,50852,51391,51949,52500,53043,53597,54122,54655,55202,55717,56255,56788,57327,57886,58457,58968,59526,60100,60613,61161,61637,62184,62694,63207,63757,64335]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"GET","outcome":"SUCCESS","status":"200","uri":"/orders/{id}","le":"2.5","job":"shop","instance":"shop-1:8080"},"t0":30,"v":[504,1058,1614,2121,2667,3204,3757,4284,4829,5393,5922,6451,7013,7540,8089,8590,9107,9653,10181,10768,11295,11851,12367,12865,13368,13867,14405,14944,15516,16058,16570,17092,17613,18145,18699,19236,19734,20284,20808,21337,21880,22413,22937,23436,24006,24536,25064,25601,26131,26695,27238,27791,28327,28860,29422,29967,30479,31065,31616,32159,32714,33286,33830,34353,34856,35402,35943,36532,37072,37605,38122,38646,39160,39697,40202,40743,41230,41769,42322,42881,43413,43955,44513,45045,45553,46066,46573,47109,47661,48158,48695,49275,49759,50297,50852,51391,51949,52500,53043,53597,54122,54655,55202,55717,56255,56788,57327,57886,58457,58968,59526,60100,60613,61161,61637,62184,62694,63207,63757,64335]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"GET","outcome":"SUCCESS","status":"200","uri":"/orders/{id}","le":"+Inf","job":"shop","instance":"shop-1:8080"},"t0":30,"v":[504,1058,1614,2121,2667,3204,3757,4284,4829,5393,5922,6451,7013,7540,8089,8590,9107,9653,10181,10768,11295,11851,12367,12865,13368,13867,14405,14944,15516,16058,16570,17092,17613,18145,18699,19236,19734,20284,20808,21337,21880,22413,22937,23436,24006,24536,25064,25601,26131,26695,27238,27791,28327,28860,29422,29967,30479,31065,31616,32159,32714,33286,33830,34353,34856,35402,35943,36532,37072,37605,38122,38646,39160,39697,40202,40743,41230,41769,42322,42881,43413,43955,44513,45045,45553,46066,46573,47109,47661,48158,48695,49275,49759,50297,50852,51391,51949,52500,53043,53597,54122,54655,55202,55717,56255,56788,57327,57886,58457,58968,59526,60100,60613,61161,61637,62184,62694,63207,63757,64335]},{"l":{"__name__":"http_server_requests_seconds_count","method":"GET","outcome":"SUCCESS","status":"200","uri":"/orders/{id}","job":"shop","instance":"shop-1:8080"},"t0":30,"v":[504,1058,1614,2121,2667,3204,3757,4284,4829,5393,5922,6451,7013,7540,8089,8590,9107,9653,10181,10768,11295,11851,12367,12865,13368,13867,14405,14944,15516,16058,16570,17092,17613,18145,18699,19236,19734,20284,20808,21337,21880,22413,22937,23436,24006,24536,25064,25601,26131,26695,27238,27791,28327,28860,29422,29967,30479,31065,31616,32159,32714,33286,33830,34353,34856,35402,35943,36532,37072,37605,38122,38646,39160,39697,40202,40743,41230,41769,42322,42881,43413,43955,44513,45045,45553,46066,46573,47109,47661,48158,48695,49275,49759,50297,50852,51391,51949,52500,53043,53597,54122,54655,55202,55717,56255,56788,57327,57886,58457,58968,59526,60100,60613,61161,61637,62184,62694,63207,63757,64335]},{"l":{"__name__":"http_server_requests_seconds_sum","method":"GET","outcome":"SUCCESS","status":"200","uri":"/orders/{id}","job":"shop","instance":"shop-1:8080"},"t0":30,"v":[20.3827,43.5317,67.4925,88.7347,111.0122,133.7756,155.8807,178.3115,202.3931,225.8503,248.1868,270.1881,295.0505,316.2513,339.3881,360.4372,381.4129,403.2409,425.873,451.4259,473.5705,497.0439,518.4721,537.4885,558.8615,579.1059,600.9009,624.0051,647.6095,670.11,690.7813,713.2838,734.234,756.0055,778.8813,801.2601,822.6211,844.9359,867.895,890.3873,913.2831,934.881,955.2833,975.4538,999.5058,1021.4668,1042.8718,1064.9104,1087.4271,1110.1563,1131.91,1153.285,1175.6037,1198.3691,1221.701,1244.3363,1266.9091,1291.738,1315.0009,1338.0189,1362.4852,1386.6556,1409.3803,1431.0469,1452.9377,1476.2402,1498.7603,1522.3647,1545.7506,1567.6538,1588.1915,1610.4349,1632.6147,1654.4404,1676.4514,1697.8328,1718.2994,1741.0861,1765.936,1790.2596,1811.8195,1834.7724,1857.6137,1879.3203,1900.7253,1922.6862,1943.7536,1967.2877,1990.8344,2011.4526,2032.9089,2057.2119,2077.549,2100.0085,2123.0434,2145.4083,2167.9866,2190.9661,2214.4115,2237.3909,2258.7209,2280.8152,2303.5657,2324.9681,2347.7466,2369.8545,2392.5391,2416.8002,2441.5834,2463.2006,2486.5114,2509.3098,2531.1892,2554.4449,2573.9201,2597.3528,2618.4927,2640.4036,2662.2906,2685.1122]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"POST","outcome":"SUCCESS","status":"200","uri":"/checkout","le":"0.05","job":"shop","instance":"shop-1:8080"},"t0":30,"v":[2,2,4,4,4,4,4,4,5,5,5,5,5,5,7,8,8,8,9,10,11,11,11,11,11,12,12,12,12,15,15,17,18,18,18,21,23,25,25,27,27,28,29,30,30,30,30,31,31,31,31,31,31,31,31,31,31,31,31,31,31,31,31,31,31,31,31,31,31,31,32,32,34,36,38,38,38,38,39,41,41,41,41,42,42,42,44,44,46,47,47,48,49,51,51,52,52,53,55,55,56,56,56,56,57,57,58,58,59,60,60,60,60,60,60,60,60,61,62,63]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"POST","outcome":"SUCCESS","status":"200","uri":"/checkout","le":"0.1","job":"shop","instance":"shop-1:8080"},"t0":30,"v":[15,26,41,56,71,88,99,114,131,139,157,166,178,189,202,213,223,234,241,258,273,283,289,301,311,323,339,349,365,388,400,418,431,447,464,477,492,508,519,538,546,557,572,587,602,618,629,644,659,674,674,674,674,674,674,674,674,674,674,674,674,674,674,674,674,674,674,674,674,675,694,711,728,741,756,768,792,814,826,839,851,870,884,901,910,921,941,949,959,970,980,987,999,1018,1036,1050,1061,1077,1102,1113,1122,1133,1141,1157,1172,1193,1207,1215,1231,1243,1257,1266,1279,1292,1306,1319,1338,1348,1362,1380]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"POST","outcome":"SUCCESS","status":"200","uri":"/checkout","le":"0.25","job":"shop","instance":"shop-1:8080"},"t0":30,"v":[86,154,246,322,405,496,572,661,757,833,915,992,1086,1169,1262,1345,1419,1501,1577,1667,1747,1838,1902,1995,2084,2160,2257,2328,2416,2507,2598,2709,2803,2896,2996,3076,3160,3255,3364,3460,3533,3632,3724,3829,3917,4016,4105,4191,4278,4363,4363,4363,4363,4363,4365,4365,4365,4365,4365,4365,4365,4365,4365,4366,4368,4368,4369,4369,4370,4376,4464,4551,4639,4728,4825,4901,5006,5096,5169,5253,5349,5435,5534,5631,5727,5779,5895,5972,6051,6137,6217,6290,6372,6450,6532,6616,6697,6796,6910,6986,7050,7144,7224,7318,7413,7511,7616,7709,7797,7883,7980,8075,8154,8235,8317,8406,8491,8577,8676,8766]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"POST","outcome":"SUCCESS","status":"200","uri":"/checkout","le":"0.5","job":"shop","instance":"shop-1:8080"},"t0":30,"v":[103,205,317,428,534,652,756,869,1001,1107,1211,1318,1452,1563,1689,1801,1904,2027,2124,2240,2355,2474,2570,2689,2798,2895,3016,3115,3234,3358,3473,3611,3727,3853,3976,4084,4193,4313,4453,4572,4666,4781,4900,5032,5152,5275,5398,5515,5622,5740,5752,5765,5778,5786,5795,5805,5818,5828,5843,5849,5866,5883,5890,5898,5911,5921,5932,5941,5954,5972,6097,6212,6330,6449,6583,6682,6810,6933,7040,7158,7279,7393,7524,7646,7775,7864,8015,8120,8227,8342,8453,8553,8668,8780,8886,9000,9114,9230,9372,9475,9560,9691,9793,9911,10038,10163,10297,10419,10527,10637,10769,10898,11008,11117,11225,11342,11456,11563,11695,11810]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"POST","outcome":"SUCCESS","status":"200","uri":"/checkout","le":"1.0","job":"shop","instance":"shop-1:8080"},"t0":30,"v":[105,208,322,437,549,673,780,896,1033,1140,1246,1356,1494,1606,1735,1847,1952,2080,2177,2296,2412,2534,2631,2752,2861,2961,3082,3184,3308,3434,3553,3694,3814,3940,4068,4178,4291,4415,4557,4677,4772,4891,5011,5145,5266,5392,5516,5636,5746,5872,5927,5976,6036,6078,6131,6192,6257,6306,6374,6429,6486,6555,6609,6664,6715,6765,6822,6872,6933,6987,7116,7233,7353,7475,7613,7714,7842,7966,8075,8194,8316,8432,8567,8691,8823,8912,9066,9173,9281,9398,9511,9615,9732,9845,9954,10071,10188,10304,10449,10554,10644,10777,10881,11004,11135,11262,11398,11524,11640,11751,11886,12018,12129,12240,12349,12468,12585,12693,12827,12943]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"POST","outcome":"SUCCESS","status":"200","uri":"/checkout","le":"2.5","job":"shop","instance":"shop-1:8080"},"t0":30,"v":[105,208,322,437,549,673,780,896,1033,1140,1246,1356,1494,1606,1735,1847,1952,2080,2177,2296,2412,2534,2631,2752,2861,2961,3082,3184,3308,3434,3553,3694,3814,3940,4068,4178,4291,4415,4557,4677,4772,4892,5012,5146,5267,5393,5517,5637,5747,5873,5975,6061,6156,6233,6316,6415,6504,6596,6689,6782,6880,6985,7071,7161,7249,7339,7436,7519,7619,7712,7842,7959,8079,8201,8339,8440,8568,8692,8801,8920,9042,9158,9293,9417,9549,9638,9792,9899,10007,10124,10237,10341,10458,10571,10680,10797,10914,11030,11175,11280,11370,11503,11607,11730,11861,11988,12124,12250,12366,12477,12612,12744,12855,12966,13075,13194,13311,13419,13553,13669]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"POST","outcome":"SUCCESS","status":"200","uri":"/checkout","le":"+Inf","job":"shop","instance":"shop-1:8080"},"t0":30,"v":[105,208,322,437,549,673,780,896,1033,1140,1246,1356,1494,1606,1735,1847,1952,2080,2177,2296,2412,2534,2631,2752,2861,2961,3082,3184,3308,3434,3553,3694,3814,3940,4068,4178,4291,4415,4557,4677,4772,4892,5012,5146,5267,5393,5517,5637,5747,5873,5978,6066,6162,6243,6328,6432,6523,6616,6711,6805,6904,7011,7099,7190,7279,7373,7471,7554,7655,7750,7880,7997,8117,8239,8377,8478,8606,8730,8839,8958,9080,9196,9331,9455,9587,9676,9830,9937,10045,10162,10275,10379,10496,10609,10718,10835,10952,11068,11213,11318,11408,11541,11645,11768,11899,12026,12162,12288,12404,12515,12650,12782,12893,13004,13113,13232,13349,13457,13591,13707]},{"l":{"__name__":"http_server_requests_seconds_count","method":"POST","outcome":"SUCCESS","status":"200","uri":"/checkout","job":"shop","instance":"shop-1:8080"},"t0":30,"v":[105,208,322,437,549,673,780,896,1033,1140,1246,1356,1494,1606,1735,1847,1952,2080,2177,2296,2412,2534,2631,2752,2861,2961,3082,3184,3308,3434,3553,3694,3814,3940,4068,4178,4291,4415,4557,4677,4772,4892,5012,5146,5267,5393,5517,5637,5747,5873,5978,6066,6162,6243,6328,6432,6523,6616,6711,6805,6904,7011,7099,7190,7279,7373,7471,7554,7655,7750,7880,7997,8117,8239,8377,8478,8606,8730,8839,8958,9080,9196,9331,9455,9587,9676,9830,9937,10045,10162,10275,10379,10496,10609,10718,10835,10952,11068,11213,11318,11408,11541,11645,11768,11899,12026,12162,12288,12404,12515,12650,12782,12893,13004,13113,13232,13349,13457,13591,13707]},{"l":{"__name__":"http_server_requests_seconds_sum","method":"POST","outcome":"SUCCESS","status":"200","uri":"/checkout","job":"shop","instance":"shop-1:8080"},"t0":30,"v":[19.664,41.6333,63.8384,89.1859,111.1996,136.9615,159.0911,181.9307,210.1542,232.7093,253.4045,277.7164,308.8365,330.6779,356.6961,378.5697,400.5237,429.4719,448.7907,472.6814,497.6602,523.5627,545.4246,570.1697,590.092,610.3936,632.9957,654.9994,682.0765,707.3154,731.9879,759.7987,783.98,808.9589,835.5001,859.2063,882.0839,907.2238,934.9392,957.6525,976.1154,1000.8288,1024.5305,1051.978,1076.1722,1102.0651,1127.5654,1152.074,1174.657,1203.5869,1315.8975,1406.845,1499.5188,1588.5138,1674.7458,1792.9955,1874.2845,1969.4084,2055.0949,2148.7212,2245.7205,2349.5609,2446.5442,2539.7842,2626.6056,2726.8558,2828.0928,2908.2488,3006.5757,3101.8726,3130.733,3154.7798,3178.677,3204.088,3232.7829,3253.2189,3276.4777,3301.5555,3324.9042,3349.3588,3373.5668,3396.837,3424.3883,3448.4423,3476.147,3495.71,3527.5552,3550.1616,3572.4163,3595.8777,3620.3226,3643.4122,3669.2317,3691.8555,3713.6817,3738.1532,3763.3154,3783.9433,3811.752,3833.2576,3853.4252,3881.5146,3902.7392,3927.4376,3954.9887,3979.4892,4005.7732,4033.0871,4058.2358,4080.8983,4109.784,4137.8353,4160.5585,4182.86,4204.0899,4227.833,4251.2894,4271.474,4299.0648,4321.536]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"GET","outcome":"SERVER_ERROR","status":"500","uri":"/orders/{id}","le":"0.05","job":"shop","instance":"shop-2:8080"},"t":[42,72,102,132,162,192,222,252,282,312,342,372,402,432,462,492,522,552,582,612,642,672,702,732,762,792,822,852,882,912,942,972,1002,1032,1062,1092,1122,1152,1182,1212,1242,1272,1302,1332,1362,1392,1422,1452,1482,1512,1542,1572,1602,1632,1662,1692,1722,1752,1782,1812,1842,1872,1902,1932,1962,1992,2022,2052,2082,2112,2142,2172,2202,2232,2262,2292,2322,2352,2382,2442,2472,2502,2532,2562,2592,2622,2652,2682,2712,2742,2772,2802,2832,2862,2892,2922,2952,2982,3012,3042,3072,3102,3132,3162,3192,3222,3252,3282,3312,3342,3372,3402,3432,3462,3492,3522,3552,3582],"v":[1,2,3,3,6,6,7,8,12,13,13,13,14,15,15,15,17,18,18,20,20,22,25,27,27,28,29,31,32,32,33,35,35,35,35,36,37,39,39,39,39,40,41,42,43,43,43,43,45,45,45,46,46,47,48,49,51,51,53,53,55,55,56,56,58,58,58,58,59,60,60,63,63,64,64,64,64,64,64,3,4,5,6,7,7,8,9,9,10,11,11,12,13,13,14,14,14,16,16,16,16,16,19,20,20,22,23,23,23,25,25,26,26,26,26,26,27,28]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"GET","outcome":"SERVER_ERROR","status":"500","uri":"/orders/{id}","le":"0.1","job":"shop","instance":"shop-2:8080"},"t":[42,72,102,132,162,192,222,252,282,312,342,372,402,432,462,492,522,552,582,612,642,672,702,732,762,792,822,852,882,912,942,972,1002,1032,1062,1092,1122,1152,1182,1212,1242,1272,1302,1332,1362,1392,1422,1452,1482,1512,1542,1572,1602,1632,1662,1692,1722,1752,1782,1812,1842,1872,1902,1932,1962,1992,2022,2052,2082,2112,2142,2172,2202,2232,2262,2292,2322,2352,2382,2442,2472,2502,2532,2562,2592,2622,2652,2682,2712,2742,2772,2802,2832,2862,2892,2922,2952,2982,3012,3042,3072,3102,3132,3162,3192,3222,3252,3282,3312,3342,3372,3402,3432,3462,3492,3522,3552,3582],"v":[1,2,3,3,6,6,7,8,12,13,13,13,14,15,15,16,19,20,20,22,22,25,28,30,30,31,32,34,35,35,36,38,38,38,38,39,43,45,46,47,48,49,50,51,52,52,52,52,55,55,56,57,57,59,60,61,63,63,66,67,70,71,72,73,76,76,76,76,77,78,78,81,81,82,83,83,83,83,83,3,4,5,6,7,7,9,10,10,11,12,12,13,14,14,16,16,17,19,19,19,19,19,22,24,24,26,27,28,28,30,30,31,31,32,33,34,35,37]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"GET","outcome":"SERVER_ERROR","status":"500","uri":"/orders/{id}","le":"0.25","job":"shop","instance":"shop-2:8080"},"t":[42,72,102,132,162,192,222,252,282,312,342,372,402,432,462,492,522,552,582,612,642,672,702,732,762,792,822,852,882,912,942,972,1002,1032,1062,1092,1122,1152,1182,1212,1242,1272,1302,1332,1362,1392,1422,1452,1482,1512,1542,1572,1602,1632,1662,1692,1722,1752,1782,1812,1842,1872,1902,1932,1962,1992,2022,2052,2082,2112,2142,2172,2202,2232,2262,2292,2322,2352,2382,2442,2472,2502,2532,2562,2592,2622,2652,2682,2712,2742,2772,2802,2832,2862,2892,2922,2952,2982,3012,3042,3072,3102,3132,3162,3192,3222,3252,3282,3312,3342,3372,3402,3432,3462,3492,3522,3552,3582],"v":[1,2,3,3,6,6,7,8,12,13,13,13,14,15,15,16,19,20,20,22,22,25,28,30,30,31,32,34,35,35,36,38,38,38,38,39,43,45,46,47,48,49,50,51,52,52,53,53,56,56,57,58,58,60,61,62,64,64,67,68,71,72,73,74,77,77,77,77,78,79,79,82,82,83,84,84,84,84,84,3,4,5,6,7,7,9,10,10,11,12,12,13,14,14,16,16,17,19,19,19,19,19,22,24,24,26,27,28,28,30,30,31,31,32,33,34,35,37]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"GET","outcome":"SERVER_ERROR","status":"500","uri":"/orders/{id}","le":"0.5","job":"shop","instance":"shop-2:8080"},"t":[42,72,102,132,162,192,222,252,282,312,342,372,402,432,462,492,522,552,582,612,642,672,702,732,762,792,822,852,882,912,942,972,1002,1032,1062,1092,1122,1152,1182,1212,1242,1272,1302,1332,1362,1392,1422,1452,1482,1512,1542,1572,1602,1632,1662,1692,1722,1752,1782,1812,1842,1872,1902,1932,1962,1992,2022,2052,2082,2112,2142,2172,2202,2232,2262,2292,2322,2352,2382,2442,2472,2502,2532,2562,2592,2622,2652,2682,2712,2742,2772,2802,2832,2862,2892,2922,2952,2982,3012,3042,3072,3102,3132,3162,3192,3222,3252,3282,3312,3342,3372,3402,3432,3462,3492,3522,3552,3582],"v":[1,2,3,3,6,6,7,8,12,13,13,13,14,15,15,16,19,20,20,22,22,25,28,30,30,31,32,34,35,35,36,38,38,38,38,39,43,45,46,47,48,49,50,51,52,52,53,53,56,56,57,58,58,60,61,62,64,64,67,68,71,72,73,74,77,77,77,77,78,79,79,82,82,83,84,84,84,84,84,3,4,5,6,7,7,9,10,10,11,12,12,13,14,14,16,16,17,19,19,19,19,19,22,24,24,26,27,28,28,30,30,31,31,32,33,34,35,37]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"GET","outcome":"SERVER_ERROR","status":"500","uri":"/orders/{id}","le":"1.0","job":"shop","instance":"shop-2:8080"},"t":[42,72,102,132,162,192,222,252,282,312,342,372,402,432,462,492,522,552,582,612,642,672,702,732,762,792,822,852,882,912,942,972,1002,1032,1062,1092,1122,1152,1182,1212,1242,1272,1302,1332,1362,1392,1422,1452,1482,1512,1542,1572,1602,1632,1662,1692,1722,1752,1782,1812,1842,1872,1902,1932,1962,1992,2022,2052,2082,2112,2142,2172,2202,2232,2262,2292,2322,2352,2382,2442,2472,2502,2532,2562,2592,2622,2652,2682,2712,2742,2772,2802,2832,2862,2892,2922,2952,2982,3012,3042,3072,3102,3132,3162,3192,3222,3252,3282,3312,3342,3372,3402,3432,3462,3492,3522,3552,3582],"v":[1,2,3,3,6,6,7,8,12,13,13,13,14,15,15,16,19,20,20,22,22,25,28,30,30,31,32,34,35,35,36,38,38,38,38,39,43,45,46,47,48,49,50,51,52,52,53,53,56,56,57,58,58,60,61,62,64,64,67,68,71,72,73,74,77,77,77,77,78,79,79,82,82,83,84,84,84,84,84,3,4,5,6,7,7,9,10,10,11,12,12,13,14,14,16,16,17,19,19,19,19,19,22,24,24,26,27,28,28,30,30,31,31,32,33,34,35,37]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"GET","outcome":"SERVER_ERROR","status":"500","uri":"/orders/{id}","le":"2.5","job":"shop","instance":"shop-2:8080"},"t":[42,72,102,132,162,192,222,252,282,312,342,372,402,432,462,492,522,552,582,612,642,672,702,732,762,792,822,852,882,912,942,972,1002,1032,1062,1092,1122,1152,1182,1212,1242,1272,1302,1332,1362,1392,1422,1452,1482,1512,1542,1572,1602,1632,1662,1692,1722,1752,1782,1812,1842,1872,1902,1932,1962,1992,2022,2052,2082,2112,2142,2172,2202,2232,2262,2292,2322,2352,2382,2442,2472,2502,2532,2562,2592,2622,2652,2682,2712,2742,2772,2802,2832,2862,2892,2922,2952,2982,3012,3042,3072,3102,3132,3162,3192,3222,3252,3282,3312,3342,3372,3402,3432,3462,3492,3522,3552,3582],"v":[1,2,3,3,6,6,7,8,12,13,13,13,14,15,15,16,19,20,20,22,22,25,28,30,30,31,32,34,35,35,36,38,38,38,38,39,43,45,46,47,48,49,50,51,52,52,53,53,56,56,57,58,58,60,61,62,64,64,67,68,71,72,73,74,77,77,77,77,78,79,79,82,82,83,84,84,84,84,84,3,4,5,6,7,7,9,10,10,11,12,12,13,14,14,16,16,17,19,19,19,19,19,22,24,24,26,27,28,28,30,30,31,31,32,33,34,35,37]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"GET","outcome":"SERVER_ERROR","status":"500","uri":"/orders/{id}","le":"+Inf","job":"shop","instance":"shop-2:8080"},"t":[42,72,102,132,162,192,222,252,282,312,342,372,402,432,462,492,522,552,582,612,642,672,702,732,762,792,822,852,882,912,942,972,1002,1032,1062,1092,1122,1152,1182,1212,1242,1272,1302,1332,1362,1392,1422,1452,1482,1512,1542,1572,1602,1632,1662,1692,1722,1752,1782,1812,1842,1872,1902,1932,1962,1992,2022,2052,2082,2112,2142,2172,2202,2232,2262,2292,2322,2352,2382,2442,2472,2502,2532,2562,2592,2622,2652,2682,2712,2742,2772,2802,2832,2862,2892,2922,2952,2982,3012,3042,3072,3102,3132,3162,3192,3222,3252,3282,3312,3342,3372,3402,3432,3462,3492,3522,3552,3582],"v":[1,2,3,3,6,6,7,8,12,13,13,13,14,15,15,16,19,20,20,22,22,25,28,30,30,31,32,34,35,35,36,38,38,38,38,39,43,45,46,47,48,49,50,51,52,52,53,53,56,56,57,58,58,60,61,62,64,64,67,68,71,72,73,74,77,77,77,77,78,79,79,82,82,83,84,84,84,84,84,3,4,5,6,7,7,9,10,10,11,12,12,13,14,14,16,16,17,19,19,19,19,19,22,24,24,26,27,28,28,30,30,31,31,32,33,34,35,37]},{"l":{"__name__":"http_server_requests_seconds_count","method":"GET","outcome":"SERVER_ERROR","status":"500","uri":"/orders/{id}","job":"shop","instance":"shop-2:8080"},"t":[42,72,102,132,162,192,222,252,282,312,342,372,402,432,462,492,522,552,582,612,642,672,702,732,762,792,822,852,882,912,942,972,1002,1032,1062,1092,1122,1152,1182,1212,1242,1272,1302,1332,1362,1392,1422,1452,1482,1512,1542,1572,1602,1632,1662,1692,1722,1752,1782,1812,1842,1872,1902,1932,1962,1992,2022,2052,2082,2112,2142,2172,2202,2232,2262,2292,2322,2352,2382,2442,2472,2502,2532,2562,2592,2622,2652,2682,2712,2742,2772,2802,2832,2862,2892,2922,2952,2982,3012,3042,3072,3102,3132,3162,3192,3222,3252,3282,3312,3342,3372,3402,3432,3462,3492,3522,3552,3582],"v":[1,2,3,3,6,6,7,8,12,13,13,13,14,15,15,16,19,20,20,22,22,25,28,30,30,31,32,34,35,35,36,38,38,38,38,39,43,45,46,47,48,49,50,51,52,52,53,53,56,56,57,58,58,60,61,62,64,64,67,68,71,72,73,74,77,77,77,77,78,79,79,82,82,83,84,84,84,84,84,3,4,5,6,7,7,9,10,10,11,12,12,13,14,14,16,16,17,19,19,19,19,19,22,24,24,26,27,28,28,30,30,31,31,32,33,34,35,37]},{"l":{"__name__":"http_server_requests_seconds_sum","method":"GET","outcome":"SERVER_ERROR","status":"500","uri":"/orders/{id}","job":"shop","instance":"shop-2:8080"},"t":[42,72,102,132,162,192,222,252,282,312,342,372,402,432,462,492,522,552,582,612,642,672,702,732,762,792,822,852,882,912,942,972,1002,1032,1062,1092,1122,1152,1182,1212,1242,1272,1302,1332,1362,1392,1422,1452,1482,1512,1542,1572,1602,1632,1662,1692,1722,1752,1782,1812,1842,1872,1902,1932,1962,1992,2022,2052,2082,2112,2142,2172,2202,2232,2262,2292,2322,2352,2382,2442,2472,2502,2532,2562,2592,2622,2652,2682,2712,2742,2772,2802,2832,2862,2892,2922,2952,2982,3012,3042,3072,3102,3132,3162,3192,3222,3252,3282,3312,3342,3372,3402,3432,3462,3492,3522,3552,3582],"v":[0.0163,0.0498,0.0687,0.0687,0.1476,0.1476,0.1624,0.1959,0.2732,0.2984,0.2984,0.2984,0.3429,0.3904,0.3904,0.45,0.5718,0.61,0.61,0.692,0.692,0.8105,0.902,0.9869,0.9869,0.9984,1.0251,1.0905,1.1168,1.1168,1.1317,1.2148,1.2148,1.2148,1.2148,1.2437,1.4841,1.5411,1.6146,1.6745,1.7521,1.7823,1.824,1.8445,1.8679,1.8679,2.0821,2.0821,2.1956,2.1956,2.2781,2.3134,2.3134,2.425,2.4456,2.4804,2.5492,2.5492,2.6743,2.7264,2.8368,2.8991,2.926,2.9763,3.0632,3.0632,3.0632,3.0632,3.1131,3.1595,3.1595,3.229,3.229,3.2533,3.3101,3.3101,3.3101,3.3101,3.3101,0.0921,0.1217,0.1538,0.1766,0.2071,0.2071,0.3314,0.3686,0.3686,0.3856,0.428,0.428,0.4616,0.4814,0.4814,0.5671,0.5671,0.6228,0.6637,0.6637,0.6637,0.6637,0.6637,0.7325,0.812,0.812,0.8801,0.9079,0.971,0.971,1.0338,1.0338,1.0808,1.0808,1.1487,1.2028,1.2635,1.2954,1.3877]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"POST","outcome":"SERVER_ERROR","status":"500","uri":"/checkout","le":"0.05","job":"shop","instance":"shop-2:8080"},"t":[102,132,162,192,222,252,282,312,342,372,402,432,462,492,522,552,582,612,642,672,702,732,762,792,822,852,882,912,942,972,1002,1032,1062,1092,1122,1152,1182,1212,1242,1272,1302,1332,1362,1392,1422,1452,1482,1512,1542,1572,1602,1632,1662,1692,1722,1752,1782,1812,1842,1872,1902,1932,1962,1992,2022,2052,2082,2112,2142,2172,2202,2232,2262,2292,2322,2352,2382,2472,2502,2532,2562,2592,2622,2652,2682,2712,2742,2772,2802,2832,2862,2892,2922,2952,2982,3012,3042,3072,3102,3132,3162,3192,3222,3252,3282,3312,3342,3372,3402,3432,3462,3492,3522,3552,3582],"v":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"POST","outcome":"SERVER_ERROR","status":"500","uri":"/checkout","le":"0.1","job":"shop","instance":"shop-2:8080"},"t":[102,132,162,192,222,252,282,312,342,372,402,432,462,492,522,552,582,612,642,672,702,732,762,792,822,852,882,912,942,972,1002,1032,1062,1092,1122,1152,1182,1212,1242,1272,1302,1332,1362,1392,1422,1452,1482,1512,1542,1572,1602,1632,1662,1692,1722,1752,1782,1812,1842,1872,1902,1932,1962,1992,2022,2052,2082,2112,2142,2172,2202,2232,2262,2292,2322,2352,2382,2472,2502,2532,2562,2592,2622,2652,2682,2712,2742,2772,2802,2832,2862,2892,2922,2952,2982,3012,3042,3072,3102,3132,3162,3192,3222,3252,3282,3312,3342,3372,3402,3432,3462,3492,3522,3552,3582],"v":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1,1,1,1,1,1,1,1,2,2,2,3,3,3,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"POST","outcome":"SERVER_ERROR","status":"500","uri":"/checkout","le":"0.25","job":"shop","instance":"shop-2:8080"},"t":[102,132,162,192,222,252,282,312,342,372,402,432,462,492,522,552,582,612,642,672,702,732,762,792,822,852,882,912,942,972,1002,1032,1062,1092,1122,1152,1182,1212,1242,1272,1302,1332,1362,1392,1422,1452,1482,1512,1542,1572,1602,1632,1662,1692,1722,1752,1782,1812,1842,1872,1902,1932,1962,1992,2022,2052,2082,2112,2142,2172,2202,2232,2262,2292,2322,2352,2382,2472,2502,2532,2562,2592,2622,2652,2682,2712,2742,2772,2802,2832,2862,2892,2922,2952,2982,3012,3042,3072,3102,3132,3162,3192,3222,3252,3282,3312,3342,3372,3402,3432,3462,3492,3522,3552,3582],"v":[1,1,2,3,4,5,5,5,8,8,9,9,10,10,11,12,12,12,12,12,14,14,14,14,14,14,14,14,16,16,16,16,16,16,16,17,17,17,17,18,19,19,19,19,19,19,19,19,19,19,19,19,19,20,21,24,24,25,25,26,28,30,30,30,30,30,30,30,30,30,31,32,32,32,33,33,33,1,1,1,2,2,2,2,2,2,2,2,2,2,2,3,3,3,3,3,3,3,3,4,4,5,5,5,5,5,5,6,6,6,6,6,6,7,7]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"POST","outcome":"SERVER_ERROR","status":"500","uri":"/checkout","le":"0.5","job":"shop","instance":"shop-2:8080"},"t":[102,132,162,192,222,252,282,312,342,372,402,432,462,492,522,552,582,612,642,672,702,732,762,792,822,852,882,912,942,972,1002,1032,1062,1092,1122,1152,1182,1212,1242,1272,1302,1332,1362,1392,1422,1452,1482,1512,1542,1572,1602,1632,1662,1692,1722,1752,1782,1812,1842,1872,1902,1932,1962,1992,2022,2052,2082,2112,2142,2172,2202,2232,2262,2292,2322,2352,2382,2472,2502,2532,2562,2592,2622,2652,2682,2712,2742,2772,2802,2832,2862,2892,2922,2952,2982,3012,3042,3072,3102,3132,3162,3192,3222,3252,3282,3312,3342,3372,3402,3432,3462,3492,3522,3552,3582],"v":[1,1,2,3,4,5,5,5,8,8,10,10,11,11,12,14,14,14,14,14,16,16,17,17,18,19,19,19,21,21,21,21,21,21,21,22,22,22,22,23,24,24,25,25,25,25,25,26,26,26,26,26,26,27,28,31,31,32,32,33,35,37,37,37,37,37,37,37,37,37,38,39,39,39,40,40,40,1,1,1,2,2,2,2,3,3,3,3,3,3,3,4,5,5,5,5,5,5,5,7,7,8,8,8,8,8,8,9,9,9,9,9,9,10,10]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"POST","outcome":"SERVER_ERROR","status":"500","uri":"/checkout","le":"1.0","job":"shop","instance":"shop-2:8080"},"t":[102,132,162,192,222,252,282,312,342,372,402,432,462,492,522,552,582,612,642,672,702,732,762,792,822,852,882,912,942,972,1002,1032,1062,1092,1122,1152,1182,1212,1242,1272,1302,1332,1362,1392,1422,1452,1482,1512,1542,1572,1602,1632,1662,1692,1722,1752,1782,1812,1842,1872,1902,1932,1962,1992,2022,2052,2082,2112,2142,2172,2202,2232,2262,2292,2322,2352,2382,2472,2502,2532,2562,2592,2622,2652,2682,2712,2742,2772,2802,2832,2862,2892,2922,2952,2982,3012,3042,3072,3102,3132,3162,3192,3222,3252,3282,3312,3342,3372,3402,3432,3462,3492,3522,3552,3582],"v":[1,1,2,3,4,5,5,5,8,8,10,10,11,11,12,14,14,14,14,14,16,16,17,17,18,19,19,19,21,21,21,21,21,21,21,22,22,22,22,23,24,24,25,25,25,25,25,26,26,26,26,26,26,27,28,31,31,32,32,33,35,37,37,37,37,37,37,37,37,37,38,39,39,39,40,40,40,1,1,1,2,2,2,2,3,3,3,3,3,3,3,4,5,5,5,6,6,6,6,8,8,9,9,9,9,9,9,10,10,10,10,10,10,11,11]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"POST","outcome":"SERVER_ERROR","status":"500","uri":"/checkout","le":"2.5","job":"shop","instance":"shop-2:8080"},"t":[102,132,162,192,222,252,282,312,342,372,402,432,462,492,522,552,582,612,642,672,702,732,762,792,822,852,882,912,942,972,1002,1032,1062,1092,1122,1152,1182,1212,1242,1272,1302,1332,1362,1392,1422,1452,1482,1512,1542,1572,1602,1632,1662,1692,1722,1752,1782,1812,1842,1872,1902,1932,1962,1992,2022,2052,2082,2112,2142,2172,2202,2232,2262,2292,2322,2352,2382,2472,2502,2532,2562,2592,2622,2652,2682,2712,2742,2772,2802,2832,2862,2892,2922,2952,2982,3012,3042,3072,3102,3132,3162,3192,3222,3252,3282,3312,3342,3372,3402,3432,3462,3492,3522,3552,3582],"v":[1,1,2,3,4,5,5,5,8,8,10,10,11,11,12,14,14,14,14,14,16,16,17,17,18,19,19,19,21,21,21,21,21,21,21,22,22,22,22,23,24,24,25,25,25,25,25,26,26,26,26,26,26,27,28,31,31,32,32,33,35,37,37,37,37,37,37,37,37,37,38,39,39,39,40,40,40,1,1,1,2,2,2,2,3,3,3,3,3,3,3,4,5,5,5,6,6,6,6,8,8,9,9,9,9,9,9,10,10,10,10,10,10,11,11]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"POST","outcome":"SERVER_ERROR","status":"500","uri":"/checkout","le":"+Inf","job":"shop","instance":"shop-2:8080"},"t":[102,132,162,192,222,252,282,312,342,372,402,432,462,492,522,552,582,612,642,672,702,732,762,792,822,852,882,912,942,972,1002,1032,1062,1092,1122,1152,1182,1212,1242,1272,1302,1332,1362,1392,1422,1452,1482,1512,1542,1572,1602,1632,1662,1692,1722,1752,1782,1812,1842,1872,1902,1932,1962,1992,2022,2052,2082,2112,2142,2172,2202,2232,2262,2292,2322,2352,2382,2472,2502,2532,2562,2592,2622,2652,2682,2712,2742,2772,2802,2832,2862,2892,2922,2952,2982,3012,3042,3072,3102,3132,3162,3192,3222,3252,3282,3312,3342,3372,3402,3432,3462,3492,3522,3552,3582],"v":[1,1,2,3,4,5,5,5,8,8,10,10,11,11,12,14,14,14,14,14,16,16,17,17,18,19,19,19,21,21,21,21,21,21,21,22,22,22,22,23,24,24,25,25,25,25,25,26,26,26,26,26,26,27,28,31,31,32,32,33,35,37,37,37,37,37,37,37,37,37,38,39,39,39,40,40,40,1,1,1,2,2,2,2,3,3,3,3,3,3,3,4,5,5,5,6,6,6,6,8,8,9,9,9,9,9,9,10,10,10,10,10,10,11,11]},{"l":{"__name__":"http_server_requests_seconds_count","method":"POST","outcome":"SERVER_ERROR","status":"500","uri":"/checkout","job":"shop","instance":"shop-2:8080"},"t":[102,132,162,192,222,252,282,312,342,372,402,432,462,492,522,552,582,612,642,672,702,732,762,792,822,852,882,912,942,972,1002,1032,1062,1092,1122,1152,1182,1212,1242,1272,1302,1332,1362,1392,1422,1452,1482,1512,1542,1572,1602,1632,1662,1692,1722,1752,1782,1812,1842,1872,1902,1932,1962,1992,2022,2052,2082,2112,2142,2172,2202,2232,2262,2292,2322,2352,2382,2472,2502,2532,2562,2592,2622,2652,2682,2712,2742,2772,2802,2832,2862,2892,2922,2952,2982,3012,3042,3072,3102,3132,3162,3192,3222,3252,3282,3312,3342,3372,3402,3432,3462,3492,3522,3552,3582],"v":[1,1,2,3,4,5,5,5,8,8,10,10,11,11,12,14,14,14,14,14,16,16,17,17,18,19,19,19,21,21,21,21,21,21,21,22,22,22,22,23,24,24,25,25,25,25,25,26,26,26,26,26,26,27,28,31,31,32,32,33,35,37,37,37,37,37,37,37,37,37,38,39,39,39,40,40,40,1,1,1,2,2,2,2,3,3,3,3,3,3,3,4,5,5,5,6,6,6,6,8,8,9,9,9,9,9,9,10,10,10,10,10,10,11,11]},{"l":{"__name__":"http_server_requests_seconds_sum","method":"POST","outcome":"SERVER_ERROR","status":"500","uri":"/checkout","job":"shop","instance":"shop-2:8080"},"t":[102,132,162,192,222,252,282,312,342,372,402,432,462,492,522,552,582,612,642,672,702,732,762,792,822,852,882,912,942,972,1002,1032,1062,1092,1122,1152,1182,1212,1242,1272,1302,1332,1362,1392,1422,1452,1482,1512,1542,1572,1602,1632,1662,1692,1722,1752,1782,1812,1842,1872,1902,1932,1962,1992,2022,2052,2082,2112,2142,2172,2202,2232,2262,2292,2322,2352,2382,2472,2502,2532,2562,2592,2622,2652,2682,2712,2742,2772,2802,2832,2862,2892,2922,2952,2982,3012,3042,3072,3102,3132,3162,3192,3222,3252,3282,3312,3342,3372,3402,3432,3462,3492,3522,3552,3582],"v":[0.1732,0.1732,0.3262,0.4559,0.6122,0.7967,0.7967,0.7967,1.2565,1.2565,1.8868,1.8868,2.1195,2.1195,2.3479,2.7935,2.7935,2.7935,2.7935,2.7935,3.2246,3.2246,3.5403,3.5403,4.0025,4.4526,4.4526,4.4526,4.7237,4.7237,4.7237,4.7237,4.7237,4.7237,4.7237,4.8726,4.8726,4.8726,4.8726,5.0943,5.3117,5.3117,5.651,5.651,5.651,5.651,5.651,5.9245,5.9245,5.9245,5.9245,5.9245,5.9245,6.1129,6.2999,6.6796,6.6796,6.817,6.817,7.0506,7.2722,7.5734,7.5734,7.5734,7.5734,7.5734,7.5734,7.5734,7.5734,7.5734,7.7153,7.8009,7.8009,7.8009,7.8593,7.8593,7.8593,0.0855,0.0855,0.0855,0.3116,0.3116,0.3116,0.3116,0.5926,0.5926,0.5926,0.5926,0.5926,0.5926,0.5926,0.7272,1.002,1.002,1.002,1.5344,1.5344,1.5344,1.5344,2.1425,2.1425,2.2455,2.2455,2.2455,2.2455,2.2455,2.2455,2.4288,2.4288,2.4288,2.4288,2.4288,2.4288,2.5905,2.5905]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"POST","outcome":"SERVER_ERROR","status":"500","uri":"/checkout","le":"0.05","job":"shop","instance":"shop-1:8080"},"t0":150,"v":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"POST","outcome":"SERVER_ERROR","status":"500","uri":"/checkout","le":"0.1","job":"shop","instance":"shop-1:8080"},"t0":150,"v":[1,1,1,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,4,4,4,4,5,5]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"POST","outcome":"SERVER_ERROR","status":"500","uri":"/checkout","le":"0.25","job":"shop","instance":"shop-1:8080"},"t0":150,"v":[1,1,1,2,2,3,3,4,4,4,5,5,5,5,5,5,5,5,6,6,6,7,7,7,8,8,9,10,10,10,11,11,12,12,12,12,12,12,14,15,15,17,19,19,20,20,20,20,20,20,20,21,21,21,21,21,21,22,22,22,22,22,22,22,22,23,23,23,23,23,24,25,25,25,26,26,27,28,28,28,28,28,28,29,30,30,30,30,30,31,31,31,31,32,32,32,32,32,32,32,32,32,32,32,32,33,33,33,33,33,34,34,34,35,36,36]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"POST","outcome":"SERVER_ERROR","status":"500","uri":"/checkout","le":"0.5","job":"shop","instance":"shop-1:8080"},"t0":150,"v":[1,1,1,2,2,3,3,4,4,4,5,5,5,5,5,5,5,5,6,6,6,7,7,7,8,8,9,10,11,11,12,13,14,14,14,14,14,14,16,17,17,19,21,21,23,23,26,28,30,34,35,40,42,43,46,51,56,59,62,65,70,70,72,76,80,82,82,82,82,83,84,86,86,86,87,87,88,89,89,89,89,89,89,90,91,91,91,91,91,92,93,93,93,94,94,95,96,97,97,97,98,98,100,100,100,101,101,101,101,101,102,102,102,103,104,104]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"POST","outcome":"SERVER_ERROR","status":"500","uri":"/checkout","le":"1.0","job":"shop","instance":"shop-1:8080"},"t0":150,"v":[1,1,1,2,2,3,3,4,4,4,5,5,5,5,5,5,5,5,6,6,6,7,7,7,8,8,9,10,11,11,12,13,14,14,14,14,14,14,16,17,17,19,21,21,23,24,35,49,70,85,95,112,126,140,155,172,186,198,213,228,244,257,275,290,309,324,324,324,324,325,326,328,328,328,329,329,330,331,331,331,331,331,331,332,333,333,333,333,333,334,335,335,335,336,337,338,339,340,340,340,341,341,343,343,343,344,344,344,344,344,345,345,345,346,348,348]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"POST","outcome":"SERVER_ERROR","status":"500","uri":"/checkout","le":"2.5","job":"shop","instance":"shop-1:8080"},"t0":150,"v":[1,1,1,2,2,3,3,4,4,4,5,5,5,5,5,5,5,5,6,6,6,7,7,7,8,8,9,10,11,11,12,13,14,14,14,14,14,14,16,17,17,19,21,21,23,24,49,72,103,126,143,169,190,212,236,261,280,301,324,346,376,400,422,451,479,508,508,508,508,509,510,512,512,512,513,513,514,515,515,515,515,515,515,516,517,517,517,517,517,518,519,519,519,520,521,522,523,524,524,524,525,525,527,527,527,528,528,528,528,528,529,529,529,530,532,532]},{"l":{"__name__":"http_server_requests_seconds_bucket","method":"POST","outcome":"SERVER_ERROR","status":"500","uri":"/checkout","le":"+Inf","job":"shop","instance":"shop-1:8080"},"t0":150,"v":[1,1,1,2,2,3,3,4,4,4,5,5,5,5,5,5,5,5,6,6,6,7,7,7,8,8,9,10,11,11,12,13,14,14,14,14,14,14,16,17,17,19,21,21,23,24,50,73,105,129,147,174,195,217,243,269,288,310,333,355,387,411,433,462,492,521,521,521,521,522,523,525,525,525,526,526,527,528,528,528,528,528,528,529,530,530,530,530,530,531,532,532,532,533,534,535,536,537,537,537,538,538,540,540,540,541,541,541,541,541,542,542,542,543,545,545]},{"l":{"__name__":"http_server_requests_seconds_count","method":"POST","outcome":"SERVER_ERROR","status":"500","uri":"/checkout","job":"shop","instance":"shop-1:8080"},"t0":150,"v":[1,1,1,2,2,3,3,4,4,4,5,5,5,5,5,5,5,5,6,6,6,7,7,7,8,8,9,10,11,11,12,13,14,14,14,14,14,14,16,17,17,19,21,21,23,24,50,73,105,129,147,174,195,217,243,269,288,310,333,355,387,411,433,462,492,521,521,521,521,522,523,525,525,525,526,526,527,528,528,528,528,528,528,529,530,530,530,530,530,531,532,532,532,533,534,535,536,537,537,537,538,538,540,540,540,541,541,541,541,541,542,542,542,543,545,545]},{"l":{"__name__":"http_server_requests_seconds_sum","method":"POST","outcome":"SERVER_ERROR","status":"500","uri":"/checkout","job":"shop","instance":"shop-1:8080"},"t0":150,"v":[0.0835,0.0835,0.0835,0.152,0.152,0.2921,0.2921,0.5103,0.5103,0.5103,0.635,0.635,0.635,0.635,0.635,0.635,0.635,0.635,0.8316,0.8316,0.8316,1.0395,1.0395,1.0395,1.2548,1.2548,1.4247,1.5457,1.8102,1.8102,1.9571,2.2957,2.4505,2.4505,2.4505,2.4505,2.4505,2.4505,2.7862,2.9849,2.9849,3.3272,3.6492,3.6492,4.2291,4.7946,32.3766,56.8087,89.9012,115.5905,137.4425,162.8972,182.1847,205.0608,232.7093,256.5517,272.4078,298.0045,318.3202,338.6032,372.6233,398.6034,417.4582,444.9415,475.3325,507.7398,507.7398,507.7398,507.7398,508.0537,508.2885,508.7561,508.7561,508.7561,508.9859,508.9859,509.172,509.3244,509.3244,509.3244,509.3244,509.3244,509.3244,509.5508,509.75,509.75,509.75,509.75,509.75,509.8925,510.2049,510.2049,510.2049,510.3287,510.8749,511.2588,511.5195,511.8331,511.8331,511.8331,512.12,512.12,512.7325,512.7325,512.7325,512.9688,512.9688,512.9688,512.9688,512.9688,513.044,513.044,513.044,513.282,513.9906,513.9906]}];
  var QUANT = {"qs":[0.5,0.75,0.9,0.95,0.99,0.999],"dists":[{"name":"fast","desc":"Log-normal, median 40 ms","exact":[0.040141,0.056161,0.076229,0.091617,0.128088,0.186661],"client":[0.041681,0.056361,0.07943,0.092013,0.129761,0.192676],"prom":[[0.005,1],[0.01,281],[0.025,17172],[0.05,66962],[0.1,96513],[0.25,99986],[0.5,100000],[1.0,100000],[2.5,100000],[5.0,100000],[10.0,100000],["+Inf",100000]],"micrometer":[[0.001,0],[0.001048576,0],[0.001398101,0],[0.001747626,0],[0.002097151,0],[0.002446676,0],[0.002796201,0],[0.003145726,0],[0.003495251,0],[0.003844776,0],[0.004194304,0],[0.005592405,3],[0.006990506,29],[0.008388607,99],[0.009786708,246],[0.011184809,550],[0.01258291,1007],[0.013981011,1701],[0.015379112,2673],[0.016777216,3992],[0.022369621,12120],[0.027962026,23439],[0.033554431,36034],[0.039146836,48049],[0.044739241,58520],[0.050331646,67461],[0.055924051,74728],[0.061516456,80324],[0.067108864,84730],[0.089478485,94484],[0.111848106,97923],[0.134217727,99212],[0.156587348,99710],[0.178956969,99873],[0.20132659,99934],[0.223696211,99966],[0.246065832,99985],[0.268435456,99992],[0.357913941,99999],[0.447392426,100000],[0.536870911,100000],[0.626349396,100000],[0.715827881,100000],[0.805306366,100000],[0.894784851,100000],[0.984263336,100000],[1.073741824,100000],[1.431655765,100000],[1.789569706,100000],[2.147483647,100000],[2.505397588,100000],[2.863311529,100000],[3.22122547,100000],[3.579139411,100000],[3.937053352,100000],[4.294967296,100000],[5.726623061,100000],[7.158278826,100000],[8.589934591,100000],[10.021590356,100000],[11.453246121,100000],[12.884901886,100000],[14.316557651,100000],[15.748213416,100000],[17.179869184,100000],[22.906492245,100000],[28.633115306,100000],[30.0,100000],["+Inf",100000]],"coarse":[[0.1,96513],[0.5,100000],[1.0,100000],["+Inf",100000]]},{"name":"cache","desc":"90% cache hits around 5 ms, 10% misses around 200 ms","exact":[0.005225,0.006703,0.013275,0.199843,0.333689,0.499667],"client":[0.005177,0.00675,0.013566,0.201261,0.335479,0.503251],"prom":[[0.005,44791],[0.01,89038],[0.025,90050],[0.05,90051],[0.1,90482],[0.25,97114],[0.5,99901],[1.0,100000],[2.5,100000],[5.0,100000],[10.0,100000],["+Inf",100000]],"micrometer":[[0.001,0],[0.001048576,0],[0.001398101,1],[0.001747626,18],[0.002097151,149],[0.002446676,718],[0.002796201,2321],[0.003145726,5423],[0.003495251,10349],[0.003844776,16992],[0.004194304,25017],[0.005592405,57827],[0.006990506,77970],[0.008388607,86102],[0.009786708,88847],[0.011184809,89698],[0.01258291,89959],[0.013981011,90018],[0.015379112,90040],[0.016777216,90047],[0.022369621,90050],[0.027962026,90050],[0.033554431,90050],[0.039146836,90050],[0.044739241,90051],[0.050331646,90051],[0.055924051,90056],[0.061516456,90066],[0.067108864,90086],[0.089478485,90285],[0.111848106,90807],[0.134217727,91688],[0.156587348,92773],[0.178956969,93958],[0.20132659,95065],[0.223696211,96082],[0.246065832,96976],[0.268435456,97714],[0.357913941,99263],[0.447392426,99796],[0.536870911,99936],[0.626349396,99982],[0.715827881,99998],[0.805306366,99998],[0.894784851,100000],[0.984263336,100000],[1.073741824,100000],[1.431655765,100000],[1.789569706,100000],[2.147483647,100000],[2.505397588,100000],[2.863311529,100000],[3.22122547,100000],[3.579139411,100000],[3.937053352,100000],[4.294967296,100000],[5.726623061,100000],[7.158278826,100000],[8.589934591,100000],[10.021590356,100000],[11.453246121,100000],[12.884901886,100000],[14.316557651,100000],[15.748213416,100000],[17.179869184,100000],[22.906492245,100000],[28.633115306,100000],[30.0,100000],["+Inf",100000]],"coarse":[[0.1,90482],[0.5,99901],[1.0,100000],["+Inf",100000]]},{"name":"tail","desc":"Log-normal, median 80 ms, long tail","exact":[0.079787,0.168795,0.331236,0.49046,1.031823,2.356889],"client":[0.083853,0.176128,0.335512,0.503284,1.040155,2.415886],"prom":[[0.005,586],[0.01,2950],[0.025,14454],[0.05,33540],[0.1,58164],[0.25,84788],[0.5,95182],[1.0,98910],[2.5,99921],[5.0,99994],[10.0,99998],["+Inf",100000]],"micrometer":[[0.001,2],[0.001048576,2],[0.001398101,7],[0.001747626,16],[0.002097151,35],[0.002446676,70],[0.002796201,100],[0.003145726,150],[0.003495251,209],[0.003844776,287],[0.004194304,361],[0.005592405,773],[0.006990506,1299],[0.008388607,2011],[0.009786708,2823],[0.011184809,3686],[0.01258291,4634],[0.013981011,5587],[0.015379112,6600],[0.016777216,7657],[0.022369621,12244],[0.027962026,16940],[0.033554431,21531],[0.039146836,25844],[0.044739241,29884],[0.050331646,33771],[0.055924051,37394],[0.061516456,40801],[0.067108864,43864],[0.089478485,54150],[0.111848106,62047],[0.134217727,67965],[0.156587348,72813],[0.178956969,76654],[0.20132659,79738],[0.223696211,82344],[0.246065832,84455],[0.268435456,86287],[0.357913941,91179],[0.447392426,94022],[0.536870911,95807],[0.626349396,96930],[0.715827881,97666],[0.805306366,98196],[0.894784851,98571],[0.984263336,98865],[1.073741824,99106],[1.431655765,99571],[1.789569706,99758],[2.147483647,99861],[2.505397588,99922],[2.863311529,99945],[3.22122547,99961],[3.579139411,99970],[3.937053352,99977],[4.294967296,99988],[5.726623061,99994],[7.158278826,99997],[8.589934591,99997],[10.021590356,99998],[11.453246121,99999],[12.884901886,99999],[14.316557651,100000],[15.748213416,100000],[17.179869184,100000],[22.906492245,100000],[28.633115306,100000],[30.0,100000],["+Inf",100000]],"coarse":[[0.1,58164],[0.5,95182],[1.0,98910],["+Inf",100000]]}],"avg":{"pa":0.079560704,"exact":0.4143990395265206,"summed":[[0.001,0],[0.001048576,0],[0.001398101,0],[0.001747626,0],[0.002097151,0],[0.002446676,0],[0.002796201,0],[0.003145726,0],[0.003495251,0],[0.003844776,1],[0.004194304,1],[0.005592405,1],[0.006990506,9],[0.008388607,39],[0.009786708,133],[0.011184809,343],[0.01258291,756],[0.013981011,1463],[0.015379112,2443],[0.016777216,3687],[0.022369621,11721],[0.027962026,21958],[0.033554431,31374],[0.039146836,38973],[0.044739241,44533],[0.050331646,48746],[0.055924051,52066],[0.061516456,54817],[0.067108864,57266],[0.089478485,65402],[0.111848106,72672],[0.134217727,78591],[0.156587348,83470],[0.178956969,87261],[0.20132659,90245],[0.223696211,92432],[0.246065832,94187],[0.268435456,95453],[0.357913941,98270],[0.447392426,99266],[0.536870911,99663],[0.626349396,99834],[0.715827881,99917],[0.805306366,99957],[0.894784851,99977],[0.984263336,99983],[1.073741824,99987],[1.431655765,99999],[1.789569706,100000],[2.147483647,100000],[2.505397588,100000],[2.863311529,100000],[3.22122547,100000],[3.579139411,100000],[3.937053352,100000],[4.294967296,100000],[5.726623061,100000],[7.158278826,100000],[8.589934591,100000],[10.021590356,100000],[11.453246121,100000],[12.884901886,100000],[14.316557651,100000],[15.748213416,100000],[17.179869184,100000],[22.906492245,100000],[28.633115306,100000],[30.0,100000],["+Inf",100000]],"pb":0.48627712}};

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { prepare: prepare, parse: parse, extrapolatedRate: extrapolatedRate, instantValue: instantValue, bucketQuantile: bucketQuantile,
      rangeQuery: rangeQuery, instantQuery: instantQuery, SERIES: SERIES, QUANT: QUANT, PRESETS: PRESETS };
    return;
  }

  MK.css([
    ".ob-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px}",
    ".ob-row .lbl{font-size:12.5px;color:var(--muted);min-width:6.5em}",
    ".sb-msg{font-size:13.5px;color:var(--text-2);margin:10px 0}",
    ".sb-msg.err{color:var(--red)}",
    "#demo-promql .readout b,#demo-hq .readout b{overflow-wrap:anywhere}",
    ".pq-in{display:flex;gap:8px;align-items:stretch;margin:8px 0}",
    ".pq-in textarea{flex:1;min-height:58px;resize:vertical;font-family:var(--font-mono);font-size:13px;line-height:1.45;padding:8px 10px;border-radius:10px;border:1px solid var(--border);background:var(--bg-2);color:var(--text)}",
    ".pq-in textarea:focus{outline:2px solid rgba(var(--phase-rgb),.6);outline-offset:1px}",
    ".pq-presets{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 4px}",
    ".pq-presets .chip{font-size:12px}",
    ".ob-chart{width:100%;height:auto;display:block;margin-top:10px;border:1px solid var(--border);border-radius:10px;background:var(--bg-2)}",
    ".ob-chart text{font-family:var(--font-mono);font-size:10.5px;fill:var(--muted)}",
    ".pq-legend{font-family:var(--font-mono);font-size:11.5px;line-height:1.55;margin-top:8px;max-height:150px;overflow:auto;padding:6px 10px;border:1px solid var(--border);border-radius:10px;background:var(--bg-2)}",
    ".pq-legend div{display:flex;flex-wrap:wrap;gap:0 8px;align-items:baseline;padding:2px 0}",
    ".pq-legend i{flex:none;display:inline-block;width:12px;height:3px;border-radius:2px;vertical-align:3px}",
    ".pq-legend span{overflow-wrap:anywhere}",
    ".pq-legend b{margin-left:auto;padding-left:10px;font-weight:600;white-space:nowrap}",
    ".pq-note{font-size:12.5px;color:var(--muted);margin:6px 0 0}",
    ".ob-table{width:100%;border-collapse:collapse;font-size:13px;margin-top:12px}",
    ".ob-table th,.ob-table td{padding:6px 8px;border-bottom:1px solid var(--border);text-align:right;font-variant-numeric:tabular-nums}",
    ".ob-table th:first-child,.ob-table td:first-child{text-align:left}",
    ".ob-table th{font-size:11.5px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);font-weight:600}",
    ".ob-table tr.sel td{background:rgba(var(--phase-rgb),.10)}",
    ".ob-table td.bad{color:var(--red)}",
    ".pq-tab td:first-child code{white-space:normal;overflow-wrap:anywhere;font-size:12px}",
    ".pq-tab td:last-child{white-space:nowrap;font-family:var(--font-mono)}",
    ".pq-tab td.mx{white-space:normal;text-align:left;font-size:12px}",
    ".ob-legend{display:flex;flex-wrap:wrap;gap:12px;font-size:12px;color:var(--muted);margin-top:6px}",
    ".ob-legend i{display:inline-block;width:14px;height:3px;border-radius:2px;margin-right:5px;vertical-align:3px}",
    "@media (max-width:640px){.pq-in{flex-direction:column}.ob-table{font-size:12px}.ob-table th,.ob-table td{padding:5px 4px}}"
  ]);
  var COLORS = ["rgb(var(--phase-rgb))", "#38bdf8", "#f59e0b", "#a78bfa", "#34d399", "#f87171", "#94a3b8", "#fb923c", "#22d3ee", "#e879f9"];
  function fmtV(v) {
    if (typeof v !== "number") return String(v);
    if (isNaN(v)) return "NaN"; if (v === Infinity) return "+Inf"; if (v === -Infinity) return "-Inf";
    var a = Math.abs(v);
    if (a === 0) return "0";
    if (a >= 1e4) return Math.round(v).toLocaleString("en-US");
    if (a >= 100) return v.toFixed(1);
    if (a >= 1) return v.toFixed(3);
    if (a >= 0.001) return v.toFixed(4);
    return v.toExponential(2);
  }
  function niceStep(raw) { var p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }
  function tickV(v) { var a = Math.abs(v); if (a === 0) return "0"; if (a >= 1e4) return Math.round(v).toLocaleString("en-US"); return String(+v.toPrecision(6)); }
  function labelStr(l) {
    var name = l.__name__ || "", ks = Object.keys(l).filter(function (k) { return k !== "__name__"; });
    return name + "{" + ks.map(function (k) { return k + '="' + l[k] + '"'; }).join(", ") + "}";
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function clock(t) { return Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0"); }

  /* ======================================================================
     PromQL Playground
     ====================================================================== */
  function promqlLab() {
    var root = MK.mount("demo-promql",
      `<p class="demo-desc">One hour of real scrapes from two instances of a Spring Boot shop, written by Micrometer's Prometheus registry every 30 seconds (74 series, 8,782 samples). On <b>shop-1</b> the checkout endpoint has an incident from 25:00 to 35:00 (20% errors, slow answers, a growing queue). <b>shop-2</b> restarts at 40:00, so its counters go back to zero. Pick an example or write your own query; the small engine on this page implements a subset of PromQL with the same rules as Prometheus 3 (see the notes below the chart).</p>
       <div class="pq-presets" id="pq-p"></div>
       <div class="pq-in"><textarea id="pq-q" spellcheck="false" aria-label="PromQL query"></textarea><button class="btn" id="pq-run" type="button">Run ▸</button></div>
       <div class="ob-row"><span class="lbl">show</span><span id="pq-m"></span></div>
       <div id="pq-tw">${MK.slider("pq-t", "evaluation time (minutes:seconds)", 30, 3600, 30, 1800, clock)}</div>
       <p class="sb-msg" id="pq-msg" aria-live="polite"></p>
       <div id="pq-out"></div>
       <p class="pq-note">Graph: a range query from 1:00 to 60:00, step 30 s. Grey bands: the shop-1 incident and the shop-2 restart. Rates start low during the first 5 minutes because the series are younger than the range; Prometheus does the same. Supported: selectors with = != =~ !~, ranges, rate irate increase delta idelta, avg/min/max/sum/count_over_time, histogram_quantile, abs, sum avg min max count with by/without, + − * / and comparisons with on()/ignoring(), numbers and parentheses. Not supported: offset, @, subqueries, group_left/right, topk, bool.</p>`);
    if (!root) return;
    var data = prepare(SERIES), mode = "graph", T = 1800, pi = 0, ta = root.querySelector("#pq-q");
    var presetsHolder = root.querySelector("#pq-p");
    PRESETS.forEach(function (p, i) {
      var b = document.createElement("button"); b.type = "button"; b.className = "chip" + (i === pi ? " is-on" : ""); b.textContent = p.label;
      b.addEventListener("click", function () { pi = i; presetsHolder.querySelectorAll(".chip").forEach(function (c, j) { c.classList.toggle("is-on", j === i); }); ta.value = p.q; if (p.mode) setMode(p.mode); run(); });
      presetsHolder.appendChild(b);
    });
    MK.chips(root.querySelector("#pq-m"), [{ label: "Graph (range query)", value: "graph" }, { label: "Table (instant query)", value: "table" }], mode, function (v) { mode = v; run(); });
    function setMode(m) { mode = m; root.querySelectorAll("#pq-m .chip").forEach(function (c, j) { c.classList.toggle("is-on", (j === 0) === (m === "graph")); }); }
    MK.bind(root, "pq-t", clock, function (v) { T = v; run(); });
    root.querySelector("#pq-run").addEventListener("click", run);
    ta.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); run(); } });
    ta.value = PRESETS[0].q;
    function graph(res) {
      var W = 720, H = 280, L = 58, R = 12, Tp = 12, B = 26, x0 = 60, x1 = 3600, ser = res.series.slice(0, 40);
      var vals = []; ser.forEach(function (s) { s.points.forEach(function (p) { if (isFinite(p[1])) vals.push(p[1]); }); });
      if (!vals.length) return '<p class="sb-msg">No finite values to draw.</p>';
      var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
      if (lo > 0 && lo < hi * 0.4) lo = 0; if (hi === lo) { hi = lo + 1; lo = lo - 1; if (vals.every(function (v) { return v >= 0; })) lo = Math.max(0, lo); }
      var step = niceStep((hi - lo) / 4); lo = Math.floor(lo / step) * step; hi = Math.ceil(hi * 1.0001 / step) * step; if (hi === lo) hi = lo + step;
      function X(t) { return L + (t - x0) / (x1 - x0) * (W - L - R); }
      function Y(v) { return Tp + (1 - (v - lo) / (hi - lo)) * (H - Tp - B); }
      var s = '<rect x="' + X(1500) + '" y="' + Tp + '" width="' + (X(2100) - X(1500)) + '" height="' + (H - Tp - B) + '" fill="rgba(127,127,127,.16)"/><text x="' + X(1800) + '" y="' + (Tp + 11) + '" text-anchor="middle">shop-1 incident</text>';
      s += '<line x1="' + X(2400) + '" x2="' + X(2400) + '" y1="' + Tp + '" y2="' + (H - B) + '" stroke="var(--muted)" stroke-dasharray="3 3"/><text x="' + (X(2400) + 4) + '" y="' + (Tp + 11) + '">shop-2 restart</text>';
      for (var v = lo; v <= hi + step * 1e-6; v += step) { var vv = Math.abs(v) < step * 1e-6 ? 0 : +v.toPrecision(10); s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(vv) + '" y2="' + Y(vv) + '" stroke="var(--border)"/><text x="' + (L - 6) + '" y="' + (Y(vv) + 3.5) + '" text-anchor="end">' + tickV(vv) + "</text>"; }
      for (var t = 600; t <= 3600; t += 600) s += '<text x="' + X(t) + '" y="' + (H - 8) + '" text-anchor="middle">' + clock(t) + "</text>";
      ser.forEach(function (sr, i) {
        var d = "", prev = null;
        sr.points.forEach(function (p) {
          if (!isFinite(p[1])) { prev = null; return; }
          d += (prev !== null && p[0] - prev <= 30 ? "L" : "M") + X(p[0]).toFixed(1) + " " + Y(p[1]).toFixed(1); prev = p[0];
        });
        s += '<path d="' + d + '" fill="none" stroke="' + COLORS[i % COLORS.length] + '" stroke-width="1.7" stroke-linejoin="round"/>';
        if (sr.points.length === 1 || sr.points.every(function (p, j) { return j === 0 || p[0] - sr.points[j - 1][0] > 30; }))
          sr.points.forEach(function (p) { if (isFinite(p[1])) s += '<circle cx="' + X(p[0]) + '" cy="' + Y(p[1]) + '" r="2" fill="' + COLORS[i % COLORS.length] + '"/>'; });
      });
      var leg = ser.map(function (sr, i) { var last = sr.points[sr.points.length - 1]; return '<div><i style="background:' + COLORS[i % COLORS.length] + '"></i><span>' + esc(labelStr(sr.labels)) + "</span><b>last " + fmtV(last[1]) + " at " + clock(last[0]) + "</b></div>"; }).join("");
      return '<svg class="ob-chart" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Query result over time">' + s + '</svg><div class="pq-legend">' + leg + (res.series.length > 40 ? "<div>… and " + (res.series.length - 40) + " more series (not drawn)</div>" : "") + "</div>";
    }
    function table(r) {
      if (r.kind === "scalar") return '<div class="readout"><div><span>scalar</span><b class="hl">' + fmtV(r.v) + "</b></div></div>";
      if (!r.items.length) return "";
      var rows = r.items.slice(0, 80).map(function (it) {
        var val = r.kind === "matrix" ? it.samples.map(function (s) { return fmtV(s.v) + " @" + clock(s.t); }).join("  ") : fmtV(it.v);
        return "<tr><td><code>" + esc(labelStr(it.labels)) + "</code></td><td" + (r.kind === "matrix" ? ' class="mx"' : "") + ">" + esc(val) + "</td></tr>";
      }).join("");
      return '<div class="table-wrap"><table class="ob-table pq-tab"><tr><th>series</th><th>' + (r.kind === "matrix" ? "samples in the range" : "value") + "</th></tr>" + rows + "</table></div>" + (r.items.length > 80 ? '<p class="pq-note">… and ' + (r.items.length - 80) + " more</p>" : "");
    }
    function run() {
      var q = ta.value.trim(), msg = root.querySelector("#pq-msg"), out = root.querySelector("#pq-out");
      root.querySelector("#pq-tw").style.display = mode === "table" ? "" : "none";
      msg.className = "sb-msg"; out.innerHTML = "";
      if (!q) { msg.textContent = "Type a query."; return; }
      try {
        if (mode === "graph") {
          var res = rangeQuery(q, data, 60, 3600, 30);
          msg.textContent = res.series.length ? res.series.length + " series. " + (PRESETS[pi] && PRESETS[pi].q === q ? PRESETS[pi].note : "") : "Empty result: no series matched, or the function needed more samples than the range held.";
          out.innerHTML = res.series.length ? graph(res) : "";
        } else {
          var r = instantQuery(q, data, T);
          var n = r.kind === "scalar" ? 1 : r.items.length;
          msg.textContent = (r.kind === "matrix" ? "Range vector: the raw samples in (" + clock(Math.max(0, T - (parse(q).range || 0))) + ", " + clock(T) + "]. " : "") + n + " result" + (n === 1 ? "" : "s") + " at " + clock(T) + ". " + (PRESETS[pi] && PRESETS[pi].q === q ? PRESETS[pi].note : "");
          out.innerHTML = table(r);
        }
      } catch (e) {
        msg.className = "sb-msg err";
        msg.textContent = (e instanceof PromError ? "Error: " + e.message + (e.pos ? " (at character " + (e.pos + 1) + ")" : "") : "Error: " + e.message);
      }
    }
    run();
  }

  /* ======================================================================
     Histogram Quantile Lab
     ====================================================================== */
  function hqLab() {
    var root = MK.mount("demo-hq",
      `<p class="demo-desc">100,000 latencies were recorded by Micrometer into three bucket layouts at once, and the exact quantiles were computed from the raw values. <code>histogram_quantile</code> only sees the cumulative bucket counts (the dots), joins them with straight lines and reads off where the line crosses the rank \\(q \\cdot N\\). The grey curve, from Micrometer's 69 fine buckets, is close to the true distribution. Choose a distribution, a layout and a quantile, and compare the estimate with the truth and with a client-side percentile.</p>
       <div class="ob-row"><span class="lbl">distribution</span><span id="hq-d"></span></div>
       <div class="ob-row"><span class="lbl">buckets</span><span id="hq-l"></span></div>
       <div class="ob-row"><span class="lbl">quantile</span><span id="hq-q"></span></div>
       <svg class="ob-chart" id="hq-c" viewBox="0 0 720 260" role="img" aria-label="Cumulative bucket counts and the quantile estimate"></svg>
       <div class="ob-legend"><span><i style="background:rgb(var(--phase-rgb))"></i>chosen buckets, joined as histogram_quantile does</span><span><i style="background:var(--muted)"></i>69 fine buckets</span><span><i style="background:var(--green)"></i>exact</span></div>
       <div class="readout"><div><span>exact</span><b id="hq-e"></b></div><div><span>histogram_quantile</span><b id="hq-h" class="hl"></b></div><div><span>error</span><b id="hq-x"></b></div><div><span>client-side percentile</span><b id="hq-p"></b></div></div>
       <div class="table-wrap"><table class="ob-table" id="hq-t"></table></div>
       <p class="sb-msg" id="hq-msg" aria-live="polite"></p>
       <h5 style="margin:16px 0 6px">The averaging trap: p99 of two instances</h5>
       <div class="readout"><div><span>p99, instance a</span><b id="av-a"></b></div><div><span>p99, instance b</span><b id="av-b"></b></div><div><span>average of the two</span><b id="av-m"></b></div><div><span>true p99, all requests</span><b id="av-e" class="hl"></b></div><div><span>histogram_quantile of summed buckets</span><b id="av-h"></b></div></div>`);
    if (!root) return;
    var di = 0, layout = "prom", qi = 4, Q = QUANT;
    var LAYOUTS = { prom: "Prometheus client default (11 + Inf)", micrometer: "Micrometer percentile histogram (68 + Inf)", coarse: "Coarse: 0.1, 0.5, 1 s + Inf" };
    function B(b) { return b.map(function (x) { return { ub: x[0] === "+Inf" ? Infinity : x[0], c: x[1] }; }); }
    MK.chips(root.querySelector("#hq-d"), Q.dists.map(function (d, i) { return { label: d.desc, value: i }; }), di, function (v) { di = v; draw(); });
    MK.chips(root.querySelector("#hq-l"), Object.keys(LAYOUTS).map(function (k) { return { label: LAYOUTS[k], value: k }; }), layout, function (v) { layout = v; draw(); });
    MK.chips(root.querySelector("#hq-q"), Q.qs.map(function (q, i) { return { label: "p" + (q * 100).toString().replace(/\.0$/, ""), value: i }; }), qi, function (v) { qi = v; draw(); });
    function ms(v) { return v >= 1 ? v.toFixed(3) + " s" : (v * 1000).toFixed(v < 0.01 ? 2 : 1) + " ms"; }
    function chart(d, q, est, exact) {
      var W = 720, H = 260, L = 46, R = 12, T = 12, Bt = 26;
      var sel = B(d[layout]), fine = B(d.micrometer), N = sel[sel.length - 1].c;
      var ylo = q <= 0.75 ? 0 : Math.max(0, 1 - (1 - q) * 6), yhi = 1;
      var finite = sel.filter(function (b) { return b.ub !== Infinity; }).concat(fine.filter(function (b) { return b.ub !== Infinity; }));
      var xa = 0.001, xb = 30;
      finite.forEach(function (b) { if (b.c / N <= ylo && b.ub > xa) xa = b.ub; });
      var reach = finite.filter(function (b) { return b.c / N >= 0.99999; }).map(function (b) { return b.ub; });
      xb = Math.max(Math.min.apply(null, reach.length ? reach : [30]), est * 1.3, exact * 1.3);
      xa = Math.min(xa, est / 1.5, exact / 1.5);
      var la = Math.log10(xa), lb = Math.log10(xb);
      function X(v) { return L + (Math.log10(Math.max(v, xa)) - la) / (lb - la) * (W - L - R); }
      function Y(f) { return T + (1 - (f - ylo) / (yhi - ylo)) * (H - T - Bt); }
      var s = "";
      for (var k = 0; k <= 4; k++) { var f = ylo + (yhi - ylo) * k / 4; s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(f) + '" y2="' + Y(f) + '" stroke="var(--border)"/><text x="' + (L - 6) + '" y="' + (Y(f) + 3.5) + '" text-anchor="end">' + (f * 100).toFixed(f > 0.99 && f < 1 ? 2 : 1).replace(/\.0+$/, "") + "%</text>"; }
      var dec = Math.floor(la); for (var p = dec; p <= Math.ceil(lb); p++) [1, 2, 5].forEach(function (m) { var v = m * Math.pow(10, p); if (v < xa || v > xb) return; s += '<line x1="' + X(v) + '" x2="' + X(v) + '" y1="' + T + '" y2="' + (H - Bt) + '" stroke="var(--border)" stroke-dasharray="2 4"/><text x="' + X(v) + '" y="' + (H - 8) + '" text-anchor="middle">' + (v >= 1 ? +v.toPrecision(3) + " s" : +(v * 1000).toPrecision(3) + " ms") + "</text>"; });
      function curve(bs, color, width, dots) {
        var pts = [{ ub: 0, c: 0 }].concat(bs.filter(function (b) { return b.ub !== Infinity; })), d = "", out = "";
        for (var i = 1; i < pts.length; i++) {
          var a = pts[i - 1], b = pts[i];
          for (var j = 0; j <= 16; j++) { var x = a.ub + (b.ub - a.ub) * j / 16, c = a.c + (b.c - a.c) * j / 16; if (x < xa || x > xb) continue; var fy = Math.min(1, c / N); d += (d ? "L" : "M") + X(x).toFixed(1) + " " + Y(fy).toFixed(1); }
          if (dots && b.ub >= xa && b.ub <= xb && b.c / N >= ylo) out += '<circle cx="' + X(b.ub) + '" cy="' + Y(b.c / N) + '" r="3.2" fill="' + color + '"/>';
        }
        return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + width + '" clip-path="url(#hq-clip)"/>' + out;
      }
      s += '<clipPath id="hq-clip"><rect x="' + L + '" y="' + (T - 2) + '" width="' + (W - L - R) + '" height="' + (H - T - Bt + 2) + '"/></clipPath>';
      s += curve(fine, "var(--muted)", 1.3, false);
      s += curve(sel, "rgb(var(--phase-rgb))", 2, true);
      s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(q) + '" y2="' + Y(q) + '" stroke="var(--text-2)" stroke-dasharray="5 4"/><text x="' + (L + 4) + '" y="' + (Y(q) - 4) + '">rank q·N</text>';
      s += '<line x1="' + X(exact) + '" x2="' + X(exact) + '" y1="' + T + '" y2="' + (H - Bt) + '" stroke="var(--green)" stroke-width="1.6"/>';
      s += '<line x1="' + X(est) + '" x2="' + X(est) + '" y1="' + T + '" y2="' + (H - Bt) + '" stroke="rgb(var(--phase-rgb))" stroke-width="1.6" stroke-dasharray="4 3"/>';
      root.querySelector("#hq-c").innerHTML = s;
    }
    function draw() {
      var d = Q.dists[di], q = Q.qs[qi], est = bucketQuantile(q, B(d[layout])), ex = d.exact[qi], err = (est - ex) / ex;
      chart(d, q, est, ex);
      root.querySelector("#hq-e").textContent = ms(ex);
      root.querySelector("#hq-h").textContent = ms(est);
      root.querySelector("#hq-x").textContent = (err >= 0 ? "+" : "") + (err * 100).toFixed(1) + "%";
      root.querySelector("#hq-p").textContent = ms(d.client[qi]);
      var html = "<tr><th>quantile</th><th>exact</th><th>Prometheus default</th><th>Micrometer 69</th><th>coarse</th><th>client-side</th></tr>";
      Q.qs.forEach(function (qq, i) {
        html += '<tr class="' + (i === qi ? "sel" : "") + '"><td>p' + (qq * 100).toString().replace(/\.0$/, "") + "</td><td>" + ms(d.exact[i]) + "</td>" + ["prom", "micrometer", "coarse"].map(function (k) { var e = bucketQuantile(qq, B(d[k])), r = Math.abs(e - d.exact[i]) / d.exact[i]; return '<td class="' + (r > 0.25 ? "bad" : "") + '">' + ms(e) + "</td>"; }).join("") + "<td>" + ms(d.client[i]) + "</td></tr>";
      });
      root.querySelector("#hq-t").innerHTML = html;
      var sel = B(d[layout]), lastFinite = sel[sel.length - 2].ub, msg;
      if (est === lastFinite && ex > lastFinite) msg = "The quantile lies above the highest finite bucket (" + ms(lastFinite) + "), so histogram_quantile returns that bound. It cannot report anything slower: the real value is " + ms(ex) + ".";
      else if (Math.abs(err) > 0.25) msg = "Off by " + Math.abs(err * 100).toFixed(0) + "%. The estimate assumes requests are spread evenly inside the bucket that holds the rank; here they are not. Add bucket bounds near the latencies you care about, above all near your SLO threshold.";
      else if (layout === "micrometer") msg = "With 69 buckets (about 3 per factor of two) the estimate is within a few percent, at the price of 69 series per combination of labels (OB2.4).";
      else msg = "Within " + Math.abs(err * 100).toFixed(1) + "% here. Try p99 on the coarse layout, or the cache distribution, to see the estimate fail.";
      root.querySelector("#hq-msg").textContent = msg;
    }
    var A = Q.avg;
    root.querySelector("#av-a").textContent = ms(A.pa);
    root.querySelector("#av-b").textContent = ms(A.pb);
    root.querySelector("#av-m").textContent = ms((A.pa + A.pb) / 2);
    root.querySelector("#av-e").textContent = ms(A.exact);
    root.querySelector("#av-h").textContent = ms(bucketQuantile(0.99, B(A.summed)));
    draw();
    if (window.renderMathInElement) try { window.renderMathInElement(root, { delimiters: [{ left: "\\(", right: "\\)", display: false }] }); } catch (e) {}
  }

  OG.onReady(function () { promqlLab(); hqLab(); });
})();
