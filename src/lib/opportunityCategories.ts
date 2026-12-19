// How each opportunity category looks: its picture, icon and accent colour. Shared by the public and member pages.
import {
  Award, Banknote, Briefcase, Building2, Car, Clock, Factory, Film, Gem, HeartHandshake, Hotel, KeyRound, Landmark, Layers, Leaf, Map, Music, Package, Palette, PieChart, Plane,
  Repeat, Shield, Trophy, Wine, type LucideIcon,
} from "lucide-react";
import thumbRealEstate from "@/assets/opportunities/real_estate.jpg";
import thumbCommodities from "@/assets/opportunities/commodities.jpg";
import thumbAlternatives from "@/assets/opportunities/alternatives.jpg";
import thumbEsg from "@/assets/opportunities/esg.jpg";
import thumbFractionalPeVc from "@/assets/opportunities/fractional_pe_vc.jpg";
import thumbPrivateMarketPlatforms from "@/assets/opportunities/private_market_platforms.jpg";
import thumbCapitalProtectedNotes from "@/assets/opportunities/capital_protected_notes.jpg";
import thumbThematicsPackaged from "@/assets/opportunities/thematics_packaged.jpg";
import thumbCopyTrading from "@/assets/opportunities/copy_trading.jpg";
import thumbRoyalties from "@/assets/opportunities/royalties.webp";
import thumbBusinesses from "@/assets/opportunities/businesses.jpg";
import thumbMiniBonds from "@/assets/opportunities/mini_bonds.jpg";
import thumbTimepieces from "@/assets/opportunities/timepieces.jpg";
import thumbFineWine from "@/assets/opportunities/fine_wine.jpg";
import thumbArt from "@/assets/opportunities/art.jpg";
import thumbCollectibles from "@/assets/opportunities/collectibles.webp";
import thumbLuxuryAssets from "@/assets/opportunities/luxury_assets.jpg";
import thumbEntertainmentFinance from "@/assets/opportunities/entertainment_finance.jpg";
import thumbInsuranceInvestments from "@/assets/opportunities/insurance_investments.jpg";
import thumbSportsInvestments from "@/assets/opportunities/sports_investments.jpg";
import thumbLand from "@/assets/opportunities/land.webp";
import thumbRentToRent from "@/assets/opportunities/rent_to_rent.webp";
import thumbRentToSa from "@/assets/opportunities/rent_to_sa.webp";

export const categoryThumbnailMap: Record<string, string> = {
  real_estate: thumbRealEstate,
  land: thumbLand,
  rent_to_rent: thumbRentToRent,
  rent_to_sa: thumbRentToSa,
  commodities: thumbCommodities,
  alternatives: thumbAlternatives,
  esg: thumbEsg,
  fractional_pe_vc: thumbFractionalPeVc,
  private_market_platforms: thumbPrivateMarketPlatforms,
  capital_protected_notes: thumbCapitalProtectedNotes,
  thematics_packaged: thumbThematicsPackaged,
  copy_trading: thumbCopyTrading,
  royalties: thumbRoyalties,
  businesses: thumbBusinesses,
  mini_bonds: thumbMiniBonds,
  timepieces: thumbTimepieces,
  fine_wine: thumbFineWine,
  art: thumbArt,
  collectibles: thumbCollectibles,
  luxury_assets: thumbLuxuryAssets,
  entertainment_finance: thumbEntertainmentFinance,
  insurance_investments: thumbInsuranceInvestments,
  sports_investments: thumbSportsInvestments,
};

// Older category names still on some deals use the picture of the closest current one.
const SAME_AS: Record<string, string> = {
  overseas_property: "real_estate", uk_property: "real_estate", music_royalties: "royalties", collectibles_luxury: "collectibles", vehicles: "luxury_assets",
  private_equity: "fractional_pe_vc", private_business: "businesses", memorabilia: "collectibles", funds: "alternatives",
};
/** Icon, and the accent as a hue, so one set of styles suits every category. */
const LOOK: Record<string, [LucideIcon, number]> = {
  real_estate: [Building2, 217], land: [Map, 152], rent_to_rent: [KeyRound, 239], rent_to_sa: [Hotel, 190], commodities: [Package, 38], alternatives: [Gem, 271], esg: [Leaf, 158],
  fractional_pe_vc: [PieChart, 258], private_market_platforms: [Layers, 192], capital_protected_notes: [Shield, 347], thematics_packaged: [Landmark, 25], copy_trading: [Repeat, 174],
  royalties: [Music, 292], businesses: [Briefcase, 142], mini_bonds: [Banknote, 84], timepieces: [Clock, 32], fine_wine: [Wine, 352], art: [Palette, 330], collectibles: [Award, 245],
  luxury_assets: [Plane, 43], entertainment_finance: [Film, 280], insurance_investments: [HeartHandshake, 200], sports_investments: [Trophy, 18], vehicles: [Car, 5], companies: [Factory, 210],
};
export const categoryPicture = (c: string | null | undefined): string | undefined => categoryThumbnailMap[c ?? ""] ?? categoryThumbnailMap[SAME_AS[c ?? ""] ?? "alternatives"];
export function categoryLook(c: string | null | undefined): { icon: LucideIcon; hue: number; picture: string | undefined } {
  const [icon, hue] = LOOK[c ?? ""] ?? LOOK[SAME_AS[c ?? ""]] ?? [Gem, 217];
  return { icon, hue, picture: categoryPicture(c) };
}
