window.SS_PARAMS = {
 "wage_ceiling": {
  "label": "Wage ceiling (statutory ceiling for mandatory membership / contribution base)",
  "unit": "INR per month",
  "segments": [
   {
    "from": "1952-11-01",
    "value": 300,
    "authority": "ar_2005_06 (p.22, table of wage limits under para 2(f); notification not yet sourced)",
    "status": "to_verify"
   },
   {
    "from": "1957-06-01",
    "value": 500,
    "authority": "ar_2005_06 (p.22; notification not yet sourced)",
    "status": "to_verify"
   },
   {
    "from": "1962-12-31",
    "value": 1000,
    "authority": "ar_2005_06 (p.22; notification not yet sourced)",
    "status": "to_verify"
   },
   {
    "from": "1976-12-11",
    "value": 1600,
    "authority": "ar_2005_06 (p.22; notification not yet sourced)",
    "status": "to_verify"
   },
   {
    "from": "1985-09-01",
    "value": 2500,
    "authority": "ar_2005_06 (p.22; notification not yet sourced)",
    "status": "to_verify"
   },
   {
    "from": "1990-11-01",
    "value": 3500,
    "authority": "ar_2005_06 (p.22; notification not yet sourced)",
    "status": "to_verify"
   },
   {
    "from": "1994-10-01",
    "value": 5000,
    "authority": "epf_scheme_1952__para_2 (cl. (f); pre-2001 ceiling, notification not yet sourced; date and amount confirmed by ar_2005_06 p.22)",
    "status": "to_verify"
   },
   {
    "from": "2001-06-01",
    "value": 6500,
    "authority": "epf_scheme_1952__para_2 (cl. (f); 2001 notification not yet sourced; date and amount confirmed by ar_2005_06 p.22)",
    "status": "to_verify"
   },
   {
    "from": "2014-09-01",
    "value": 15000,
    "authority": "circ_2014-08-29_acturialwageceiling7738",
    "status": "verified",
    "note": "EPFO HO circular Co-ord/3(6)2011 dt 28.08.2014 forwarding MoLE notifications of 22.08.2014 (G.S.R. 609(E) EPF / 610(E) EDLI / EPS): ceiling Rs 6,500 -> Rs 15,000 from 01.09.2014"
   },
   {
    "from": "2026-05-29",
    "value": 15000,
    "authority": "so2702e_2026",
    "status": "verified",
    "note": "S.O. 2702(E) - first ceiling notified under CoSS s.2(89) for Chapter III"
   },
   {
    "from": "2026-09-17",
    "value": 25000,
    "authority": "so5109e_2026",
    "status": "verified",
    "note": "S.O. 5109(E) supersedes S.O. 2702(E)"
   }
  ]
 },
 "eps_higher_pension_threshold": {
  "label": "Threshold above which the extra 1.16% employer EPS contribution applies (joint-option members)",
  "unit": "INR per month",
  "segments": [
   {
    "from": "2014-09-01",
    "value": 15000,
    "authority": "so2061e_2023",
    "status": "verified",
    "note": "S.O. 2061(E) (retrospective from 01.09.2014); carried into EPS 2026 para 4(2) second proviso as a fixed 'fifteen thousand rupees', not linked to the notified ceiling"
   }
  ]
 },
 "pf_rate_standard": {
  "label": "EPF contribution rate (employer = employee)",
  "segments": [
   {
    "from": "1997-09-22",
    "value": "0.12",
    "authority": "epf_act_1952__sec_6 (proviso; Act 10 of 1998)",
    "status": "verified"
   },
   {
    "from": "2026-06-29",
    "value": "0.12",
    "authority": "epf_scheme_2026__para_18",
    "status": "verified"
   }
  ]
 },
 "pf_rate_reduced": {
  "label": "Reduced EPF rate for notified class of establishments",
  "segments": [
   {
    "from": "1997-09-22",
    "value": "0.10",
    "authority": "epf_act_1952__sec_6",
    "status": "verified"
   },
   {
    "from": "2026-06-29",
    "value": "0.10",
    "authority": "epf_scheme_2026__para_18",
    "status": "verified"
   }
  ]
 },
 "eps_rate": {
  "label": "Employer share diverted to Pension Fund",
  "segments": [
   {
    "from": "1995-11-16",
    "value": "0.0833",
    "authority": "eps_1995__para_3",
    "status": "verified"
   },
   {
    "from": "2026-06-29",
    "value": "0.0833",
    "authority": "eps_2026__para_4",
    "status": "verified",
    "note": "also S.O. 3580(E) dt 01.07.2026 (not yet in sources)"
   }
  ]
 },
 "eps_higher_extra_rate": {
  "label": "Additional employer EPS rate on wages above threshold for eligible joint-option members",
  "segments": [
   {
    "from": "2014-09-01",
    "value": "0.0116",
    "authority": "so2061e_2023",
    "status": "verified",
    "note": "S.O. 2061(E) dt 03.05.2023 deemed in force from 01.09.2014; EPS 2026 para 4(2)"
   }
  ]
 },
 "govt_eps_rate": {
  "label": "Central Government contribution to Pension Fund (of pay up to ceiling)",
  "segments": [
   {
    "from": "1995-11-16",
    "value": "0.0116",
    "authority": "eps_1995__para_3",
    "status": "verified"
   },
   {
    "from": "2026-06-29",
    "value": "0.0116",
    "authority": "eps_2026__para_4",
    "status": "verified"
   }
  ]
 },
 "edli_rate": {
  "label": "EDLI employer contribution",
  "segments": [
   {
    "from": "1976-08-01",
    "value": "0.005",
    "authority": "edli_1976__para_7",
    "status": "to_verify"
   },
   {
    "from": "2026-06-29",
    "value": "0.005",
    "authority": "edli_2026__para_5",
    "status": "to_verify",
    "note": "EDLI 2026 para 5(2): rate to be notified; continuity of 0.5% assumed until notification is sourced"
   }
  ]
 },
 "admin_charge_rate": {
  "label": "EPF administrative charges (employer, on PF wages)",
  "segments": [
   {
    "from": "2014-09-01",
    "value": "0.011",
    "authority": "circ_2017-03-22_wsufaadmcharges339592 (para 2 recital)",
    "status": "verified",
    "note": "1.10% until 31.12.2014, as recited in the 2017 circular; the earlier start date is not modelled"
   },
   {
    "from": "2015-01-01",
    "value": "0.0085",
    "authority": "circ_2017-03-22_wsufaadmcharges339592 (para 2; S.O. 323(E) dated 02.02.2015 recited in S.O. 827(E))",
    "status": "verified"
   },
   {
    "from": "2017-04-01",
    "value": "0.0065",
    "authority": "circ_2017-03-22_wsufaadmcharges339592 (encl. S.O. 827(E), 15.03.2017)",
    "status": "verified"
   },
   {
    "from": "2018-06-01",
    "value": "0.005",
    "authority": "circ_2018-05-29_wsuadmncharges4570 (encl. S.O. 2011(E), 21.05.2018)",
    "status": "verified"
   },
   {
    "from": "2026-06-29",
    "value": "0.005",
    "authority": "epf_scheme_2026__para_29",
    "status": "to_verify",
    "note": "para 29(1): percentage fixed by Central Government; continuity of S.O. 2011(E) assumed - no 2026 notification found yet"
   }
  ]
 },
 "admin_charge_minimum": {
  "label": "Minimum monthly administrative charges per establishment (with contributory members)",
  "unit": "INR",
  "segments": [
   {
    "from": "2014-09-01",
    "value": 500,
    "authority": "assumed",
    "status": "to_verify",
    "note": "pre-2017 minimum not checked"
   },
   {
    "from": "2017-04-01",
    "value": 500,
    "authority": "circ_2017-03-22_wsufaadmcharges339592 (S.O. 827(E))",
    "status": "verified",
    "note": "Rs 75 for non-functional establishments with no contributory member (not modelled)"
   },
   {
    "from": "2018-06-01",
    "value": 500,
    "authority": "circ_2018-05-29_wsuadmncharges4570 (S.O. 2011(E))",
    "status": "verified"
   }
  ]
 },
 "eps_age_limit": {
  "label": "Age after which no EPS contribution (superannuation)",
  "unit": "years",
  "segments": [
   {
    "from": "1995-11-16",
    "value": 58,
    "authority": "epf_act_1952__sec_2 (cl. ll)",
    "status": "verified"
   }
  ]
 },
 "coss_wage_exclusion_cap": {
  "label": "Share of 'all remuneration' that exclusions (a)-(i) may take before the excess is added back to wages",
  "segments": [
   {
    "from": "2025-11-21",
    "value": "0.5",
    "authority": "coss_2020__sec_2 (cl. 88, first proviso)",
    "status": "verified"
   }
  ]
 },
 "coss_in_kind_cap": {
  "label": "Remuneration in kind deemed part of wages up to this share of total wages",
  "segments": [
   {
    "from": "2025-11-21",
    "value": "0.15",
    "authority": "coss_2020__sec_2 (cl. 88, Explanation)",
    "status": "verified"
   }
  ]
 },
 "edli_min_benefit": {
  "label": "EDLI minimum assurance benefit",
  "unit": "INR",
  "segments": [
   {
    "from": "2018-02-15",
    "value": 250000,
    "authority": "edli_1976__para_22",
    "status": "verified",
    "note": "G.S.R. 170(E) dt 15.02.2018 (HO circular EDLI/Actuarial/18(3) dt 21.02.2018): first proviso to para 22(3)(i), in force for two years - the two-year pilot the CBT set on 12.04.2017"
   },
   {
    "from": "2020-02-15",
    "value": 250000,
    "authority": "edli_1976__para_22",
    "status": "verified",
    "note": "The 2018 minimum lapsed on 15.02.2020 and was restored with effect from that date by G.S.R. 299(E) dt 28.04.2021 (HO e-file 27058 dt 29.04.2021); for about 14 months no minimum was in force"
   },
   {
    "from": "2024-04-28",
    "value": 250000,
    "authority": "edli_1976__para_22",
    "status": "to_verify",
    "note": "G.S.R. 299(E) ran for three years and lapsed on 27.04.2024; a Gazette notification of 19.11.2024 renewed it (236th CBT minutes, item 29; agenda asked for effect from 28.04.2024). Number and effective date of the 2024 notification not yet seen"
   },
   {
    "from": "2026-06-29",
    "value": 250000,
    "authority": "edli_2026__para_21",
    "status": "verified"
   }
  ]
 },
 "edli_max_benefit": {
  "label": "EDLI maximum assurance benefit",
  "unit": "INR",
  "segments": [
   {
    "from": "2018-02-15",
    "value": 600000,
    "authority": "edli_1976__para_22",
    "status": "verified",
    "note": "Rs 6 lakh from 24.05.2016 (G.S.R. 543(E)); second proviso to para 22(3)(i) as re-enacted by G.S.R. 170(E) dt 15.02.2018"
   },
   {
    "from": "2021-04-28",
    "value": 700000,
    "authority": "edli_1976__para_22",
    "status": "verified",
    "note": "G.S.R. 299(E) dt 28.04.2021, in force for three years"
   },
   {
    "from": "2024-04-28",
    "value": 700000,
    "authority": "edli_1976__para_22",
    "status": "to_verify",
    "note": "Renewed by a Gazette notification of 19.11.2024 after lapsing on 27.04.2024 (236th CBT minutes, item 29); text not yet seen"
   },
   {
    "from": "2026-06-29",
    "value": 700000,
    "authority": "edli_2026__para_21",
    "status": "verified"
   }
  ]
 },
 "edli_balance_component_cap": {
  "label": "Cap on the 50%-of-average-balance component",
  "unit": "INR",
  "segments": [
   {
    "from": "2018-02-15",
    "value": 150000,
    "authority": "edli_1976__para_22",
    "status": "verified",
    "note": "G.S.R. 170(E) dt 15.02.2018: 50% of average balance subject to a ceiling of Rs 1,50,000"
   },
   {
    "from": "2021-04-28",
    "value": 175000,
    "authority": "edli_1976__para_22",
    "status": "verified",
    "note": "G.S.R. 299(E) dt 28.04.2021 (236th CBT agenda p.1200: 50% of balance, max Rs 1,75,000)"
   },
   {
    "from": "2026-06-29",
    "value": 175000,
    "authority": "edli_2026__para_21",
    "status": "verified"
   }
  ]
 },
 "edli_wage_multiplier": {
  "label": "Multiple of average monthly wages",
  "segments": [
   {
    "from": "2018-02-15",
    "value": 30,
    "authority": "edli_1976__para_22",
    "status": "verified",
    "note": "G.S.R. 170(E) dt 15.02.2018: average monthly wages multiplied by thirty"
   },
   {
    "from": "2021-04-28",
    "value": 35,
    "authority": "edli_1976__para_22",
    "status": "verified",
    "note": "G.S.R. 299(E) dt 28.04.2021: salary multiple 35 (HO e-file 27058 dt 29.04.2021)"
   },
   {
    "from": "2026-06-29",
    "value": 35,
    "authority": "edli_2026__para_21",
    "status": "verified"
   }
  ]
 },
 "eps_min_pension": {
  "label": "Minimum monthly member pension",
  "unit": "INR",
  "segments": [
   {
    "from": "1995-11-16",
    "value": 0,
    "authority": "eps_1995__para_12 (no general minimum modelled before 01.09.2014)",
    "status": "to_verify",
    "note": "minimums for existing members under para 12(3)-(5) are not modelled"
   },
   {
    "from": "2014-09-01",
    "value": 1000,
    "authority": "eps_1995__para_12",
    "status": "verified",
    "note": "G.S.R. 593(E) dt 19.08.2014, sub-para (7A) 'for the financial year 2014-15' (HO circular Actuarial/18(2)2008 Vol.III, Aug 2014)"
   },
   {
    "from": "2015-04-01",
    "value": 1000,
    "authority": "eps_1995__para_12",
    "status": "verified",
    "note": "Paid from April 2015 on MoLE letter R-15025/3/2007-SS.II dt 30.04.2015; the 2014-15 limit was removed from para 12 only by G.S.R. 603(E) dt 16.06.2016, which also made the minimum subject to commutation / return-of-capital deductions"
   },
   {
    "from": "2026-06-29",
    "value": 1000,
    "authority": "eps_2026__para_12 (sub-para (8))",
    "status": "verified",
    "note": "subject to deductions for commutation / return of capital and to reduced (early) pension, per the proviso"
   }
  ]
 },
 "regime": {
  "label": "Governing instrument set for EPF contributions",
  "segments": [
   {
    "from": "1952-11-01",
    "value": "EPF_ACT_1952",
    "authority": "epf_act_1952",
    "status": "verified"
   },
   {
    "from": "2025-11-21",
    "value": "COSS_SAVED_1952_SCHEMES",
    "authority": "coss_2020_indiacode",
    "status": "verified",
    "note": "S.O. 5319(E) dt 21.11.2025 (India Code footnote): bulk of CoSS in force; s.164(2)(b) saves EPF Scheme 1952 / EDLI 1976 for one year. EPS-related provisions commenced earlier on 03.05.2023 (S.O. 2060(E)); see conflicts register for the EPS 1995 saving-period question"
   },
   {
    "from": "2026-06-29",
    "value": "COSS_2026_SCHEMES",
    "authority": "epf_scheme_2026__para_1",
    "status": "verified"
   }
  ]
 }
};
