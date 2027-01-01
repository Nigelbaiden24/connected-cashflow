import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { isEmbedded } from "@/lib/embed";
import { useToast } from "@/hooks/use-toast";
import { ANNUAL_PRICE } from "@/lib/investorPlan";

const INCLUDED: [string, string[]][] = [
  ["Market alerts", ["What happened to a coin, and how unusual it is", "Signs of demand and signs of pressure", "What isn't known, with a link to every source"]],
  ["Research & Intelligence", ["In-depth papers on coins, projects and the wider market", "The main risks and open questions in each one", "Every report in the library, to read or download"]],
];

/** One membership, one price, once a year. */
export default function Pricing() {
  const navigate = useNavigate(), { toast } = useToast(), [loading, setLoading] = useState(false);
  const join = async () => {
    // A payment is matched to an account by email, and accounts are by invitation. Without one they would pay and get nothing.
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { navigate("/login"); return; }
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("create-checkout-session", { body: { planName: "Annual", platform: "investor", billingAnnual: true, embedded: isEmbedded } });
      if (error || !data?.url) throw error ?? new Error("No checkout address");
      window.open(data.url, "_blank");
    } catch (e) { console.error(e); toast({ title: "Checkout didn't open", description: "Nothing was charged. Please try again.", variant: "destructive" }); } finally { setLoading(false); }
  };
  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto max-w-4xl px-4 py-6 pb-20">
        <Button variant="ghost" size="sm" onClick={() => navigate("/")} className="gap-2"><ArrowLeft className="h-4 w-4" />Back</Button>
        <h1 className="mt-8 text-4xl font-bold tracking-tight sm:text-5xl">Membership</h1>
        <p className="mt-3 max-w-xl text-lg text-muted-foreground">Market alerts and research & intelligence, together in one yearly price.</p>
        <section className="mt-10 overflow-hidden rounded-2xl border bg-card" aria-label="Price and what is included">
          <div className="flex flex-wrap items-end justify-between gap-6 border-b p-6 sm:p-8">
            <p><span className="text-6xl font-bold tracking-tight">£{ANNUAL_PRICE}</span><span className="ml-2 text-xl text-muted-foreground">a year</span></p>
            <Button size="lg" disabled={loading} onClick={() => void join()} className="h-12 px-8">{loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Continue to payment</Button>
          </div>
          <div className="grid gap-8 p-6 sm:grid-cols-2 sm:p-8">{INCLUDED.map(([title, items]) => (
            <div key={title}><h2 className="text-xl font-semibold">{title}</h2><ul className="mt-4 space-y-3">{items.map((x) => <li key={x} className="flex gap-3"><Check className="mt-1 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />{x}</li>)}</ul></div>))}</div>
        </section>
        <p className="mt-6 max-w-2xl text-sm text-muted-foreground">Membership is by invitation. If you don't have an account yet, we'll take your details first. Alerts and reports are general information, not advice to buy, sell or hold. Digital assets are high risk, and you should be prepared to lose everything you put in.</p>
      </div>
    </div>
  );
}
