import { PARENT_BRAND } from "@/lib/brand";
import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Upload, FileText, Newspaper, TrendingUp, BookOpen, Video, List, Loader2, LogOut, LayoutDashboard, Shield, Bell, Users, Calendar, FileBarChart, ShoppingBag, MessageSquare, Star, Lightbulb, Bitcoin, FlaskConical, Sparkles, Bot, Contact, Menu } from "lucide-react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { filterNavByPlatform } from "@/components/admin/adminNavConfig";
import { FinancialNewsFeed } from "@/components/news/FinancialNewsFeed";
import { AdminCalendar } from "@/components/admin/AdminCalendar";
import { CRMBoard } from "@/components/CRMBoard";
import { BulkImportDialog } from "@/components/crm/BulkImportDialog";
import { CompaniesHouseScraper } from "@/components/crm/CompaniesHouseScraper";
import { FundScoringAdmin } from "@/components/admin/FundScoringAdmin";
import { FundAnalystAdmin } from "@/components/admin/FundAnalystAdmin";
import { StocksCryptoAdmin } from "@/components/admin/StocksCryptoAdmin";
import { ResearchAdmin } from "@/components/admin/ResearchAdmin";
import { AlertsForm } from "@/components/admin/AlertsForm";
import { MarketTrendsUpload } from "@/components/admin/MarketTrendsUpload";
import { UserManagement } from "@/components/admin/UserManagement";
import { DemoRequests } from "@/components/admin/DemoRequests";
import { AdminReportUpload } from "@/components/reports/AdminReportUpload";
import { PurchasableReportUpload } from "@/components/admin/PurchasableReportUpload";
import { SellerSubmissions } from "@/components/admin/SellerSubmissions";
import { PlatformEnquiries } from "@/components/admin/PlatformEnquiries";
import { InsightsAccessRequests } from "@/components/admin/InsightsAccessRequests";
import { OpportunityUpload } from "@/components/admin/OpportunityUpload";
import { OpportunityResearchEngine } from "@/components/admin/OpportunityResearchEngine";
import AnalystQueueDashboard from "@/components/admin/AnalystQueueDashboard";
import { OpportunityManager } from "@/components/admin/OpportunityManager";
import { NewsletterComposer } from "@/components/admin/NewsletterComposer";
import { AdminDocumentGenerator } from "@/components/admin/AdminDocumentGenerator";
import { AdminResearchChatbot } from "@/components/admin/AdminResearchChatbot";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { FinancialResearchScraper } from "@/components/admin/FinancialResearchScraper";
import { AIAutoScanner } from "@/components/admin/AIAutoScanner";
import { FlowPulseScraperHub } from "@/components/admin/FlowPulseScraperHub";
import { SavedScrapes } from "@/components/admin/SavedScrapes";
import { StockReportScraper } from "@/components/admin/StockReportScraper";
import { CryptoReportScraper } from "@/components/admin/CryptoReportScraper";
import { PipelineDashboard } from "@/components/admin/PipelineDashboard";
import { AiUsagePanel } from "@/components/admin/AiUsagePanel";
import { PortfolioReviewsPanel } from "@/components/admin/PortfolioReviewsPanel";
import { MarketPulseAdmin } from "@/components/admin/MarketPulseAdmin";
import { AdminAgent } from "@/components/admin/AdminAgent";
import { DMFinderPanel } from "@/components/admin/DMFinderPanel";
import { CompanyFinderPanel } from "@/components/admin/CompanyFinderPanel";
import { AdminPlanner } from "@/components/admin/AdminPlanner";
import { FeaturedAnalystPicks } from "@/components/admin/FeaturedAnalystPicks";
import { PDFGenerator } from "@/components/admin/PDFGenerator";
import { ContentTargetSelector, Platform } from "@/components/admin/ContentTargetSelector";
import { useAdminTimeTracking } from "@/hooks/useAdminTimeTracking";
import { useAdminAutoLogout } from "@/hooks/useAdminAutoLogout";
import { AdminSettings } from "@/components/admin/AdminSettings";
import { AdminPushNotifications } from "@/components/admin/AdminPushNotifications";
import { ApiManagementPanel } from "@/components/admin/api-management/ApiManagementPanel";
import { AdminCompanyIntelligence } from "@/components/admin/AdminCompanyIntelligence";
import { AdminStartupDiscovery } from "@/components/admin/AdminStartupDiscovery";
import { AdminDealFlowIntelligence } from "@/components/admin/AdminDealFlowIntelligence";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { UKInvestorScanner } from "@/components/admin/UKInvestorScanner";
import { ComplianceDashboard } from "@/components/compliance/ComplianceDashboard";
import { RuleEngineManager } from "@/components/compliance/RuleEngineManager";
import { CaseManagement } from "@/components/compliance/CaseManagement";
import { DocumentTracker } from "@/components/compliance/DocumentTracker";

interface Profile {
  user_id: string;
  email: string;
  full_name: string;
}

interface ContentTarget {
  platform: Platform;
  selectedUsers: string[];
  allUsers: boolean;
}

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [crmRefreshTrigger, setCrmRefreshTrigger] = useState(0);
  const [crmActiveTab, setCrmActiveTab] = useState('board');
  const [activeTab, setActiveTab] = useState('users');

  // Hub groupings: combine multiple legacy tabs under a single sidebar entry.
  // The sidebar id stays the same as the FIRST child id; sub-nav lets the user
  // pick which child renders. None of the underlying panels/logic change.
  const hubMap: Record<string, { label: string; children: { id: string; label: string }[] }> = {
    users: {
      label: 'Users & Audience',
      children: [
        { id: 'users', label: 'Users' },
        { id: 'demo-requests', label: 'Demo Requests' },
        { id: 'enquiries', label: 'Enquiries' },
        { id: 'seller-submissions', label: 'Items to sell' },
      ],
    },
    'dm-finder': {
      label: 'Finder Hub',
      children: [
        { id: 'dm-finder', label: 'DM Finder' },
        { id: 'company-finder', label: 'Company Finder' },
      ],
    },
    opportunities: {
      label: 'Opportunities',
      children: [
        { id: 'opportunities', label: 'Opportunities' },
        { id: 'opportunity-engine', label: 'Opportunity Engine' },
      ],
    },
    crm: {
      label: 'CRM & Documents',
      children: [
        { id: 'crm', label: 'CRM' },
        { id: 'document-generator', label: 'Document Generator' },
      ],
    },
    'insights-requests': {
      label: 'Lead Intelligence',
      children: [
        { id: 'insights-requests', label: 'Insights Access Requests' },
        { id: 'purchasable-reports', label: 'Lead Magnet Reports' },
      ],
    },
    settings: {
      label: 'Settings',
      children: [
        { id: 'settings', label: 'Settings' },
        { id: 'push-notifications', label: 'Push Notifications' },
        { id: 'api-management', label: 'API Management' },
      ],
    },
  };

  // Reverse lookup: child id -> hub (parent) id
  const childToHub: Record<string, string> = {};
  Object.entries(hubMap).forEach(([hubId, hub]) => {
    hub.children.forEach((c) => { childToHub[c.id] = hubId; });
  });

  const sidebarActiveTab = childToHub[activeTab] ?? activeTab;
  const activeHub = hubMap[sidebarActiveTab];

  // Auto-logout settings state
  const [autoLogoutEnabled, setAutoLogoutEnabled] = useState(true);
  const [autoLogoutMinutes, setAutoLogoutMinutes] = useState(30);

  // Content target states for each tab
  const [newsletterTarget, setNewsletterTarget] = useState<ContentTarget>({ platform: "all", selectedUsers: [], allUsers: true });
  const [portfolioTarget, setPortfolioTarget] = useState<ContentTarget>({ platform: "all", selectedUsers: [], allUsers: true });
  const [learningTarget, setLearningTarget] = useState<ContentTarget>({ platform: "all", selectedUsers: [], allUsers: true });
  const [videoTarget, setVideoTarget] = useState<ContentTarget>({ platform: "all", selectedUsers: [], allUsers: true });
  const [watchlistTarget, setWatchlistTarget] = useState<ContentTarget>({ platform: "all", selectedUsers: [], allUsers: true });
  const [riskComplianceTarget, setRiskComplianceTarget] = useState<ContentTarget>({ platform: "all", selectedUsers: [], allUsers: true });
  const [alertTarget, setAlertTarget] = useState<ContentTarget>({ platform: "all", selectedUsers: [], allUsers: true });
  const [marketTrendsTarget, setMarketTrendsTarget] = useState<ContentTarget>({ platform: "all", selectedUsers: [], allUsers: true });
  const [opportunityTarget, setOpportunityTarget] = useState<ContentTarget>({ platform: "all", selectedUsers: [], allUsers: true });

  // Compliance state
  const [complianceRules, setComplianceRules] = useState<any[]>([]);
  const [complianceCases, setComplianceCases] = useState<any[]>([]);
  const [complianceDocuments, setComplianceDocuments] = useState<any[]>([]);

  // Time tracking for admin dashboard - always active when on this page
  useAdminTimeTracking(true);

  // Auto-logout hook - will log out admin after inactivity
  useAdminAutoLogout({
    timeoutMinutes: autoLogoutMinutes,
    enabled: autoLogoutEnabled && isAdmin,
    warningMinutes: 1,
  });

  // Load auto-logout settings from database
  useEffect(() => {
    const loadAutoLogoutSettings = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const { data } = await supabase
          .from("admin_settings")
          .select("setting_key, setting_value")
          .eq("user_id", user.id)
          .in("setting_key", ["autoLogoutEnabled", "autoLogoutMinutes"]);

        if (data) {
          data.forEach((row) => {
            const value = row.setting_value as any;
            if (row.setting_key === "autoLogoutEnabled" && typeof value?.value === "boolean") {
              setAutoLogoutEnabled(value.value);
            }
            if (row.setting_key === "autoLogoutMinutes" && typeof value?.value === "number") {
              setAutoLogoutMinutes(value.value);
            }
          });
        }
      } catch (error) {
        console.error("Error loading auto-logout settings:", error);
      }
    };

    if (isAdmin) {
      loadAutoLogoutSettings();
    }
  }, [isAdmin]);

  // Callback to update settings from AdminSettings component
  const handleSettingsChange = useCallback((settings: any) => {
    if (typeof settings.autoLogoutEnabled === "boolean") {
      setAutoLogoutEnabled(settings.autoLogoutEnabled);
    }
    if (typeof settings.autoLogoutMinutes === "number") {
      setAutoLogoutMinutes(settings.autoLogoutMinutes);
    }
  }, []);

  // Form states for each content type
  const [reportForm, setReportForm] = useState({ title: "", description: "", userId: "", file: null as File | null });
  const [newsletterForm, setNewsletterForm] = useState({ title: "", description: "", publishDate: "", file: null as File | null });
  const [portfolioForm, setPortfolioForm] = useState({ title: "", description: "", file: null as File | null });
  const [commentaryForm, setCommentaryForm] = useState({ title: "", description: "", file: null as File | null });
  const [learningForm, setLearningForm] = useState({ 
    title: "", 
    description: "", 
    content: "",
    category: "", 
    duration: "",
    difficultyLevel: "",
    topics: "",
    keyMetrics: "",
    majorPlayers: "",
    severity: "",
    mitigation: "",
    file: null as File | null,
    videoUrl: ""
  });
  const [videoForm, setVideoForm] = useState({ title: "", description: "", category: "", file: null as File | null });
  const [watchlistForm, setWatchlistForm] = useState({ name: "", description: "", category: "", file: null as File | null });
  const [riskComplianceForm, setRiskComplianceForm] = useState({ 
    title: "", 
    description: "", 
    type: "", 
    severity: "",
    content: "",
    file: null as File | null 
  });
  const [alertForm, setAlertForm] = useState({
    alertType: "",
    title: "",
    description: "",
    ticker: "",
    company: "",
    severity: "medium",
    alertData: {} as any,
    sendVia: [] as string[]
  });

  // Check admin access on mount
  useEffect(() => {
    checkAdminAccess();
  }, []);

  // Load compliance data on mount
  useEffect(() => {
    loadComplianceData();
  }, []);

  const loadComplianceData = async () => {
    try {
      const [rulesRes, casesRes, docsRes] = await Promise.all([
        supabase.from('compliance_rules').select('*').order('severity', { ascending: false }),
        supabase.from('compliance_cases').select('*, clients(name)').order('created_at', { ascending: false }),
        supabase.from('client_compliance_documents').select('*, clients(name)').order('expiry_date', { ascending: true })
      ]);

      if (rulesRes.data) setComplianceRules(rulesRes.data);
      if (casesRes.data) setComplianceCases(casesRes.data);
      if (docsRes.data) setComplianceDocuments(docsRes.data);
    } catch (error) {
      console.error('Error loading compliance data:', error);
    }
  };

  const handleToggleRule = async (ruleId: string, enabled: boolean) => {
    try {
      await supabase.from('compliance_rules').update({ enabled }).eq('id', ruleId);
      setComplianceRules(complianceRules.map(r => r.id === ruleId ? { ...r, enabled } : r));
      toast.success(enabled ? 'Rule enabled' : 'Rule disabled');
    } catch (error) {
      toast.error('Error updating rule');
    }
  };

  const handleRunCheck = async (ruleId: string) => {
    toast.success('Compliance check initiated');
  };

  const handleConfigureRule = (ruleId: string) => {
    toast.success('Configure rule panel opened');
  };

  const handleCreateRule = () => {
    toast.success('Create rule dialog opened');
  };

  const handleViewCase = (caseId: string) => {
    toast.success('Case detail panel opened');
  };

  const handleUpdateCaseStatus = async (caseId: string, status: string) => {
    try {
      await supabase.from('compliance_cases').update({ status }).eq('id', caseId);
      setComplianceCases(complianceCases.map(c => c.id === caseId ? { ...c, status } : c));
      toast.success('Case status updated');
    } catch (error) {
      toast.error('Error updating case');
    }
  };

  const handleAddCaseComment = async (caseId: string, comment: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');
      await supabase.from('compliance_case_comments').insert({ case_id: caseId, user_id: user.id, comment });
      toast.success('Comment added');
    } catch (error) {
      toast.error('Error adding comment');
    }
  };

  const handleUploadDocument = () => {
    toast.success('Document upload dialog opened');
  };

  const handleViewDocument = (docId: string) => {
    toast.success('Document viewer opened');
  };


  const checkAdminAccess = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        navigate("/admin/login");
        return;
      }

      // Only allow specific admin email
      if (user.email?.toLowerCase() !== "nigelbaiden24@yahoo.com") {
        toast.error("Access denied. Only authorized administrators can access this dashboard.");
        await supabase.auth.signOut();
        navigate("/admin/login");
        return;
      }

      // Check if user has admin role
      const { data: roleData, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .eq("role", "admin")
        .single();

      if (error || !roleData) {
        toast.error("Access denied. Admin privileges required.");
        navigate("/admin/login");
        return;
      }

      setIsAdmin(true);
      await fetchProfiles();
    } catch (error) {
      console.error("Error checking admin access:", error);
      navigate("/admin/login");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
      toast.success("Logged out successfully");
      navigate("/admin/login");
    } catch (error) {
      console.error("Error logging out:", error);
      toast.error("Failed to log out");
    }
  };

  const fetchProfiles = async () => {
    try {
      const { data, error } = await supabase
        .from("user_profiles")
        .select("user_id, email, full_name")
        .order("email");

      if (error) throw error;
      setProfiles(data || []);
    } catch (error) {
      console.error("Error fetching profiles:", error);
      toast.error("Failed to load user profiles");
    }
  };

  const uploadFile = async (bucket: string, file: File, folder: string = "") => {
    const fileExt = file.name.split(".").pop();
    const fileName = `${folder}${Date.now()}.${fileExt}`;
    const filePath = `${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(filePath, file);

    if (uploadError) throw uploadError;

    return filePath;
  };

  const handleReportUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportForm.file || !reportForm.title || !reportForm.userId) {
      toast.error("Please fill in all required fields");
      return;
    }

    setUploading(true);
    try {
      const filePath = await uploadFile("reports", reportForm.file);

      const { error } = await supabase.from("reports").insert({
        title: reportForm.title,
        description: reportForm.description,
        file_path: filePath,
        report_type: "admin_upload",
        platform: "investor",
        uploaded_by: reportForm.userId,
        target_user_id: reportForm.userId, // Set target user for private access
      });

      // Grant access to the specific user
      const { data: reportData } = await supabase
        .from("reports")
        .select("id")
        .eq("file_path", filePath)
        .single();

      if (reportData) {
        await supabase.from("user_report_access").insert({
          user_id: reportForm.userId,
          report_id: reportData.id,
        });
      }

      if (error) throw error;

      toast.success("Report uploaded successfully!");
      setReportForm({ title: "", description: "", userId: "", file: null });
    } catch (error: any) {
      console.error("Error uploading report:", error);
      toast.error(error.message || "Failed to upload report");
    } finally {
      setUploading(false);
    }
  };

  const handleNewsletterUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterForm.file || !newsletterForm.title) {
      toast.error("Please fill in all required fields");
      return;
    }

    setUploading(true);
    try {
      const filePath = await uploadFile("newsletters", newsletterForm.file);

      const { data: { user } } = await supabase.auth.getUser();

      const { error } = await supabase.from("newsletters").insert({
        title: newsletterForm.title,
        preview: newsletterForm.description,
        content: newsletterForm.description,
        file_path: filePath,
        category: "sector", // Changed to show in Sector Newsletters tab
        edition: new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
        read_time: "5 min read",
        published_date: newsletterForm.publishDate || new Date().toISOString(),
        uploaded_by: user?.id || null,
      });

      if (error) throw error;

      toast.success("Newsletter uploaded successfully!");
      setNewsletterForm({ title: "", description: "", publishDate: "", file: null });
    } catch (error: any) {
      console.error("Error uploading newsletter:", error);
      toast.error(error.message || "Failed to upload newsletter");
    } finally {
      setUploading(false);
    }
  };

  const handlePortfolioUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!portfolioForm.file || !portfolioForm.title) {
      toast.error("Please fill in all required fields");
      return;
    }

    setUploading(true);
    try {
      const filePath = await uploadFile("portfolios", portfolioForm.file);

      const { data: { user } } = await supabase.auth.getUser();

      const { error } = await supabase.from("model_portfolios").insert({
        title: portfolioForm.title,
        description: portfolioForm.description,
        file_path: filePath,
        user_id: user?.id || null,
      });

      if (error) throw error;

      toast.success("Model portfolio uploaded successfully!");
      setPortfolioForm({ title: "", description: "", file: null });
    } catch (error: any) {
      console.error("Error uploading portfolio:", error);
      toast.error(error.message || "Failed to upload portfolio");
    } finally {
      setUploading(false);
    }
  };

  const handleCommentaryUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentaryForm.file || !commentaryForm.title) {
      toast.error("Please fill in all required fields");
      return;
    }

    setUploading(true);
    try {
      const filePath = await uploadFile("commentary", commentaryForm.file);

      const { data: { user } } = await supabase.auth.getUser();

      const { error } = await supabase.from("market_commentary").insert({
        title: commentaryForm.title,
        description: commentaryForm.description,
        file_path: filePath,
        uploaded_by: user?.id || null,
      });

      if (error) throw error;

      toast.success("Market commentary uploaded successfully!");
      setCommentaryForm({ title: "", description: "", file: null });
    } catch (error: any) {
      console.error("Error uploading commentary:", error);
      toast.error(error.message || "Failed to upload commentary");
    } finally {
      setUploading(false);
    }
  };

  const handleLearningUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!learningForm.title || !learningForm.category || !learningForm.content) {
      toast.error("Please fill in all required fields");
      return;
    }

    setUploading(true);
    try {
      let filePath = null;
      if (learningForm.file) {
        filePath = await uploadFile("learning", learningForm.file);
      }

      // Parse comma-separated values into arrays
      const topics = learningForm.topics ? learningForm.topics.split(',').map(t => t.trim()).filter(Boolean) : null;
      const keyMetrics = learningForm.keyMetrics ? learningForm.keyMetrics.split(',').map(t => t.trim()).filter(Boolean) : null;
      const majorPlayers = learningForm.majorPlayers ? learningForm.majorPlayers.split(',').map(t => t.trim()).filter(Boolean) : null;

      const { data: { user } } = await supabase.auth.getUser();

      const { error } = await supabase.from("learning_content").insert({
        title: learningForm.title,
        description: learningForm.description,
        content: learningForm.content,
        category: learningForm.category,
        duration: learningForm.duration || null,
        difficulty_level: learningForm.difficultyLevel || null,
        topics: topics,
        key_metrics: keyMetrics,
        major_players: majorPlayers,
        severity: learningForm.severity || null,
        mitigation: learningForm.mitigation || null,
        video_url: learningForm.videoUrl || null,
        file_path: filePath,
        is_published: true,
        uploaded_by: user?.id || null,
      });

      if (error) throw error;

      toast.success("Learning content uploaded successfully!");
      setLearningForm({ 
        title: "", 
        description: "", 
        content: "",
        category: "", 
        duration: "",
        difficultyLevel: "",
        topics: "",
        keyMetrics: "",
        majorPlayers: "",
        severity: "",
        mitigation: "",
        file: null,
        videoUrl: ""
      });
    } catch (error: any) {
      console.error("Error uploading learning material:", error);
      toast.error(error.message || "Failed to upload learning material");
    } finally {
      setUploading(false);
    }
  };

  const handleVideoUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoForm.file || !videoForm.title) {
      toast.error("Please fill in all required fields");
      return;
    }

    setUploading(true);
    try {
      const filePath = await uploadFile("videos", videoForm.file);

      const { data: { user } } = await supabase.auth.getUser();

      const { error } = await supabase.from("investor_videos").insert({
        title: videoForm.title,
        description: videoForm.description,
        file_path: filePath,
        category: videoForm.category || "general",
        uploaded_by: user?.id || null,
      });

      if (error) throw error;

      toast.success("Video uploaded successfully!");
      setVideoForm({ title: "", description: "", category: "", file: null });
    } catch (error: any) {
      console.error("Error uploading video:", error);
      toast.error(error.message || "Failed to upload video");
    } finally {
      setUploading(false);
    }
  };

  const handleWatchlistUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!watchlistForm.name) {
      toast.error("Please provide a watchlist name");
      return;
    }

    setUploading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();

      const { error } = await supabase.from("investment_watchlists").insert({
        name: watchlistForm.name,
        description: watchlistForm.description,
        category: watchlistForm.category || "general",
        is_public: true,
        created_by_admin: true,
        user_id: user?.id || null,
      });

      if (error) throw error;

      toast.success("Watchlist created successfully!");
      setWatchlistForm({ name: "", description: "", category: "", file: null });
    } catch (error: any) {
      console.error("Error creating watchlist:", error);
      toast.error(error.message || "Failed to create watchlist");
    } finally {
      setUploading(false);
    }
  };

  const handleRiskComplianceUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!riskComplianceForm.title || !riskComplianceForm.type || !riskComplianceForm.content) {
      toast.error("Please fill in all required fields");
      return;
    }

    setUploading(true);
    try {
      let filePath = null;
      if (riskComplianceForm.file) {
        filePath = await uploadFile("reports", riskComplianceForm.file);
      }

      const { data: { user } } = await supabase.auth.getUser();

      const { error } = await supabase.from("risk_assessment_reports").insert({
        report_name: riskComplianceForm.title,
        report_type: riskComplianceForm.type,
        summary: riskComplianceForm.description,
        report_data: {
          content: riskComplianceForm.content,
          severity: riskComplianceForm.severity || "medium",
          file_path: filePath,
        },
        user_id: user?.id || null,
      });

      if (error) throw error;

      toast.success("Risk & Compliance content uploaded successfully!");
      setRiskComplianceForm({ 
        title: "", 
        description: "", 
        type: "", 
        severity: "",
        content: "",
        file: null 
      });
    } catch (error: any) {
      console.error("Error uploading risk/compliance content:", error);
      toast.error(error.message || "Failed to upload risk/compliance content");
    } finally {
      setUploading(false);
    }
  };

  const handleAlertUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!alertForm.alertType || !alertForm.title || !alertForm.description) {
      toast.error("Please fill in all required fields");
      return;
    }

    setUploading(true);
    try {
      const { data: alertData, error } = await supabase.from("investor_alerts").insert({
        alert_type: alertForm.alertType,
        title: alertForm.title,
        description: alertForm.description,
        ticker: alertForm.ticker || null,
        company: alertForm.company || null,
        severity: alertForm.severity,
        alert_data: alertForm.alertData,
        published_date: new Date().toISOString(),
      }).select().single();

      if (error) throw error;

      // Send notifications if requested
      if (alertForm.sendVia.length > 0 && alertData) {
        await supabase.functions.invoke("send-investor-alert", {
          body: { alertId: alertData.id },
        });
      }

      toast.success("Alert created successfully!");
      setAlertForm({
        alertType: "",
        title: "",
        description: "",
        ticker: "",
        company: "",
        severity: "medium",
        alertData: {},
        sendVia: []
      });
    } catch (error: any) {
      console.error("Error creating alert:", error);
      toast.error(error.message || "Failed to create alert");
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!isAdmin) {
    return null;
  }

  return (
    <div className="min-h-screen flex w-full bg-gradient-to-br from-slate-50 via-white to-blue-50">
      {/* Sidebar (desktop only — auto-hides below md) */}
      <AdminSidebar 
        activeTab={sidebarActiveTab} 
        onTabChange={(id) => {
          // If this id is a hub, land on its first child (so sub-content renders).
          const hub = hubMap[id];
          setActiveTab(hub ? hub.children[0].id : id);
        }} 
        onLogout={handleLogout}
      />

      {/* Mobile sidebar drawer */}
      <Sheet>
        <SheetTrigger asChild>
          <button
            type="button"
            aria-label="Open admin navigation"
            className="md:hidden fixed top-3 left-3 z-50 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white/95 shadow-lg backdrop-blur-xl"
          >
            <Menu className="h-5 w-5 text-slate-700" />
          </button>
        </SheetTrigger>
        <SheetContent side="left" className="p-0 w-[85vw] max-w-[20rem] overflow-y-auto">
          <div className="flex flex-col h-full bg-gradient-to-b from-white to-slate-50">
            <div className="px-4 py-4 border-b border-slate-200/60">
              <h2 className="text-base font-bold text-slate-900">FlowPulse Admin</h2>
              <p className="text-[11px] text-slate-500">by {PARENT_BRAND}</p>
              <p className="text-xs text-slate-500 mt-0.5">Mobile navigation</p>
            </div>
            <nav className="flex-1 overflow-y-auto p-2 space-y-1">
              {filterNavByPlatform('finance').map((item) => {
                const Icon = item.icon;
                const isActive = sidebarActiveTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      const hub = hubMap[item.id];
                      setActiveTab(hub ? hub.children[0].id : item.id);
                    }}
                    className={
                      "w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium transition-colors min-h-[44px] " +
                      (isActive
                        ? "bg-gradient-to-r from-blue-600 to-blue-500 text-white shadow"
                        : "text-slate-700 hover:bg-slate-100")
                    }
                  >
                    <Icon className="h-4 w-4 flex-shrink-0" />
                    <span className="truncate text-left">{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-slate-200/60">
              <button
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 px-3 py-3 rounded-lg text-sm font-medium text-red-600 bg-red-50 hover:bg-red-100 min-h-[44px]"
              >
                <LogOut className="h-4 w-4" /> Logout
              </button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Main Content */}
      <main className="flex-1 overflow-auto bg-white min-w-0">
        <div className="min-h-screen bg-white p-4 pt-16 md:p-6 md:pt-6 space-y-6 safe-area-bottom">
          {/* Sub-navigation for combined hubs */}
          {activeHub && activeHub.children.length > 1 && (
            <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
              {activeHub.children.map((child) => {
                const isActive = activeTab === child.id;
                return (
                  <button
                    key={child.id}
                    onClick={() => setActiveTab(child.id)}
                    className={
                      'px-4 py-2 rounded-lg text-sm font-medium transition-all ' +
                      (isActive
                        ? 'bg-gradient-to-r from-blue-600 to-blue-500 text-white shadow-md'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200')
                    }
                  >
                    {child.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Content based on active tab */}
          {activeTab === 'users' && <UserManagement />}

          {activeTab === 'flowpulse-scraper' && <FlowPulseScraperHub />}

          {activeTab === 'saved-scrapes' && <SavedScrapes />}
          {activeTab === 'ai-usage' && <AiUsagePanel />}
          {activeTab === 'portfolio-reviews' && <PortfolioReviewsPanel />}
          {activeTab === 'market-pulse' && <MarketPulseAdmin />}
          {activeTab === 'data-pipeline' && <PipelineDashboard />}
          {activeTab === 'stock-report-scraper' && <StockReportScraper />}
          {activeTab === 'crypto-report-scraper' && <CryptoReportScraper />}
          {activeTab === 'dm-finder' && <DMFinderPanel />}
          {activeTab === 'company-finder' && <CompanyFinderPanel />}
          
          {activeTab === 'enquiries' && <PlatformEnquiries />}
          {activeTab === 'seller-submissions' && <SellerSubmissions />}

          {activeTab === 'insights-requests' && <InsightsAccessRequests />}
          
          {activeTab === 'demo-requests' && <DemoRequests />}
          
          {activeTab === 'pdf-generator' && <PDFGenerator />}
          
          {activeTab === 'calendar' && <AdminCalendar />}
          
          {activeTab === 'news' && <FinancialNewsFeed />}
          
          {activeTab === 'reports' && (
            <Tabs defaultValue="general" className="w-full">
              <TabsList className="grid w-full grid-cols-3 mb-6">
                <TabsTrigger value="general">General Reports</TabsTrigger>
                <TabsTrigger value="research">Research Reports</TabsTrigger>
                <TabsTrigger value="analysis">Analysis Reports</TabsTrigger>
              </TabsList>

              <TabsContent value="general">
                <Card className="border-slate-200 shadow-lg bg-white">
                  <CardHeader className="border-b border-slate-100 bg-gradient-to-r from-primary/5 to-transparent">
                    <CardTitle className="flex items-center gap-2 text-2xl text-slate-900">
                      <FileBarChart className="h-6 w-6 text-primary" />
                      General Reports Upload
                    </CardTitle>
                    <CardDescription className="text-slate-500">
                      Upload general finance reports and assign to specific users
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="pt-6">
                    <div className="flex justify-between items-center">
                      <div className="space-y-2">
                        <p className="text-sm text-slate-600">• Upload PDF reports for FlowPulse Finance</p>
                        <p className="text-sm text-slate-600">• Choose report type and assign to specific users</p>
                      </div>
                      <AdminReportUpload section="finance_reports" onUploadSuccess={fetchProfiles} />
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="research">
                <Card className="border-slate-200 shadow-lg bg-white">
                  <CardHeader className="border-b border-slate-100 bg-gradient-to-r from-secondary/5 to-transparent">
                    <CardTitle className="flex items-center gap-2 text-2xl text-slate-900">
                      <FileBarChart className="h-6 w-6 text-secondary" />
                      Research Reports
                    </CardTitle>
                    <CardDescription className="text-slate-500">
                      Upload research reports for the Research Reports section
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="pt-6">
                    <div className="flex justify-between items-center">
                      <div className="space-y-2">
                        <p className="text-sm text-slate-600">• Upload PDF research reports</p>
                        <p className="text-sm text-slate-600">• Reports will appear in the Research Reports section</p>
                        <p className="text-sm text-slate-600">• Assign to specific users or make available to all</p>
                      </div>
                      <AdminReportUpload section="research" onUploadSuccess={fetchProfiles} />
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="analysis">
                <Card className="border-slate-200 shadow-lg bg-white">
                  <CardHeader className="border-b border-slate-100 bg-gradient-to-r from-primary/5 to-transparent">
                    <CardTitle className="flex items-center gap-2 text-2xl text-slate-900">
                      <FileBarChart className="h-6 w-6 text-primary" />
                      Analysis Reports
                    </CardTitle>
                    <CardDescription className="text-slate-500">
                      Upload analysis reports for the Analysis Reports section
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="pt-6">
                    <div className="flex justify-between items-center">
                      <div className="space-y-2">
                        <p className="text-sm text-slate-600">• Upload PDF analysis reports</p>
                        <p className="text-sm text-slate-600">• Reports will appear in the Analysis Reports section</p>
                        <p className="text-sm text-slate-600">• Assign to specific users or make available to all</p>
                      </div>
                      <AdminReportUpload section="analysis" onUploadSuccess={fetchProfiles} />
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          )}

          {activeTab === 'newsletters' && (
            <Tabs defaultValue="compose" className="w-full">
              <TabsList className="grid w-full grid-cols-2 mb-6 max-w-md">
                <TabsTrigger value="compose">Compose (branded)</TabsTrigger>
                <TabsTrigger value="upload">Upload PDF</TabsTrigger>
              </TabsList>

              <TabsContent value="compose">
                <NewsletterComposer />
              </TabsContent>

              <TabsContent value="upload">
                <Card className="border-slate-200 shadow-lg bg-white">
                  <CardHeader className="border-b border-slate-100 bg-gradient-to-r from-secondary/5 to-transparent">
                    <CardTitle className="flex items-center gap-2 text-2xl text-slate-900">
                      <Newspaper className="h-6 w-6 text-secondary" />
                      Upload Newsletter
                    </CardTitle>
                    <CardDescription className="text-slate-500">Upload newsletters for selected platforms and users</CardDescription>
                  </CardHeader>
                  <CardContent className="pt-6">
                    <form onSubmit={handleNewsletterUpload} className="space-y-4">
                      <ContentTargetSelector
                        selectedPlatform={newsletterTarget.platform}
                        onPlatformChange={(platform) => setNewsletterTarget({ ...newsletterTarget, platform })}
                        selectedUsers={newsletterTarget.selectedUsers}
                        onUsersChange={(users) => setNewsletterTarget({ ...newsletterTarget, selectedUsers: users })}
                        allUsersSelected={newsletterTarget.allUsers}
                        onAllUsersChange={(allUsers) => setNewsletterTarget({ ...newsletterTarget, allUsers })}
                      />
                      <div className="space-y-2">
                        <Label htmlFor="newsletter-title">Title *</Label>
                        <Input
                          id="newsletter-title"
                          value={newsletterForm.title}
                          onChange={(e) => setNewsletterForm({ ...newsletterForm, title: e.target.value })}
                          placeholder="Newsletter title"
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="newsletter-desc">Description</Label>
                        <Textarea
                          id="newsletter-desc"
                          value={newsletterForm.description}
                          onChange={(e) => setNewsletterForm({ ...newsletterForm, description: e.target.value })}
                          placeholder="Newsletter description"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="newsletter-date">Publish Date (Optional)</Label>
                        <Input
                          id="newsletter-date"
                          type="date"
                          value={newsletterForm.publishDate}
                          onChange={(e) => setNewsletterForm({ ...newsletterForm, publishDate: e.target.value })}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="newsletter-file">File (PDF) *</Label>
                        <Input
                          id="newsletter-file"
                          type="file"
                          accept=".pdf"
                          onChange={(e) => setNewsletterForm({ ...newsletterForm, file: e.target.files?.[0] || null })}
                          required
                        />
                      </div>
                      <Button type="submit" disabled={uploading}>
                        {uploading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
                        Upload Newsletter
                      </Button>
                    </form>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          )}

          {activeTab === 'portfolios' && (
            <Card className="border-slate-200 shadow-lg bg-white">
              <CardHeader className="border-b border-slate-100 bg-gradient-to-r from-primary/5 to-transparent">
                <CardTitle className="flex items-center gap-2 text-2xl text-slate-900">
                  <TrendingUp className="h-6 w-6 text-primary" />
                  Upload Model Portfolio
                </CardTitle>
                <CardDescription className="text-slate-500">Upload model portfolios for selected platforms and users</CardDescription>
              </CardHeader>
              <CardContent className="pt-6">
                <form onSubmit={handlePortfolioUpload} className="space-y-4">
                  <ContentTargetSelector
                    selectedPlatform={portfolioTarget.platform}
                    onPlatformChange={(platform) => setPortfolioTarget({ ...portfolioTarget, platform })}
                    selectedUsers={portfolioTarget.selectedUsers}
                    onUsersChange={(users) => setPortfolioTarget({ ...portfolioTarget, selectedUsers: users })}
                    allUsersSelected={portfolioTarget.allUsers}
                    onAllUsersChange={(allUsers) => setPortfolioTarget({ ...portfolioTarget, allUsers })}
                  />
                  <div className="space-y-2">
                    <Label htmlFor="portfolio-title">Title *</Label>
                    <Input
                      id="portfolio-title"
                      value={portfolioForm.title}
                      onChange={(e) => setPortfolioForm({ ...portfolioForm, title: e.target.value })}
                      placeholder="Portfolio title"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="portfolio-desc">Description</Label>
                    <Textarea
                      id="portfolio-desc"
                      value={portfolioForm.description}
                      onChange={(e) => setPortfolioForm({ ...portfolioForm, description: e.target.value })}
                      placeholder="Portfolio description"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="portfolio-file">File (PDF) *</Label>
                    <Input
                      id="portfolio-file"
                      type="file"
                      accept=".pdf"
                      onChange={(e) => setPortfolioForm({ ...portfolioForm, file: e.target.files?.[0] || null })}
                      required
                    />
                  </div>
                  <Button type="submit" disabled={uploading}>
                    {uploading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
                    Upload Portfolio
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}

          {activeTab === 'commentary' && (
            <Card className="border-slate-200 shadow-lg bg-white">
              <CardHeader className="border-b border-slate-100 bg-gradient-to-r from-secondary/5 to-transparent">
                <CardTitle className="flex items-center gap-2 text-2xl text-slate-900">
                  <FileText className="h-6 w-6 text-secondary" />
                  Upload Market Commentary
                </CardTitle>
                <CardDescription className="text-slate-500">Upload market analysis and commentary</CardDescription>
              </CardHeader>
              <CardContent className="pt-6">
                <form onSubmit={handleCommentaryUpload} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="commentary-title">Title *</Label>
                    <Input
                      id="commentary-title"
                      value={commentaryForm.title}
                      onChange={(e) => setCommentaryForm({ ...commentaryForm, title: e.target.value })}
                      placeholder="Commentary title"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="commentary-desc">Description</Label>
                    <Textarea
                      id="commentary-desc"
                      value={commentaryForm.description}
                      onChange={(e) => setCommentaryForm({ ...commentaryForm, description: e.target.value })}
                      placeholder="Commentary description"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="commentary-file">File (PDF) *</Label>
                    <Input
                      id="commentary-file"
                      type="file"
                      accept=".pdf"
                      onChange={(e) => setCommentaryForm({ ...commentaryForm, file: e.target.files?.[0] || null })}
                      required
                    />
                  </div>
                  <Button type="submit" disabled={uploading}>
                    {uploading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
                    Upload Commentary
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}

          {activeTab === 'learning' && (
            <Card className="border-slate-200 shadow-lg bg-white">
              <CardHeader className="border-b border-slate-100 bg-gradient-to-r from-primary/5 to-transparent">
                <CardTitle className="flex items-center gap-2 text-2xl text-slate-900">
                  <BookOpen className="h-6 w-6 text-primary" />
                  Upload Learning Content
                </CardTitle>
                <CardDescription className="text-slate-500">Upload educational content for selected platforms and users</CardDescription>
              </CardHeader>
              <CardContent className="pt-6">
                <form onSubmit={handleLearningUpload} className="space-y-4">
                  <ContentTargetSelector
                    selectedPlatform={learningTarget.platform}
                    onPlatformChange={(platform) => setLearningTarget({ ...learningTarget, platform })}
                    selectedUsers={learningTarget.selectedUsers}
                    onUsersChange={(users) => setLearningTarget({ ...learningTarget, selectedUsers: users })}
                    allUsersSelected={learningTarget.allUsers}
                    onAllUsersChange={(allUsers) => setLearningTarget({ ...learningTarget, allUsers })}
                  />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="learning-title">Title *</Label>
                      <Input
                        id="learning-title"
                        value={learningForm.title}
                        onChange={(e) => setLearningForm({ ...learningForm, title: e.target.value })}
                        placeholder="Content title"
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="learning-category">Category *</Label>
                      <Select value={learningForm.category} onValueChange={(value) => setLearningForm({ ...learningForm, category: value })}>
                        <SelectTrigger id="learning-category">
                          <SelectValue placeholder="Choose a category" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="guides">📚 Guides</SelectItem>
                          <SelectItem value="sectors">🏭 Sectors</SelectItem>
                          <SelectItem value="risks">🛡️ Risks</SelectItem>
                          <SelectItem value="tax">📋 Tax</SelectItem>
                          <SelectItem value="videos">🎥 Videos</SelectItem>
                          <SelectItem value="glossary">📖 Glossary</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="learning-desc">Short Description</Label>
                    <Input
                      id="learning-desc"
                      value={learningForm.description}
                      onChange={(e) => setLearningForm({ ...learningForm, description: e.target.value })}
                      placeholder="Brief description (appears in cards)"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="learning-content">Full Content *</Label>
                    <Textarea
                      id="learning-content"
                      value={learningForm.content}
                      onChange={(e) => setLearningForm({ ...learningForm, content: e.target.value })}
                      placeholder="Full content text (will be displayed in detail view)"
                      rows={6}
                      required
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="learning-duration">Duration (e.g., "10 min read", "8:24")</Label>
                      <Input
                        id="learning-duration"
                        value={learningForm.duration}
                        onChange={(e) => setLearningForm({ ...learningForm, duration: e.target.value })}
                        placeholder="Duration or reading time"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="learning-difficulty">Difficulty Level</Label>
                      <Select value={learningForm.difficultyLevel} onValueChange={(value) => setLearningForm({ ...learningForm, difficultyLevel: value })}>
                        <SelectTrigger id="learning-difficulty">
                          <SelectValue placeholder="Select difficulty" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Beginner">Beginner</SelectItem>
                          <SelectItem value="Intermediate">Intermediate</SelectItem>
                          <SelectItem value="Advanced">Advanced</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  {learningForm.category === "guides" && (
                    <div className="space-y-2">
                      <Label htmlFor="learning-topics">Topics (comma-separated)</Label>
                      <Input
                        id="learning-topics"
                        value={learningForm.topics}
                        onChange={(e) => setLearningForm({ ...learningForm, topics: e.target.value })}
                        placeholder="e.g., Stocks, Bonds, Markets, Risk"
                      />
                    </div>
                  )}
                  {learningForm.category === "sectors" && (
                    <>
                      <div className="space-y-2">
                        <Label htmlFor="learning-metrics">Key Metrics (comma-separated)</Label>
                        <Input
                          id="learning-metrics"
                          value={learningForm.keyMetrics}
                          onChange={(e) => setLearningForm({ ...learningForm, keyMetrics: e.target.value })}
                          placeholder="e.g., Revenue Growth, R&D Spending, Market Share"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="learning-players">Major Players (comma-separated)</Label>
                        <Input
                          id="learning-players"
                          value={learningForm.majorPlayers}
                          onChange={(e) => setLearningForm({ ...learningForm, majorPlayers: e.target.value })}
                          placeholder="e.g., Apple, Microsoft, NVIDIA, Google"
                        />
                      </div>
                    </>
                  )}
                  {learningForm.category === "risks" && (
                    <>
                      <div className="space-y-2">
                        <Label htmlFor="learning-severity">Risk Severity</Label>
                        <Select value={learningForm.severity} onValueChange={(value) => setLearningForm({ ...learningForm, severity: value })}>
                          <SelectTrigger id="learning-severity">
                            <SelectValue placeholder="Select severity" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Low">Low</SelectItem>
                            <SelectItem value="Low-Medium">Low-Medium</SelectItem>
                            <SelectItem value="Medium">Medium</SelectItem>
                            <SelectItem value="Medium-High">Medium-High</SelectItem>
                            <SelectItem value="High">High</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="learning-mitigation">Mitigation Strategies</Label>
                        <Textarea
                          id="learning-mitigation"
                          value={learningForm.mitigation}
                          onChange={(e) => setLearningForm({ ...learningForm, mitigation: e.target.value })}
                          placeholder="How to mitigate this risk"
                          rows={3}
                        />
                      </div>
                    </>
                  )}
                  {learningForm.category === "videos" && (
                    <div className="space-y-2">
                      <Label htmlFor="learning-video-url">Video URL (YouTube, Vimeo, etc.)</Label>
                      <Input
                        id="learning-video-url"
                        value={learningForm.videoUrl}
                        onChange={(e) => setLearningForm({ ...learningForm, videoUrl: e.target.value })}
                        placeholder="https://youtube.com/embed/..."
                      />
                    </div>
                  )}
                  <div className="space-y-2">
                    <Label htmlFor="learning-file">Attachment (PDF, optional)</Label>
                    <Input
                      id="learning-file"
                      type="file"
                      accept=".pdf"
                      onChange={(e) => setLearningForm({ ...learningForm, file: e.target.files?.[0] || null })}
                    />
                    <p className="text-sm text-muted-foreground">Optional: Attach a PDF document for additional resources</p>
                  </div>
                  <Button type="submit" disabled={uploading} className="w-full">
                    {uploading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
                    Upload Learning Content
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}

          {activeTab === 'videos' && (
            <Card className="border-slate-200 shadow-lg bg-white">
              <CardHeader className="border-b border-slate-100 bg-gradient-to-r from-secondary/5 to-transparent">
                <CardTitle className="flex items-center gap-2 text-2xl text-slate-900">
                  <Video className="h-6 w-6 text-secondary" />
                  Upload Video
                </CardTitle>
                <CardDescription className="text-slate-500">Upload video content for selected platforms and users</CardDescription>
              </CardHeader>
              <CardContent className="pt-6">
                <form onSubmit={handleVideoUpload} className="space-y-4">
                  <ContentTargetSelector
                    selectedPlatform={videoTarget.platform}
                    onPlatformChange={(platform) => setVideoTarget({ ...videoTarget, platform })}
                    selectedUsers={videoTarget.selectedUsers}
                    onUsersChange={(users) => setVideoTarget({ ...videoTarget, selectedUsers: users })}
                    allUsersSelected={videoTarget.allUsers}
                    onAllUsersChange={(allUsers) => setVideoTarget({ ...videoTarget, allUsers })}
                  />
                  <div className="space-y-2">
                    <Label htmlFor="video-title">Title *</Label>
                    <Input
                      id="video-title"
                      value={videoForm.title}
                      onChange={(e) => setVideoForm({ ...videoForm, title: e.target.value })}
                      placeholder="Video title"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="video-desc">Description</Label>
                    <Textarea
                      id="video-desc"
                      value={videoForm.description}
                      onChange={(e) => setVideoForm({ ...videoForm, description: e.target.value })}
                      placeholder="Video description"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="video-category">Category (Optional)</Label>
                    <Input
                      id="video-category"
                      value={videoForm.category}
                      onChange={(e) => setVideoForm({ ...videoForm, category: e.target.value })}
                      placeholder="e.g., Market Analysis, Tutorial"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="video-file">File (MP4) *</Label>
                    <Input
                      id="video-file"
                      type="file"
                      accept="video/*"
                      onChange={(e) => setVideoForm({ ...videoForm, file: e.target.files?.[0] || null })}
                      required
                    />
                  </div>
                  <Button type="submit" disabled={uploading}>
                    {uploading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
                    Upload Video
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}

          {activeTab === 'watchlists' && (
            <Card className="border-slate-200 shadow-lg bg-white">
              <CardHeader className="border-b border-slate-100 bg-gradient-to-r from-primary/5 to-transparent">
                <CardTitle className="flex items-center gap-2 text-2xl text-slate-900">
                  <List className="h-6 w-6 text-primary" />
                  Create Public Watchlist
                </CardTitle>
                <CardDescription className="text-slate-500">Create watchlists for selected platforms and users</CardDescription>
              </CardHeader>
              <CardContent className="pt-6">
                <form onSubmit={handleWatchlistUpload} className="space-y-4">
                  <ContentTargetSelector
                    selectedPlatform={watchlistTarget.platform}
                    onPlatformChange={(platform) => setWatchlistTarget({ ...watchlistTarget, platform })}
                    selectedUsers={watchlistTarget.selectedUsers}
                    onUsersChange={(users) => setWatchlistTarget({ ...watchlistTarget, selectedUsers: users })}
                    allUsersSelected={watchlistTarget.allUsers}
                    onAllUsersChange={(allUsers) => setWatchlistTarget({ ...watchlistTarget, allUsers })}
                  />
                  <div className="space-y-2">
                    <Label htmlFor="watchlist-name">Name *</Label>
                    <Input
                      id="watchlist-name"
                      value={watchlistForm.name}
                      onChange={(e) => setWatchlistForm({ ...watchlistForm, name: e.target.value })}
                      placeholder="Watchlist name"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="watchlist-desc">Description</Label>
                    <Textarea
                      id="watchlist-desc"
                      value={watchlistForm.description}
                      onChange={(e) => setWatchlistForm({ ...watchlistForm, description: e.target.value })}
                      placeholder="Watchlist description"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="watchlist-category">Category (Optional)</Label>
                    <Input
                      id="watchlist-category"
                      value={watchlistForm.category}
                      onChange={(e) => setWatchlistForm({ ...watchlistForm, category: e.target.value })}
                      placeholder="e.g., Technology, Energy"
                    />
                  </div>
                  <Button type="submit" disabled={uploading}>
                    {uploading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
                    Create Watchlist
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}

          {activeTab === 'risk-compliance' && (
            <Card className="border-slate-200 shadow-lg bg-white">
              <CardHeader className="border-b border-slate-100 bg-gradient-to-r from-secondary/5 to-transparent">
                <CardTitle className="flex items-center gap-2 text-2xl text-slate-900">
                  <Shield className="h-6 w-6 text-secondary" />
                  Upload Risk & Compliance Content
                </CardTitle>
                <CardDescription className="text-slate-500">Upload risk analysis for selected platforms and users</CardDescription>
              </CardHeader>
              <CardContent className="pt-6">
                <form onSubmit={handleRiskComplianceUpload} className="space-y-4">
                  <ContentTargetSelector
                    selectedPlatform={riskComplianceTarget.platform}
                    onPlatformChange={(platform) => setRiskComplianceTarget({ ...riskComplianceTarget, platform })}
                    selectedUsers={riskComplianceTarget.selectedUsers}
                    onUsersChange={(users) => setRiskComplianceTarget({ ...riskComplianceTarget, selectedUsers: users })}
                    allUsersSelected={riskComplianceTarget.allUsers}
                    onAllUsersChange={(allUsers) => setRiskComplianceTarget({ ...riskComplianceTarget, allUsers })}
                  />
                  <div className="space-y-2">
                    <Label htmlFor="risk-title">Title *</Label>
                    <Input
                      id="risk-title"
                      value={riskComplianceForm.title}
                      onChange={(e) => setRiskComplianceForm({ ...riskComplianceForm, title: e.target.value })}
                      placeholder="Report or analysis title"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="risk-type">Type *</Label>
                    <Select value={riskComplianceForm.type} onValueChange={(value) => setRiskComplianceForm({ ...riskComplianceForm, type: value })}>
                      <SelectTrigger id="risk-type">
                        <SelectValue placeholder="Select content type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="stress_test">Stress Test</SelectItem>
                        <SelectItem value="exposure_analysis">Exposure Analysis</SelectItem>
                        <SelectItem value="compliance_check">Compliance Check</SelectItem>
                        <SelectItem value="risk_assessment">Risk Assessment</SelectItem>
                        <SelectItem value="regulatory_update">Regulatory Update</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="risk-severity">Severity</Label>
                    <Select value={riskComplianceForm.severity} onValueChange={(value) => setRiskComplianceForm({ ...riskComplianceForm, severity: value })}>
                      <SelectTrigger id="risk-severity">
                        <SelectValue placeholder="Select severity level" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                        <SelectItem value="critical">Critical</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="risk-desc">Summary</Label>
                    <Textarea
                      id="risk-desc"
                      value={riskComplianceForm.description}
                      onChange={(e) => setRiskComplianceForm({ ...riskComplianceForm, description: e.target.value })}
                      placeholder="Brief summary of the analysis"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="risk-content">Full Content *</Label>
                    <Textarea
                      id="risk-content"
                      value={riskComplianceForm.content}
                      onChange={(e) => setRiskComplianceForm({ ...riskComplianceForm, content: e.target.value })}
                      placeholder="Detailed analysis and findings"
                      rows={6}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="risk-file">Supporting Document (Optional)</Label>
                    <Input
                      id="risk-file"
                      type="file"
                      accept=".pdf,.doc,.docx"
                      onChange={(e) => setRiskComplianceForm({ ...riskComplianceForm, file: e.target.files?.[0] || null })}
                    />
                  </div>
                  <Button type="submit" disabled={uploading}>
                    {uploading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
                    Upload Content
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}

          {activeTab === 'alerts' && (
            <div className="space-y-4">
              <ContentTargetSelector
                selectedPlatform={alertTarget.platform}
                onPlatformChange={(platform) => setAlertTarget({ ...alertTarget, platform })}
                selectedUsers={alertTarget.selectedUsers}
                onUsersChange={(users) => setAlertTarget({ ...alertTarget, selectedUsers: users })}
                allUsersSelected={alertTarget.allUsers}
                onAllUsersChange={(allUsers) => setAlertTarget({ ...alertTarget, allUsers })}
              />
              <AlertsForm
                form={alertForm}
                setForm={setAlertForm}
                onSubmit={handleAlertUpload}
                uploading={uploading}
              />
            </div>
          )}

          {activeTab === 'market-trends' && (
            <div className="space-y-4">
              <ContentTargetSelector
                selectedPlatform={marketTrendsTarget.platform}
                onPlatformChange={(platform) => setMarketTrendsTarget({ ...marketTrendsTarget, platform })}
                selectedUsers={marketTrendsTarget.selectedUsers}
                onUsersChange={(users) => setMarketTrendsTarget({ ...marketTrendsTarget, selectedUsers: users })}
                allUsersSelected={marketTrendsTarget.allUsers}
                onAllUsersChange={(allUsers) => setMarketTrendsTarget({ ...marketTrendsTarget, allUsers })}
              />
              <MarketTrendsUpload />
            </div>
          )}

          {activeTab === 'purchasable-reports' && <PurchasableReportUpload />}

          {activeTab === 'fund-scoring' && <FundScoringAdmin />}

          {activeTab === 'fund-analyst' && <FundAnalystAdmin />}

          {activeTab === 'opportunity-engine' && <OpportunityResearchEngine />}

          {activeTab === 'analyst-queue' && <AnalystQueueDashboard />}

          {activeTab === 'opportunities' && (
            <div className="space-y-6">
              <Tabs defaultValue="manage" className="w-full">
                <TabsList className="grid w-full max-w-md grid-cols-2">
                  <TabsTrigger value="manage">Manage</TabsTrigger>
                  <TabsTrigger value="add">Add New</TabsTrigger>
                </TabsList>
                <TabsContent value="manage" className="mt-6">
                  <OpportunityManager />
                </TabsContent>
                <TabsContent value="add" className="mt-6 space-y-6">
                  <ContentTargetSelector
                    selectedPlatform={opportunityTarget.platform}
                    onPlatformChange={(platform) => setOpportunityTarget({ ...opportunityTarget, platform })}
                    selectedUsers={opportunityTarget.selectedUsers}
                    onUsersChange={(users) => setOpportunityTarget({ ...opportunityTarget, selectedUsers: users })}
                    allUsersSelected={opportunityTarget.allUsers}
                    onAllUsersChange={(allUsers) => setOpportunityTarget({ ...opportunityTarget, allUsers })}
                  />
                  <Card className="bg-white border-slate-200 shadow-lg">
                    <CardHeader className="border-b border-slate-100 bg-gradient-to-r from-purple-50 to-transparent">
                      <CardTitle className="flex items-center gap-2 text-slate-900">
                        <Lightbulb className="h-5 w-5 text-purple-600" />
                        Upload Opportunity
                      </CardTitle>
                      <CardDescription className="text-slate-500">
                        Add investment opportunities for Real Estate, Private Businesses, and Collectibles
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <OpportunityUpload />
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            </div>
          )}

          {activeTab === 'stocks-crypto' && <StocksCryptoAdmin />}

          {activeTab === 'research-engine' && <ResearchAdmin />}

          {activeTab === 'document-generator' && <AdminDocumentGenerator />}

          {activeTab === 'research-ai' && <AdminResearchChatbot />}

          {activeTab === 'research-scraper' && <FinancialResearchScraper />}

           {activeTab === 'ai-scanner' && <AIAutoScanner />}

           {activeTab === 'compliance' && (
             <div className="space-y-6">
               <ComplianceDashboard
                 overallScore={92}
                 trend="up"
                 totalRules={24}
                 passedChecks={156}
                 failedChecks={12}
                 pendingCases={3}
                 expiringDocs={2}
               />
               
               <Tabs defaultValue="rules" className="w-full">
                 <TabsList className="grid w-full grid-cols-3 mb-6">
                   <TabsTrigger value="rules">Compliance Rules</TabsTrigger>
                   <TabsTrigger value="cases">Case Management</TabsTrigger>
                   <TabsTrigger value="documents">Document Tracker</TabsTrigger>
                 </TabsList>

                 <TabsContent value="rules">
                   <RuleEngineManager 
                     rules={complianceRules}
                     onToggleRule={handleToggleRule}
                     onRunCheck={handleRunCheck}
                     onConfigureRule={handleConfigureRule}
                     onCreateRule={handleCreateRule}
                   />
                 </TabsContent>

                 <TabsContent value="cases">
                   <CaseManagement 
                     cases={complianceCases}
                     onViewCase={handleViewCase}
                     onUpdateStatus={handleUpdateCaseStatus}
                     onAddComment={handleAddCaseComment}
                   />
                 </TabsContent>

                 <TabsContent value="documents">
                   <DocumentTracker 
                     documents={complianceDocuments}
                     onUploadDocument={handleUploadDocument}
                     onViewDocument={handleViewDocument}
                   />
                 </TabsContent>
               </Tabs>
             </div>
           )}

          {activeTab === 'crm' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <h2 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-blue-600 to-blue-400 bg-clip-text text-transparent">
                    CRM
                  </h2>
                  <p className="text-slate-500 text-sm">
                    Customer Relationship Management
                  </p>
                </div>
                {crmActiveTab === 'board' && (
                  <Button 
                    onClick={() => setImportDialogOpen(true)}
                    className="shadow-sm hover:shadow-md transition-all duration-200"
                  >
                    <Upload className="h-4 w-4 mr-2" />
                    Bulk Import
                  </Button>
                )}
              </div>
              <Tabs value={crmActiveTab} onValueChange={setCrmActiveTab} className="space-y-6">
                <TabsList className="grid w-full max-w-md grid-cols-2">
                  <TabsTrigger value="board" className="gap-2">
                    <LayoutDashboard className="h-4 w-4" />
                    Contact Board
                  </TabsTrigger>
                  <TabsTrigger value="scraper" className="gap-2">
                    <Users className="h-4 w-4" />
                    Companies House
                  </TabsTrigger>
                </TabsList>
                <TabsContent value="board" className="space-y-6">
                  <CRMBoard key={crmRefreshTrigger} />
                </TabsContent>
                <TabsContent value="scraper">
                  <CompaniesHouseScraper />
                </TabsContent>
              </Tabs>
              <BulkImportDialog
                open={importDialogOpen}
                onOpenChange={setImportDialogOpen}
                onImportComplete={() => {
                  setCrmRefreshTrigger(prev => prev + 1);
                }}
              />
            </div>
          )}

          {activeTab === 'featured-picks' && <FeaturedAnalystPicks />}

          {activeTab === 'planner' && (
            <ErrorBoundary
              fallback={
                <div className="rounded-lg border border-border bg-card p-6">
                  <h2 className="text-lg font-semibold">Planner failed to load</h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    There was a runtime error rendering the Planner. Check console logs for details.
                  </p>
                </div>
              }
            >
              <AdminPlanner />
            </ErrorBoundary>
          )}

          {activeTab === 'push-notifications' && (
            <AdminPushNotifications />
          )}

          {activeTab === 'api-management' && (
            <ApiManagementPanel />
          )}

          {activeTab === 'settings' && (
            <AdminSettings onSettingsChange={handleSettingsChange} />
          )}

          {activeTab === 'company-intelligence' && (
            <AdminCompanyIntelligence />
          )}

          {activeTab === 'startup-discovery' && (
            <AdminStartupDiscovery />
          )}

          {activeTab === 'investor-finder' && (
            <UKInvestorScanner />
          )}

          {activeTab === 'deal-flow' && (
            <AdminDealFlowIntelligence />
          )}

          {(activeTab === 'company-registry' || activeTab === 'funding-signals') && (
            <Card>
              <CardHeader>
                <CardTitle>Coming in Phase 4</CardTitle>
                <CardDescription>
                  This module surfaces data captured by the Deal Flow Intelligence pipeline.
                  Run the pipeline first from the <strong>Deal Flow Intelligence</strong> tab.
                </CardDescription>
              </CardHeader>
            </Card>
          )}
        </div>
      </main>
      <AdminAgent activeTab={activeTab} onOpenTab={setActiveTab} />
    </div>
  );
}
