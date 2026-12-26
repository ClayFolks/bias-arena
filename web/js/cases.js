// Made by Farbod Yekta.
// Bias Arena - case studies for diagnostic practice. All organizations and people are fictional.

export const CASES = [
  {
    id: "exec-platform", domain: "Executive", title: "Rebuilding the core platform in-house",
    context: "A mid-size logistics software company is deciding whether to continue a two-year platform rewrite.",
    memo: "We have already invested $14M and 26 months in the platform rewrite, so stopping now would waste that investment. The engineering leadership team is unanimous that the rewrite is the right path. Our CEO has said publicly that the new platform will launch this year, and the team estimates six more months to completion; the original plan assumed eighteen months in total. Competitors are all moving to modern stacks. Two senior engineers who raised concerns about scope have since left, and the remaining team agrees the architecture is sound. We recommend continuing and adding eight contractors.",
    biases: ["sunk-cost", "groupthink", "planning-fallacy", "bandwagon", "authority", "survivorship"],
    questions: [
      { q: "Which reasoning in the memo most directly reflects sunk cost?", options: ["Stopping would waste the $14M already invested", "Competitors are moving to modern stacks", "The team estimates six more months"], answer: 0, why: "Past, unrecoverable spend is used as a reason to continue. The forward-looking question is whether the remaining cost is justified by remaining benefits." },
      { q: "The memo cites unanimity and the departure of two dissenting engineers. Which bias risk does this combination point to most?", options: ["Anchoring", "Groupthink with survivorship", "Framing effect"], answer: 1, why: "Consensus is treated as evidence, and the people who disagreed are no longer in the sample, so dissent has been removed from view." },
      { q: "The original plan was eighteen months; after 26 months the team estimates six more. What is the most appropriate debiasing step?", options: ["Accept the estimate because the team knows the code best", "Ask the CEO to confirm the date", "Apply reference-class forecasting using actual overruns of comparable rewrites"], answer: 2, why: "The outside view, based on actual durations of similar projects, counters the planning fallacy better than the inside estimate." },
      { q: "What decision rule best protects against escalating commitment?", options: ["Pre-defined exit criteria reviewed by people without history on the project", "A larger budget so the team is not constrained", "A public commitment to the launch date"], answer: 0, why: "Exit criteria set in advance and reviewed independently separate future value from past spend and public commitments." }
    ],
    debrief: "Evidence-based review: compare the remaining cost to complete against the value of alternatives (continue, descope, buy), using actual historical delivery rates. Re-interview departed engineers or review their written concerns. Treat the CEO's public statement as a commitment pressure, not as evidence. A staged continuation with explicit exit criteria is usually preferable to an open-ended commitment."
  },
  {
    id: "invest-growth", domain: "Investing", title: "Adding to a concentrated growth position",
    context: "An individual investor reviews a portfolio where one technology holding has fallen 35% from its purchase price.",
    memo: "I bought this stock at $120 and it is now $78. I will not sell at a loss; once it gets back to $120 I will reconsider. The company is a well-known brand with a famous founder, and several popular newsletters still recommend it. Last quarter revenue grew 4%, which I expect to continue. Analysts' average target is $115, which confirms upside. I plan to add to the position to lower my average cost.",
    biases: ["anchoring", "loss-aversion", "halo", "bandwagon", "recency", "confirmation"],
    questions: [
      { q: "The purchase price of $120 is being used as the reference for selling. Which bias is this?", options: ["Anchoring", "Survivorship bias", "Omission bias"], answer: 0, why: "The purchase price is an anchor irrelevant to future returns; the decision should depend on current value and prospects." },
      { q: "Which question best tests the decision to hold?", options: ["How long until it returns to $120?", "If I held cash instead, would I buy this stock today at $78?", "Which newsletters still recommend it?"], answer: 1, why: "Reframing as a fresh buy decision removes the influence of the purchase price and the reluctance to realize a loss." },
      { q: "Relying on the famous founder and brand to judge the investment is an example of:", options: ["Halo effect", "Planning fallacy", "Hindsight bias"], answer: 0, why: "A positive impression of the founder and brand is generalized to the investment's prospects." },
      { q: "Adding shares to 'lower the average cost' mainly changes:", options: ["The company's fundamentals", "The accounting reference point, while increasing concentration risk", "The analyst target"], answer: 1, why: "Averaging down changes the investor's reference price and increases exposure; it does not change the investment's prospects." }
    ],
    debrief: "Evidence-based review: value the position on current fundamentals, compare it with alternatives available today, and set position-size limits independent of purchase price. Check the full multi-year revenue history rather than one quarter, and look for credible analysis that disagrees with the newsletters."
  },
  {
    id: "hiring-lead", domain: "Hiring", title: "Selecting an engineering manager",
    context: "A hiring panel compares three finalists for an engineering manager role.",
    memo: "Candidate A graduated from a prestigious university and worked at a well-known company, so she is clearly the strongest leader. In the unstructured interview she was confident and personable, and the panel agreed within ten minutes. Candidate B's structured work-sample score was the highest of the three, but he seemed quiet. Candidate C missed a deadline at her previous job, which shows she is not committed. We recommend Candidate A.",
    biases: ["halo", "overconfidence", "groupthink", "attribution", "base-rate"],
    questions: [
      { q: "Inferring leadership strength from a prestigious university and employer is:", options: ["Halo effect", "Sunk cost fallacy", "Present bias"], answer: 0, why: "Prestige in one area is generalized to an unrelated judgment about leadership ability." },
      { q: "Research on selection methods generally finds structured work samples and structured interviews more predictive than unstructured interviews. Ignoring B's higher work-sample score reflects:", options: ["Base-rate neglect of predictor validity", "Endowment effect", "Zero-risk bias"], answer: 0, why: "The panel favors impressions over the method with the better track record of predicting performance." },
      { q: "Concluding that Candidate C is 'not committed' from one missed deadline, without context, is:", options: ["Fundamental attribution error", "Anchoring", "Bandwagon effect"], answer: 0, why: "The behavior is attributed to character without considering situational causes." },
      { q: "Which process change best reduces these risks?", options: ["Let the most senior panelist decide", "Score each criterion independently before discussion, using structured evidence", "Shorten the interviews"], answer: 1, why: "Independent scoring on job-relevant criteria limits halo effects and premature consensus." }
    ],
    debrief: "Evidence-based review: define job-relevant criteria in advance, use structured interviews and work samples, score independently before group discussion, and gather context for any negative data point. Prestige and likeability should not substitute for evidence of performance."
  },
  {
    id: "exec-acquisition", domain: "Executive", title: "Acquiring a smaller competitor",
    context: "A regional services firm considers acquiring a competitor after a bidding process.",
    memo: "The seller's asking price is $48M, and after negotiation we expect to close near $44M, which feels like a discount. The target's management projects 30% annual growth for five years. Our strategy team, which sourced the deal, built the synergy model showing $9M in annual savings. Deals like this in our sector have historically achieved about half of announced synergies, but this target is unique. The board meets next week and expects a recommendation.",
    biases: ["anchoring", "optimism", "ikea", "base-rate", "confirmation"],
    questions: [
      { q: "Describing $44M as a discount relative to the $48M asking price illustrates:", options: ["Anchoring on the seller's price", "Loss aversion", "Hindsight bias"], answer: 0, why: "The asking price frames the evaluation; value should be assessed independently from cash flows and comparables." },
      { q: "The synergy model was built by the team that sourced the deal. The main concern is:", options: ["Recency bias", "Motivated assessment and the IKEA effect", "Omission bias"], answer: 1, why: "The model's authors have an interest in the deal and attachment to their own work; independent review is needed." },
      { q: "Dismissing the historical synergy base rate because the target is 'unique' is:", options: ["Base-rate neglect", "Status quo bias", "Framing effect"], answer: 0, why: "Case-specific claims override the reference class without evidence that the case differs." },
      { q: "Which step most improves the decision?", options: ["Move the board meeting earlier", "Commission an independent valuation and haircut synergies to historical realization rates", "Increase the offer to secure the deal"], answer: 1, why: "Independent valuation and base-rate adjustments address anchoring, authorship bias and optimism together." }
    ],
    debrief: "Evidence-based review: build a standalone valuation from cash flows and comparables before revisiting price, have synergies reviewed by a team not involved in sourcing, and apply historical realization rates unless specific, evidenced differences justify otherwise."
  },
  {
    id: "invest-fund", domain: "Investing", title: "Choosing a fund from a published ranking",
    context: "A retirement saver compares funds using a list of top performers over five years.",
    memo: "This list shows the ten best-performing funds of the last five years. The top fund returned 18% a year, far above the market. Its manager appears frequently in the financial media after this year's strong run. I plan to move most of my retirement savings into it because the track record speaks for itself.",
    biases: ["survivorship", "recency", "outcome", "availability", "overconfidence"],
    questions: [
      { q: "A list of the best-performing funds excludes funds that closed or merged. This is:", options: ["Survivorship bias", "Framing effect", "Endowment effect"], answer: 0, why: "Failed or closed funds drop out of rankings, which makes the remaining funds look better as a group." },
      { q: "Judging the manager's skill mainly from the strong result is:", options: ["Outcome bias", "Status quo bias", "Authority bias"], answer: 0, why: "A good outcome may reflect risk-taking or luck; decision quality and process need separate evaluation." },
      { q: "Which evidence would be most useful?", options: ["More media interviews with the manager", "Long-run returns versus benchmark, risk taken, fees, and persistence across periods", "The fund's recent ranking"], answer: 1, why: "Risk-adjusted, long-run, after-fee performance and persistence are more informative than a ranking of recent winners." },
      { q: "Moving most retirement savings into one fund raises which concern?", options: ["Concentration risk from overconfidence in a short track record", "Sunk cost", "Omission bias"], answer: 0, why: "Concentrating on a recent winner assumes the past result will persist." }
    ],
    debrief: "Evidence-based review: use databases that include closed funds, compare risk-adjusted returns over longer periods, check fees, and diversify rather than concentrating on recent winners."
  },
  {
    id: "personal-home", domain: "Personal finance", title: "Renovating before selling a home",
    context: "A homeowner decides whether to renovate a kitchen before listing the house.",
    memo: "We spent $40,000 on the kitchen renovation last year, so we need to add at least that to the price. A neighbor's house sold quickly after a renovation that was featured in a local magazine. Our agent suggests listing at $610,000, and we feel the house is worth more because we have lived here for fifteen years. We would rather wait for the right buyer than lower the price.",
    biases: ["sunk-cost", "availability", "anchoring", "endowment", "loss-aversion"],
    questions: [
      { q: "Adding the renovation cost to the price because it was spent reflects:", options: ["Sunk cost and cost-based pricing", "Bandwagon effect", "Hindsight bias"], answer: 0, why: "Buyers pay for perceived value, not for the seller's past costs." },
      { q: "Feeling the house is worth more because of fifteen years of living there is:", options: ["Endowment effect", "Planning fallacy", "Dunning-Kruger effect"], answer: 0, why: "Ownership and attachment increase perceived value above market evidence." },
      { q: "Which reference is most relevant for pricing?", options: ["The renovation cost", "Recent comparable sales adjusted for condition and size", "The agent's first suggestion alone"], answer: 1, why: "Comparable sales reflect what buyers currently pay." },
      { q: "Refusing to lower the price because it would feel like a loss is:", options: ["Loss aversion", "Groupthink", "Narrative fallacy"], answer: 0, why: "Avoiding a perceived loss relative to an asking price can lead to longer time on market and lower final proceeds." }
    ],
    debrief: "Evidence-based review: price from comparable sales, treat renovation costs as sunk, get more than one valuation, and decide in advance how long to wait before adjusting price."
  },
  {
    id: "exec-vendor", domain: "Executive", title: "Renewing a critical software vendor",
    context: "A procurement lead reviews the renewal of a vendor contract used by several departments.",
    memo: "We have used this vendor for eight years and renewing is the safe choice. Switching would be disruptive, and nobody has complained loudly this year. The vendor's renewal quote is 12% higher, which is in line with what they proposed last time. Two departments mentioned alternatives, but the renewal deadline is next week, so we recommend renewing as is.",
    biases: ["status-quo", "omission", "zero-risk", "anchoring", "present-bias"],
    questions: [
      { q: "Calling renewal 'the safe choice' without comparing alternatives reflects:", options: ["Status quo bias", "Hindsight bias", "Halo effect"], answer: 0, why: "The current state is preferred by default rather than evaluated against alternatives." },
      { q: "Using last renewal's increase as the benchmark for this one is:", options: ["Anchoring", "Survivorship bias", "Attribution error"], answer: 0, why: "The prior increase anchors expectations instead of market pricing." },
      { q: "Letting the deadline prevent evaluation of alternatives risks:", options: ["Accepting a worse deal to avoid short-term disruption", "Overconfidence in forecasts", "Narrative fallacy"], answer: 0, why: "Short-term avoidance of disruption can outweigh longer-term cost; starting renewals earlier preserves options." },
      { q: "Which practice best reduces renewal bias?", options: ["Automatic renewal", "Scheduled market benchmarking and a renewal calendar that starts months ahead", "Delegating to the vendor"], answer: 1, why: "Benchmarking and lead time make alternatives real options." }
    ],
    debrief: "Evidence-based review: benchmark pricing and service against alternatives, evaluate the incumbent as if it were a new bid, and begin renewals early enough to negotiate or switch."
  },
  {
    id: "hiring-performance", domain: "Hiring", title: "Annual performance calibration",
    context: "Managers calibrate ratings for a team at year end.",
    memo: "Jordan's last six weeks were excellent, so Jordan should be rated outstanding for the year. Casey missed the spring launch because the requirements kept changing, but that shows poor ownership. The team hit its annual target, thanks to our leadership, while last year's miss was due to market conditions. Everyone in the room agreed with the proposed ratings quickly.",
    biases: ["recency", "attribution", "self-serving", "groupthink"],
    questions: [
      { q: "Rating Jordan on the last six weeks rather than the full year is:", options: ["Recency bias", "Anchoring", "Endowment effect"], answer: 0, why: "Recent performance is weighted more heavily than the full period." },
      { q: "Blaming Casey for a missed launch while requirements kept changing is:", options: ["Fundamental attribution error", "Bandwagon effect", "Present bias"], answer: 0, why: "Situational factors are discounted in favor of a personal explanation." },
      { q: "Crediting leadership for this year's target but markets for last year's miss is:", options: ["Self-serving bias", "Framing effect", "Zero-risk bias"], answer: 0, why: "Success and failure are explained with different standards." },
      { q: "Which practice improves calibration?", options: ["Review documented performance across the full year against set criteria", "Rely on memory of recent work", "Ask for a quick show of hands"], answer: 0, why: "Documented evidence across the full period and shared criteria reduce recency and attribution errors." }
    ],
    debrief: "Evidence-based review: use evidence from the entire review period, consider situational constraints, apply consistent standards, and require independent ratings before discussion."
  }
];

export const FREE_CASE_COUNT = 2;

export const SAMPLE_MEMO = {
  title: "Expanding into the Denver market",
  context: "Regional retail operations review",
  recommendation: "Approve a $6.5M expansion with four new stores opening within nine months.",
  text: "We recommend approving the Denver expansion. The first site offered to us is priced at $1.9M, which anchors our budget, and the broker says it is a rare opportunity. Our leadership team is unanimous and the CEO strongly supports the plan. Competitors are all expanding in the region. We already spent $400k on feasibility studies, so stopping now would waste that work. The build-out should only take nine months because the design is straightforward. Revenue projections assume best case demand, and last quarter's strong sales in Phoenix confirm the concept will work everywhere. We are confident this cannot fail."
};
