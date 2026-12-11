# Mongolian mining: operations, economics, environment (research for mining operations + safety data product)

Date: 2026-12-11. Extends §1 of `docs/superpowers/specs/2026-12-11-coal-custody-platform-design.md` (does not repeat the 2025 coal 90 Mt / USD 5.77B / 2022 theft / Palantir-at-OT points).
Confidence tags: [H] primary or official source, [M] reputable secondary, [L] single/low-quality source or conflicting. "NOT FOUND" means searched, not located.

## 0. Key takeaways

1. Mining is roughly a quarter of GDP, about 90-95% of exports, about 30% of budget revenue. Coal + copper dominate; 2026 is a boom year (coal exports passed 100 Mt by 2 Dec 2026).
2. Digital maturity is vendor-led and foreign: Micromine Pitram (Erdenet, OT), Modular Dispatch (SouthGobi), Sandvik AutoMine (OT underground), Seequent/Trigteq (Erdenet). The only domestic items found: Unitel's Nexmind (5G mining solutions) and the state cadastre (GAF AG, Germany). No autonomous open-pit haulage found anywhere in Mongolia.
3. Safety data is the thinnest layer publicly: no mining-specific fatality series found. National figure: 746 industrial accidents/acute poisonings, 73 deaths, 9.7 per 100,000 workers (Ministry of Labour, year unclear). A product that produces this data has a real gap to fill.
4. Biggest operational bottlenecks in 2026 are logistics and border, not mining: Ganqimaodu throughput fell to about 1,000 trucks/day from about 1,300 after Chinese facial-recognition rollout; Tavantolgoi-Khangi concession road closed 27 Oct 2026; Gashuunsukhait-Gantsmod rail link still under construction.
5. Regulation is moving: 2026 draft Minerals Law amendments (tabled 26 May 2026) would mandate closure plans + financial guarantees, a unified state sales-contract database, and electronic filing. Still a draft.

## 1. Sector size

### 1.1 Macro shares (sources disagree; use ranges)
| Metric | Value | Source | Conf. |
|---|---|---|---|
| Share of GDP | about 25% (2022); estimates 23.7-35% | EITI Mongolia country page https://api.eiti.org/mongolia ; EBRD 35% cited by GBR https://www.gbreports.com/contents/mongolia-mining-2025/ | M |
| Share of exports | 91.9% mineral products 2022 (NSO via EITI report); 95% Jan-Apr 2026 | https://api.eiti.org/sites/default/files/2024-02/Mongolia%20EITI%202022%20Reconciliation%20Report%20in%20ENG.pdf ; https://en.sxcoal.com/news/detail/2059532908641226753 | H/M |
| Share of budget revenue | 28.9% (2021); over 30% (2022) | same EITI PDF; EITI country page | H |
| Mining GDP growth Q1 2026 | +33.6% (national GDP +7.9%) | Sxcoal link above (cites Ministry of Economic Development) | M |
| Jan-Apr 2026 trade | exports USD 6.81B (+61%), 95% mining; copper conc exports USD 3.08B (+124%) | Sxcoal link above | M |
| 2022 export mix | coal 51.8%, copper conc 21.8%, gold 8.9% | EITI 2022 PDF | H |

Quote (EITI 2022 report): "the share of mineral products in total exports is 91.9%".

### 1.2 Production by commodity
| Commodity | Latest figure | Source | Conf. |
|---|---|---|---|
| Coal (output) | 37.3 Mt (2022); 2026 Jan-Apr 38.3 Mt (+42%); Jan-May 46.45 Mt (+54.1%); Oct 2026 alone 12.7 Mt | EITI 2022 PDF; Sxcoal; https://www.argusmedia.com/en/news-and-insights/latest-market-news/2841386-mongolia-coal-output-surges-54pc-on-year-in-jan-may ; https://www.mrpam.gov.mn/news/736 | H/M |
| Coal (exports) | 2024: 83.7 Mt; 2025: 90.02 Mt (customs/Mongolian Coal Association); Jan-Sep 2026: 86.17 Mt; >100 Mt by 2 Dec 2026 | https://www.mysteel.net/news/5109865-mongolias-2025-coal-exports-top-annual-target-set-new-record-high ; https://english.news.cn/asiapacific/20261202/a2bc3260af4c4c5788a5fe08c64b8a25/c.html | M |
| Copper conc | 1.19 Mt (2022); 2026 Jan-Apr 798 kt (+29.5%) | EITI 2022 PDF; Sxcoal | H/M |
| Oyu Tolgoi copper in conc | 345 kt in 2025 (+61%); target about 500 ktpa 2028-2036 | https://www.riotinto.com/news/releases/2025/update-on-oyu-tolgoi-mine-plan (search summary of Rio results) | M |
| Gold | 19.4 t (2022, MRPAM). Mongolbank bought 16.3 t in 2025 (-0.7%) | EITI PDF; https://english.news.cn/20260102/8bf207d639fd44ccaf5a9654c9cf85ae/c.html | H/M |
| Iron ore | ore 7.66 Mt + conc 1.73 Mt (2022); Oct 2025 exports 733 kt | EITI PDF; https://www.sxcoal.com/en/news/detail/1988044864372314113 | H/M |
| Fluorspar | ore 122.9 kt + conc 24.5 kt (2022). 2025 tonnage NOT FOUND | EITI PDF | H |
| Zinc conc | 399.6 kt (2022, MMHI table; another EITI table says 199.3 kt: internal conflict) | EITI PDF | L |
| Uranium | no production. Orano/MonAtom JV Badrakh Energy: construction began at Zuuvch-Ovoo (2026), about 2,500 tU/yr nominal, ISR, first production 2028 (some say 2030). 13 deposits, 192,241 t geological reserves (2022) | https://world-nuclear-news.org/articles/orano-starts-construction-at-mongolia-uranium-project ; EITI PDF | M |
| Licenses | 2,875 valid mining+exploration licences, 7.65 Mha = 4.9% of territory (31 Oct 2026) | https://www.mrpam.gov.mn/news/736 | H |

Conflict flag: Xinhua gives 83.9 Mt for 2025 exports; customs, Mysteel, Sxcoal all give 90.02 Mt. Xinhua is probably an older planned/partial figure. Use 90.02 [M]. 2025 customs type split: bituminous 79.96 Mt, other 3.59 Mt, anthracite 0.41 Mt (Mysteel).

### 1.3 Major mines/operators (top-15 not completable from open sources; gaps marked)
| Mine | Operator / owner | Commodity | Output | Method | Fleet |
|---|---|---|---|---|---|
| Oyu Tolgoi | Oyu Tolgoi LLC; Rio Tinto operator, Government of Mongolia holds a minority stake (stake % from background knowledge, not verified here) | Cu-Au | 345 kt Cu in conc 2025 | Open pit (depleting) + underground block cave (Panel 0 done; Panel 2N first drawbell Aug 2025) | OT maintenance tender: ">80 units from Caterpillar, Komatsu and Liebherr" (https://admin.ot.mn/en/auction-new/supply-of-mining-equipment-overhaul-and-maintenance-services); 8 Tonly 91 t battery-swap trucks on trial; Sandvik order about USD 28.3M (8 LH410 + 7 LH515i + 2 LH517i loaders, 2 TH551i trucks) |
| Erdenet | Erdenet Mining Corp (state-Russia JV; ownership from background knowledge) | Cu-Mo | 47.1 Mt ore mined, 39.9 Mt processed (2025) | Open pit | BelAZ + Pitram integration with BelAZ payload/fuel systems (older source) |
| Tavan Tolgoi (Tsankhi, Tsankhi West) | Erdenes Tavan Tolgoi JSC (ETT, state) | Coking + thermal coal | exports 28.7 Mt 2025; 2026 plan 35 Mt; 50 Mt in 2027; 12.6 Mt via exchange | Open pit | NOT FOUND; BelAZ shipped 3 batches to ETT consortium by 2020, >200 BelAZ in Mongolia (2020, Belarus govt) |
| Ukhaa Khudag | Energy Resources LLC (Mongolian Mining Corp, HKEX 975) | Hard coking coal | MMC sold 8.22 Mt washed coal 2025, avg USD 82.2/t, revenue USD 823.4M | Open pit; contractor Thiess | CAT 785C seen (undated) |
| Baruun Naran | Khangad Exploration (MMC majority) | Coking coal | in MMC totals | Open pit | NOT FOUND |
| Shivee-Ovoo | Shivee Ovoo JSC | Thermal lignite | about 2.5 Mtpa 2025 (GEM tracker) [L] | Open pit | NOT FOUND |
| Baganuur | Baganuur JSC | Thermal lignite | 4.4 Mt (2022) | Open pit | NOT FOUND |
| Aduunchuluun | Dornod | Thermal coal | 0.45 Mt plan 2025 [L] | Open pit | NOT FOUND |
| Boroo | Steppe Gold | Au | 38.6 koz sold 9M 2025 | Open pit | "fleet upgrades" mentioned |
| Bayan Khundii | Erdene Resource Dev (50%) / MMC (50%) | Au | design up to 85 koz/yr; commercial production 14 Sep 2025 | Open pit | NOT FOUND |
| Zuuvch-Ovoo | Badrakh Energy (Orano/MonAtom) | U | not yet producing | ISR | n/a |
Not covered (NOT FOUND/not searched): Tsagaan Suvarga, iron ore and fluorspar mines, Nalaikh, Khushuut, Tolkhin, other top-15 entries. Next step: MRPAM annual licence-holder production table or ETT/MMC annual reports.

Sources: https://www.mongolianminingjournal.com/a/74878 (ETT), https://mrem.bernama.com/viewsm.php?idm=53774 (MMC), https://www.gem.wiki/Shivee_Ovoo_mine , https://en.wikipedia.org/wiki/Baganuur_Coal_Mine , https://www.gem.wiki/Aduunchuluun_Coal_Mine , https://finance.yahoo.com/news/mmc-completes-first-gold-pour-144914259.html .

## 2. Operations

- Autonomous haulage: NOT FOUND at any Mongolian open pit. Autonomy at OT is underground: Sandvik AutoMine ("first time automation technology has been implemented in any part of the Oyu Tolgoi operation"). Rio's autonomous haul fleet (>130 trucks) is in the Pilbara. https://www.riotinto.com/en/mn/about/innovation/automation
- Electrification pilot: Rio + SPIC Qiyuan battery-swap trial, eight Tonly 91 t trucks for tailings dam rehab and topsoil, running since Oct 2025. https://www.riotinto.com/en/news/releases/2025/rio-tinto-and-chinas-state-power-investment-corporation-launch-battery-swap-truck-trial-fleet-at-oyu-tolgoi-mine
- Truck models: Komatsu 930E / CAT 793 in Mongolia: NOT FOUND. Confirmed brands: BelAZ (BelAZ-7513 "most popular", >200 units, 2020), CAT 785C at UHG, Cat/Komatsu/Liebherr at OT. https://www.belarus.by/en/business/business-news/belarusian-belaz-trucks-to-work-in-gobi-desert_i_118164.html
- Availability/utilisation norms, fuel burn: NOT FOUND publicly. Use industry norms with a clear label in mock data (do not cite as Mongolian).
- Climate: Thiess reports winter to minus 40 C at Ukhaa Khudag plus summer dust storms; Stantec notes +39 to -31 C seasonal and diurnal swings at OT. https://thiess.com/projects/ukhaa-khudag-uhg-coal-mine ; https://www.stantec.com/en/projects/canada-projects/o/oyu-tolgoi-project-hugo-dummett-mine.html . Coal output peaks Oct-Dec (EITI 2022 PDF: "In October-December, coal production and sales are the highest").
- Power: winter peak 1,803.2 MW (2025), demand growing 6-8%/yr energy, about 10% capacity; OT-funded 220 kV Zes-Oyu switchyard commissioned Aug 2026 enabling parallel running with Inner Mongolia grid and up to +80 MW winter imports; thermal shortage warned for winter 2026-27 (https://ikon.mn/fslides/3pjn ; https://www.thestar.com.my/aseanplus/aseanplus-news/2026/09/23/thermal-energy-shortage-expected-in-mongolia-this-winter) [M]. Tavan Tolgoi power plant status: NOT FOUND.
- Safety incident (very relevant): 29 Oct 2026 seismic event at OT caused a rockfall in a temporary storage zone adjacent to the production area; no structural impact on the cave; phased restart after safety reviews; injured count disputed (Rio: three hurt, two still treated; OT LLC initially said 15). https://www.riotinto.com/en/mn/news/releases/2026/update-on-oyu-tolgoi-seismic-event ; https://www.engineeringnews.co.za/article/rio-tinto-pauses-oyu-tolgoi-underground-copper-mine-after-seismic-event-2026-10-29 [M]
- OSH backdrop: ILO briefing note on OSH in mining (shortfalls in data collection, inspection) https://www.ilo.org/publications/mongolia-briefing-note-occupational-safety-and-health-mining ; MLSP 2026 campaign https://mlsp.gov.mn/eng/content/detail/2071 ; Ikon.mn: of 693 geology/mining organisations inspected, 53.9% rated medium or high risk (https://ikon.mn/n/3s7p) [M, snippet only].

## 3. Logistics (coal)

- Road: Tavan Tolgoi/Tsagaan Khad to Gashuunsukhait-Ganqimaodu is the main route. ETT used about 1,144 vehicles/day in Dec 2025; transport cost USD 10.5/t to Gantsmod (lowest to date; above USD 100/t in 2021-22). ETT 2025 exports 28.7 Mt: 27.3 Mt via Gashuunsukhait-Gantsmod, 1.4 Mt via Khangi-Mandal; 4 Mt in Dec 2025 record. https://www.mongolianminingjournal.com/a/74878
- Rail: Tavan Tolgoi-Gashuunsukhait, 233 km, opened Sept 2022, 30-50 Mt capacity, planned about USD 8/t vs USD 32/t trucks, 16 Progress Rail locomotives, 1,520 mm gauge. https://www.enca.com/business/mongolia-completes-rail-crossing-china-boost-coal-exports ; ETT moved 2 Mt by rail in four months (Oct 2025) https://www.mysteel.net/news/5102390-mongolias-ett-ships-2-mln-t-of-coal-via-tavan-tolgoi-gashuun-sukhait-railway
- Gashuunsukhait-Gantsmod cross-border rail: agreement 14 Feb 2025, ratified 27 Mar 2025, groundbreaking 14 May 2025, 32.6 km, T-beams complete Oct 2026, no opening date; 30 Mt/yr cited. https://www.thestar.com.my/news/world/2026/10/16/t-beam-installation-completed-on-2nd-china-mongolia-cross-border-railway ; https://cabinet.gov.mn/en/10702.html
- Zuunbayan-Khangi: NOT FOUND (no status located). Khangi-Mandal border link has capacity limits (ETT article above).
- 2026 bottlenecks: (a) Ganqimaodu throughput fell to just over 1,000 trucks/day from about 1,300 after Chinese in-vehicle facial recognition and upgrade works (Aug); network outage 8 Aug cut clearances from 2,568 to 1,740 across three ports; trucker road blockade 1 Jul. (b) Tavantolgoi-Manlai-Khangi 477 km concession road closed from 27 Oct 2026 by the Ministry of Road and Transport, damage on about 250 km. https://www.mysteel.net/news/5146474-mongolia-suspends-road-transport-on-key-coal-corridor-to-china ; https://www.mysteel.net/news/5130314-mysteel-mongolian-coal-truckers-block-key-road-slowing-clearance-at-ganqimaodu ; https://www.mysteel.net/news/5135910-flash-network-outage-disrupts-mongolian-coal-truck-clearance [M]
- Demand side: China imported 39.37 Mt Mongolian coal Jan-Apr 2026 (+60.7%), 26% of its coal imports; 67% coking. Targets: 95 Mt 2026, 100 Mt 2027, 105 Mt 2028, 110 Mt 2029 (PM, 8 May). Sxcoal link in §1.
- MSE exchange: ETT forward-contract auctions with lots, tonnage, minimum USD price (e.g. Nov 2025 coking coal 20 lots / 128,000 t at USD 76.2 minimum; Oct 2025 washed coking lot 6,400 t to Caofeidian at USD 165.6). 12.6 Mt sold via exchange in 2025, 49% of Dec 2025 exports. https://mse.mn/en/coal_trading/3578
- AGV smart-checkpoint: no new 2026 source found beyond spec §1; treat as unverified here.

## 4. Environment and community

- Water: OT draws from the saline Gunii Hooloi aquifer. Rio says about 6.8 billion m3, recycling above 80% target, and use under 20% of the aquifer over 40 years (company claims, unverified) https://www.riotinto.com/sustainability/environment-nature/water ; Jackson 2018 notes state-approved 870 L/s (OT 2009 agreement) https://www.water-alternatives.org/index.php/alldoc/articles/vol11/v11issue2/440-a11-2-7/file ; mining about 13% of national water demand, South Gobi a water-insecurity hotspot (ADB 2026). Kherlen River transfer feasibility study: Rio paid USD 3M in 2025 (London Mining Network, advocacy source) https://londonminingnetwork.org/2026/05/blue-in-the-face-demanding-compliance-oyu-tolgoi-mongolia/ [L].
- Dust: Ail Bayan coal piles show wind erosion; Tavan Tolgoi dust confined to mine, attributed to water spraying (soil moisture at Ail Bayan about half) (Kim et al. 2024, §7).
- Land: about 100,000 ha degraded by coal and gold mining, "only a very small part" restored (ADB 2026, https://www.adb.org/sites/default/files/publication/1135006/esg-assessment-mongolia-mining-sector.pdf).
- Tailings: ADB says dam failures have occurred, linked to weak enforcement and transparency.
- Soil/water 2024 sampling near OT and ETT herder households: coal-area soils exceed limits for Ni, Cu, Zn, As; one hazardous-category site next to a coal operation; most well water fresh at OT (502-799 mg/L) (Gagarinova et al. 2025, §7).
- Herders: land is state property and licences override customary use; no legal recognition of herder land rights; no mandatory stakeholder engagement process (ADB 2026).
- Legal duties: EIA Law (2012) with general/detailed/cumulative EIA; revised EIA Regulation (Govt Decision No. 58, 8 Feb 2023) widens the Environmental Management Plan to social impact (https://pwc.com/mn/en/tax_alerts/tax_alert_02_2024.html ); Law on Minerals requires an environmental protection plan and rehabilitation duties with a deposit (one practitioner source says 50% annual deposit; verify). ADB says no mandatory closure plans and weak EIA enforcement. Draft 2026 amendments would mandate closure plans (updated every 3-5 years) and financial guarantees (https://www.mongoliaweekly.org/post/mongolia-minerals-law-amendments-2026, an AI-assisted translation of a draft, status: not enacted) [L-M].
- EITI Mongolia: latest report 2024 EITI Report published 1 Dec 2025; validation 2022 score 70 "Moderate"; reports include rehabilitated area by company (EITI 2022 PDF). https://api.eiti.org/mongolia

## 5. Digitalisation and procurement

- State: Computerized Mining Cadastre System (CMCS), built by GAF AG (World Bank + BGR funded), map, licence status, ten special-area categories, document downloads only (https://cmcs.mrpam.gov.mn/CMCS). Online licence applications and open-bidding (since end 2022) via tender.gov.mn per Norton Rose Fulbright https://www.nortonrosefulbright.com/en/knowledge/publications/486a416f/mining-in-mongolia-ten-things-to-know . e-Mongolia link to mining: NOT FOUND. Vision 2050 digital governance in mining (same source).
- Mines: Micromine Pitram at OT and Erdenet (https://www.mining.com/web/micromine-implements-its-fleet-management-and-mine-control-solution-pitram-at-one-of-the-worlds-largest-copper-gold-mines-oyu-tolgoi/); Modular Dispatch at SouthGobi (older); Seequent + Trigteq data digitisation at Erdenet since 2018 (vendor claims: 8 Mt more ore, manual tasks halved) https://www.seequent.com/advancing-mongolian-mining-erdenet-trigteq-and-seequents-partnership/ ; Erdenet AI-supported procurement transparency https://www.insider.mn/?p=1945 ; OT predictive maintenance AI said to avert about USD 12M of failures (Mongolian press snippet, unverified) [L]; Unitel's Nexmind 5G mining solutions (automated driving, GPS) shown at Mining Week 2025 (gogo.mn snippet) [L].
- Local IT vendors: Nexmind (Unitel group) found; others (Datacom, Mobicom 5G mining) only mentioned as 5G context. No Mongolian SaaS for mine safety found, so the niche looks open [L].
- Procurement: Revised Law on Procurement of Goods, Works and Services with State and Local Property Funds, adopted 16 June 2023, fully electronic via tender.gov.mn, State Procurement Agency oversight (https://pwc.com/mn/en/tax_alerts/tax_alert_05_2024.html ). SOE-specific thresholds: NOT FOUND. OT runs its own supplier portal https://admin.ot.mn/en/auction-new (private, not under the public law). Cabinet plan to cut SOE count by 30% from 2027 (investfuture.ru, unverified).

## 6. Open data for mock data / integration
| Source | URL | Format / access | Notes |
|---|---|---|---|
| NSO | https://www.1212.mn/en | web DB tables; formats and API not documented on homepage; has "Government Integrated Database" and Metadata DB | verify PxWeb-style export manually [L] |
| MRPAM monthly stats | https://invest.mrpam.gov.mn/public/pages/715/2025.11.stat.report.eng.pdf (pattern YYYY.M.stat.report.eng.pdf) | PDF (image-heavy, hard to parse) | licences, coal prod/sales/exports, prices; live page https://www.mrpam.gov.mn/news/736 |
| MRPAM cadastre | https://cmcs.mrpam.gov.mn/CMCS | map + docs; no dataset download (2021 RGI: no geodata download) | scraping needs legal check |
| EITI Mongolia | http://www.eitimongolia.mn ; http://ereporting.eitimongolia.mn ; contracts https://www.iltodgeree.mn | open policy, .csv/.xls/.json downloads, API principle | bulk tax gaps per validation |
| EITI reports PDF | https://api.eiti.org/sites/default/files/2024-02/Mongolia%20EITI%202022%20Reconciliation%20Report%20in%20ENG.pdf | PDF, 148 pp, tables of company payments, production, rehab | |
| MSE coal trading | https://mse.mn/en/coal_trading/3578 ; auction schedule PDFs under /uploads/auction_schedules/ | HTML + PDF, per-auction lots/min price/result; no bulk feed found | good for realistic lot data |
| Customs (GACA) | monthly releases via press (Mysteel, Sxcoal); customs.gov.mn open dataset NOT FOUND | | |
| Mongolbank | https://www.mongolbank.mn | trade balance reviews PDF; gold purchases monthly | |
| USGS Mongolia | https://www.usgs.gov/centers/national-minerals-information-center/mongolia | annual tables | iron ore 2024: 7.5 Mt, USD 598M |
| Law texts | https://legalinfo.mn/en | HTML, unofficial English | |
Mock-data realism hints: ETT about 1,144 trucks/day, Ganqimaodu 710-1,300 trucks/day, MSE forward lot = 6,400 t (80 lots = 512,000 t; 20 lots = 128,000 t), coal price USD 40-165/t by grade.

## 7. Academic and analytical papers
| Title | Authors | Year | Finding | Link |
|---|---|---|---|---|
| Monitoring Aeolian Erosion from Surface Coal Mines in the Mongolian Gobi Using InSAR Time Series Analysis | Kim J., Amgalan B., Bulkhbai A. | 2024 (Remote Sensing 16(21):4111) | Sentinel-1 2017-22; Ail Bayan dust follows wind; Tavan Tolgoi confined (water spraying); fine dust can reach NE Asia in 2-3 days | https://www.mdpi.com/2072-4292/16/21/4111 |
| Environmental conditions in the mining areas of the Umnugovi province of Mongolia | Gagarinova O. et al. | 2025 (MJGG 62(46)) | 2024 sampling >20 water, >30 soil; coal-area soils exceed MAC for Ni, Cu, Zn, As; OT area wells fresh | https://doi.org/10.5564/mjgg.v62i46.4093 |
| Abstracting Water to Extract Minerals in Mongolia's South Gobi Province | Jackson S.L. | 2018 (Water Alternatives 11(2)) | OT water infrastructure vs herder wells; approved 870 L/s | https://www.water-alternatives.org/index.php/alldoc/articles/vol11/v11issue2/440-a11-2-7/file |
| Mongolia Mining: Licensed Tenure or Commons Grabbing | not captured | 2025 (Int. J. of the Commons) | 40 herder households interviewed summer 2024; dust storms, lost pasture | https://storage.googleapis.com/jnl-up-j-ijc-files/journals/1/articles/1467/684171f5f2d09.pdf [authors/year unverified] |
| ESG Assessment of Mongolia's Mining Sector | ADB | Mar 2026 | no mandatory closure plans, weak EIA enforcement, 100,000 ha degraded | https://www.adb.org/sites/default/files/publication/1135006/esg-assessment-mongolia-mining-sector.pdf |
| Rule of Law Assessment in Environmental Governance of the Mongolian Mining Sector | UNDP | undated | legal gaps | https://www.undp.org/sites/g/files/zskgke326/files/migration/mn/Rule-of-Law-Assessment-in-Environmental-Governance-of-the-Mongolian-Mining-Sector-English.pdf |
| Mongolia briefing note: OSH in mining | ILO | n.d. | data and inspection gaps | https://www.ilo.org/publications/mongolia-briefing-note-occupational-safety-and-health-mining |
| Desert Dust and Health: Central Asian review and steppe case study | n/a | 2017 | Khanbogd dust-trap case | https://pmc.ncbi.nlm.nih.gov/articles/PMC5707981/ |
| Groundwater Assessment of the Southern Gobi Region | World Bank | 2010 | most SGR coal mines are open pits; water mainly for dust control | https://documents1.worldbank.org/curated/en/734471468323712803/pdf/627890REPLACEM07018020110Box361493B.pdf |
Also found, not read: OT underground papers at ACG/UWA (e.g. https://papers.acg.uwa.edu.au/p/2645_43_Hanani/), IMWA 2026 Bazardorj OT water paper https://www.imwa.info/docs/imwa_2026/IMWA2026_Bazardorj_41.pdf .

## 8. Gaps to close before design freeze
Mine-level fatality/incident data; haul-truck models and availability norms at ETT/MMC; 2025 full-year gold, iron, fluorspar, zinc tonnages; SOE procurement thresholds; Zuunbayan-Khangi rail status; NSO table IDs and export formats; the 1212.mn and customs APIs. Suggest scout pass on mongolianminingjournal.com, ETT/MMC annual reports (hkexnews 2026/0317), and a manual walk of 1212.mn.
