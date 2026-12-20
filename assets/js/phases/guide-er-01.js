/* ==========================================================================
   Equity Research · Chapter 1 · Reading a Business — demos
   Statement Linker: a fictional company (Northbeam Ltd) and 18 business
   events. Each event changes lines of the income statement, the cash flow
   statement (indirect method) and the balance sheet; the lab shows the
   change, checks that the balance sheet balances and that the cash flow
   statement explains the change in cash. Simplifications (stated in the lab):
   tax is paid in cash in the same period at one rate; goodwill impairment is
   not tax-deductible; everything else is.
   Balance-Sheet Shapes and the AI Output Reconciler use figures from the
   companies' 10-K filings (SEC XBRL data), listed in DATA with the filing.
   ========================================================================== */
(function () {
  "use strict";

  var DATA = {"companies": [{"key": "costco", "name": "Costco Wholesale", "sector": "Retail (membership warehouses)", "fy": "FY2026", "fyeText": "fiscal year ended 30 August 2026", "accn": "0000909832-26-000093", "filed": "2026-10-07", "total": 89045.0, "assets": [{"label": "Cash and equivalents", "v": 20207.0, "cat": "cash", "tip": ""}, {"label": "Short-term investments", "v": 1094.0, "cat": "cash", "tip": ""}, {"label": "Receivables", "v": 3959.0, "cat": "wc", "tip": ""}, {"label": "Merchandise inventories", "v": 19324.0, "cat": "wc", "tip": "Goods on the shelves, about 27 days of cost of sales."}, {"label": "Other current assets", "v": 1998.0, "cat": "other", "tip": ""}, {"label": "Property and equipment, net", "v": 35633.0, "cat": "fixed", "tip": "Warehouses, land and fixtures: the largest asset."}, {"label": "Operating lease right-of-use assets", "v": 2697.0, "cat": "fixed", "tip": ""}, {"label": "Other long-term assets (incl. goodwill)", "v": 4133.0, "cat": "other", "tip": ""}], "claims": [{"label": "Accounts payable", "v": 22591.0, "cat": "oper", "tip": "Owed to suppliers: more than the whole inventory. Suppliers finance the stock."}, {"label": "Accrued salaries and benefits", "v": 5641.0, "cat": "oper", "tip": ""}, {"label": "Accrued liabilities", "v": 3037.0, "cat": "oper", "tip": ""}, {"label": "Deferred membership fees", "v": 3006.0, "cat": "defrev", "tip": "Members pay the annual fee up front; it is earned over the membership year."}, {"label": "Debt, current", "v": 2248.0, "cat": "debt", "tip": ""}, {"label": "Other current liabilities", "v": 7429.0, "cat": "oper", "tip": ""}, {"label": "Long-term debt", "v": 3914.0, "cat": "debt", "tip": ""}, {"label": "Long-term operating lease liabilities", "v": 2414.0, "cat": "debt", "tip": ""}, {"label": "Other long-term liabilities", "v": 2962.0, "cat": "oper", "tip": ""}, {"label": "Shareholders' equity", "v": 35803.0, "cat": "equity", "tip": ""}], "metrics": [["revenue", 303154.0], ["operating margin", 0.03854476602650798], ["payables ÷ inventory", 1.1690643759056096], ["return on equity", 0.284021118413964], ["assets ÷ equity", 2.4870820880931768]], "note": ""}, {"key": "adobe", "name": "Adobe", "sector": "Software (subscriptions)", "fy": "FY2025", "fyeText": "fiscal year ended 28 November 2025", "accn": "0000796343-26-000003", "filed": "2026-01-15", "total": 29496.0, "assets": [{"label": "Cash and equivalents", "v": 5431.0, "cat": "cash", "tip": ""}, {"label": "Short-term investments", "v": 1164.0, "cat": "cash", "tip": ""}, {"label": "Trade receivables", "v": 2344.0, "cat": "wc", "tip": ""}, {"label": "Prepaid expenses and other current assets", "v": 1224.0, "cat": "wc", "tip": ""}, {"label": "Property and equipment, net", "v": 1873.0, "cat": "fixed", "tip": ""}, {"label": "Operating lease right-of-use assets", "v": 312.0, "cat": "fixed", "tip": ""}, {"label": "Goodwill", "v": 12857.0, "cat": "intang", "tip": "What Adobe paid for acquisitions above the fair value of their identifiable assets. It exceeds total equity."}, {"label": "Other intangibles, net", "v": 495.0, "cat": "intang", "tip": ""}, {"label": "Deferred income taxes", "v": 2186.0, "cat": "other", "tip": ""}, {"label": "Other assets", "v": 1610.0, "cat": "other", "tip": ""}], "claims": [{"label": "Trade payables", "v": 417.0, "cat": "oper", "tip": ""}, {"label": "Accrued expenses", "v": 2648.0, "cat": "oper", "tip": ""}, {"label": "Deferred revenue, current", "v": 6905.0, "cat": "defrev", "tip": "Subscriptions billed but not yet delivered: cash collected ahead of revenue."}, {"label": "Income taxes payable", "v": 153.0, "cat": "oper", "tip": ""}, {"label": "Operating lease liabilities, current", "v": 77.0, "cat": "debt", "tip": ""}, {"label": "Long-term debt", "v": 6210.0, "cat": "debt", "tip": ""}, {"label": "Deferred revenue, long-term", "v": 125.0, "cat": "defrev", "tip": ""}, {"label": "Income taxes payable, long-term", "v": 469.0, "cat": "oper", "tip": ""}, {"label": "Operating lease liabilities, long-term", "v": 361.0, "cat": "debt", "tip": ""}, {"label": "Other liabilities", "v": 508.0, "cat": "oper", "tip": ""}, {"label": "Stockholders' equity", "v": 11623.0, "cat": "equity", "tip": "Small because buybacks have returned more than the accumulated profit kept in the business: treasury stock exceeds retained earnings."}], "metrics": [["revenue", 23769.0], ["gross margin", 0.8926753334174765], ["goodwill ÷ equity", 1.1061688032349652], ["return on equity", 0.5542599502487562], ["assets ÷ equity", 2.537726920760561]], "note": ""}, {"key": "jpm", "name": "JPMorgan Chase", "sector": "Banking", "fy": "FY2025", "fyeText": "year ended 31 December 2025", "accn": "0001628280-26-008131", "filed": "2026-02-13", "total": 4424900.0, "assets": [{"label": "Cash and deposits with banks", "v": 343338.0, "cat": "cash", "tip": ""}, {"label": "Repos and securities borrowed", "v": 622617.0, "cat": "fin", "tip": ""}, {"label": "Investment securities (AFS and HTM)", "v": 777332.0, "cat": "fin", "tip": ""}, {"label": "Loans, net of allowance", "v": 1467664.0, "cat": "fin", "tip": "Loans to households and companies, net of the allowance for expected credit losses."}, {"label": "Goodwill", "v": 52731.0, "cat": "intang", "tip": ""}, {"label": "Trading assets and all other assets*", "v": 1161218.0, "cat": "fin", "tip": "Total assets less the identified lines. JPMorgan's trading assets use a company-specific XBRL tag not in the SEC company-facts data."}], "claims": [{"label": "Deposits", "v": 2559320.0, "cat": "client", "tip": "Customers' deposits: the bank's main source of funding, a liability."}, {"label": "Repos and short-term borrowings", "v": 507172.0, "cat": "debt", "tip": ""}, {"label": "Trading liabilities", "v": 216019.0, "cat": "debt", "tip": ""}, {"label": "Accounts payable and other liabilities", "v": 316794.0, "cat": "oper", "tip": ""}, {"label": "Long-term debt and VIE beneficial interests", "v": 463157.0, "cat": "debt", "tip": ""}, {"label": "Stockholders' equity", "v": 362438.0, "cat": "equity", "tip": "About 8% of assets: a bank runs on roughly 12 times leverage."}], "metrics": [["revenue, net of interest expense", 182447.0], ["net interest income share", 0.523127264356224], ["loans ÷ deposits", 0.5734585749339668], ["return on equity", 0.16133575416150545], ["assets ÷ equity", 12.208708799849905]], "note": "JPMorgan tags trading assets and several other asset lines with its own XBRL elements, which the SEC company-facts data does not include; this block is total assets less the identified lines."}, {"key": "cme", "name": "CME Group", "sector": "Market infrastructure (exchange and clearing house)", "fy": "FY2025", "fyeText": "year ended 31 December 2025", "accn": "0001156375-26-000009", "filed": "2026-02-26", "total": 198424.2, "assets": [{"label": "Cash and equivalents", "v": 4416.9, "cat": "cash", "tip": ""}, {"label": "Performance bonds and guaranty fund contributions (cash)", "v": 159656.1, "cat": "client", "tip": "Margin that clearing firms deposit in cash with the clearing house. CME holds it but owes it back."}, {"label": "Receivables, marketable securities and other current", "v": 1286.3, "cat": "wc", "tip": ""}, {"label": "Goodwill", "v": 10514.7, "cat": "intang", "tip": ""}, {"label": "Other intangibles (indefinite-lived: trading products)", "v": 17175.3, "cat": "intang", "tip": "Trading products from acquisitions, such as the CBOT and NYMEX contract franchises."}, {"label": "Other intangibles (finite-lived)", "v": 2610.7, "cat": "intang", "tip": ""}, {"label": "Property, other assets", "v": 2764.2, "cat": "fixed", "tip": ""}], "claims": [{"label": "Performance bonds and guaranty fund contributions (owed to clearing firms)*", "v": 159656.1, "cat": "client", "tip": "The matching liability: exactly equal to the cash held. Derived as current liabilities less payables and other current liabilities."}, {"label": "Accounts payable and other current", "v": 640.6, "cat": "oper", "tip": ""}, {"label": "Long-term debt", "v": 3422.3, "cat": "debt", "tip": ""}, {"label": "Deferred income tax liabilities", "v": 5242.2, "cat": "oper", "tip": ""}, {"label": "Other liabilities", "v": 734.8, "cat": "oper", "tip": ""}, {"label": "Shareholders' equity", "v": 28728.2, "cat": "equity", "tip": ""}], "metrics": [["revenue", 6520.6], ["operating margin", 0.6486366285311167], ["clearing margin ÷ assets", 0.8046201017819399], ["return on equity", 0.14750312867313467], ["assets ÷ equity", 6.906948573178967]], "note": "The liability for clearing firms' performance bonds and guaranty fund contributions is tagged with a CME-specific element; this figure is current liabilities less payables and other current liabilities, and equals the asset to the dollar."}], "recon": {"company": "Adobe", "fy": "FY2025 (fiscal year ended 28 November 2025)", "accn": "0000796343-26-000003", "filed": "2026-01-15", "facts": [{"names": ["total revenue", "revenue", "revenues", "net revenue"], "v": 23769.0, "v0": 21505.0, "label": "Total revenue"}, {"names": ["cost of revenue", "cost of revenues", "cost of sales"], "v": 2551.0, "label": "Cost of revenue"}, {"names": ["gross profit"], "v": 21218.0, "v0": 19147.0, "label": "Gross profit"}, {"names": ["research and development", "r&d", "r d"], "v": 4294.0, "label": "Research and development"}, {"names": ["sales and marketing", "selling and marketing"], "v": 6488.0, "label": "Sales and marketing"}, {"names": ["general and administrative", "g&a", "g a"], "v": 1573.0, "label": "General and administrative"}, {"names": ["operating income", "income from operations", "operating profit"], "v": 8706.0, "v0": 6741.0, "label": "Operating income"}, {"names": ["net income", "net profit", "net earnings"], "v": 7130.0, "v0": 5560.0, "label": "Net income"}, {"names": ["stock-based compensation", "stock based compensation", "share-based compensation", "sbc"], "v": 1942.0, "v0": 1833.0, "label": "Stock-based compensation"}, {"names": ["net cash provided by operating activities", "cash from operations", "operating cash flow", "cfo"], "v": 10031.0, "v0": 8056.0, "label": "Cash from operations"}, {"names": ["capital expenditures", "capex", "purchases of property and equipment"], "v": 179.0, "label": "Capital expenditures"}, {"names": ["free cash flow", "fcf"], "v": 9852.0, "label": "Free cash flow (derived: CFO − capex)", "derived": true}, {"names": ["total assets", "assets"], "v": 29496.0, "v0": 30230.0, "label": "Total assets"}, {"names": ["stockholders equity", "stockholders' equity", "shareholders equity", "total equity", "equity"], "v": 11623.0, "v0": 14105.0, "label": "Stockholders' equity"}, {"names": ["deferred revenue", "deferred revenue total", "contract liabilities"], "v": 7030.0, "v0": 6260.0, "label": "Deferred revenue (current + long-term)"}, {"names": ["goodwill"], "v": 12857.0, "label": "Goodwill"}, {"names": ["remaining performance obligations", "rpo"], "v": 22520.0, "label": "Remaining performance obligations"}], "sample": "Total revenue: 23,769\nGross profit: 21,218\nOperating income: 8,706\nNet income: 5,560\nResearch and development: 4,924\nCash from operations: 10,031\nFree cash flow: 10,210\nTotal assets: 29,496,000\nDeferred revenue: 7,030\nStock-based compensation: 1,942\nAdjusted EBITDA: 10,140"}};

  /* ---------- Statement Linker engine (pure) ---------- */
  var OPEN = { cash: 120, ar: 80, inv: 60, ppe: 300, gw: 90, ap: 50, defrev: 40, debt: 200, cap: 150, re: 210 };
  var IS_LINES = [["rev", "Revenue"], ["cogs", "Cost of goods sold"], ["gp", "Gross profit", 1], ["sga", "Selling, general & admin"], ["sbc", "Stock-based compensation"], ["da", "Depreciation"], ["imp", "Goodwill impairment"], ["ebit", "Operating profit (EBIT)", 1], ["int", "Interest expense"], ["ebt", "Profit before tax", 1], ["tax", "Income tax"], ["ni", "Net income", 2]];
  var CF_LINES = [["ni", "Net income"], ["da", "+ Depreciation"], ["sbc", "+ Stock-based compensation"], ["imp", "+ Goodwill impairment"], ["dar", "− Increase in receivables"], ["dinv", "− Increase in inventory"], ["dap", "+ Increase in payables"], ["ddef", "+ Increase in deferred revenue"], ["cfo", "Cash from operations", 1], ["capex", "Capital expenditure"], ["cfi", "Cash from investing", 1], ["borrow", "Debt issued"], ["repay", "Debt repaid"], ["issue", "Shares issued"], ["div", "Dividends paid"], ["cff", "Cash from financing", 1], ["net", "Net change in cash", 2]];
  var BS_LINES = [["cash", "Cash"], ["ar", "Receivables"], ["inv", "Inventory"], ["ppe", "Property, plant & equipment"], ["gw", "Goodwill"], ["ta", "Total assets", 2], ["ap", "Payables"], ["defrev", "Deferred revenue"], ["debt", "Debt"], ["tl", "Total liabilities", 1], ["cap", "Share capital"], ["re", "Retained earnings"], ["te", "Total equity", 1], ["tle", "Liabilities + equity", 2]];

  // Each event: label, group, and f(A) returning { is: {...}, bs: {...}, cf: {...} } before tax.
  // Income-statement amounts are positive for revenue and positive for expenses (subtracted later).
  // bs: changes to balance-sheet accounts other than cash and retained earnings (those follow).
  // cf: investing / financing lines; the operating section is derived.
  // nodeduct: the expense is not tax-deductible.
  var EVENTS = [
    { key: "sell-cash", g: "operations", label: "Sell goods for cash", f: function (A) { return { is: { rev: A, cogs: 0.6 * A }, bs: { inv: -0.6 * A } }; },
      why: function (A) { return "Revenue +" + n(A) + ", and the goods leave inventory at their cost (" + n(0.6 * A) + ", 60% of the price) as cost of goods sold. Profit after tax flows to retained earnings; cash rises by the price less the tax on the profit. In the cash flow statement, the inventory used is added back as a fall in inventory."; } },
    { key: "sell-credit", g: "operations", label: "Sell goods on credit", f: function (A) { return { is: { rev: A, cogs: 0.6 * A }, bs: { ar: A, inv: -0.6 * A } }; },
      why: function (A) { return "The same profit as a cash sale, but no cash arrives yet: receivables rise by " + n(A) + ". The cash flow statement starts from net income and subtracts the increase in receivables, so operating cash flow is negative (only the tax was paid in cash). Profit without cash is the first thing to check in a company's accounts."; } },
    { key: "collect", g: "operations", label: "Collect a receivable", f: function (A) { return { bs: { ar: -A } }; },
      why: function (A) { return "Cash +" + n(A) + ", receivables −" + n(A) + ". No revenue: it was booked when the goods were sold. Operating cash flow rises through the fall in receivables."; } },
    { key: "buy-inv", g: "operations", label: "Buy inventory on credit", f: function (A) { return { bs: { inv: A, ap: A } }; },
      why: function (A) { return "Inventory +" + n(A) + " and payables +" + n(A) + ": both sides of the balance sheet grow, nothing touches profit or cash. In the cash flow statement the two working-capital lines cancel."; } },
    { key: "pay-sup", g: "operations", label: "Pay suppliers", f: function (A) { return { bs: { ap: -A } }; },
      why: function (A) { return "Cash −" + n(A) + ", payables −" + n(A) + ". An operating cash outflow with no expense: the expense is recognised when the inventory is sold."; } },
    { key: "opex", g: "operations", label: "Pay operating expenses (SG&A)", f: function (A) { return { is: { sga: A } }; },
      why: function (A) { return "SG&A +" + n(A) + " lowers profit before tax by " + n(A) + "; tax falls by " + n(A * T) + ", so net income and cash both fall by " + n(A * (1 - T)) + "."; } },
    { key: "dep", g: "non-cash", label: "Depreciation", f: function (A) { return { is: { da: A }, bs: { ppe: -A } }; },
      why: function (A) { return "The classic interview question. Operating profit −" + n(A) + "; tax falls by " + n(A * T) + ", so net income −" + n(A * (1 - T)) + ". In the cash flow statement depreciation is added back (+" + n(A) + "), so operating cash flow rises by the tax saved: +" + n(A * T) + ". On the balance sheet, PP&E −" + n(A) + " and cash +" + n(A * T) + ": assets −" + n(A * (1 - T)) + ", matched by retained earnings −" + n(A * (1 - T)) + "."; } },
    { key: "sbc", g: "non-cash", label: "Grant stock-based compensation", f: function (A) { return { is: { sbc: A }, bs: { cap: A } }; },
      why: function (A) { return "Employees are paid in shares: an expense of " + n(A) + " with no cash out, so it is added back in operating cash flow and share capital rises by " + n(A) + ". Operating cash flow looks better than profit, but shareholders are diluted: a real cost that cash flow hides. (Tax on share-based pay is more complex in practice: the deduction usually comes when the award vests, through deferred tax.)"; } },
    { key: "impair", g: "non-cash", label: "Impair goodwill", f: function (A) { return { is: { imp: A }, bs: { gw: -A }, nodeduct: true }; },
      why: function (A) { return "Goodwill −" + n(A) + " and an impairment charge of " + n(A) + ". Goodwill impairments are usually not tax-deductible, so net income falls by the full " + n(A) + " and cash does not change. Analysts usually look through it when valuing the business, but it says the company overpaid for an acquisition."; } },
    { key: "writedown", g: "non-cash", label: "Write down inventory", f: function (A) { return { is: { cogs: A }, bs: { inv: -A } }; },
      why: function (A) { return "Obsolete stock: inventory −" + n(A) + " through cost of goods sold. Profit falls; the cash was spent when the inventory was bought, so only the tax saving (" + n(A * T) + ") reaches cash this period."; } },
    { key: "prepay", g: "subscriptions", label: "Customer prepays a subscription", f: function (A) { return { bs: { defrev: A } }; },
      why: function (A) { return "Cash +" + n(A) + " now, but no revenue: the company owes a year of service, so deferred revenue (a liability) rises by " + n(A) + ". This is how subscription businesses collect cash ahead of profit."; } },
    { key: "earn", g: "subscriptions", label: "Deliver the prepaid service", f: function (A) { return { is: { rev: A }, bs: { defrev: -A } }; },
      why: function (A) { return "Revenue +" + n(A) + " as the service is delivered, deferred revenue −" + n(A) + ". Profit rises, but the cash came earlier: operating cash flow is only the tax paid (−" + n(A * T) + "), because the fall in deferred revenue is subtracted."; } },
    { key: "capex", g: "investing", label: "Buy equipment (capex)", f: function (A) { return { bs: { ppe: A }, cf: { capex: -A } }; },
      why: function (A) { return "Cash −" + n(A) + ", PP&E +" + n(A) + ". No expense now: the cost reaches the income statement later as depreciation. Free cash flow (operating cash flow minus capex) falls by " + n(A) + "."; } },
    { key: "borrow", g: "financing", label: "Borrow", f: function (A) { return { bs: { debt: A }, cf: { borrow: A } }; },
      why: function (A) { return "Cash +" + n(A) + ", debt +" + n(A) + ". Financing cash flow; no profit effect until interest is paid."; } },
    { key: "interest", g: "financing", label: "Pay interest", f: function (A) { return { is: { int: A } }; },
      why: function (A) { return "Interest expense " + n(A) + " lowers net income by " + n(A * (1 - T)) + " after tax. Under US GAAP interest paid sits in operating cash flow; IFRS lets companies show it in operating or financing, which matters when you compare them."; } },
    { key: "repay", g: "financing", label: "Repay debt", f: function (A) { return { bs: { debt: -A }, cf: { repay: -A } }; },
      why: function (A) { return "Cash −" + n(A) + ", debt −" + n(A) + ". Only the balance sheet and financing cash flow move."; } },
    { key: "issue", g: "financing", label: "Issue shares", f: function (A) { return { bs: { cap: A }, cf: { issue: A } }; },
      why: function (A) { return "Cash +" + n(A) + ", share capital +" + n(A) + ". No profit effect, but each existing share now owns a smaller part of the company."; } },
    { key: "dividend", g: "financing", label: "Pay a dividend", f: function (A) { return { re: -A, cf: { div: -A } }; },
      why: function (A) { return "Cash −" + n(A) + ", retained earnings −" + n(A) + ". A dividend is a distribution of profit, not an expense, so the income statement does not change."; } }
  ];
  var T = 0.25;
  function n(x) { return (Math.round(x * 10) / 10).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  function byKey(k) { return EVENTS.filter(function (e) { return e.key === k; })[0]; }

  function effect(ev, A, t) {
    var r = ev.f(A), is = r.is || {}, bs = r.bs || {}, cfx = r.cf || {};
    var o = { is: {}, cf: {}, bs: {} };
    IS_LINES.forEach(function (l) { o.is[l[0]] = is[l[0]] || 0; });
    o.is.gp = o.is.rev - o.is.cogs;
    o.is.ebit = o.is.gp - o.is.sga - o.is.sbc - o.is.da - o.is.imp;
    o.is.ebt = o.is.ebit - o.is.int;
    o.is.tax = (r.nodeduct ? o.is.ebt + o.is.imp : o.is.ebt) * t;
    o.is.ni = o.is.ebt - o.is.tax;
    BS_LINES.forEach(function (l) { o.bs[l[0]] = bs[l[0]] || 0; });
    o.bs.re = o.is.ni + (r.re || 0);
    var c = o.cf;
    CF_LINES.forEach(function (l) { c[l[0]] = cfx[l[0]] || 0; });
    c.ni = o.is.ni; c.da = o.is.da; c.sbc = o.is.sbc; c.imp = o.is.imp;
    c.dar = -o.bs.ar; c.dinv = -o.bs.inv; c.dap = o.bs.ap; c.ddef = o.bs.defrev;
    c.cfo = c.ni + c.da + c.sbc + c.imp + c.dar + c.dinv + c.dap + c.ddef;
    c.cfi = c.capex;
    c.cff = c.borrow + c.repay + c.issue + c.div;
    c.net = c.cfo + c.cfi + c.cff;
    o.bs.cash = c.net;
    totals(o.bs);
    return o;
  }
  function totals(b) {
    b.ta = b.cash + b.ar + b.inv + b.ppe + b.gw;
    b.tl = b.ap + b.defrev + b.debt;
    b.te = b.cap + b.re;
    b.tle = b.tl + b.te;
    return b;
  }
  function add(a, b) { var o = {}; Object.keys(a).forEach(function (k) { o[k] = a[k] + (b[k] || 0); }); return o; }
  function zero(lines) { var o = {}; lines.forEach(function (l) { o[l[0]] = 0; }); return o; }
  // period = list of {key, A}; returns statements for the period and the closing balance sheet.
  function period(list, t) {
    var is = zero(IS_LINES), cf = zero(CF_LINES), d = zero(BS_LINES);
    list.forEach(function (x) { var e = effect(byKey(x.key), x.A, t); is = add(is, e.is); cf = add(cf, e.cf); d = add(d, e.bs); });
    var open = totals(add(zero(BS_LINES), OPEN)), close = totals(add(open, d));
    return { is: is, cf: cf, open: open, close: close, change: d };
  }
  function checks(p) {
    return {
      balances: Math.abs(p.close.ta - p.close.tle) < 1e-9,
      cashTies: Math.abs(p.cf.net - (p.close.cash - p.open.cash)) < 1e-9,
      reTies: Math.abs(p.close.re - p.open.re - p.is.ni + sumDiv(p)) < 1e-9
    };
  }
  function sumDiv(p) { return -p.cf.div; }

  /* ---------- Balance-sheet shapes (pure) ---------- */
  // Group a company's balance sheet into a few blocks, as % of total assets.
  function shape(co) {
    var ta = co.bs.assets, out = { assets: [], claims: [] };
    co.blocks.assets.forEach(function (b) { out.assets.push({ label: b[0], v: b[1], pct: b[1] / ta * 100, tip: b[2] || "" }); });
    co.blocks.claims.forEach(function (b) { out.claims.push({ label: b[0], v: b[1], pct: b[1] / ta * 100, tip: b[2] || "" }); });
    return out;
  }

  /* ---------- Reconciler (pure) ---------- */
  // Parse "label: number" lines (AI output) and match them to reported facts.
  function parseNum(s) {
    var t = String(s).replace(/[,\s$]/g, "").replace(/\u2212/g, "-"), neg = /^\(.*\)$/.test(t) || /^-/.test(t);
    t = t.replace(/[()\-]/g, "");
    var mult = 1, m = /([0-9.]+)([kmb]|bn|mn)?$/i.exec(t);
    if (!m) return null;
    var u = (m[2] || "").toLowerCase();
    if (u === "k") mult = 1e3; else if (u === "m" || u === "mn") mult = 1e6; else if (u === "b" || u === "bn") mult = 1e9;
    var v = parseFloat(m[1]) * mult;
    return isNaN(v) ? null : (neg ? -v : v);
  }
  function norm(s) { return String(s).toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim(); }
  // Match each "label: value" line to the reported fact whose alias matches best (exact, else the longest alias
  // contained in the label), then classify the difference.
  function reconcile(text, facts, unit) {
    var out = [];
    String(text).split(/\n/).forEach(function (line) {
      var m = /^\s*[-*\u2022]?\s*(.*?[A-Za-z&)].*?)[\s:=|\t]+(\(?[-\u2212]?\$?\s?[\d,]*\.?\d+\s*(?:k|m|mn|b|bn)?\)?)\s*$/i.exec(line);
      if (!m) return;
      m[1] = m[1].replace(/[\s:=|]+$/, "");
      var val = parseNum(m[2]);
      if (val === null) return;
      var key = norm(m[1]), best = null, bestLen = -1;
      facts.forEach(function (f) {
        f.names.forEach(function (nm) {
          var a = norm(nm), len = key === a ? 1000 : (" " + key + " ").indexOf(" " + a + " ") >= 0 ? a.length : -1;
          if (len > bestLen) { bestLen = len; best = f; }
        });
      });
      var given = /[0-9.]\s*(k|m|mn|b|bn)\s*\)?\s*$/i.test(m[2]) ? val / 1e6 : val * (unit || 1);   // "2.5bn" is absolute; convert to $m
      if (!best || bestLen < 0) { out.push({ label: m[1], given: given, status: "unknown" }); return; }
      var rel = function (x, y) { return y ? Math.abs(x - y) / Math.abs(y) : Math.abs(x - y); };
      var r = rel(given, best.v), status;
      if (r < 0.0005) status = "match";
      else if (best.v0 !== undefined && rel(given, best.v0) < 0.0005) status = "prior";
      else if (rel(given, best.v * 1000) < 0.0005 || rel(given, best.v / 1000) < 0.0005 || rel(given, best.v * 1e6) < 0.0005) status = "units";
      else if (rel(-given, best.v) < 0.0005) status = "sign";
      else if (r < 0.01) status = "rounding";
      else status = "mismatch";
      out.push({ label: m[1], given: given, fact: best, diff: given - best.v, rel: r, status: status });
    });
    return out;
  }

  if (typeof module !== "undefined" && module.exports) { module.exports = { DATA: DATA, EVENTS: EVENTS, effect: effect, period: period, checks: checks, byKey: byKey, shape: shape, reconcile: reconcile, parseNum: parseNum, OPEN: OPEN, setT: function (t) { T = t; } }; return; }

  /* ======================================================================
     Shared styles
     ====================================================================== */
  MK.css([
    ".er-row{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center;margin:0 0 8px}",
    ".er-row .lbl{font-size:12px;color:var(--muted);min-width:7.5em;font-family:var(--font-mono);letter-spacing:.04em;text-transform:uppercase}",
    ".er-msg{font-size:13.5px;color:var(--text-2);margin:12px 0 0;line-height:1.6}",
    ".er-btns{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}",
    ".er-btn{font:600 13px/1 var(--font-text,inherit);padding:9px 14px;border-radius:999px;border:1px solid var(--border);background:var(--solid);color:var(--text);cursor:pointer;min-height:36px}",
    ".er-btn.pri{background:rgb(var(--phase-rgb));border-color:rgb(var(--phase-rgb));color:#1a1405}",
    ".er-btn:disabled{opacity:.45;cursor:default}",
    ".er-btn:focus-visible{outline:2px solid rgb(var(--phase-rgb));outline-offset:2px}",
    ".er-journal{font-size:12.5px;color:var(--muted);margin:4px 0 10px;font-family:var(--font-mono);line-height:1.6}",
    ".er-fs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-top:10px}",
    ".er-card{border:1px solid var(--border);border-radius:10px;background:var(--bg-2);padding:8px 10px;min-width:0}",
    ".er-card h5{margin:2px 0 6px;font-size:13px}",
    ".er-t{width:100%;border-collapse:collapse;font-size:12px}",
    ".er-t th{font-weight:600;color:var(--muted);font-size:10.5px;text-align:right;padding:2px 4px;font-family:var(--font-mono);text-transform:uppercase;letter-spacing:.04em}",
    ".er-t th:first-child{text-align:left}",
    ".er-t td{padding:3px 4px;border-top:1px solid var(--border);text-align:right;font-family:var(--font-mono);white-space:nowrap}",
    ".er-t td:first-child{text-align:left;font-family:inherit;white-space:normal}",
    ".er-t tr.sub td{font-weight:600}",
    ".er-t tr.tot td{font-weight:700;border-top:2px solid var(--border)}",
    ".er-t tr.hit td{background:rgba(var(--phase-rgb),.12)}",
    ".er-t td.d{color:rgb(var(--phase-rgb))}",
    ".er-t td.z{color:var(--muted);opacity:.6}",
    ".er-checks{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}",
    ".er-check{font-size:12.5px;padding:5px 10px;border-radius:8px;border:1px solid var(--border)}",
    ".er-check.ok{border-color:rgba(16,185,129,.5);background:rgba(16,185,129,.08)}",
    ".er-check.bad{border-color:var(--red);background:rgba(239,68,68,.08)}",
    ".er-pred{border:1px dashed rgba(var(--phase-rgb),.6);border-radius:10px;padding:10px 12px;margin-top:10px;font-size:13.5px}",
    ".er-pred .er-row{margin:6px 0}",
    ".er-hide{filter:blur(5px);user-select:none;pointer-events:none}",
    "@media (max-width:900px){.er-fs{grid-template-columns:minmax(0,1fr)}}"
  ].join(""));

  function chipRow(holder, items, cur, pick) {
    holder.innerHTML = "";
    items.forEach(function (it) {
      var b = document.createElement("button"); b.type = "button"; b.className = "chip" + (it.value === cur ? " is-on" : ""); b.textContent = it.label;
      b.setAttribute("aria-pressed", it.value === cur ? "true" : "false");
      b.addEventListener("click", function () { pick(it.value); });
      holder.appendChild(b);
    });
  }
  function fmt(v) { if (Math.abs(v) < 0.05) return "–"; var s = n(Math.abs(v)); return v < 0 ? "(" + s + ")" : s; }
  function fmtD(v) { if (Math.abs(v) < 0.05) return ""; return (v > 0 ? "+" : "−") + n(Math.abs(v)); }

  /* ======================================================================
     Statement Linker
     ====================================================================== */
  function linkerLab() {
    var groups = ["operations", "non-cash", "subscriptions", "investing", "financing"];
    var root = MK.mount("demo-linker",
      `<p class="demo-desc">Northbeam Ltd is a made-up company with a simple balance sheet. Pick a business event and an amount: the three statements show what it changes, highlighted, with the checks every model must pass. Add events to build up a period, or switch on "predict first" to test yourself before the answer appears. Amounts are in $ millions. Simplifications: tax is paid in cash in the same period at the rate you set; goodwill impairment is not tax-deductible.</p>
       ${groups.map(function (g) { return '<div class="er-row"><span class="lbl">' + g + '</span><span id="lk-g-' + g + '" class="chips"></span></div>'; }).join("")}
       <div class="demo-split"><div>${MK.slider("lk-a", "amount ($m)", 1, 100, 1, 10)}</div><div>${MK.slider("lk-t", "tax rate (%)", 0, 40, 1, 25)}</div></div>
       <div class="er-btns"><button type="button" class="er-btn pri" id="lk-add">Add to the period</button><button type="button" class="er-btn" id="lk-undo">Undo last</button><button type="button" class="er-btn" id="lk-clr">Clear period</button><button type="button" class="chip" id="lk-pm">predict first</button></div>
       <div class="er-journal" id="lk-j"></div>
       <div class="er-pred" id="lk-pred" hidden></div>
       <div id="lk-out"><div class="er-fs" id="lk-fs"></div><div class="er-checks" id="lk-ck"></div><p class="er-msg" id="lk-msg" aria-live="polite"></p></div>`);
    if (!root) return;
    var sel = "dep", A = 10, t = 0.25, journal = [], predict = false, revealed = false, guess = { cash: null, ni: null };
    function pickEvent(k) { sel = k; revealed = false; guess = { cash: null, ni: null }; draw(); }
    MK.bind(root, "lk-a", null, function (v) { A = v; revealed = false; guess = { cash: null, ni: null }; draw(); });
    MK.bind(root, "lk-t", function (v) { return v + "%"; }, function (v) { t = v / 100; draw(); });
    root.querySelector("#lk-add").addEventListener("click", function () { if (!sel) return; journal.push({ key: sel, A: A }); sel = null; draw(); });
    root.querySelector("#lk-undo").addEventListener("click", function () { journal.pop(); draw(); });
    root.querySelector("#lk-clr").addEventListener("click", function () { journal = []; draw(); });
    MK.toggle(root.querySelector("#lk-pm"), false, function (on) { predict = on; revealed = false; guess = { cash: null, ni: null }; draw(); });

    function table(lines, cols, hit) {
      var h = '<table class="er-t"><thead><tr><th></th>' + cols.map(function (c) { return "<th>" + c.h + "</th>"; }).join("") + "</tr></thead><tbody>";
      lines.forEach(function (l) {
        var k = l[0], cls = l[2] === 2 ? "tot" : l[2] === 1 ? "sub" : "";
        if (hit && Math.abs(hit[k] || 0) > 1e-9) cls += " hit";
        h += '<tr class="' + cls + '"><td>' + l[1] + "</td>" + cols.map(function (c) { var v = c.v[k] || 0; return '<td class="' + (c.d ? "d" : Math.abs(v) < 0.05 ? "z" : "") + '">' + (c.d ? fmtD(v) : fmt(v)) + "</td>"; }).join("") + "</tr>";
      });
      return h + "</tbody></table>";
    }
    function draw() {
      groups.forEach(function (g) {
        chipRow(root.querySelector("#lk-g-" + g), EVENTS.filter(function (e) { return e.g === g; }).map(function (e) { return { label: e.label, value: e.key }; }), sel, pickEvent);
      });
      T = t;
      var list = journal.slice(); if (sel) list.push({ key: sel, A: A });
      var p = period(list, t), e = sel ? effect(byKey(sel), A, t) : null, ck = checks(p);
      root.querySelector("#lk-j").textContent = journal.length ? "Period so far: " + journal.map(function (x) { return byKey(x.key).label.toLowerCase() + " " + x.A; }).join(" · ") + (sel ? "  +  this event" : "") : (sel ? "Period: this event only. Add it to keep it and pick the next one." : "Pick an event.");
      var ev = e || { is: {}, cf: {}, bs: {} };
      var fs = '<div class="er-card"><h5>Income statement</h5>' + table(IS_LINES.map(function (l) { return l; }), [{ h: "event", v: ev.is, d: 1 }, { h: "period", v: p.is }], ev.is) + "</div>" +
        '<div class="er-card"><h5>Cash flow statement</h5>' + table(CF_LINES, [{ h: "event", v: ev.cf, d: 1 }, { h: "period", v: p.cf }], ev.cf) + "</div>" +
        '<div class="er-card"><h5>Balance sheet</h5>' + table(BS_LINES, [{ h: "open", v: p.open }, { h: "event", v: ev.bs, d: 1 }, { h: "close", v: p.close }], ev.bs) + "</div>";
      root.querySelector("#lk-fs").innerHTML = fs;
      root.querySelector("#lk-ck").innerHTML = [
        [ck.balances, "Assets " + n(p.close.ta) + " = liabilities + equity " + n(p.close.tle)],
        [ck.cashTies, "Cash flow " + fmtD(p.cf.net || 0) + (Math.abs(p.cf.net) < 0.05 ? "0.0" : "") + " = change in balance-sheet cash"],
        [ck.reTies, "Retained earnings move by net income less dividends"]
      ].map(function (c) { return '<span class="er-check ' + (c[0] ? "ok" : "bad") + '">' + (c[0] ? "✓ " : "✗ ") + c[1] + "</span>"; }).join("");
      var why = sel ? byKey(sel).why(A) : "";
      root.querySelector("#lk-msg").textContent = why;
      // predict mode
      var pr = root.querySelector("#lk-pred"), out = root.querySelector("#lk-out");
      var hide = predict && sel && !revealed;
      pr.hidden = !(predict && sel);
      out.classList.toggle("er-hide", !!hide);
      out.setAttribute("aria-hidden", hide ? "true" : "false");
      if (predict && sel) {
        var dir = function (v) { return Math.abs(v) < 1e-9 ? "unchanged" : v > 0 ? "up" : "down"; };
        var truth = { cash: dir(e.bs.cash), ni: dir(e.is.ni) };
        var opts = ["up", "down", "unchanged"];
        pr.innerHTML = '<b>Before you look:</b> ' + byKey(sel).label.toLowerCase() + ", " + A + " million." +
          '<div class="er-row"><span class="lbl">cash</span><span id="pg-cash" class="chips"></span></div>' +
          '<div class="er-row"><span class="lbl">net income</span><span id="pg-ni" class="chips"></span></div>' +
          '<div class="er-btns"><button type="button" class="er-btn pri" id="pg-rev"' + (guess.cash && guess.ni ? "" : " disabled") + ">" + (revealed ? "Revealed" : "Reveal") + "</button></div>" +
          (revealed ? '<div>' + ["cash", "ni"].map(function (k) { var ok = guess[k] === truth[k]; return (ok ? "✓ " : "✗ ") + (k === "cash" ? "Cash" : "Net income") + " goes " + truth[k] + (k === "cash" ? " (" + fmtD(e.bs.cash) + ")" : " (" + fmtD(e.is.ni) + ")") + (ok ? "" : ", not " + guess[k]); }).join(". ") + ".</div>" : "");
        ["cash", "ni"].forEach(function (k) { chipRow(pr.querySelector("#pg-" + k), opts.map(function (o) { return { label: o, value: o }; }), guess[k], function (v) { guess[k] = v; draw(); }); });
        var rb = pr.querySelector("#pg-rev"); if (rb && !revealed) rb.addEventListener("click", function () { revealed = true; draw(); });
      }
      root.querySelector("#lk-add").disabled = !sel || (predict && !revealed);
      root.querySelector("#lk-undo").disabled = !journal.length;
      root.querySelector("#lk-clr").disabled = !journal.length;
    }
    draw();
  }

  /* ======================================================================
     Balance-Sheet Shapes
     ====================================================================== */
  var CATS = {
    cash: { label: "cash and investments", col: "#3b82f6" },
    fin: { label: "loans, securities, trading", col: "#14b8a6" },
    wc: { label: "working capital", col: "#d97706" },
    fixed: { label: "property and leases", col: "#10b981" },
    intang: { label: "goodwill and intangibles", col: "#8b5cf6" },
    client: { label: "customers' money", col: "#ec4899" },
    other: { label: "other", col: "#94a3b8" },
    oper: { label: "operating liabilities", col: "#f59e0b" },
    defrev: { label: "deferred revenue", col: "#06b6d4" },
    debt: { label: "debt, leases, funding", col: "#ef4444" },
    equity: { label: "shareholders' equity", col: "#64748b" }
  };
  var SHAPE_MSG = {
    costco: "A retailer's balance sheet is mostly the shop: warehouses, land and the stock on the shelves. Look at the claims side: accounts payable is larger than all the inventory, so suppliers are paid after Costco has sold the goods, and they, not shareholders, finance the stock. Deferred membership fees are cash members paid up front for a year of membership. Leverage is low (assets 2.5 times equity), and equity earns a high return because the business needs little capital for its sales.",
    adobe: "A software company owns almost nothing physical: property is about 6% of assets. The biggest asset is goodwill from past acquisitions, larger than total equity. On the claims side, deferred revenue is subscriptions customers have been billed for but not yet received, a liability that is really a strength (cash in advance). Equity is small not because Adobe loses money but because buybacks have returned so much: treasury stock at cost exceeds the retained earnings the company has accumulated.",
    jpm: "A bank's balance sheet is its business. Assets are loans, securities and short-term lending to other institutions; liabilities are mostly customers' deposits and other borrowing. Equity is about 8% of assets, so assets are about 12 times equity: a 1% fall in asset values would remove about 12% of equity. That is why banks are analysed with capital ratios, credit losses and funding, not with EBITDA or working capital, and why their cash flow statements say little.",
    cme: "Four-fifths of CME's assets are not CME's: they are the cash margin (performance bonds and guaranty fund contributions) that clearing firms deposit with the clearing house, matched to the dollar by a liability to return it. Strip that out and CME is a small, very profitable business: about $39bn of assets, mostly goodwill and the intangible value of its contract franchises from acquisitions. Ratios built on total assets (asset turnover, assets ÷ equity) mislead here unless you remove the clearing balances first.",
    all: "The same three statements, four completely different shapes. A retailer is financed by its suppliers, a software company by its customers' prepayments and its acquisitions' goodwill, a bank by depositors, and a clearing house holds its members' margin. Before computing any ratio, ask what each big block is and whose money it is."
  };
  function shapesLab() {
    var root = MK.mount("demo-shapes",
      `<p class="demo-desc">The balance sheets of four companies from their latest 10-K filings, as blocks scaled to total assets. Assets are on the left of each pair; liabilities and equity, the claims on those assets, on the right. Click a block for its value and what it is. Figures come from the SEC's XBRL data for each filing; blocks marked * are derived, as explained in their notes.</p>
       <div class="er-row"><span class="lbl">company</span><span id="bs-c" class="chips"></span></div>
       <div class="er-row"><span class="lbl">scale</span><span id="bs-u" class="chips"></span></div>
       <div class="bs-legend" id="bs-leg"></div>
       <div class="bs-wrap" id="bs-w"></div>
       <div class="bs-detail" id="bs-x" aria-live="polite"></div>
       <div class="readout" id="bs-r"></div>
       <p class="er-msg" id="bs-msg"></p>
       <p class="bs-src" id="bs-src"></p>`);
    if (!root) return;
    var cur = "costco", unit = "pct", sel = null;
    MK.css([
      ".bs-legend{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12px;color:var(--muted);margin:4px 0 8px}",
      ".bs-legend i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:5px;vertical-align:-1px}",
      ".bs-wrap{display:flex;gap:18px;align-items:flex-end;overflow-x:auto;padding:4px 2px 2px}",
      ".bs-pair{flex:1 1 0;min-width:0}",
      ".bs-pair h5{margin:0 0 6px;font-size:13px;text-align:center}",
      ".bs-cols{display:grid;grid-template-columns:1fr 1fr;gap:6px}",
      ".bs-col{display:flex;flex-direction:column;border-radius:8px;overflow:hidden;border:1px solid var(--border)}",
      ".bs-colh{font:600 10.5px/1.2 var(--font-mono);text-transform:uppercase;letter-spacing:.05em;color:var(--muted);text-align:center;margin-bottom:4px}",
      ".bs-b{border:0;margin:0;padding:3px 6px;display:flex;align-items:center;justify-content:space-between;gap:6px;color:#fff;font:600 11.5px/1.15 var(--font-text,inherit);text-align:left;cursor:pointer;min-height:0;overflow:hidden;border-bottom:1px solid rgba(0,0,0,.18)}",
      ".bs-b span{color:#fff;overflow:hidden;text-overflow:ellipsis;text-shadow:0 1px 2px rgba(0,0,0,.35)}",
      ".bs-b em{font-style:normal;color:#fff !important;font-family:var(--font-mono);font-size:10.5px;flex:none;text-shadow:0 1px 2px rgba(0,0,0,.35)}",
      ".bs-b.sel{outline:3px solid var(--text);outline-offset:-3px}",
      ".bs-b:focus-visible{outline:3px solid var(--text);outline-offset:-3px}",
      ".bs-detail{margin-top:12px;border:1px solid var(--border);border-radius:10px;padding:10px 12px;font-size:13.5px;min-height:44px}",
      ".bs-detail b{font-size:14px}",
      ".bs-src{font-size:12px;color:var(--muted);margin:8px 0 0}",
      "@media (max-width:640px){.bs-wrap{gap:10px}.bs-b{font-size:10.5px;padding:2px 4px}.bs-b em{display:none}}"
    ].join(""));
    var cos = DATA.companies;
    var items = cos.map(function (c) { return { label: c.name, value: c.key }; }).concat([{ label: "all four", value: "all" }]);
    function pickCo(v) { cur = v; sel = null; draw(); }
    function bn(v) { if (v >= 1e6) return "$" + (v / 1e6).toFixed(2) + "tn"; return "$" + (v / 1000).toLocaleString("en-US", { maximumFractionDigits: v < 10000 ? 2 : 1, minimumFractionDigits: v < 10000 ? 2 : 1 }) + "bn"; }
    function pct(x) { return (x * 100).toFixed(1) + "%"; }
    function pair(c, H, compact) {
      function col(list, side) {
        return '<div><div class="bs-colh">' + (side === "a" ? "assets" : "claims") + '</div><div class="bs-col" style="height:' + H + 'px">' + list.map(function (b, i) {
          var h = b.v / c.total * H, id = c.key + "|" + side + "|" + i, show = h >= 15;
          return '<button type="button" class="bs-b' + (sel === id ? " sel" : "") + '" data-id="' + id + '" style="height:' + Math.max(h, 1.5).toFixed(2) + 'px;background:' + CATS[b.cat].col + (show ? "" : ";padding:0") + '" title="' + b.label + ": " + bn(b.v) + " (" + pct(b.v / c.total) + ')" aria-label="' + b.label + ", " + bn(b.v) + ", " + pct(b.v / c.total) + ' of total assets">' +
            (show ? "<span>" + (compact ? "" : b.label) + "</span><em>" + (unit === "pct" ? pct(b.v / c.total) : bn(b.v)) + "</em>" : "") + "</button>";
        }).join("") + "</div></div>";
      }
      return '<div class="bs-pair"><h5>' + c.name + (compact ? "" : " · " + c.fy) + '</h5><div class="bs-cols">' + col(c.assets, "a") + col(c.claims, "c") + "</div></div>";
    }
    function draw() {
      chipRow(root.querySelector("#bs-c"), items, cur, pickCo);
      chipRow(root.querySelector("#bs-u"), [{ label: "% of total assets", value: "pct" }, { label: "$ billions", value: "usd" }], unit, function (v) { unit = v; draw(); });
      var used = {};
      var list = cur === "all" ? cos : cos.filter(function (c) { return c.key === cur; });
      list.forEach(function (c) { c.assets.concat(c.claims).forEach(function (b) { used[b.cat] = 1; }); });
      root.querySelector("#bs-leg").innerHTML = Object.keys(CATS).filter(function (k) { return used[k]; }).map(function (k) { return '<span><i style="background:' + CATS[k].col + '"></i>' + CATS[k].label + "</span>"; }).join("");
      var narrow = root.clientWidth < 640;
      root.querySelector("#bs-w").innerHTML = list.map(function (c) { return pair(c, cur === "all" ? (narrow ? 300 : 340) : (narrow ? 420 : 460), cur === "all"); }).join("");
      root.querySelectorAll(".bs-b").forEach(function (b) { b.addEventListener("click", function () { sel = b.getAttribute("data-id"); draw(); }); });
      var x = root.querySelector("#bs-x");
      if (sel) {
        var p = sel.split("|"), c = cos.filter(function (q) { return q.key === p[0]; })[0], b = (p[1] === "a" ? c.assets : c.claims)[+p[2]];
        x.innerHTML = "<b>" + c.name + ": " + b.label + "</b> " + bn(b.v) + " · " + pct(b.v / c.total) + " of total assets" + (b.tip ? "<br>" + b.tip : "") + (/\*$/.test(b.label) && c.note ? "<br><i>" + c.note + "</i>" : "");
      } else x.textContent = "Click any block for its value and what it is.";
      var c0 = cur === "all" ? null : list[0];
      root.querySelector("#bs-r").innerHTML = c0 ? '<div><span>total assets</span><b class="hl">' + bn(c0.total) + "</b></div>" + c0.metrics.map(function (m) {
        var v = m[1], s = /revenue/.test(m[0]) ? bn(v) : /÷ equity|÷ inventory/.test(m[0]) ? v.toFixed(v < 10 ? 2 : 1) + "×" : pct(v);
        return "<div><span>" + m[0] + "</span><b>" + s + "</b></div>";
      }).join("") : cos.map(function (c) { return "<div><span>" + c.name + ": assets ÷ equity</span><b>" + c.metrics[4][1].toFixed(1) + "×</b></div>"; }).join("");
      root.querySelector("#bs-msg").textContent = SHAPE_MSG[cur];
      root.querySelector("#bs-src").textContent = c0 ? "Source: " + c0.name + " 10-K for the " + c0.fyeText + ", filed " + c0.filed + " (accession " + c0.accn + "), SEC XBRL company facts. Return on equity uses average total equity" + (c0.key === "jpm" ? " including preferred stock" : "") + "." : "Sources: each company's latest 10-K (see the single-company views), SEC XBRL company facts.";
    }
    draw();
    var t; window.addEventListener("resize", function () { clearTimeout(t); t = setTimeout(draw, 150); });
  }

  /* ======================================================================
     AI Output Reconciler
     ====================================================================== */
  var REC = {
    match: ["match", "ok", "Agrees with the filing."],
    rounding: ["rounding", "warn", "Within 1%: probably rounded. Use the exact figure."],
    prior: ["wrong year", "bad", "This is the prior year's figure: the model read the wrong column."],
    units: ["units", "bad", "Off by a factor of 1,000 or more: thousands, millions and billions were mixed up."],
    sign: ["sign", "warn", "Same size, opposite sign. Outflows are often shown negative or in parentheses; make sure your model uses one convention."],
    mismatch: ["mismatch", "bad", "Does not agree with the filing. Look for transposed digits, a different line, or a figure the model computed instead of copying."],
    unknown: ["not in filing", "warn", "No reported line with this name. If it is a non-GAAP measure (such as adjusted EBITDA), find the company's own definition and reconciliation; if the model computed it, recompute it yourself."]
  };
  function reconLab() {
    var R = DATA.recon;
    var root = MK.mount("demo-recon",
      `<p class="demo-desc">Paste figures an AI assistant extracted from a filing, one per line as "label: value", and check them against what ${R.company} reported in its 10-K for ${R.fy}. The sample below is a constructed example with the kinds of errors models make; it is not output from a real model. Edit it, or replace it with your own.</p>
       <textarea id="rc-t" class="rc-t" rows="11" spellcheck="false" aria-label="Figures to check, one per line"></textarea>
       <div class="er-row"><span class="lbl">values are in</span><span id="rc-u" class="chips"></span></div>
       <div class="er-btns"><button type="button" class="er-btn pri" id="rc-go">Check against the 10-K</button><button type="button" class="er-btn" id="rc-reset">Restore the sample</button></div>
       <div class="readout" id="rc-sum"></div>
       <div class="table-wrap"><table class="rc-tab"><thead><tr><th>Line</th><th>Given ($m)</th><th>Reported ($m)</th><th>Result</th></tr></thead><tbody id="rc-b"></tbody></table></div>
       <p class="er-msg" id="rc-msg"></p>
       <p class="bs-src">Reported figures: ${R.company} 10-K for ${R.fy}, filed ${R.filed} (accession ${R.accn}), SEC XBRL company facts. Free cash flow is derived (operating cash flow less capital expenditures).</p>`);
    if (!root) return;
    MK.css([
      ".rc-t{width:100%;box-sizing:border-box;font:12.5px/1.5 var(--font-mono);background:var(--bg-2);color:var(--text);border:1px solid var(--border);border-radius:10px;padding:10px 12px;resize:vertical}",
      ".rc-t:focus-visible{outline:2px solid rgb(var(--phase-rgb));outline-offset:1px}",
      ".rc-tab td:nth-child(2),.rc-tab td:nth-child(3){font-family:var(--font-mono);text-align:right;white-space:nowrap}",
      ".rc-tag{display:inline-block;font:600 10.5px/1.4 var(--font-mono);text-transform:uppercase;letter-spacing:.04em;padding:1px 6px;border-radius:4px;margin-right:6px}",
      ".rc-tag.ok{background:rgba(16,185,129,.15);color:#059669}",
      ".rc-tag.warn{background:rgba(217,119,6,.15);color:#b45309}",
      ".rc-tag.bad{background:rgba(239,68,68,.14);color:var(--red)}",
      ".rc-tab td.note{font-size:12.5px;color:var(--text-2)}",
      "@media (max-width:640px){.rc-tab thead{display:none}.rc-tab tr{display:grid;grid-template-columns:1fr 1fr;border-bottom:1px solid var(--border);padding:4px 0}.rc-tab td{border:0;padding:2px 6px}.rc-tab td:first-child{grid-column:1/3;font-weight:600}.rc-tab td.note{grid-column:1/3}.rc-tab td:nth-child(2),.rc-tab td:nth-child(3){text-align:left}}"
    ].join(""));
    var ta = root.querySelector("#rc-t"), unit = 1;
    ta.value = R.sample;
    chipRow(root.querySelector("#rc-u"), [], 0, function () {});
    var units = [{ label: "$ millions", value: 1 }, { label: "$ thousands", value: 0.001 }, { label: "$ (exact)", value: 1e-6 }, { label: "$ billions", value: 1000 }];
    function drawUnits() { chipRow(root.querySelector("#rc-u"), units, unit, function (v) { unit = v; drawUnits(); run(); }); }
    drawUnits();
    function m(v) { return v.toLocaleString("en-US", { maximumFractionDigits: 1 }); }
    function run() {
      var rows = reconcile(ta.value, R.facts, unit), cnt = { ok: 0, warn: 0, bad: 0 };
      root.querySelector("#rc-b").innerHTML = rows.length ? rows.map(function (r) {
        var st = REC[r.status]; cnt[st[1]]++;
        var note = st[2] + (r.status === "mismatch" && r.fact && r.fact.derived ? " The reported inputs give " + m(r.fact.v) + "." : "");
        return "<tr><td>" + r.label.replace(/</g, "&lt;") + (r.fact && norm(r.fact.label) !== norm(r.label) ? '<br><small style="color:var(--muted)">matched to: ' + r.fact.label + "</small>" : "") + "</td><td>" + m(r.given) + "</td><td>" + (r.fact ? m(r.fact.v) : "–") + '</td><td class="note"><span class="rc-tag ' + st[1] + '">' + st[0] + "</span>" + note + "</td></tr>";
      }).join("") : '<tr><td colspan="4">No lines of the form "label: value" found.</td></tr>';
      root.querySelector("#rc-sum").innerHTML = "<div><span>lines checked</span><b>" + rows.length + '</b></div><div><span>agree</span><b class="hl">' + cnt.ok + "</b></div><div><span>check</span><b>" + cnt.warn + "</b></div><div><span>wrong</span><b>" + cnt.bad + "</b></div>";
      root.querySelector("#rc-msg").textContent = !rows.length ? "" : cnt.bad + cnt.warn === 0 ? "Every figure agrees with the filing." :
        "Each flagged line is an error you would have carried into a model. Notice that the figures that agree tell you nothing about the ones that do not: a model that copies nine lines correctly can still take the tenth from the wrong column, so check every number, not a sample.";
    }
    root.querySelector("#rc-go").addEventListener("click", run);
    root.querySelector("#rc-reset").addEventListener("click", function () { ta.value = R.sample; unit = 1; drawUnits(); run(); });
    run();
  }

  OG.onReady(function () { linkerLab(); shapesLab(); reconLab(); });
})();
