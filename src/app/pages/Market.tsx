import { Navigate, useParams } from "react-router-dom";
import { Radio } from "lucide-react";
import { big, change, money, useCoins } from "@/alerts/data";
import { RISK_LINE } from "../legal";
import { useSession } from "../session";
import { useTicker, weekReading } from "../ticker";
import { CoinBadge, Pill, RangeBar, tone, WeekChart } from "../visuals";
import { Caution, Group, Loading, Problem, Row, Screen } from "../ui";

/** One coin, open to everyone. Members can go on to its signals. */
export default function Market() {
  const { id } = useParams(), q = useTicker(), c = q.data?.coins.find((x) => x.id === id), member = useSession().state === "yes";
  if (q.isLoading) return <Screen><Loading /></Screen>;
  if (!q.data) return <Screen><Problem text="Up-to-date prices aren't available right now." retry={() => void q.refetch()} /></Screen>;
  if (!c) return <Navigate to="/" replace />;
  const week = weekReading(c);
  return (
    <Screen>
      <div className="flex items-center gap-4"><CoinBadge symbol={c.symbol} size={56} /><div><h1 className="display text-2xl font-bold">{c.name}</h1><p className="text-muted-foreground">{c.symbol}</p></div></div>
      <div className="flex flex-wrap items-end gap-3"><p className="display text-4xl font-bold tabular-nums">{money(c.gbp)}</p><p className="pb-1"><Pill value={c.change_24h} /> <span className="text-sm text-muted-foreground">in 24 hours</span></p></div>
      {c.spark_usd && c.spark_usd.length > 1 && <section className="fp-card p-5"><WeekChart points={c.spark_usd} /></section>}
      {week && <section className="fp-card p-5"><h2 className="display text-lg font-semibold">{week.text}</h2><p className="mb-5 mt-1 text-sm text-muted-foreground">Between its lowest and highest price of the last seven days.</p><RangeBar {...week} /></section>}
      <dl className="grid grid-cols-2 gap-3">
        {c.change_7d != null && <div className="fp-card p-4"><dt className="text-sm text-muted-foreground">Change in 7 days</dt><dd className="display mt-1 text-xl font-semibold tabular-nums" style={{ color: tone(c.change_7d) }}>{change(c.change_7d)}</dd></div>}
        {c.market_cap != null && <div className="fp-card p-4"><dt className="text-sm text-muted-foreground">Market value</dt><dd className="display mt-1 text-xl font-semibold tabular-nums">{big(c.market_cap, "£")}</dd></div>}
      </dl>
      {member && <Tracked id={c.id} name={c.name} />}
      <Caution>{RISK_LINE}</Caution>
      <p className="text-sm text-muted-foreground">Powered by <a href={`https://www.coingecko.com/en/coins/${c.id}`} target="_blank" rel="noreferrer" className="underline">CoinGecko</a>.</p>
    </Screen>
  );
}
function Tracked({ id, name }: { id: string; name: string }) {
  const { data } = useCoins();
  return data?.some((x) => x.id === id) ? <Group><Row to={`/investor/crypto-alerts/${id}`} icon={Radio} label={`${name} signals`} detail="Past signals and a longer chart" /></Group> : null;
}
