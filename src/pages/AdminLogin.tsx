import { PARENT_BRAND } from "@/lib/brand";
import { useEffect, useState } from "react";
import "@/styles/admin.css";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Loader2, Eye, EyeOff } from "lucide-react";
import flowpulseLogo from "@/assets/flowpulse-logo.png";

export default function AdminLogin() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  useEffect(() => { document.documentElement.classList.add("fp-admin-ui"); return () => document.documentElement.classList.remove("fp-admin-ui"); }, []);
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (email.toLowerCase() !== "nigelbaiden24@yahoo.com") {
        toast.error("Access denied. Only authorized administrators can access this dashboard.");
        setLoading(false);
        return;
      }

      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (authError) throw authError;

      if (!authData.user) {
        throw new Error("Login failed");
      }

      const { data: roleData, error: roleError } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", authData.user.id)
        .eq("role", "admin")
        .single();

      if (roleError || !roleData) {
        await supabase.auth.signOut();
        toast.error("Access denied. Admin privileges required.");
        return;
      }

      toast.success("Welcome back, Admin!");
      navigate("/admin");
    } catch (error: any) {
      console.error("Login error:", error);
      toast.error(error.message || "Login failed. Please check your credentials.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="grid min-h-screen place-items-center bg-[hsl(var(--chrome))] p-4">
      <div className="w-full max-w-sm rounded-2xl bg-card p-6 text-card-foreground shadow-xl sm:p-8">
        <button type="button" onClick={() => navigate("/")} className="flex items-center gap-3 rounded-lg text-left" aria-label="FlowPulse home">
          <img src={flowpulseLogo} alt="" className="h-10 w-10 rounded-lg object-contain" />
          <span className="leading-tight"><span className="block font-bold">FlowPulse</span><span className="block text-xs text-muted-foreground">by {PARENT_BRAND}</span></span>
        </button>
        <h1 className="mt-7 text-2xl font-bold tracking-tight">Sign in to admin</h1>
        <form onSubmit={handleLogin} className="mt-5 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required disabled={loading} className="h-11" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Input id="password" type={showPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required disabled={loading} className="h-11 pr-11" />
              <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-md text-muted-foreground hover:text-foreground">
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <Button type="submit" className="h-11 w-full" disabled={loading}>{loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{loading ? "Signing in" : "Sign in"}</Button>
        </form>
      </div>
    </main>
  );
}
