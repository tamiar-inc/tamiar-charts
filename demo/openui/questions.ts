/** Answers to questions of product people, written with nothing but the generated prompt. */
export const questions: { question: string; answer: string }[] = [
  {
    question: 'How do sign-ups develop, and will we reach 500 a week?',
    answer: `root = Stack([intro, signups])
intro = Text("Sign-ups grew from 312 to 486 a week. At this pace the goal is one or two weeks away.")
signups = LineChart("Sign-ups per week", "number", weeks, [web, mobile], {incomplete: 1, yLabel: "Sign-ups", references: [{label: "Goal", value: 500}, {label: "New landing page", x: "2026-02-09"}]})
weeks = ["2026-01-05", "2026-01-12", "2026-01-19", "2026-01-26", "2026-02-02", "2026-02-09", "2026-02-16", "2026-02-23"]
web = {name: "Web", values: [312, 298, 341, 356, 372, 448, 486, 201]}
mobile = {name: "Mobile", values: [120, 131, 128, null, 144, 152, 171, 80]}`,
  },
  {
    question: 'Which channels bring customers, and what does each customer cost?',
    answer: `root = Stack([customers, costs])
customers = BarChart("New customers by channel", "number", channels, [{name: "Customers", values: [412, 268, 154, 91, 37]}], {horizontal: true, description: "January 2026"})
costs = TableChart("Cost per customer", "currency:USD", [{label: "Channel"}, {label: "Spend"}, {label: "Per customer"}, {label: "Share", format: "percent"}, {label: "Since", format: "year"}], rows)
channels = ["Organic search", "Referral programme", "Paid social", "Newsletter sponsorships", "Events"]
rows = [["Organic search", 0, 0, 0.43, 2019], ["Referral programme", 5360, 20, 0.28, 2021], ["Paid social", 9240, 60, 0.16, 2022], ["Newsletter sponsorships", 4095, 45, 0.09, 2024], ["Events", null, null, 0.04, 2025]]`,
  },
  {
    question: 'What is our MRR, and how is it split by plan?',
    answer: `root = Stack([mrr, plans, overTime])
mrr = NumberChart("MRR", "currency:USD", 48200, {previous: 45100, compareLabel: "Last month", trend: [38900, 40200, 41800, 43500, 45100, 48200], x: months})
plans = DonutChart("MRR by plan", "currency:USD", [{label: "Pro", value: 26400}, {label: "Team", value: 17300}, {label: "Starter", value: 4500}])
overTime = AreaChart("MRR by plan over time", "currency:USD", months, [pro, team, starter], {stacked: true})
months = ["2025-09", "2025-10", "2025-11", "2025-12", "2026-01", "2026-02"]
pro = {name: "Pro", values: [21000, 21900, 23000, 24100, 25000, 26400]}
team = {name: "Team", values: [14100, 14500, 14900, 15300, 15800, 17300]}
starter = {name: "Starter", values: [3800, 3800, 3900, 4100, 4300, 4500]}`,
  },
  {
    question: 'Where do people drop out of the checkout?',
    answer: `root = Stack([intro, checkout])
intro = Text("Most people leave between the cart and the address.")
checkout = FunnelChart("Checkout, last 30 days", "number", [{label: "Viewed cart", value: 8420}, {label: "Entered address", value: 4980}, {label: "Entered payment", value: 4310}, {label: "Ordered", value: 3902}])`,
  },
  {
    question: 'Do newer cohorts come back more often?',
    answer: `root = Stack([cohorts, curves])
cohorts = RetentionChart("Retention by month of sign-up", [0, 1, 2, 3], [january, february, march, april], {interval: "month"})
curves = RetentionCurveChart("January and March", [0, 1, 2, 3], [january, march], {interval: "month"})
january = {name: "2026-01", size: 1200, values: [1200, 540, 410, 360]}
february = {name: "2026-02", size: 1350, values: [1350, 648, 510], incomplete: 1}
march = {name: "2026-03", size: 1410, values: [1410, 747], incomplete: 1}
april = {name: "2026-04", size: 980, values: [980], incomplete: 1}`,
  },
  {
    question: 'Where do our users live, and how do they pay?',
    answer: `root = Stack([countries, payment])
countries = MapChart("Active users by country", "compact", [{label: "TW", value: 48200}, {label: "US", value: 31500}, {label: "JP", value: 12800}, {label: "DE", value: 6400}, {label: "SG", value: 2100}, {label: "Unknown", value: 900, other: true}])
payment = ProportionChart("Payment methods used", "number", [{label: "Card", value: 7200}, {label: "Bank transfer", value: 2100}, {label: "Apple Pay", value: 3300}], {total: 10000, additive: false, footnote: "One person can use several methods."})`,
  },
  {
    question: 'When do people use the product?',
    answer: `root = Stack([hours, stick])
hours = HeatmapChart("Sessions by weekday and time", "number", ["06:00", "10:00", "14:00", "18:00", "22:00"], ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], [[120, 840, 910, 430, 160], [132, 865, 902, 415, 148], [118, 890, 931, 440, 171], [125, 812, 870, 402, 155], [98, 640, 580, 260, 120]], {xLabel: "Hour", yLabel: "Weekday"})
stick = StickinessChart("Active days per week", "number", [1, 2, 3, 4, 5, 6, 7], [{name: "Users", values: [2100, 1240, 890, 760, 980, 310, 220]}], {interval: "day"})`,
  },
  {
    question: 'What drives our revenue?',
    answer: `root = Stack([drivers, teams])
drivers = MetricTreeChart("Weekly revenue", "number", nodes, links, {compareLabel: "Last week"})
nodes = [{id: "revenue", label: "Revenue", sublabel: "Last 7 days", value: 48200, previous: 45100, format: "currency:USD"}, {id: "orders", label: "Orders", value: 1205, previous: 1180}, {id: "basket", label: "Order value", value: 40, previous: 38.2, format: "currency:USD"}, {id: "speed", label: "Page load", sublabel: "75th percentile", value: 2.4, previous: 1.9, format: "duration"}, {id: "visits", label: "Visits", value: 38900, previous: 35800}, {id: "conversion", label: "Conversion", value: 0.031, previous: 0.033, format: "percent"}]
links = [{source: "orders", target: "revenue", kind: "component", label: "×"}, {source: "basket", target: "revenue", kind: "component", label: "×"}, {source: "visits", target: "orders", kind: "component"}, {source: "conversion", target: "orders", kind: "component"}, {source: "speed", target: "conversion", kind: "driver", label: "−0.4"}, {source: "speed", target: "visits", kind: "driver"}]
teams = TreeChart("Revenue by team", "currency:USD", [{id: "all", label: "All teams", value: 48200, status: "good"}, {id: "shop", label: "Shop", value: 31400, status: "good"}, {id: "partners", label: "Partners", value: 16800, status: "warning"}], [{source: "shop", target: "all", kind: "component"}, {source: "partners", target: "all", kind: "component"}])`,
  },
  {
    question: 'What do people do between pricing and sign-up?',
    answer: `root = Stack([journey])
journey = JourneyChart("From pricing to sign-up", "number", nodes, links)
nodes = [{id: "pricing", label: "Viewed pricing", value: 5200, step: 1, stopped: 2900}, {id: "docs", label: "Read docs"}, {id: "compare", label: "Compared plans", stopped: 350}, {id: "signup", label: "Signed up", value: 1650, step: 2}]
links = [{source: "pricing", target: "signup", value: 900}, {source: "pricing", target: "docs", value: 400}, {source: "pricing", target: "compare", value: 1000}, {source: "docs", target: "signup", value: 100}, {source: "compare", target: "signup", value: 650}]`,
  },
  {
    question: 'Are we growing or only replacing users we lose, and is the app fast enough?',
    answer: `root = Stack([growth, times, plans, spread])
growth = LifecycleChart("Active users by month", "number", ["2025-11", "2025-12", "2026-01", "2026-02"], [{name: "new", values: [820, 760, 910, 640]}, {name: "returning", values: [2100, 2240, 2310, 2380]}, {name: "resurrecting", values: [140, 180, 210, 90]}, {name: "dormant", values: [610, 700, 660, 580]}], {incomplete: 1})
times = BoxChart("Response time by plan", "duration", [{label: "Starter", min: 0.08, q1: 0.14, median: 0.21, q3: 0.35, max: 0.62, outliers: [1.4, 2.1]}, {label: "Pro", min: 0.07, q1: 0.11, median: 0.16, q3: 0.24, max: 0.41}])
plans = SlopeChart("Seats per customer", "number", ["2025", "2026"], [{name: "Starter", values: [1.4, 1.6]}, {name: "Pro", values: [6.2, 8.9]}, {name: "Team", values: [18.5, 17.1]}])
spread = HistogramChart("Session length", "number", [{from: 0, to: 60, count: 1820}, {from: 60, to: 300, count: 2410}, {from: 300, to: 900, count: 1130}, {from: 900, to: 1800, count: 420}], {xFormat: "duration", xLabel: "Length", yLabel: "Sessions"})`,
  },
]
