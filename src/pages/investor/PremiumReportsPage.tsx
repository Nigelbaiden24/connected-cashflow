import { Loader2 } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { PremiumReports } from "@/components/research/PremiumReports";
import { useAuth } from "@/hooks/useAuth";
import { usePremiumReports } from "@/lib/premiumReports";

/** Premium reports inside the investor platform. */
export default function PremiumReportsPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { data, isPending, refetch } = usePremiumReports(user?.id, !loading);
  return (
    <div className="p-4 md:p-6">
      <h1 className="sr-only">Premium reports</h1>
      {data?.reports.length ? <PremiumReports data={data} paidId={params.get("paid")} onSignIn={() => navigate("/login-investor")} onChanged={() => void refetch()} />
        : isPending ? <Loader2 className="mx-auto my-24 h-8 w-8 animate-spin text-amber-500" />
        : data ? <p className="py-20 text-center text-slate-500">There are no premium reports for sale at the moment.</p>
        : <p className="py-20 text-center text-slate-500">Premium reports couldn't be loaded. <Button variant="link" onClick={() => void refetch()}>Try again</Button></p>}
    </div>
  );
}
