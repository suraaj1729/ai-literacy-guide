/* ==========================================================================
   Observability · Chapter 3 · Distributed Tracing with OpenTelemetry — demos
   Trace Waterfall Explorer: six real traces (three checkouts, recorded twice:
   with Micrometer's default observation conventions and with
   management.observations.conventions=opentelemetry) from three Spring Boot
   4.2.1 services (frontend, pricing, shipping) run in-process, with the
   OpenTelemetry SDK 1.68.0 exporting to in-memory exporters. Self time and the
   critical path are computed here from the recorded start and end times.
   Sampling Lab: head sampling with the Java SDK's TraceIdRatioBased rule
   (|low 64 bits of the trace id as a signed long| < ratio × Long.MAX_VALUE,
   checked against the SDK for 100,000 ids), a per-service coin flip for
   comparison, and tail sampling with error, latency and probabilistic
   policies, on simulated traffic.
   ========================================================================== */
(function () {
  "use strict";

  /* ---------- Real trace data (times in microseconds from the trace's first span) ---------- */
  var RUNS = {"micrometer":[{"trace":"9429152b4d85cddcca762bbec3b395b3","url":"/checkout/4812","spans":[{"svc":"frontend","name":"http get /checkout/{id}","kind":"SERVER","id":"4fd4b86e1c9b9c4a","parent":null,"s":0,"d":370741,"st":"UNSET","a":{"exception":"none","http.url":"/checkout/4812","method":"GET","outcome":"SUCCESS","status":"200","uri":"/checkout/{id}"},"ev":[]},{"svc":"frontend","name":"http get","kind":"CLIENT","id":"d2760e2aa9ef3804","parent":"4fd4b86e1c9b9c4a","s":169990,"d":157404,"st":"UNSET","a":{"client.name":"localhost","exception":"none","http.url":"http://localhost:6205/price/4812","method":"GET","outcome":"SUCCESS","status":"200","uri":"/price/{id}"},"ev":[]},{"svc":"pricing","name":"http get /price/{id}","kind":"SERVER","id":"a94ca877c4ffb62d","parent":"d2760e2aa9ef3804","s":188825,"d":99610,"st":"UNSET","a":{"exception":"none","http.url":"/price/4812","method":"GET","outcome":"SUCCESS","status":"200","uri":"/price/{id}"},"ev":[]},{"svc":"pricing","name":"price.lookup","kind":"INTERNAL","id":"9f77be566f70c3cf","parent":"a94ca877c4ffb62d","s":199371,"d":43772,"st":"UNSET","a":{},"ev":[]},{"svc":"pricing","name":"db.query","kind":"INTERNAL","id":"6e82dddef9e10e11","parent":"9f77be566f70c3cf","s":200099,"d":39876,"st":"UNSET","a":{"db.system":"postgresql"},"ev":[]},{"svc":"frontend","name":"stock.reserve","kind":"INTERNAL","id":"89bf3cb0df8c3f2f","parent":"4fd4b86e1c9b9c4a","s":328309,"d":17963,"st":"UNSET","a":{"warehouse":"north"},"ev":[]},{"svc":"frontend","name":"orders publish","kind":"PRODUCER","id":"4dd6b907063cf70d","parent":"4fd4b86e1c9b9c4a","s":348040,"d":19022,"st":"UNSET","a":{"messaging.destination.name":"orders","messaging.operation.type":"send","messaging.system":"kafka"},"ev":[]},{"svc":"shipping","name":"orders process","kind":"CONSUMER","id":"9c9cae4db34c667c","parent":"4dd6b907063cf70d","s":902467,"d":19142,"st":"UNSET","a":{"messaging.destination.name":"orders","messaging.kafka.message.key":"4812","messaging.operation.type":"process","messaging.system":"kafka"},"ev":[]}]},{"trace":"51f07db1aa2eb1800b3719a9d1e661ff","url":"/checkout/7","spans":[{"svc":"frontend","name":"http get /checkout/{id}","kind":"SERVER","id":"25ef03bde305985f","parent":null,"s":0,"d":236232,"st":"UNSET","a":{"exception":"none","http.url":"/checkout/7","method":"GET","outcome":"SUCCESS","status":"200","uri":"/checkout/{id}"},"ev":[]},{"svc":"frontend","name":"http get","kind":"CLIENT","id":"60638d3f699ee256","parent":"25ef03bde305985f","s":4760,"d":199068,"st":"UNSET","a":{"client.name":"localhost","exception":"none","http.url":"http://localhost:6205/price/7","method":"GET","outcome":"SUCCESS","status":"200","uri":"/price/{id}"},"ev":[]},{"svc":"pricing","name":"http get /price/{id}","kind":"SERVER","id":"2df47c74ccc2fccb","parent":"60638d3f699ee256","s":10998,"d":191383,"st":"UNSET","a":{"exception":"none","http.url":"/price/7","method":"GET","outcome":"SUCCESS","status":"200","uri":"/price/{id}"},"ev":[]},{"svc":"pricing","name":"price.lookup","kind":"INTERNAL","id":"331e157f090a3620","parent":"2df47c74ccc2fccb","s":12995,"d":187059,"st":"UNSET","a":{},"ev":[]},{"svc":"pricing","name":"db.query","kind":"INTERNAL","id":"67842d4f62b89726","parent":"331e157f090a3620","s":13284,"d":186548,"st":"UNSET","a":{"db.system":"postgresql"},"ev":[]},{"svc":"frontend","name":"stock.reserve","kind":"INTERNAL","id":"69e313c5d9df36fd","parent":"25ef03bde305985f","s":204038,"d":26849,"st":"UNSET","a":{"warehouse":"north"},"ev":[]},{"svc":"frontend","name":"orders publish","kind":"PRODUCER","id":"5312c4453ab16c62","parent":"25ef03bde305985f","s":230967,"d":330,"st":"UNSET","a":{"messaging.destination.name":"orders","messaging.operation.type":"send","messaging.system":"kafka"},"ev":[]},{"svc":"shipping","name":"orders process","kind":"CONSUMER","id":"4417eb0996cf843e","parent":"5312c4453ab16c62","s":545165,"d":15597,"st":"UNSET","a":{"messaging.destination.name":"orders","messaging.kafka.message.key":"7","messaging.operation.type":"process","messaging.system":"kafka"},"ev":[]}]},{"trace":"ca96c2a74c65a04a1eb92bcec595742a","url":"/checkout/13","spans":[{"svc":"frontend","name":"http get /checkout/{id}","kind":"SERVER","id":"f1939dd8fcb81e0a","parent":null,"s":0,"d":275467,"st":"ERROR","a":{"exception":"IllegalStateException","http.url":"/checkout/13","method":"GET","outcome":"SERVER_ERROR","status":"500","uri":"/checkout/{id}"},"ev":[{"name":"exception","type":"java.lang.IllegalStateException","msg":"pricing unavailable","stack":["java.lang.IllegalStateException: pricing unavailable","ob.Shop$Frontend.checkout(Shop.java:60)","java.base/jdk.internal.reflect.NativeMethodAccessorImpl.invoke0(Native Method)","java.base/jdk.internal.reflect.NativeMethodAccessorImpl.invoke(NativeMethodAccessorImpl.java:77)"]}]},{"svc":"pricing","name":"http get /price/{id}","kind":"SERVER","id":"86e54b87bdaaad05","parent":"05abd81eabcdb48f","s":1835,"d":41992,"st":"ERROR","a":{"exception":"IllegalStateException","http.url":"/price/13","method":"GET","outcome":"SERVER_ERROR","status":"500","uri":"/price/{id}"},"ev":[{"name":"exception","type":"java.lang.IllegalStateException","msg":"no price for order 13","stack":["java.lang.IllegalStateException: no price for order 13","ob.Shop$Pricing.lambda$price$1(Shop.java:85)","io.micrometer.observation.Observation.observe(Observation.java:635)","ob.Shop$Pricing.price(Shop.java:83)"]}]},{"svc":"frontend","name":"http get","kind":"CLIENT","id":"05abd81eabcdb48f","parent":"f1939dd8fcb81e0a","s":1842,"d":270292,"st":"ERROR","a":{"client.name":"localhost","exception":"InternalServerError","http.url":"http://localhost:6205/price/13","method":"GET","outcome":"SERVER_ERROR","status":"500","uri":"/price/{id}"},"ev":[{"name":"exception","type":"org.springframework.web.client.HttpServerErrorException.InternalServerError","msg":"500 Internal Server Error: \"{\"timestamp\":\"2026-12-20T12:42:21.744Z\",\"status\":500,\"error\":\"Internal Server Error\",\"path\":\"/price/13\"}\"","stack":["org.springframework.web.client.HttpServerErrorException$InternalServerError: 500 Internal Server Error: \"{\"timestamp\":\"2026-12-20T12:42:21.744Z\",\"status\":500,\"error\":\"Internal Server Error\",\"path\":\"/price/13\"}\"","org.springframework.web.client.HttpServerErrorException.create(HttpServerErrorException.java:92)","org.springframework.web.client.StatusHandler.createException(StatusHandler.java:127)","org.springframework.web.client.StatusHandler.lambda$createDefaultStatusHandler$1(StatusHandler.java:99)"]}]},{"svc":"pricing","name":"price.lookup","kind":"INTERNAL","id":"1367f27d17f4590f","parent":"86e54b87bdaaad05","s":3233,"d":29987,"st":"ERROR","a":{},"ev":[{"name":"exception","type":"java.lang.IllegalStateException","msg":"no price for order 13","stack":["java.lang.IllegalStateException: no price for order 13","ob.Shop$Pricing.lambda$price$1(Shop.java:85)","io.micrometer.observation.Observation.observe(Observation.java:635)","ob.Shop$Pricing.price(Shop.java:83)"]}]},{"svc":"pricing","name":"db.query","kind":"INTERNAL","id":"e6b47cdae3cda562","parent":"1367f27d17f4590f","s":3412,"d":21507,"st":"UNSET","a":{"db.system":"postgresql"},"ev":[]}]}],"otel":[{"trace":"8b84e5f2bb66286bec1ad923ebfa2c91","url":"/checkout/4812","spans":[{"svc":"frontend","name":"GET /checkout/{id}","kind":"SERVER","id":"018a119f7664385b","parent":null,"s":0,"d":456593,"st":"UNSET","a":{"error.type":"none","http.request.method":"GET","http.request.method_original":"GET","http.response.status_code":"200","http.route":"/checkout/{id}","outcome":"SUCCESS","url.path":"/checkout/4812","url.scheme":"http"},"ev":[]},{"svc":"frontend","name":"http get","kind":"CLIENT","id":"56168d2a32d46b92","parent":"018a119f7664385b","s":175991,"d":210950,"st":"UNSET","a":{"client.name":"localhost","exception":"none","http.url":"http://localhost:38987/price/4812","method":"GET","outcome":"SUCCESS","status":"200","uri":"/price/{id}"},"ev":[]},{"svc":"pricing","name":"GET /price/{id}","kind":"SERVER","id":"bfb02fa0f5ec7965","parent":"56168d2a32d46b92","s":204803,"d":131006,"st":"UNSET","a":{"error.type":"none","http.request.method":"GET","http.request.method_original":"GET","http.response.status_code":"200","http.route":"/price/{id}","outcome":"SUCCESS","url.path":"/price/4812","url.scheme":"http"},"ev":[]},{"svc":"pricing","name":"price.lookup","kind":"INTERNAL","id":"95bc37c461a67d14","parent":"bfb02fa0f5ec7965","s":213439,"d":46161,"st":"UNSET","a":{},"ev":[]},{"svc":"pricing","name":"db.query","kind":"INTERNAL","id":"2971fd6d9967ff03","parent":"95bc37c461a67d14","s":214703,"d":40393,"st":"UNSET","a":{"db.system":"postgresql"},"ev":[]},{"svc":"frontend","name":"stock.reserve","kind":"INTERNAL","id":"0cb44abb001346fc","parent":"018a119f7664385b","s":388735,"d":27809,"st":"UNSET","a":{"warehouse":"north"},"ev":[]},{"svc":"frontend","name":"orders publish","kind":"PRODUCER","id":"6b1ab9e0ba6ec724","parent":"018a119f7664385b","s":416862,"d":33729,"st":"UNSET","a":{"messaging.destination.name":"orders","messaging.operation.type":"send","messaging.system":"kafka"},"ev":[]},{"svc":"shipping","name":"orders process","kind":"CONSUMER","id":"10e4d755cefe3a23","parent":"6b1ab9e0ba6ec724","s":1038423,"d":23630,"st":"UNSET","a":{"messaging.destination.name":"orders","messaging.kafka.message.key":"4812","messaging.operation.type":"process","messaging.system":"kafka"},"ev":[]}]},{"trace":"6c7cf2625273f334d373749e1bd019b3","url":"/checkout/7","spans":[{"svc":"frontend","name":"GET /checkout/{id}","kind":"SERVER","id":"cd2c51555cef7a39","parent":null,"s":0,"d":238160,"st":"UNSET","a":{"error.type":"none","http.request.method":"GET","http.request.method_original":"GET","http.response.status_code":"200","http.route":"/checkout/{id}","outcome":"SUCCESS","url.path":"/checkout/7","url.scheme":"http"},"ev":[]},{"svc":"frontend","name":"http get","kind":"CLIENT","id":"9548466f2957f01c","parent":"cd2c51555cef7a39","s":5439,"d":202739,"st":"UNSET","a":{"client.name":"localhost","exception":"none","http.url":"http://localhost:38987/price/7","method":"GET","outcome":"SUCCESS","status":"200","uri":"/price/{id}"},"ev":[]},{"svc":"pricing","name":"GET /price/{id}","kind":"SERVER","id":"6e5b0a572e36220f","parent":"9548466f2957f01c","s":23844,"d":196788,"st":"UNSET","a":{"error.type":"none","http.request.method":"GET","http.request.method_original":"GET","http.response.status_code":"200","http.route":"/price/{id}","outcome":"SUCCESS","url.path":"/price/7","url.scheme":"http"},"ev":[]},{"svc":"pricing","name":"price.lookup","kind":"INTERNAL","id":"e57d1b6e1153a8a2","parent":"6e5b0a572e36220f","s":26284,"d":191861,"st":"UNSET","a":{},"ev":[]},{"svc":"pricing","name":"db.query","kind":"INTERNAL","id":"200b9a1df4f8efc9","parent":"e57d1b6e1153a8a2","s":26531,"d":191189,"st":"UNSET","a":{"db.system":"postgresql"},"ev":[]},{"svc":"frontend","name":"stock.reserve","kind":"INTERNAL","id":"2886d6374b0aaf01","parent":"cd2c51555cef7a39","s":208407,"d":25882,"st":"UNSET","a":{"warehouse":"north"},"ev":[]},{"svc":"frontend","name":"orders publish","kind":"PRODUCER","id":"5570416564b09667","parent":"cd2c51555cef7a39","s":234579,"d":338,"st":"UNSET","a":{"messaging.destination.name":"orders","messaging.operation.type":"send","messaging.system":"kafka"},"ev":[]},{"svc":"shipping","name":"orders process","kind":"CONSUMER","id":"06cc57ed37c3a202","parent":"5570416564b09667","s":599304,"d":14562,"st":"UNSET","a":{"messaging.destination.name":"orders","messaging.kafka.message.key":"7","messaging.operation.type":"process","messaging.system":"kafka"},"ev":[]}]},{"trace":"d73e4be6c7f202ed0780003681844492","url":"/checkout/13","spans":[{"svc":"frontend","name":"GET /checkout/{id}","kind":"SERVER","id":"4f67b0707bbcfa59","parent":null,"s":0,"d":308972,"st":"ERROR","a":{"error.type":"java.lang.IllegalStateException","http.request.method":"GET","http.request.method_original":"GET","http.response.status_code":"500","http.route":"/checkout/{id}","outcome":"SERVER_ERROR","url.path":"/checkout/13","url.scheme":"http"},"ev":[{"name":"exception","type":"java.lang.IllegalStateException","msg":"pricing unavailable","stack":["java.lang.IllegalStateException: pricing unavailable","ob.Shop$Frontend.checkout(Shop.java:60)","java.base/jdk.internal.reflect.NativeMethodAccessorImpl.invoke0(Native Method)","java.base/jdk.internal.reflect.NativeMethodAccessorImpl.invoke(NativeMethodAccessorImpl.java:77)"]}]},{"svc":"frontend","name":"http get","kind":"CLIENT","id":"6f79533457d525c1","parent":"4f67b0707bbcfa59","s":2769,"d":302537,"st":"ERROR","a":{"client.name":"localhost","exception":"InternalServerError","http.url":"http://localhost:38987/price/13","method":"GET","outcome":"SERVER_ERROR","status":"500","uri":"/price/{id}"},"ev":[{"name":"exception","type":"org.springframework.web.client.HttpServerErrorException.InternalServerError","msg":"500 Internal Server Error: \"{\"timestamp\":\"2026-12-20T12:43:40.305Z\",\"status\":500,\"error\":\"Internal Server Error\",\"path\":\"/price/13\"}\"","stack":["org.springframework.web.client.HttpServerErrorException$InternalServerError: 500 Internal Server Error: \"{\"timestamp\":\"2026-12-20T12:43:40.305Z\",\"status\":500,\"error\":\"Internal Server Error\",\"path\":\"/price/13\"}\"","org.springframework.web.client.HttpServerErrorException.create(HttpServerErrorException.java:92)","org.springframework.web.client.StatusHandler.createException(StatusHandler.java:127)","org.springframework.web.client.StatusHandler.lambda$createDefaultStatusHandler$1(StatusHandler.java:99)"]}]},{"svc":"pricing","name":"GET /price/{id}","kind":"SERVER","id":"a6514dccd430e11d","parent":"6f79533457d525c1","s":7044,"d":40220,"st":"ERROR","a":{"error.type":"java.lang.IllegalStateException","http.request.method":"GET","http.request.method_original":"GET","http.response.status_code":"500","http.route":"/price/{id}","outcome":"SERVER_ERROR","url.path":"/price/13","url.scheme":"http"},"ev":[{"name":"exception","type":"java.lang.IllegalStateException","msg":"no price for order 13","stack":["java.lang.IllegalStateException: no price for order 13","ob.Shop$Pricing.lambda$price$1(Shop.java:85)","io.micrometer.observation.Observation.observe(Observation.java:635)","ob.Shop$Pricing.price(Shop.java:83)"]}]},{"svc":"pricing","name":"price.lookup","kind":"INTERNAL","id":"b1bef5106175d5c1","parent":"a6514dccd430e11d","s":9358,"d":24797,"st":"ERROR","a":{},"ev":[{"name":"exception","type":"java.lang.IllegalStateException","msg":"no price for order 13","stack":["java.lang.IllegalStateException: no price for order 13","ob.Shop$Pricing.lambda$price$1(Shop.java:85)","io.micrometer.observation.Observation.observe(Observation.java:635)","ob.Shop$Pricing.price(Shop.java:83)"]}]},{"svc":"pricing","name":"db.query","kind":"INTERNAL","id":"ca6b0cf6a83cc902","parent":"b1bef5106175d5c1","s":9529,"d":14576,"st":"UNSET","a":{"db.system":"postgresql"},"ev":[]}]}]};

  /* ---------- Trace structure (pure) ---------- */
  function index(spans) {
    var by = {}, kids = {}, roots = [];
    spans.forEach(function (s) { by[s.id] = s; kids[s.id] = []; });
    spans.forEach(function (s) { if (s.parent && by[s.parent]) kids[s.parent].push(s); else roots.push(s); });
    Object.keys(kids).forEach(function (k) { kids[k].sort(function (a, b) { return a.s - b.s; }); });
    roots.sort(function (a, b) { return a.s - b.s; });
    return { by: by, kids: kids, roots: roots };
  }
  /* Depth-first order with depth, as a waterfall shows it. */
  function rows(spans) {
    var ix = index(spans), out = [];
    function visit(s, d) { out.push({ span: s, depth: d }); ix.kids[s.id].forEach(function (c) { visit(c, d + 1); }); }
    ix.roots.forEach(function (r) { visit(r, 0); });
    return out;
  }
  /* Length of the union of intervals [a, b), clipped to [lo, hi). */
  function unionLen(iv, lo, hi) {
    var xs = iv.map(function (p) { return [Math.max(lo, p[0]), Math.min(hi, p[1])]; }).filter(function (p) { return p[1] > p[0]; }).sort(function (a, b) { return a[0] - b[0]; });
    var tot = 0, cs = null, ce = null;
    xs.forEach(function (p) { if (cs === null || p[0] > ce) { if (cs !== null) tot += ce - cs; cs = p[0]; ce = p[1]; } else ce = Math.max(ce, p[1]); });
    if (cs !== null) tot += ce - cs;
    return tot;
  }
  /* Self time: the part of a span not covered by any of its children. */
  function selfTimes(spans) {
    var ix = index(spans), out = {};
    spans.forEach(function (s) { out[s.id] = s.d - unionLen(ix.kids[s.id].map(function (c) { return [c.s, c.s + c.d]; }), s.s, s.s + s.d); });
    return out;
  }
  /* Critical path of a span: walking back from its end, the child that finished last is what the
     span was waiting for; recurse into it, continue from that child's start. Time not covered by a
     child is the span's own. Returns segments {id, from, to}. Children that start after the point
     reached (asynchronous work, such as a consumer that runs after the producer span has ended)
     are not on the path. */
  function criticalPath(spans, rootId) {
    var ix = index(spans), segs = [];
    /* lo: the parent's start. A child that appears to start before its parent (clock skew between
       services) is clipped to the parent's interval. */
    function walk(sp, endT, lo) {
      var start = Math.max(sp.s, lo), t = Math.min(sp.s + sp.d, endT), left = ix.kids[sp.id].slice();
      while (t > start) {
        var cand = null, best = -1;
        left.forEach(function (c) { if (c.s < t) { var ce = Math.min(c.s + c.d, t); if (ce > best) { best = ce; cand = c; } } });
        if (!cand || best <= start) break;
        if (best < t) segs.push({ id: sp.id, from: best, to: t });
        walk(cand, best, start);
        t = Math.max(start, cand.s);
        left.splice(left.indexOf(cand), 1);
      }
      if (t > start) segs.push({ id: sp.id, from: start, to: t });
    }
    var root = rootId ? ix.by[rootId] : ix.roots[0];
    walk(root, Infinity, -Infinity);
    return segs;
  }
  function cpBySpan(segs) { var o = {}; segs.forEach(function (g) { o[g.id] = (o[g.id] || 0) + (g.to - g.from); }); return o; }
  function traceparent(traceId, spanId, flags) { return "00-" + traceId + "-" + spanId + "-" + (flags || "03"); }

  /* ---------- Sampling (pure) ---------- */
  var LONG_MAX = 9223372036854775807n, TWO64 = 18446744073709551616n, TWO63 = 9223372036854775808n;
  /* The Java SDK's TraceIdRatioBased: sample when |low 64 bits as a signed long| < ratio × Long.MAX_VALUE. */
  function ratioBound(p) { return p >= 1 ? LONG_MAX : BigInt(Math.floor(p * 9223372036854775807)); }
  function ratioSampled(traceId, p) {
    var low = BigInt("0x" + traceId.slice(16));
    var signed = low >= TWO63 ? low - TWO64 : low;
    var abs = signed < 0n ? -signed : signed;
    if (signed === -TWO63) abs = signed;        // Math.abs(Long.MIN_VALUE) stays negative in Java
    return abs < ratioBound(p);
  }
  function mulberry(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function hex(r, n) { var s = ""; for (var i = 0; i < n; i++) s += "0123456789abcdef"[Math.floor(r() * 16)]; return s; }
  function gauss(r) { return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()); }
  /* Simulated traffic shaped like the recorded checkouts: about 40 ms typically, a slow database path
     on some requests, and errors that end the trace early (no Kafka spans). */
  function traffic(n, errRate, slowRate, seed) {
    var r = mulberry(seed), out = [];
    for (var i = 0; i < n; i++) {
      var err = r() < errRate, slow = !err && r() < slowRate;
      var lat = 42 * Math.exp(0.22 * gauss(r));
      if (slow) lat += 140 + 260 * r();
      if (err) lat = 25 + 90 * r();
      out.push({ id: hex(r, 32), lat: lat, err: err, slow: slow, spans: err ? { frontend: 2, pricing: 3, shipping: 0 } : { frontend: 4, pricing: 3, shipping: 1 }, u: [r(), r(), r(), r()] });
    }
    return out;
  }
  var SVCS = ["frontend", "pricing", "shipping"];
  /* Decide each trace under a strategy. Returns per-trace {kept spans per service, complete, any}. */
  function sample(traces, cfg) {
    return traces.map(function (t) {
      var keep = {};
      if (cfg.mode === "all") SVCS.forEach(function (s) { keep[s] = true; });
      else if (cfg.mode === "head") { var d = ratioSampled(t.id, cfg.p); SVCS.forEach(function (s) { keep[s] = d; }); }
      else if (cfg.mode === "coin") SVCS.forEach(function (s, i) { keep[s] = t.u[i] < cfg.p; });
      else { var k = (cfg.keepErr && t.err) || t.lat > cfg.thr || t.u[3] < cfg.base; SVCS.forEach(function (s) { keep[s] = k; }); }
      var present = SVCS.filter(function (s) { return t.spans[s] > 0; });
      var kept = present.filter(function (s) { return keep[s]; });
      var spans = kept.reduce(function (a, s) { return a + t.spans[s]; }, 0);
      return { keep: keep, any: kept.length > 0, complete: kept.length === present.length, spans: spans };
    });
  }
  function summarise(traces, dec) {
    var o = { n: traces.length, kept: 0, complete: 0, partial: 0, spans: 0, allSpans: 0, err: 0, errKept: 0, slow: 0, slowKept: 0, fragSpans: 0 };
    traces.forEach(function (t, i) {
      var d = dec[i], all = t.spans.frontend + t.spans.pricing + t.spans.shipping;
      o.allSpans += all; o.spans += d.spans;
      if (d.any) o.kept++;
      if (d.any && d.complete) o.complete++;
      if (d.any && !d.complete) { o.partial++; o.fragSpans += d.spans; }
      if (t.err) { o.err++; if (d.any && d.complete) o.errKept++; }
      if (t.slow) { o.slow++; if (d.any && d.complete) o.slowKept++; }
    });
    return o;
  }

  if (typeof module !== "undefined" && module.exports) { module.exports = { RUNS: RUNS, index: index, rows: rows, unionLen: unionLen, selfTimes: selfTimes, criticalPath: criticalPath, cpBySpan: cpBySpan, traceparent: traceparent, ratioSampled: ratioSampled, traffic: traffic, sample: sample, summarise: summarise }; return; }

  MK.css([
    ".ob-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px}",
    ".ob-row .lbl{font-size:12.5px;color:var(--muted);min-width:6.5em}",
    ".sb-msg{font-size:13.5px;color:var(--text-2);margin:10px 0}",
    ".wf{border:1px solid var(--border);border-radius:10px;background:var(--bg-2);padding:6px 0;margin-top:8px}",
    ".wf-axis,.wf-row{display:grid;grid-template-columns:minmax(150px,36%) 1fr;align-items:center;gap:8px;padding:0 10px}",
    ".wf-axis{font-family:var(--font-mono);font-size:10.5px;color:var(--muted);height:20px}",
    ".wf-axis .wf-track{height:20px;border-bottom:1px solid var(--border)}",
    ".wf-tick{position:absolute;top:3px;transform:translateX(-50%);white-space:nowrap}",
    ".wf-row{width:100%;border:0;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer;min-height:30px;border-radius:0}",
    ".wf-row:hover{background:rgba(var(--phase-rgb),.06)}",
    ".wf-row.sel{background:rgba(var(--phase-rgb),.13)}",
    ".wf-row:focus-visible{outline:2px solid rgb(var(--phase-rgb));outline-offset:-2px}",
    ".wf-name{font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:flex;align-items:center;gap:6px;min-width:0}",
    ".wf-name em{font-style:normal;font-family:var(--font-mono);font-size:10px;color:var(--muted)}",
    ".wf-name span.nm{overflow:hidden;text-overflow:ellipsis}",
    ".wf-dot{width:9px;height:9px;border-radius:50%;flex:none}",
    ".wf-track{position:relative;height:30px}",
    ".wf-bar{position:absolute;top:9px;height:12px;border-radius:3px;min-width:2px}",
    ".wf-bar.err{box-shadow:0 0 0 2px var(--red)}",
    ".wf-cp{position:absolute;top:22px;height:3px;background:var(--text);border-radius:2px;min-width:1px}",
    ".wf-dur{position:absolute;top:8px;font-family:var(--font-mono);font-size:10.5px;color:var(--text-2);white-space:nowrap}",
    ".wf-dur.in{color:#fff;top:9px;font-size:10px;line-height:12px;text-shadow:0 0 2px rgba(0,0,0,.35)}",
    ".wf-tick.first{transform:none}",
    "#sm-k{margin-top:16px}",
    ".wf-grid{position:absolute;top:0;bottom:0;width:1px;background:var(--border);opacity:.6}",
    ".wf-detail{margin-top:12px;border:1px solid var(--border);border-radius:10px;padding:12px 14px;font-size:13px}",
    ".wf-detail h5{margin:0 0 8px;font-size:14px}",
    ".wf-kv{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:3px 14px;font-size:12.5px}",
    ".wf-kv dt{color:var(--muted)}",
    ".wf-kv dd{margin:0;font-family:var(--font-mono);font-size:12px;overflow-wrap:anywhere}",
    ".wf-ev{margin-top:8px;font-family:var(--font-mono);font-size:11.5px;background:var(--bg-2);border-radius:8px;padding:8px 10px;overflow-wrap:anywhere;white-space:pre-wrap}",
    ".ob-legend{display:flex;flex-wrap:wrap;gap:12px;font-size:12px;color:var(--muted);margin-top:6px}",
    ".ob-legend i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:5px;vertical-align:-1px}",
    ".ob-legend i.ln{width:14px;height:3px;border-radius:2px;vertical-align:3px}",
    ".ob-chart{width:100%;height:auto;display:block;margin-top:10px;border:1px solid var(--border);border-radius:10px;background:var(--bg-2)}",
    ".ob-chart text{font-family:var(--font-mono);font-size:10.5px;fill:var(--muted)}",
    ".ob-table{width:100%;border-collapse:collapse;font-size:13px;margin-top:12px}",
    ".ob-table th,.ob-table td{padding:6px 8px;border-bottom:1px solid var(--border);text-align:left}",
    ".ob-table th{font-size:11.5px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);font-weight:600}",
    ".ob-table td.mono{font-family:var(--font-mono);font-size:12px}",
    ".ok-y{color:var(--green)}.ok-n{color:var(--muted)}",
    "#demo-waterfall .readout b,#demo-sampling .readout b{overflow-wrap:anywhere}",
    "@media (max-width:640px){.wf-axis,.wf-row{grid-template-columns:1fr;gap:0;padding:2px 8px}.wf-axis .wf-lab{display:none}.wf-name{font-size:12px}.wf-track{height:26px}.wf-bar{top:7px}.wf-cp{top:20px}.wf-dur{top:6px}.ob-table{font-size:12px}.ob-table th,.ob-table td{padding:5px 4px}}"
  ]);

  var SVC_COL = { frontend: "rgb(var(--phase-rgb))", pricing: "#3b82f6", shipping: "#10b981" };
  function ms(us) { var m = us / 1000; return (m >= 100 ? m.toFixed(0) : m >= 10 ? m.toFixed(1) : m.toFixed(2)) + " ms"; }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function niceStep(span, n) { var raw = span / n, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p; }

  /* ======================================================================
     Trace Waterfall Explorer
     ====================================================================== */
  function waterfallLab() {
    var root = MK.mount("demo-waterfall",
      `<p class="demo-desc">Three real checkouts through three Spring Boot services, exported by the OpenTelemetry SDK and shown as a waterfall: each row is a span, indented under its parent, with the bar placed at its start time and as long as its duration. Click a row to see the span's full record. The dark line under the bars is the <b>critical path</b>: the chain of work the request was actually waiting for. Switch the run to see how the same requests are named under the OpenTelemetry semantic conventions.</p>
       <div class="ob-row"><span class="lbl">trace</span><span id="wf-t"></span></div>
       <div class="ob-row"><span class="lbl">conventions</span><span id="wf-r"></span></div>
       <div class="ob-row"><span class="lbl">show</span><span id="wf-o"></span></div>
       <div class="ob-legend"><span><i style="background:${SVC_COL.frontend}"></i>frontend</span><span><i style="background:${SVC_COL.pricing}"></i>pricing</span><span><i style="background:${SVC_COL.shipping}"></i>shipping</span><span><i class="ln" style="background:var(--text)"></i>critical path</span><span><i style="background:transparent;box-shadow:0 0 0 2px var(--red)"></i>status ERROR</span></div>
       <div class="wf" id="wf-w"></div>
       <div class="readout"><div><span>request (root span)</span><b id="wf-d" class="hl"></b></div><div><span>whole trace, incl. async</span><b id="wf-a"></b></div><div><span>spans · services</span><b id="wf-n"></b></div><div><span>biggest on critical path</span><b id="wf-c"></b></div></div>
       <div class="wf-detail" id="wf-x" aria-live="polite"></div>
       <p class="sb-msg" id="wf-msg" aria-live="polite"></p>`);
    if (!root) return;
    var run = "micrometer", ti = 1, showCp = true, sel = null;
    var LABELS = ["order 4812 (first request)", "order 7 (slow database)", "order 13 (error)"];
    MK.chips(root.querySelector("#wf-t"), LABELS.map(function (l, i) { return { label: l, value: i }; }), ti, function (v) { ti = v; sel = null; draw(); });
    MK.chips(root.querySelector("#wf-r"), [{ label: "Micrometer (Boot default)", value: "micrometer" }, { label: "OpenTelemetry", value: "otel" }], run, function (v) { run = v; sel = null; draw(); });
    MK.chips(root.querySelector("#wf-o"), [{ label: "critical path", value: true }, { label: "bars only", value: false }], showCp, function (v) { showCp = v; draw(); });
    function draw() {
      var tr = RUNS[run][ti], spans = tr.spans, rs = rows(spans), self = selfTimes(spans);
      var rootSpan = rs[0].span, end = Math.max.apply(null, spans.map(function (s) { return s.s + s.d; }));
      var segs = criticalPath(spans, rootSpan.id), cp = cpBySpan(segs);
      if (!sel || !spans.some(function (s) { return s.id === sel; })) sel = rootSpan.id;
      var span = end * 1.04, step = niceStep(span / 1000, 5) * 1000;
      function X(t) { return (t / span * 100).toFixed(3) + "%"; }
      var grid = "", ticks = "";
      for (var t = 0; t <= span; t += step) { grid += '<span class="wf-grid" style="left:' + X(t) + '"></span>'; if (t / span < 0.93) ticks += '<span class="wf-tick' + (t === 0 ? " first" : "") + '" style="left:' + X(t) + '">' + Math.round(t / 1000) + " ms</span>"; }
      var h = '<div class="wf-axis"><span class="wf-lab">span</span><span class="wf-track">' + ticks + "</span></div>";
      rs.forEach(function (r) {
        var s = r.span, col = SVC_COL[s.svc], right = (s.s + s.d) / span > 0.8;
        var bar = '<span class="wf-bar' + (s.st === "ERROR" ? " err" : "") + '" style="left:' + X(s.s) + ";width:" + X(s.d) + ";background:" + col + '"></span>';
        var cps = showCp ? segs.filter(function (g) { return g.id === s.id; }).map(function (g) { return '<span class="wf-cp" style="left:' + X(g.from) + ";width:" + X(g.to - g.from) + '"></span>'; }).join("") : "";
        var inside = s.d / span > 0.22, dur = inside ? '<span class="wf-dur in" style="left:calc(' + X(s.s) + ' + 6px)">' + ms(s.d) + "</span>"
          : '<span class="wf-dur" style="' + (right ? "right:" + (100 - s.s / span * 100).toFixed(2) + "%;margin-right:6px" : "left:calc(" + X(s.s + s.d) + " + 6px)") + '">' + ms(s.d) + "</span>";
        h += '<button type="button" class="wf-row' + (s.id === sel ? " sel" : "") + '" data-id="' + s.id + '" aria-pressed="' + (s.id === sel) + '"><span class="wf-name" style="padding-left:' + (r.depth * 13) + 'px"><i class="wf-dot" style="background:' + col + '"></i><span class="nm">' + esc(s.name) + "</span><em>" + s.kind.toLowerCase() + '</em></span><span class="wf-track">' + grid + bar + cps + dur + "</span></button>";
      });
      var w = root.querySelector("#wf-w"); w.innerHTML = h;
      w.querySelectorAll(".wf-row").forEach(function (b) { b.addEventListener("click", function () { sel = b.getAttribute("data-id"); draw(); }); });
      var svcs = {}; spans.forEach(function (s) { svcs[s.svc] = 1; });
      root.querySelector("#wf-d").textContent = ms(rootSpan.d);
      root.querySelector("#wf-a").textContent = ms(end);
      root.querySelector("#wf-n").textContent = spans.length + " · " + Object.keys(svcs).length;
      var top = Object.keys(cp).sort(function (a, b) { return cp[b] - cp[a]; })[0], topS = spans.filter(function (s) { return s.id === top; })[0];
      root.querySelector("#wf-c").textContent = topS.name + " (" + topS.svc + "), " + ms(cp[top]) + " = " + Math.round(cp[top] / rootSpan.d * 100) + "%";
      detail(spans.filter(function (s) { return s.id === sel; })[0], tr, self, cp);
      var msg;
      if (ti === 1) msg = "Order 7 took " + ms(rootSpan.d) + ", and " + Math.round(cp[top] / rootSpan.d * 100) + "% of it is the db.query span in pricing: the critical path runs frontend → client call → pricing → price.lookup → db.query. Making stock.reserve faster would not change the response time at all.";
      else if (ti === 2) msg = "The error starts in pricing (price.lookup throws), becomes a 500 on pricing's server span, an ERROR on the frontend's client span and finally the frontend's own 500. db.query is UNSET: it finished normally before the exception. There are no Kafka spans, because the order was never published.";
      else msg = "The first request after start-up is slower everywhere (class loading, connection set-up, JIT). Note that the trace lasts " + ms(end) + " but the request only " + ms(rootSpan.d) + ": shipping consumed the Kafka message later, in its own time, and its span is not on the request's critical path.";
      if (run === "otel") msg += " Under the OpenTelemetry conventions the server spans are named \"GET /checkout/{id}\" and carry http.route, http.response.status_code and url.path; the RestClient span keeps Micrometer's naming.";
      root.querySelector("#wf-msg").textContent = msg;
    }
    function detail(s, tr, self, cp) {
      var kv = [["service", s.svc], ["name", s.name], ["kind", s.kind], ["trace id", tr.trace], ["span id", s.id], ["parent span id", s.parent || "(none: root span)"], ["duration", ms(s.d)], ["self time", ms(self[s.id])], ["on critical path", cp[s.id] ? ms(cp[s.id]) : "no"], ["status", s.st]];
      if (s.kind === "CLIENT" || s.kind === "PRODUCER") kv.push(["traceparent sent", traceparent(tr.trace, s.id, "03")]);
      var h = "<h5>" + esc(s.name) + "</h5><dl class=\"wf-kv\">" + kv.map(function (p) { return "<dt>" + p[0] + "</dt><dd>" + esc(p[1]) + "</dd>"; }).join("") + "</dl>";
      var ak = Object.keys(s.a);
      h += '<h5 style="margin-top:12px">attributes</h5>' + (ak.length ? '<dl class="wf-kv">' + ak.map(function (k) { return "<dt>" + esc(k) + "</dt><dd>" + esc(s.a[k]) + "</dd>"; }).join("") + "</dl>" : '<p class="muted" style="margin:0;font-size:12.5px">none</p>');
      s.ev.forEach(function (e) { h += '<div class="wf-ev">event "' + esc(e.name) + '"\nexception.type = ' + esc(e.type) + (e.msg ? "\nexception.message = " + esc(e.msg.length > 140 ? e.msg.slice(0, 140) + "…" : e.msg) : "") + "\nexception.stacktrace = " + esc(e.stack.slice(0, 2).join("\n    at ")) + "\n    …</div>"; });
      root.querySelector("#wf-x").innerHTML = h;
    }
    draw();
  }

  /* ======================================================================
     Sampling Lab
     ====================================================================== */
  function samplingLab() {
    var root = MK.mount("demo-sampling",
      `<p class="demo-desc">4,000 simulated checkouts, shaped like the recorded ones (about 40 ms each, a slow database path on some, and errors that end early). Each trace has spans in up to three services. Choose a sampling strategy and see which traces are stored (filled dots), which are dropped (hollow), and which are stored only in part (amber). Head sampling uses the Java SDK's real rule on random trace ids.</p>
       <div class="ob-row"><span class="lbl">strategy</span><span id="sm-m"></span></div>
       <div class="demo-split"><div>${MK.slider("sm-p", "head ratio (%)", 1, 100, 1, 10)}</div><div>${MK.slider("sm-e", "error rate (%)", 0, 5, 0.1, 0.5)}</div></div>
       <div class="demo-split" id="sm-tail"><div>${MK.slider("sm-t", "tail: keep traces slower than (ms)", 50, 500, 10, 150)}</div><div>${MK.slider("sm-b", "tail: keep this % of the rest", 0, 50, 1, 5)}</div></div>
       <div class="ob-row" id="sm-k"><span class="lbl">tail: errors</span><span id="sm-kc"></span></div>
       <svg class="ob-chart" id="sm-c" viewBox="0 0 720 230" role="img" aria-label="Traces by latency, stored or dropped"></svg>
       <div class="ob-legend"><span><i style="background:rgb(var(--phase-rgb))"></i>stored</span><span><i style="background:transparent;box-shadow:inset 0 0 0 1.5px var(--muted)"></i>dropped</span><span><i style="background:#f59e0b"></i>stored in part (broken trace)</span><span><i style="background:var(--red)"></i>error, stored</span></div>
       <div class="readout"><div><span>traces stored</span><b id="sm-s" class="hl"></b></div><div><span>errors kept (complete)</span><b id="sm-x"></b></div><div><span>slow traces kept (complete)</span><b id="sm-w"></b></div><div><span>broken traces</span><b id="sm-f"></b></div><div><span>span volume vs 100%</span><b id="sm-v"></b></div></div>
       <div class="table-wrap"><table class="ob-table" id="sm-tab"></table></div>
       <p class="sb-msg" id="sm-msg" aria-live="polite"></p>`);
    if (!root) return;
    var mode = "head", p = 0.1, err = 0.005, thr = 150, base = 0.05, keepErr = true, T = null, lastErr = null;
    MK.chips(root.querySelector("#sm-m"), [{ label: "keep everything", value: "all" }, { label: "head, parent-based ratio", value: "head" }, { label: "each service flips its own coin", value: "coin" }, { label: "tail, in the Collector", value: "tail" }], mode, function (v) { mode = v; draw(); });
    MK.chips(root.querySelector("#sm-kc"), [{ label: "keep all errors", value: true }, { label: "no error policy", value: false }], keepErr, function (v) { keepErr = v; draw(); });
    MK.bind(root, "sm-p", null, function (v) { p = v / 100; draw(); });
    MK.bind(root, "sm-e", null, function (v) { err = v / 100; draw(); });
    MK.bind(root, "sm-t", null, function (v) { thr = v; draw(); });
    MK.bind(root, "sm-b", null, function (v) { base = v / 100; draw(); });
    function pct(a, b) { return b ? (a / b * 100).toFixed(a / b < 0.1 ? 1 : 0) + "%" : "—"; }
    function draw() {
      if (!T || lastErr !== err) { T = traffic(4000, err, 0.04, 42); lastErr = err; }
      var cfg = { mode: mode, p: p, thr: thr, base: base, keepErr: keepErr }, dec = sample(T, cfg), sm = summarise(T, dec);
      root.querySelector("#sm-tail").style.display = mode === "tail" ? "" : "none";
      root.querySelector("#sm-k").style.display = mode === "tail" ? "" : "none";
      root.querySelector("#sm-p").closest(".mk-slider, div").style.opacity = mode === "head" || mode === "coin" ? 1 : 0.4;
      // chart: latency on a log axis; errors on the lower lane
      var narrow = root.clientWidth < 560, W = narrow ? 420 : 720, H = narrow ? 260 : 230, L = narrow ? 44 : 64, R = 12, top = 14, laneH = narrow ? 84 : 70, gap = 34, lo = Math.log10(15), hi = Math.log10(600);
      root.querySelector("#sm-c").setAttribute("viewBox", "0 0 " + W + " " + H);
      function X(v) { return L + (Math.log10(Math.min(600, Math.max(15, v))) - lo) / (hi - lo) * (W - L - R); }
      var s = "", r = mulberry(5);
      (narrow ? [20, 50, 100, 200, 500].filter(function (v) { return v !== 20; }) : [20, 50, 100, 200, 500]).forEach(function (v) { s += '<line x1="' + X(v) + '" x2="' + X(v) + '" y1="' + top + '" y2="' + (top + 2 * laneH + gap) + '" stroke="var(--border)"/><text x="' + X(v) + '" y="' + (H - 6) + '" text-anchor="middle">' + v + " ms</text>"; });
      s += '<text x="' + (L - 8) + '" y="' + (top + laneH / 2 + 4) + '" text-anchor="end">OK</text><text x="' + (L - 8) + '" y="' + (top + laneH + gap + laneH / 2 + 4) + '" text-anchor="end">error</text>';
      if (mode === "tail") s += '<line x1="' + X(thr) + '" x2="' + X(thr) + '" y1="' + top + '" y2="' + (top + 2 * laneH + gap) + '" stroke="rgb(var(--phase-rgb))" stroke-dasharray="4 3"/>';
      var shown = 0;
      T.forEach(function (t, i) {
        if (!t.err && i % 4) { r(); return; }          // a quarter of the OK traces, every error
        var y = t.err ? top + laneH + gap + 6 + r() * (laneH - 12) : top + 6 + r() * (laneH - 12), d = dec[i], x = X(t.lat);
        if (!d.any) s += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="2.4" fill="none" stroke="var(--muted)" stroke-opacity=".45" stroke-width="1"/>';
        else s += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (t.err ? 3.2 : 2.6) + '" fill="' + (!d.complete ? "#f59e0b" : t.err ? "var(--red)" : "rgb(var(--phase-rgb))") + '"/>';
        shown++;
      });
      root.querySelector("#sm-c").innerHTML = s;
      root.querySelector("#sm-s").textContent = sm.kept.toLocaleString("en-US") + " of 4,000 (" + pct(sm.kept, sm.n) + ")";
      root.querySelector("#sm-x").textContent = sm.err ? sm.errKept + " of " + sm.err : "no errors";
      root.querySelector("#sm-w").textContent = sm.slowKept + " of " + sm.slow;
      root.querySelector("#sm-f").textContent = sm.partial ? sm.partial + " (" + sm.fragSpans + " spans wasted)" : "0";
      root.querySelector("#sm-v").textContent = pct(sm.spans, sm.allSpans);
      // the first six traces, decided per service
      var hdr = "<tr><th>trace id</th><th>frontend</th><th>pricing</th><th>shipping</th><th>sent on</th></tr>", rowsH = "";
      for (var i = 0; i < 6; i++) {
        var t = T[i], d = dec[i], flag = mode === "coin" ? "—" : d.keep.frontend ? "-03" : "-02";
        rowsH += '<tr><td class="mono">' + t.id.slice(0, 8) + "…" + t.id.slice(24) + "</td>" + SVCS.map(function (sv) { return t.spans[sv] ? '<td class="' + (d.keep[sv] ? "ok-y" : "ok-n") + '">' + (d.keep[sv] ? "stored" : "dropped") + "</td>" : '<td class="ok-n">no span</td>'; }).join("") + '<td class="mono">' + (mode === "tail" || mode === "all" ? "-03 (all)" : flag) + "</td></tr>";
      }
      root.querySelector("#sm-tab").innerHTML = hdr + rowsH;
      var msg;
      if (mode === "all") msg = "Every trace is stored: complete, and " + (100).toFixed(0) + "% of the volume. Fine for development; at production traffic this is usually the most expensive part of an observability bill.";
      else if (mode === "head") msg = "The frontend decides once, from the trace id, and the decision travels in the traceparent flags (03 sampled, 02 not; the 2 is the random-trace-id flag). Pricing and shipping follow the parent, so every stored trace is complete. But the decision is made before anyone knows how the request will go: only " + sm.errKept + " of " + sm.err + " errors were kept.";
      else if (mode === "coin") msg = "Without a shared decision, each service keeps its own " + Math.round(p * 100) + "%. Only " + pct(sm.complete, sm.kept) + " of the stored traces are complete; the rest are fragments that cost storage and show a request with holes in it. This is what parent-based sampling prevents.";
      else msg = "The Collector waits until a trace is finished, then decides with its outcome in view: " + (keepErr ? "every error" : "no error policy, so errors only survive by chance") + ", every trace slower than " + thr + " ms, and " + Math.round(base * 100) + "% of the rest. " + pct(sm.spans, sm.allSpans) + " of the volume, and the traces you will actually open are all there. The cost: the Collector holds every span until the decision.";
      root.querySelector("#sm-msg").textContent = msg;
    }
    draw();
  }

  OG.onReady(function () { waterfallLab(); samplingLab(); });
})();
