// The sourcing network (2026-12-21): who originates, lists, brokers and finances alternative-asset deals, per FlowPulse
// category. Built from the administrator's research directory. Every address was opened on 2026-12-21:
//   reads "open"     the homepage answered and named the business
//   reads "blocked"  the business is real but its site turns away automated readers: a person visits, the scraper doesn't
//   site null        named in the research, address not confirmed: look it up (web_research) before relying on it
// Roles say how to use a source. Only marketplaces, auctions and originators with an open site are searched by the
// scraper (scrapeTargets, merged into directory.ts). The rest are people to approach or tools to check against.
// Being listed means "known to the market", never that a deal is sound or that the firm is authorised.

export type Role =
  | "marketplace"   // lists live deals that anyone can see
  | "auction"       // auction house or timed sales: completed prices are evidence
  | "originator"    // finds or controls deals before they are advertised (often off-market)
  | "intermediary"  // adviser, broker or corporate finance house: approach for mandates and introductions
  | "manager"       // fund or asset manager: co-investment, secondaries, market evidence
  | "intelligence"  // data and research tools, usually by subscription: evidence, not deals
  | "association";  // trade bodies and networks: member lists lead to originators
export type Reads = "open" | "blocked";

export interface Source {
  name: string;
  site: string | null;
  cats: string[];
  role: Role;
  reads?: Reads;
  /** A strand within a category, for the markets FlowPulse files under a wider heading (private credit under alternatives). */
  theme?: string;
  note: string;
}

const S = (name: string, site: string | null, cats: string[], role: Role, note: string, extra: Partial<Source> = {}): Source => ({ name, site, cats, role, note, ...extra });
const BLOCKED: Partial<Source> = { reads: "blocked" };

export const NETWORK: Source[] = [
  // ── Real estate: off-market specialists and marketplaces ──
  S("Offlisted", "offlisted.co.uk", ["real_estate", "land"], "originator", "Off-market property and land found against a buyer's brief, including private landowner approaches."),
  S("REalyse Marketplace", "realyse.com", ["real_estate"], "marketplace", "Private off-market opportunities and buyer requirements, with permission-based disclosure for confidential mandates."),
  S("Nimbus Maps", "nimbusmaps.co.uk", ["real_estate", "land"], "intelligence", "Finds off-market residential and commercial property and sites from ownership and planning data."),
  S("TOM (UK off-market marketplace)", null, ["real_estate"], "marketplace", "UK off-market property marketplace. tom.co.uk is an unrelated insurer: confirm the address first."),
  S("Mclains Commercial", "mclains.co.uk", ["real_estate", "land"], "originator", "Exclusive off-market property, land and development stock."),
  S("Amco", "amcomanagement.co.uk", ["real_estate"], "originator", "Off-market commercial and residential investment deals (amcocommercial.co.uk now leads here)."),
  S("RGS Properties", "rgsproperties.co.uk", ["real_estate"], "originator", "Bespoke property sourcing, including off-market assets."),
  S("The Sourcing Vault", "thesourcingvault.co.uk", ["real_estate"], "marketplace", "Vetted property deals packaged by sourcers. Check each sourcer's own redress scheme membership."),
  S("DealSourcer", "dealsourcer.com", ["real_estate", "land", "rent_to_rent"], "marketplace", "Packaged deals: development land, portfolios and ready-made rent-to-rent."),
  S("NRLA Landlord Property Exchange", null, ["real_estate", "rent_to_rent"], "marketplace", "Off-market landlord sales and tenanted property, run with the National Residential Landlords Association (nrla.org.uk)."),
  // Commercial property and larger transactions
  S("CoStar", "costar.com", ["real_estate"], "intelligence", "Commercial property intelligence, investment listings and off-market discovery. Subscription.", BLOCKED),
  S("Rightmove Commercial", "rightmove.co.uk", ["real_estate", "land"], "marketplace", "Commercial property, land and development listings."),
  S("Searchland", "searchland.co.uk", ["land", "real_estate"], "intelligence", "Site identification, planning applications and land intelligence."),
  S("Property Market Intel", "propertymarketintel.com", ["real_estate", "land"], "intelligence", "Ownership, title, land mapping and off-market sourcing data."),
  S("EG Propertylink", null, ["real_estate"], "marketplace", "UK commercial property listings and investment opportunities (Estates Gazette)."),
  S("Savills", "savills.co.uk", ["real_estate", "land", "overseas_property"], "intermediary", "Commercial, residential, rural, development and investment property; capital markets teams."),
  S("JLL", "jll.co.uk", ["real_estate"], "intermediary", "Institutional property investment and capital markets.", BLOCKED),
  S("CBRE", "cbre.co.uk", ["real_estate"], "intermediary", "Commercial real estate and investment opportunities.", BLOCKED),
  S("Colliers", "colliers.com", ["real_estate"], "intermediary", "Investment property, development and commercial assets.", BLOCKED),
  S("Knight Frank", "knightfrank.co.uk", ["real_estate", "land", "overseas_property"], "intermediary", "Private and institutional property transactions."),
  S("Allsop", "allsop.co.uk", ["real_estate"], "auction", "Property auctions and investment property: results are completed-sale evidence."),

  // ── Land ──
  S("AgriLand", null, ["land"], "originator", "Farmland, forestry and rural investment sourcing, including off-market, for funds and private investors."),
  S("Northern Trust (land)", "northerntrust.co.uk", ["land"], "originator", "Buys strategic residential and commercial land; joint ventures and promotion agreements."),
  S("Muller Property Group", "muller-property.co.uk", ["land"], "originator", "Strategic land promotion and development."),
  S("Prime Plots", "primeplots.co.uk", ["land"], "marketplace", "Strategic land transactions and development land."),
  S("Wells McFarlane", "wellsmcfarlane.co.uk", ["land"], "intermediary", "Land promotion and planning-led development."),
  S("Bidwells", "bidwells.co.uk", ["land", "real_estate"], "intermediary", "Rural, agricultural, science and technology property and land."),
  S("Strutt & Parker", "struttandparker.com", ["land", "real_estate"], "intermediary", "Estates, farms, forestry and rural property."),
  S("Brown&Co", "brown-co.com", ["land"], "intermediary", "Rural property, agriculture, land and development."),
  S("BPS Surveyors", "bps-surveyors.co.uk", ["land"], "intermediary", "Rural property and land consultancy."),
  S("Landmark", "landmark.co.uk", ["land", "real_estate"], "intelligence", "Property and land information for site acquisition and due diligence."),

  // ── Rent to rent, HMO and serviced accommodation (an operating agreement, not ownership) ──
  S("TenantMarket", "tenantmarket.co.uk", ["rent_to_rent", "rent_to_sa"], "marketplace", "Rent-to-rent marketplace: HMO, serviced accommodation and landlord opportunities."),
  S("R2R Deals", "r2rdeals.co.uk", ["rent_to_rent", "rent_to_sa"], "marketplace", "Rent-to-rent, serviced accommodation and lease-option opportunities."),
  S("The Deal Board", "thedealboard.co.uk", ["rent_to_rent", "rent_to_sa"], "marketplace", "Rent-to-rent and serviced accommodation deals negotiated with landlords."),
  S("Stayful", "stayful.co.uk", ["rent_to_sa"], "originator", "Landlord contacts and rent-to-SA opportunities for short-let operators."),
  S("Dream Property Sourcing", null, ["rent_to_sa"], "originator", "Rent-to-serviced-accommodation sourcing."),
  S("Neon Road", "neonroad.co.uk", ["rent_to_sa"], "originator", "Rent-to-SA deal sourcing."),
  S("Your Lettings UK", null, ["rent_to_sa"], "originator", "R2SA and B2SA deal sourcing."),
  S("A2Z Properties", "a2zproperties.co.uk", ["rent_to_sa"], "originator", "Rent-to-rent serviced accommodation sourcing and management."),
  S("J&J Stays", "jjstays.co.uk", ["rent_to_rent", "rent_to_sa"], "originator", "Buy-to-let, rent-to-rent, HMO and serviced accommodation sourcing."),

  // ── Private markets: private equity, venture and growth ──
  S("Maven Capital Partners", "mavencp.com", ["fractional_pe_vc", "private_market_platforms", "businesses", "real_estate"], "manager", "Deal-by-deal private equity and property, often off-market; Investor Partners network is for professional clients."),
  S("Connection Capital", "connectioncapital.co.uk", ["fractional_pe_vc", "private_market_platforms"], "manager", "Private equity deals, syndication and funds normally reserved for institutions."),
  S("London Stock Exchange Private Funds", null, ["private_market_platforms"], "marketplace", "Private funds discovery platform for professional investors and intermediaries."),
  S("Republic Europe", "europe.republic.com", ["fractional_pe_vc", "private_market_platforms"], "marketplace", "Private company equity, crowdfunding and a secondary market in private shares.", BLOCKED),
  S("Crowdcube", "crowdcube.com", ["fractional_pe_vc"], "marketplace", "Private company equity raises."),
  S("YourVC (formerly Growthdeck)", "yourvc.co.uk", ["fractional_pe_vc"], "marketplace", "Growth capital in private businesses; growthdeck.com now leads here."),
  S("SFC Capital", "sfccapital.com", ["fractional_pe_vc"], "manager", "Early-stage SEIS/EIS investment."),
  S("SyndicateRoom", "syndicateroom.com", ["fractional_pe_vc"], "manager", "Angel syndication; check what is currently offered."),
  S("UK Business Angels Association", "ukbaa.org.uk", ["fractional_pe_vc"], "association", "Trade body for angel and early-stage investing: its members are angel networks and syndicates."),
  S("UK Private Capital (formerly BVCA)", "ukprivatecapital.co.uk", ["fractional_pe_vc", "private_market_platforms"], "association", "Private equity and venture capital managers; bvca.co.uk now leads here."),
  S("Beauhurst", "beauhurst.com", ["fractional_pe_vc", "businesses"], "intelligence", "Private company data, fundraisings and ownership. Subscription."),
  S("Dealroom", "dealroom.co", ["fractional_pe_vc", "thematics_packaged"], "intelligence", "Company, investor and funding intelligence."),
  S("PitchBook", "pitchbook.com", ["fractional_pe_vc", "private_market_platforms", "businesses"], "intelligence", "Private equity, venture and M&A transaction data. Subscription.", BLOCKED),
  S("Axial", "axial.net", ["businesses", "private_market_platforms"], "marketplace", "Private M&A deal network, mostly North American lower mid-market.", BLOCKED),

  // ── Private credit, property debt and asset-backed lending (filed under alternatives) ──
  S("ASK Partners", "askpartners.co.uk", ["alternatives", "real_estate"], "manager", "Curated UK real estate debt.", { theme: "Private credit" }),
  S("CapitalRise", "capitalrise.com", ["alternatives", "real_estate"], "marketplace", "Property development lending.", { theme: "Private credit" }),
  S("CrowdProperty", "crowdproperty.com", ["alternatives", "real_estate"], "marketplace", "SME property development loans.", { theme: "Private credit" }),
  S("Proplend", "proplend.com", ["alternatives", "real_estate"], "marketplace", "Commercial property-backed lending.", { theme: "Private credit" }),
  S("Kuflink", "kuflink.com", ["alternatives", "real_estate"], "marketplace", "Property-backed lending and development finance.", { theme: "Private credit" }),
  S("Folk2Folk", "folk2folk.com", ["alternatives"], "marketplace", "Secured business lending, mainly rural and regional; FCA-authorised peer-to-peer platform.", { theme: "Private credit" }),
  S("Assetz Capital", "assetzcapital.co.uk", ["alternatives"], "marketplace", "SME, property and business lending.", { theme: "Private credit" }),
  S("Teybridge Capital", "teybridgecapital.com", ["alternatives", "commodities", "mini_bonds"], "originator", "Individually secured trade and commodity transactions and receivables.", { theme: "Trade finance" }),
  S("3S Capital Partners", null, ["alternatives", "commodities"], "manager", "Trade finance fund for smaller traders; Dutch subsidiary of 3S Money.", { theme: "Trade finance" }),
  S("Omni Bridgeway", "omnibridgeway.com", ["alternatives", "insurance_investments"], "manager", "Litigation, arbitration and legal-asset finance worldwide.", { theme: "Litigation finance" }),
  S("M&G Private Markets", "mandg.com", ["alternatives"], "manager", "Structured finance: receivables, asset-backed and royalty-related strategies with banks and specialty lenders.", { theme: "Receivables" }),
  S("Muzinich & Co", "muzinich.com", ["alternatives"], "manager", "Private credit and aviation debt, equity and structured finance.", { theme: "Aviation" }),

  // ── Commodities ──
  S("The Royal Mint", "royalmint.com", ["commodities"], "marketplace", "Physical gold, silver and platinum."),
  S("BullionVault", "bullionvault.com", ["commodities"], "marketplace", "Allocated physical bullion with live trading prices."),
  S("GoldCore", "goldcore.com", ["commodities"], "marketplace", "Physical precious metals and storage."),
  S("BullionByPost", "bullionbypost.co.uk", ["commodities"], "marketplace", "Investment-grade bullion with published buy-back prices.", BLOCKED),
  S("Baird & Co", "bairdmint.com", ["commodities"], "marketplace", "Refiner, wholesale bullion and investment products."),
  S("Atkinsons Bullion", "atkinsonsbullion.com", ["commodities"], "marketplace", "Gold, silver, platinum and palladium."),
  S("Gresham House", "greshamhouse.com", ["commodities", "esg", "land"], "manager", "Real assets and natural capital: forestry, sustainable agriculture, renewables."),
  S("Fermat Capital Management", null, ["insurance_investments", "alternatives"], "manager", "US manager of catastrophe bonds and insurance-linked securities.", { theme: "Insurance-linked" }),

  // ── ESG, renewables, natural capital and energy infrastructure ──
  S("Trillion Impact", "trillionimpact.com", ["esg", "infrastructure_energy", "real_estate"], "originator", "Off-market deals in renewables, infrastructure, real estate and technology, from brokers, introducers and scouts."),
  S("Fundsurfer", "fundsurfer.com", ["esg"], "marketplace", "Private investment introductions and impact projects."),
  S("Octopus Energy Generation", "octopusenergygeneration.com", ["esg", "infrastructure_energy"], "manager", "Renewable energy and energy infrastructure."),
  S("Bridges Fund Management", "bridgesfundmanagement.com", ["esg", "fractional_pe_vc"], "manager", "Sustainable and impact private equity and property."),
  S("Sustainable Ventures", "sustainableventures.co.uk", ["esg", "fractional_pe_vc"], "manager", "Climate technology ventures."),
  S("Turquoise International", null, ["esg"], "intermediary", "Climate technology venture capital and corporate finance."),
  S("Foresight Group", "foresight.group", ["esg", "infrastructure_energy", "fractional_pe_vc"], "manager", "Infrastructure, renewable energy and private equity; foresightgroup.eu now leads here."),
  S("Downing", "downing.co.uk", ["esg", "infrastructure_energy"], "manager", "Renewable energy, infrastructure and private markets."),
  S("Thrive Renewables", "thriverenewables.co.uk", ["esg", "infrastructure_energy"], "manager", "Renewable project development and investment."),
  S("Infracapital", "infracapital.co.uk", ["infrastructure_energy", "esg"], "manager", "Infrastructure, energy transition and digital infrastructure.", { theme: "Digital infrastructure" }),
  // Carbon markets: a credit is a certificate for a reduction or removal, not a share in the project.
  S("Puro.earth", "puro.earth", ["esg"], "marketplace", "Engineered carbon removal credits; bilateral deals with accredited suppliers.", { theme: "Carbon markets" }),
  S("Climate Impact X", "climateimpactx.com", ["esg"], "marketplace", "Carbon credit marketplace, auctions and exchange.", { ...BLOCKED, theme: "Carbon markets" }),
  S("Abatable", "abatable.com", ["esg"], "intelligence", "Carbon markets, project intelligence and sourcing.", { theme: "Carbon markets" }),
  S("BeZero Carbon", "bezerocarbon.com", ["esg"], "intelligence", "Carbon credit ratings.", { theme: "Carbon markets" }),
  S("Sylvera", "sylvera.com", ["esg"], "intelligence", "Carbon project ratings and data.", { theme: "Carbon markets" }),
  S("Carbonfuture", "carbonfuture.earth", ["esg"], "marketplace", "Durable carbon removal and tracking.", { theme: "Carbon markets" }),
  S("Carbonplace", "carbonplace.com", ["esg"], "intelligence", "Carbon market settlement infrastructure.", { theme: "Carbon markets" }),
  // Battery storage, grid and digital infrastructure
  S("Cragside Energy", null, ["infrastructure_energy", "esg"], "originator", "Grid-scale battery storage and renewables developer; sold a Dyce battery project to Centrica in 2022.", { theme: "Battery storage" }),
  S("Electric Land", "electricland.com", ["infrastructure_energy", "land"], "originator", "Powered land, energy and data-centre sites; electricland.co.uk now leads here.", { theme: "Digital infrastructure" }),
  S("Land Bank", "thelandbank.co.uk", ["land", "infrastructure_energy"], "originator", "Land buyers and origination for development and infrastructure.", { theme: "Battery storage" }),
  S("Innova", "innova.co.uk", ["infrastructure_energy", "esg"], "originator", "Buys operational and development-stage renewable projects; joint ventures.", { theme: "Battery storage" }),
  S("Solos Power", "solospower.com", ["infrastructure_energy"], "originator", "Relationship-led, often off-market energy infrastructure origination.", { theme: "Battery storage" }),
  S("DigitalBridge", "digitalbridge.com", ["infrastructure_energy"], "manager", "Global digital infrastructure.", { theme: "Digital infrastructure" }),
  S("Cordiant Capital", "cordiantcap.com", ["infrastructure_energy"], "manager", "Data centres, towers and fibre.", { theme: "Digital infrastructure" }),

  // ── Fractional ownership: check whether buyers get legal co-ownership, a beneficial interest, shares or a contract ──
  S("London Trade Art", "londontradeart.co.uk", ["art"], "marketplace", "Fractional artwork through Art Shares and joint ownership agreements."),
  S("Crestvale Assets", "crestvaleassets.com", ["art", "alternatives"], "marketplace", "Fractional art and other alternative assets."),
  S("Masterworks", "masterworks.com", ["art"], "marketplace", "Fractional interests in artwork through securities: a different legal product from co-ownership."),
  S("Rally", "rallyrd.com", ["collectibles", "luxury_assets"], "marketplace", "Fractional collectibles and memorabilia (US securities)."),
  S("Catawiki", "catawiki.com", ["collectibles", "luxury_assets", "art", "timepieces"], "auction", "Weekly specialist auctions across collectibles, luxury, art and watches.", BLOCKED),
  S("Christie's", "christies.com", ["art", "timepieces", "fine_wine", "luxury_assets", "collectibles"], "auction", "Art, watches, jewellery, wine and private sales. Christie's Art Finance lends against art, watches, wine and cars."),
  S("Sotheby's", "sothebys.com", ["art", "timepieces", "fine_wine", "luxury_assets", "collectibles"], "auction", "Art, jewellery, watches, luxury and private sales."),
  S("Phillips", "phillips.com", ["timepieces", "art"], "auction", "Watches, contemporary art and design."),
  S("Bonhams", "bonhams.com", ["art", "timepieces", "luxury_assets", "collectibles"], "auction", "Classic cars, watches, art, jewellery and collectibles."),
  S("Unbolted", "unbolted.com", ["luxury_assets", "art", "alternatives"], "originator", "Lends against luxury assets and art: borrowers needing liquidity can become sellers.", { theme: "Asset-backed lending" }),

  // ── Royalties and intellectual property ──
  S("Royalty Exchange", "royaltyexchange.com", ["royalties"], "marketplace", "Music, film and trademark royalties for sale with earnings histories and bids."),
  S("ANote Music", "anotemusic.com", ["royalties"], "marketplace", "Music catalogue shares with a secondary market."),
  S("SongVest", "songvest.com", ["royalties"], "marketplace", "Fractional music royalty interests."),
  S("Kobalt", "kobaltmusic.com", ["royalties"], "manager", "Music publishing and rights administration.", BLOCKED),
  S("Concord / BMG", "bmg.com", ["royalties", "entertainment_finance"], "manager", "Music publishing, recordings and catalogue acquisitions; concord.com now leads to bmg.com."),
  S("Reservoir Media", "reservoir-media.com", ["royalties"], "manager", "Music publishing and catalogue acquisitions."),
  S("Primary Wave", "primarywave.com", ["royalties"], "manager", "Music catalogues and publishing rights.", BLOCKED),
  S("HarbourView Equity Partners", "harbourviewequity.com", ["royalties", "entertainment_finance"], "manager", "Music and entertainment IP."),
  S("Royalty Pharma", "royaltypharma.com", ["royalties"], "manager", "Biopharmaceutical royalty acquisitions.", { theme: "Life-science royalties" }),
  S("DRI Healthcare", "drihealthcare.com", ["royalties"], "manager", "Healthcare royalties.", { theme: "Life-science royalties" }),
  S("XOMA", "xoma.com", ["royalties"], "manager", "Biotech royalty interests.", { theme: "Life-science royalties" }),

  // ── Fine wine and whisky ──
  S("Cult Wines", "wineinvestment.com", ["fine_wine"], "manager", "Fine wine investment and portfolio management."),
  S("WineCap", "winecap.com", ["fine_wine"], "manager", "Fine wine portfolios."),
  S("Bordeaux Index", "bordeauxindex.com", ["fine_wine"], "marketplace", "Fine wine and spirits trading; LiveTrade two-way prices."),
  S("Liv-ex", "liv-ex.com", ["fine_wine"], "intelligence", "Trade exchange: real bids, offers and trade prices, the best evidence for wine."),
  S("Berry Bros. & Rudd", "bbr.com", ["fine_wine"], "marketplace", "Merchant and broking."),
  S("Farr Vintners", "farrvintners.com", ["fine_wine"], "marketplace", "Fine wine dealing."),
  S("Lay & Wheeler", "laywheeler.com", ["fine_wine"], "marketplace", "Merchant, cellar management and sourcing.", BLOCKED),
  S("Cask Trade", "casktrade.com", ["fine_wine"], "marketplace", "Whisky cask marketplace.", { theme: "Whisky" }),
  S("WhiskyInvestDirect", "whiskyinvestdirect.com", ["fine_wine"], "marketplace", "Physical maturing whisky with live trading.", { theme: "Whisky" }),
  S("Mark Littler", "marklittler.com", ["fine_wine"], "intermediary", "Whisky and cask broking and valuations.", { theme: "Whisky" }),
  S("The Whisky Exchange", "thewhiskyexchange.com", ["fine_wine"], "marketplace", "Rare whisky and spirits.", { ...BLOCKED, theme: "Whisky" }),
  S("Whisky Auctioneer", "whiskyauctioneer.com", ["fine_wine"], "auction", "Whisky auctions.", { theme: "Whisky" }),
  S("Scotch Whisky Auctions", "scotchwhiskyauctions.com", ["fine_wine"], "auction", "Rare whisky auctions.", { theme: "Whisky" }),

  // ── Art ──
  S("Artsy", "artsy.net", ["art"], "marketplace", "Gallery listings.", BLOCKED),
  S("Artnet", "artnet.com", ["art"], "intelligence", "Auctions and price database.", BLOCKED),
  S("Artprice", "artprice.com", ["art"], "intelligence", "Auction results and valuations."),
  S("Burgundy Capital", null, ["art"], "intermediary", "Art finance and lending advisory."),

  // ── Timepieces ──
  S("WatchCollecting", "watchcollecting.com", ["timepieces"], "auction", "Online watch auctions with results."),
  S("Chrono24", "chrono24.co.uk", ["timepieces"], "marketplace", "International watch marketplace (asking prices).", BLOCKED),
  S("Subdial", "subdial.com", ["timepieces"], "marketplace", "Watch marketplace and market data."),
  S("Watchfinder", "watchfinder.co.uk", ["timepieces"], "marketplace", "Pre-owned watches; its buying prices show the trade bid."),
  S("Watches of Knightsbridge", "watchesofknightsbridge.com", ["timepieces"], "auction", "Specialist watch auctions.", BLOCKED),

  // ── Collectibles and luxury assets ──
  S("Ewbank's", "ewbankauctions.co.uk", ["collectibles", "luxury_assets", "art", "timepieces"], "auction", "Memorabilia, trading cards, games, watches, art and classic cars."),
  S("Spink", "spink.com", ["collectibles"], "auction", "Coins, stamps, banknotes, medals and autographs."),
  S("Warwick & Warwick", "warwickandwarwick.com", ["collectibles"], "auction", "Coins, stamps, medals and banknotes."),
  S("Harmers of London", "harmers.com", ["collectibles"], "auction", "Rare stamps."),
  S("Cadmore Auctions", null, ["collectibles", "timepieces"], "auction", "Watches, jewellery, coins and militaria."),
  S("Goldin", "goldin.co", ["collectibles"], "auction", "Sports cards and memorabilia."),
  S("Fanatics Collect", "fanaticscollect.com", ["collectibles"], "marketplace", "Trading cards and memorabilia.", BLOCKED),
  S("Collecting Cars", "collectingcars.com", ["luxury_assets"], "auction", "Collector car auctions.", BLOCKED),
  S("Car & Classic", "carandclassic.com", ["luxury_assets"], "marketplace", "Classic and specialist vehicles.", BLOCKED),
  S("Historics", "historics.co.uk", ["luxury_assets"], "auction", "Classic and collector vehicles.", BLOCKED),
  S("RM Sotheby's", "rmsothebys.com", ["luxury_assets"], "auction", "High-value collector cars and private sales."),
  S("Broad Arrow", "broadarrowauctions.com", ["luxury_assets"], "auction", "Collector car auctions."),

  // ── Entertainment finance ──
  S("Film London Production Finance Market", "filmlondon.org.uk", ["entertainment_finance"], "association", "Introduces film producers to financiers, funds and private investors."),
  S("Principal Film Finance", "principalfilmfinance.com", ["entertainment_finance"], "originator", "Tax-credit, pre-sale and production lending."),
  S("Planet X", "planetx.co.uk", ["entertainment_finance"], "originator", "Production finance against tax credits and pre-sales."),
  S("Media House Partners", null, ["entertainment_finance"], "intermediary", "Named in research; no firm of this name was found on 2026-12-21. Confirm it exists before using."),
  S("Rockwater Media", null, ["entertainment_finance"], "intermediary", "Film and TV finance, gap funding and equity."),
  S("Allegro Finance", null, ["entertainment_finance"], "originator", "Senior secured lending to film and TV producers."),
  S("Independent Film Financing & Consultancy", null, ["entertainment_finance"], "intermediary", "Film finance relationships and structuring."),

  // ── Insurance-linked ──
  S("Leadenhall Capital Partners", "leadenhallcp.com", ["insurance_investments"], "manager", "London manager: life and non-life insurance risk, catastrophe bonds, insurance private credit."),
  S("AIR Asset Management", "airam.co.uk", ["insurance_investments"], "manager", "Institutional life settlement portfolios."),
  S("EEA Life Settlements", "eealifesettlements.com", ["insurance_investments"], "manager", "Life settlement funds."),
  S("Twelve Securis", "twelvesecuris.com", ["insurance_investments"], "manager", "Insurance-linked securities; Twelve Capital and Securis now share this address."),

  // ── Sports ──
  S("Tifosy", "tifosy.com", ["sports_investments"], "intermediary", "Sports investment advisory, M&A and capital."),
  S("Blackbridge", "blackbridge.co.uk", ["sports_investments"], "intermediary", "Football club acquisitions, minority stakes, off-market football M&A."),
  S("Intermezzo Sports", "intermezzosports.com", ["sports_investments"], "intermediary", "Football club investment and acquisitions."),
  S("Pinto Capital", null, ["sports_investments"], "intermediary", "London sports M&A adviser across the English football pyramid since 2015; partnered with Marex on club finance."),
  S("EFS Sports", "efssports.com", ["sports_investments"], "intermediary", "Sporting investments and acquisitions."),
  S("Oakwell Sports", "oakwellsports.com", ["sports_investments"], "intermediary", "Sports corporate finance, M&A and fundraising."),
  S("BGB Weston", "bgbweston.com", ["sports_investments"], "intermediary", "Sports finance and rights securitisation."),
  S("SMRF Capital", "smrfcapital.com", ["sports_investments"], "manager", "Sports media rights financing."),
  S("ALK Capital", "alkcapital.com", ["sports_investments"], "manager", "Sports and media ownership."),
  S("Network.FC", "networkfc.com", ["sports_investments"], "marketplace", "Football club acquisition and investment marketplace."),
  S("Arctos Partners", "arctospartners.com", ["sports_investments"], "manager", "Professional sports franchise stakes."),
  S("Bruin Capital", "bruincapital.com", ["sports_investments"], "manager", "Sports, media and technology."),
  S("RedBird Capital Partners", "redbirdcap.com", ["sports_investments"], "manager", "Sports and entertainment private equity.", BLOCKED),
  S("Owners Group", "ownersgroup.co.uk", ["sports_investments"], "marketplace", "Racehorse shares (ownership syndicates, not investment funds)."),
  S("Highclere Thoroughbred Racing", null, ["sports_investments"], "marketplace", "Racehorse syndicates."),
  S("Elite Racing Club", "eliteracingclub.co.uk", ["sports_investments"], "marketplace", "Racing club ownership."),

  // ── Businesses: sales, M&A and succession ──
  S("Business Sale Report", "business-sale.com", ["businesses"], "marketplace", "Owner and broker listings, distressed businesses and an off-market company database."),
  S("Daltons Business", "daltonsbusiness.com", ["businesses", "rent_to_sa"], "marketplace", "UK businesses and franchises for sale."),
  S("BusinessesForSale.com", "businessesforsale.com", ["businesses"], "marketplace", "UK and international businesses for sale.", BLOCKED),
  S("Rightbiz", "rightbiz.co.uk", ["businesses"], "marketplace", "UK businesses and commercial opportunities.", BLOCKED),
  S("Hilton Smythe", "hiltonsmythe.com", ["businesses"], "intermediary", "Business sales and valuations.", BLOCKED),
  S("Transworld Business Advisors", "tworld.com", ["businesses"], "intermediary", "Business brokerage and M&A.", BLOCKED),
  S("Christie & Co", "christie.com", ["businesses", "rent_to_sa"], "intermediary", "Hospitality, healthcare and leisure business sales."),
  S("K3 Advisory", "k3advisorygroup.com", ["businesses"], "intermediary", "Corporate finance, M&A and restructuring; k3capitalgroup.com now leads here."),
  S("FRP Advisory", "frpadvisory.com", ["businesses"], "intermediary", "Corporate finance, distressed assets and business sales.", BLOCKED),
  S("Clearwater International", "clearwatercf.com", ["businesses"], "intermediary", "Mid-market M&A.", BLOCKED),
  S("Cavendish", "cavendish.com", ["businesses"], "intermediary", "Corporate finance and M&A."),
  S("Begbies Traynor", "begbies-traynorgroup.com", ["businesses"], "intermediary", "Insolvency and restructuring: distressed business sales.", { theme: "Distressed" }),
  S("Interpath", "interpath.com", ["businesses"], "intermediary", "Restructuring and corporate finance.", { theme: "Distressed" }),
  S("Oaklins", "oaklins.com", ["businesses"], "intermediary", "International mid-market M&A network."),

  // ── Notes, structured products and copy trading: regulated financial products, not alternative assets ──
  S("The International Stock Exchange (TISE)", "tisegroup.com", ["mini_bonds", "alternatives"], "intelligence", "Specialist debt listings, including aircraft SPVs."),
  S("UK Structured Products Association", "ukspassociation.co.uk", ["capital_protected_notes"], "association", "Directory of structured product manufacturers."),
  S("Future Value Consultants", "futurevc.co.uk", ["capital_protected_notes"], "intelligence", "Independent structured product research and valuations."),
  S("Structured Edge", "structurededge.co.uk", ["capital_protected_notes"], "intelligence", "UK structured product database."),
  S("Structured Retail Products", "structuredretailproducts.com", ["capital_protected_notes"], "intelligence", "Issuer and distribution intelligence."),
  S("eToro", "etoro.com", ["copy_trading"], "marketplace", "Social and copy trading."),
  S("ZuluTrade", "zulutrade.com", ["copy_trading"], "marketplace", "Strategy copying."),
  S("Darwinex", "darwinex.com", ["copy_trading"], "marketplace", "Trader-linked investment products.", BLOCKED),

  // ── Litigation finance (filed under alternatives) ──
  S("Therium", "therium.com", ["alternatives"], "manager", "Litigation investment and capital advisory (Therium Capital Advisors is on the same site).", { theme: "Litigation finance" }),
  S("AxiaFunder", "axiafunder.com", ["alternatives"], "marketplace", "Litigation investment marketplace.", { theme: "Litigation finance" }),
  S("Balance Legal Capital", "balancelegalcapital.com", ["alternatives"], "manager", "Commercial disputes and class actions.", { theme: "Litigation finance" }),
  S("Ashdown Litigation Partners", "ashdownlp.com", ["alternatives"], "intermediary", "Introduces professional investors to legal claims.", { theme: "Litigation finance" }),
  S("Exton Advisors", "extonadvisors.com", ["alternatives"], "intermediary", "Litigation finance advisory, co-funding and secondaries.", { theme: "Litigation finance" }),

  // ── Aviation and shipping (filed under alternatives) ──
  S("Ionic Aviation", "ionicaviation.com", ["alternatives", "luxury_assets"], "intermediary", "Private aircraft and family-office aviation finance.", { theme: "Aviation" }),
  S("Investec Aviation Finance", "investec.com", ["alternatives"], "manager", "Aircraft lending, funds and leasing.", { ...BLOCKED, theme: "Aviation" }),
  S("Marine Capital", "marine-capital.co.uk", ["alternatives"], "manager", "Direct investment in ships and marine assets.", { theme: "Shipping" }),
  S("Tufton", "tufton.com", ["alternatives"], "manager", "Maritime investment.", { theme: "Shipping" }),
  // ── Africa (addresses opened 2026-12-27) ──
  S("Strauss & Co", "straussart.co.za", ["art", "fine_wine"], "auction", "South Africa's leading art auction house: African modern and contemporary art, and wine. Results are sale evidence.", { theme: "Africa" }),
  S("Aspire Art", "aspireart.net", ["art"], "auction", "South African auctions of African modern and contemporary art.", { theme: "Africa" }),
  S("Stephan Welz & Co", "swelco.co.za", ["art", "collectibles", "luxury_assets"], "auction", "South African auctions of art, jewellery, watches and collectables.", { theme: "Africa" }),
  S("Arthouse Contemporary", "arthouse-ng.com", ["art"], "auction", "Lagos auctions of Nigerian and West African art.", { theme: "Africa" }),
  S("Circle Art Agency", "circleartagency.com", ["art"], "intermediary", "Nairobi gallery for East African modern and contemporary art.", { theme: "Africa" }),
  S("Piasa", "piasa.fr", ["art"], "auction", "Paris auctions, including African contemporary art and design.", { theme: "Africa" }),
  S("Artcurial", "artcurial.com", ["art", "collectibles"], "auction", "Paris auctions, with sales of African and Moroccan art.", { theme: "Africa" }),
  S("Knight Frank Zambia", "zm.knightfrank.com", ["land", "real_estate", "overseas_property"], "intermediary", "Commercial farms and estates in Zambia, with asking prices.", { theme: "Africa" }),
  S("Property24 Zambia", "property24.co.zm", ["land", "overseas_property"], "marketplace", "Farms, land and homes for sale in Zambia.", { theme: "Africa" }),
  S("Property24 Kenya", "property24.co.ke", ["land", "overseas_property"], "marketplace", "Land and homes for sale in Kenya.", { theme: "Africa" }),
  S("Private Property", "privateproperty.co.za", ["land", "overseas_property"], "marketplace", "Farms, smallholdings and homes across South Africa.", { theme: "Africa" }),
  S("Africa Estate", "africaestate.co.za", ["land"], "intermediary", "South African farm agents. Their quarterly report gives registered farm sale prices a hectare by province.", { theme: "Africa" }),
  S("Vleissentraal", "vleissentraal.co.za", ["land"], "auction", "South African farm, livestock and game auctions.", { theme: "Africa" }),
  S("Agrisell", "agrisell.co.za", ["land"], "marketplace", "Farms for sale in South Africa.", { theme: "Africa" }),
  S("Pam Golding Properties", "pamgolding.co.za", ["overseas_property", "land"], "intermediary", "Homes, wine farms and estates in southern Africa.", { theme: "Africa" }),
  S("Seeff", "seeff.com", ["overseas_property", "land"], "intermediary", "Homes and farms in South Africa and its neighbours.", { theme: "Africa" }),
  S("Lambaland", "lambaland.com", ["land"], "marketplace", "Farms and land for sale in Zambia, priced in kwacha.", { theme: "Africa" }),
  S("Central Estates Zambia", "centralestates.org", ["land"], "intermediary", "Farms for sale in Zambia.", { theme: "Africa" }),
  S("Homenet Zambia", "homenetzambia.com", ["land", "overseas_property"], "marketplace", "Farms and homes for sale in Zambia.", { theme: "Africa" }),
  S("Propertybook", "propertybook.co.zw", ["overseas_property", "land"], "marketplace", "Property for sale in Zimbabwe. Check the kind of title before anything else.", { theme: "Africa" }),
  S("Property.co.zw", "property.co.zw", ["overseas_property", "land"], "marketplace", "Property for sale in Zimbabwe. Check the kind of title before anything else.", { theme: "Africa" }),
  S("Nigeria Property Centre", "nigeriapropertycentre.com", ["overseas_property", "land"], "marketplace", "Homes and land for sale and rent in Nigeria.", { theme: "Africa" }),
  S("Meqasa", "meqasa.com", ["overseas_property", "land"], "marketplace", "Homes and land for sale and rent in Ghana.", { theme: "Africa" }),
  S("Mubawab", "mubawab.ma", ["overseas_property", "land"], "marketplace", "Homes and land for sale in Morocco.", { theme: "Africa" }),
  S("PropertyPro Nigeria", "propertypro.ng", ["overseas_property", "land"], "marketplace", "Homes and land for sale in Nigeria.", { theme: "Africa", ...BLOCKED }),
  S("Rand Refinery", "randrefinery.com", ["commodities"], "intelligence", "South African gold refinery, a place to have African gold tested.", { theme: "Africa" }),
  S("Ghana Gold Board (GoldBod)", "goldbod.gov.gh", ["commodities"], "intelligence", "Ghana's gold authority. Check every Ghana gold seller's licence here.", { theme: "Africa" }),
  S("Gemfields", "gemfields.com", ["commodities", "luxury_assets"], "originator", "Miner of Zambian emeralds and Mozambican rubies, sold by its own auctions to approved buyers.", { theme: "Africa" }),
  S("South African Gold Coin Exchange", "sagoldcoin.co.za", ["commodities", "collectibles"], "marketplace", "Krugerrands and South African coins.", { theme: "Africa" }),
  S("Kimberley Process", "kimberleyprocess.com", ["commodities", "luxury_assets"], "intelligence", "The scheme that certifies rough diamonds, with its list of member countries.", { theme: "Africa" }),
];

/** Sites the scraper may search for live deals in a category: open listing sites only, never advisers or data tools. */
export function scrapeTargets(category: string): string[] {
  return [...new Set(NETWORK.filter((s) => s.site && s.reads !== "blocked" && s.cats.includes(category) && (s.role === "marketplace" || s.role === "auction" || s.role === "originator")).map((s) => s.site!))];
}

/** The agent's view of the network, filtered. Words match name, note and theme. */
export function findSources(f: { category?: string; theme?: string; role?: Role; words?: string }, limit = 25): Source[] {
  const words = (f.words ?? "").toLowerCase().split(/\s+/).filter((w) => w.length > 2);
  const theme = f.theme?.toLowerCase();
  return NETWORK.filter((s) => (!f.category || s.cats.includes(f.category)) && (!f.role || s.role === f.role) && (!theme || (s.theme ?? "").toLowerCase().includes(theme))
    && (!words.length || words.some((w) => `${s.name} ${s.note} ${s.theme ?? ""}`.toLowerCase().includes(w))))
    // Deal sources first, then those to approach, then evidence.
    .sort((a, b) => RANK[a.role] - RANK[b.role])
    .slice(0, limit);
}
const RANK: Record<Role, number> = { originator: 0, marketplace: 1, auction: 2, intermediary: 3, manager: 4, association: 5, intelligence: 6 };

/** Themes in the network, for the agent's tool description. */
export const THEMES = [...new Set(NETWORK.flatMap((s) => (s.theme ? [s.theme] : [])))];
