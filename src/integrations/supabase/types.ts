export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      admin_audit: {
        Row: {
          action: string
          actor_email: string | null
          actor_id: string | null
          at: string
          changes: Json | null
          id: number
          row_id: string | null
          summary: string | null
          table_name: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_email?: string | null
          actor_id?: string | null
          at?: string
          changes?: Json | null
          id?: number
          row_id?: string | null
          summary?: string | null
          table_name: string
        }
        Update: {
          action?: string
          actor_email?: string | null
          actor_id?: string | null
          at?: string
          changes?: Json | null
          id?: number
          row_id?: string | null
          summary?: string | null
          table_name?: string
        }
        Relationships: []
      }
      admin_planner_ai_history: {
        Row: {
          context_data: Json | null
          created_at: string
          id: string
          prompt: string
          response: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          context_data?: Json | null
          created_at?: string
          id?: string
          prompt: string
          response: string
          user_id?: string | null
        }
        Update: {
          context_data?: Json | null
          created_at?: string
          id?: string
          prompt?: string
          response?: string
          user_id?: string | null
        }
        Relationships: []
      }
      admin_planner_items: {
        Row: {
          calendar_event_id: string | null
          created_at: string
          crm_contact_id: string | null
          description: string | null
          id: string
          item_name: string
          item_type: string
          outcome_notes: string | null
          priority: string
          status: string
          target_date: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          calendar_event_id?: string | null
          created_at?: string
          crm_contact_id?: string | null
          description?: string | null
          id?: string
          item_name: string
          item_type: string
          outcome_notes?: string | null
          priority?: string
          status?: string
          target_date?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          calendar_event_id?: string | null
          created_at?: string
          crm_contact_id?: string | null
          description?: string | null
          id?: string
          item_name?: string
          item_type?: string
          outcome_notes?: string | null
          priority?: string
          status?: string
          target_date?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_planner_items_crm_contact_id_fkey"
            columns: ["crm_contact_id"]
            isOneToOne: false
            referencedRelation: "crm_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_planner_notes: {
        Row: {
          created_at: string
          id: string
          note_text: string
          planner_item_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          note_text: string
          planner_item_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          note_text?: string
          planner_item_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_planner_notes_planner_item_id_fkey"
            columns: ["planner_item_id"]
            isOneToOne: false
            referencedRelation: "admin_planner_items"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_productivity_logs: {
        Row: {
          action_description: string
          action_type: string
          created_at: string
          entity_id: string | null
          entity_type: string | null
          id: string
          metadata: Json | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action_description: string
          action_type: string
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          metadata?: Json | null
          user_id?: string | null
        }
        Update: {
          action_description?: string
          action_type?: string
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          metadata?: Json | null
          user_id?: string | null
        }
        Relationships: []
      }
      admin_scrape_history: {
        Row: {
          category: string
          created_at: string
          custom_query: string | null
          id: string
          market_context: string | null
          opportunities: Json | null
          opportunities_count: number | null
          payload: Json | null
          platform: string | null
          raw_output: string | null
          research_date: string
          source: string | null
          sources: Json | null
          status: string | null
          sub_category: string | null
          title: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          custom_query?: string | null
          id?: string
          market_context?: string | null
          opportunities?: Json | null
          opportunities_count?: number | null
          payload?: Json | null
          platform?: string | null
          raw_output?: string | null
          research_date?: string
          source?: string | null
          sources?: Json | null
          status?: string | null
          sub_category?: string | null
          title?: string | null
          user_id?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          custom_query?: string | null
          id?: string
          market_context?: string | null
          opportunities?: Json | null
          opportunities_count?: number | null
          payload?: Json | null
          platform?: string | null
          raw_output?: string | null
          research_date?: string
          source?: string | null
          sources?: Json | null
          status?: string | null
          sub_category?: string | null
          title?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      admin_settings: {
        Row: {
          created_at: string
          id: string
          setting_key: string
          setting_value: NonNullable<Json>
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          setting_key: string
          setting_value?: NonNullable<Json>
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          setting_key?: string
          setting_value?: NonNullable<Json>
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      admin_target_updates: {
        Row: {
          created_at: string
          id: string
          new_value: number | null
          previous_value: number | null
          target_id: string
          update_text: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          new_value?: number | null
          previous_value?: number | null
          target_id: string
          update_text: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          new_value?: number | null
          previous_value?: number | null
          target_id?: string
          update_text?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_target_updates_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "admin_targets"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_targets: {
        Row: {
          category: string | null
          created_at: string
          current_value: number | null
          description: string | null
          end_date: string | null
          id: string
          start_date: string | null
          status: string
          target_type: string
          target_value: number | null
          title: string
          unit: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          current_value?: number | null
          description?: string | null
          end_date?: string | null
          id?: string
          start_date?: string | null
          status?: string
          target_type?: string
          target_value?: number | null
          title: string
          unit?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string
          current_value?: number | null
          description?: string | null
          end_date?: string | null
          id?: string
          start_date?: string | null
          status?: string
          target_type?: string
          target_value?: number | null
          title?: string
          unit?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      admin_time_block_schedules: {
        Row: {
          block_date: string
          block_type: string
          created_at: string
          custom_label: string | null
          end_hour: number
          id: string
          is_completed: boolean | null
          notes: string | null
          start_hour: number
          task_id: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          block_date: string
          block_type?: string
          created_at?: string
          custom_label?: string | null
          end_hour: number
          id?: string
          is_completed?: boolean | null
          notes?: string | null
          start_hour: number
          task_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          block_date?: string
          block_type?: string
          created_at?: string
          custom_label?: string | null
          end_hour?: number
          id?: string
          is_completed?: boolean | null
          notes?: string | null
          start_hour?: number
          task_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_time_block_schedules_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "admin_planner_items"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_time_daily: {
        Row: {
          created_at: string
          date: string
          id: string
          session_count: number
          total_seconds: number
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date: string
          id?: string
          session_count?: number
          total_seconds?: number
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          date?: string
          id?: string
          session_count?: number
          total_seconds?: number
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      admin_time_sessions: {
        Row: {
          created_at: string
          duration_seconds: number | null
          end_time: string | null
          id: string
          is_active: boolean | null
          session_date: string
          start_time: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_seconds?: number | null
          end_time?: string | null
          id?: string
          is_active?: boolean | null
          session_date?: string
          start_time?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          duration_seconds?: number | null
          end_time?: string | null
          id?: string
          is_active?: boolean | null
          session_date?: string
          start_time?: string
          user_id?: string | null
        }
        Relationships: []
      }
      advisor_activity: {
        Row: {
          activity_type: string
          created_at: string | null
          description: string
          id: string
          metadata: Json | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          activity_type: string
          created_at?: string | null
          description: string
          id?: string
          metadata?: Json | null
          user_id?: string | null
        }
        Update: {
          activity_type?: string
          created_at?: string | null
          description?: string
          id?: string
          metadata?: Json | null
          user_id?: string | null
        }
        Relationships: []
      }
      advisor_alerts: {
        Row: {
          action_url: string | null
          alert_type: string
          created_at: string | null
          id: string
          is_read: boolean | null
          message: string
          related_entity_id: string | null
          related_entity_type: string | null
          severity: string | null
          title: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action_url?: string | null
          alert_type: string
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          message: string
          related_entity_id?: string | null
          related_entity_type?: string | null
          severity?: string | null
          title: string
          user_id?: string | null
        }
        Update: {
          action_url?: string | null
          alert_type?: string
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          message?: string
          related_entity_id?: string | null
          related_entity_type?: string | null
          severity?: string | null
          title?: string
          user_id?: string | null
        }
        Relationships: []
      }
      advisor_goals: {
        Row: {
          created_at: string | null
          current_value: number | null
          goal_type: string
          id: string
          period_end: string
          period_start: string
          status: string | null
          target_value: number
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          current_value?: number | null
          goal_type: string
          id?: string
          period_end: string
          period_start: string
          status?: string | null
          target_value: number
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          current_value?: number | null
          goal_type?: string
          id?: string
          period_end?: string
          period_start?: string
          status?: string | null
          target_value?: number
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      advisor_tasks: {
        Row: {
          client_id: string | null
          completed_at: string | null
          created_at: string | null
          description: string | null
          due_date: string | null
          id: string
          priority: string | null
          status: string | null
          task_type: string
          title: string
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          completed_at?: string | null
          created_at?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          priority?: string | null
          status?: string | null
          task_type: string
          title: string
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          client_id?: string | null
          completed_at?: string | null
          created_at?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          priority?: string | null
          status?: string | null
          task_type?: string
          title?: string
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "advisor_tasks_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      advisory_revenues: {
        Row: {
          amount: number
          client_id: string | null
          created_at: string | null
          description: string | null
          id: string
          period_end: string
          period_start: string
          revenue_type: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          client_id?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          period_end: string
          period_start: string
          revenue_type: string
          user_id?: string | null
        }
        Update: {
          amount?: number
          client_id?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          period_end?: string
          period_start?: string
          revenue_type?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "advisory_revenues_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_conversations: {
        Row: {
          created_at: string
          id: string
          messages: NonNullable<Json>
          mode: string
          progress: NonNullable<Json>
          status: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          messages?: NonNullable<Json>
          mode?: string
          progress?: NonNullable<Json>
          status?: string
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          messages?: NonNullable<Json>
          mode?: string
          progress?: NonNullable<Json>
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      agent_documents: {
        Row: {
          conversation_id: string | null
          created_at: string
          files: NonNullable<Json>
          id: string
          kind: string
          sources: number
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id?: string | null
          created_at?: string
          files?: NonNullable<Json>
          id?: string
          kind: string
          sources?: number
          title: string
          user_id?: string
        }
        Update: {
          conversation_id?: string | null
          created_at?: string
          files?: NonNullable<Json>
          id?: string
          kind?: string
          sources?: number
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_documents_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "agent_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_usage_log: {
        Row: {
          blocked: boolean
          cached: boolean
          completion_tokens: number | null
          created_at: string
          duration_ms: number | null
          endpoint: string | null
          fn: string
          id: number
          model: string | null
          prompt_tokens: number | null
          provider: string
          status: number | null
        }
        ComputedFields: never
        Insert: {
          blocked?: boolean
          cached?: boolean
          completion_tokens?: number | null
          created_at?: string
          duration_ms?: number | null
          endpoint?: string | null
          fn: string
          id?: number
          model?: string | null
          prompt_tokens?: number | null
          provider: string
          status?: number | null
        }
        Update: {
          blocked?: boolean
          cached?: boolean
          completion_tokens?: number | null
          created_at?: string
          duration_ms?: number | null
          endpoint?: string | null
          fn?: string
          id?: number
          model?: string | null
          prompt_tokens?: number | null
          provider?: string
          status?: number | null
        }
        Relationships: []
      }
      analyst_benchmark_reports: {
        Row: {
          anomalies: Json | null
          capital_flows: Json | null
          confidence_score: number | null
          created_at: string
          executive_summary: string | null
          full_commentary: string | null
          growth_vs_value: Json | null
          headline: string
          id: string
          mobile_summary: string | null
          momentum_shifts: Json | null
          outperformers: Json | null
          push_summary: string | null
          rankings: Json | null
          regional_analysis: Json | null
          reviewed_at: string | null
          reviewed_by: string | null
          sector_analysis: Json | null
          sentiment_analysis: Json | null
          sources: Json | null
          status: string
          target_platform: string | null
          trend_reversals: Json | null
          underperformers: Json | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          anomalies?: Json | null
          capital_flows?: Json | null
          confidence_score?: number | null
          created_at?: string
          executive_summary?: string | null
          full_commentary?: string | null
          growth_vs_value?: Json | null
          headline: string
          id?: string
          mobile_summary?: string | null
          momentum_shifts?: Json | null
          outperformers?: Json | null
          push_summary?: string | null
          rankings?: Json | null
          regional_analysis?: Json | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sector_analysis?: Json | null
          sentiment_analysis?: Json | null
          sources?: Json | null
          status?: string
          target_platform?: string | null
          trend_reversals?: Json | null
          underperformers?: Json | null
          updated_at?: string
        }
        Update: {
          anomalies?: Json | null
          capital_flows?: Json | null
          confidence_score?: number | null
          created_at?: string
          executive_summary?: string | null
          full_commentary?: string | null
          growth_vs_value?: Json | null
          headline?: string
          id?: string
          mobile_summary?: string | null
          momentum_shifts?: Json | null
          outperformers?: Json | null
          push_summary?: string | null
          rankings?: Json | null
          regional_analysis?: Json | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sector_analysis?: Json | null
          sentiment_analysis?: Json | null
          sources?: Json | null
          status?: string
          target_platform?: string | null
          trend_reversals?: Json | null
          underperformers?: Json | null
          updated_at?: string
        }
        Relationships: []
      }
      analyst_briefs: {
        Row: {
          action: string | null
          catalyst: string | null
          category: string
          compliance_flags: Json | null
          compliance_pass: boolean
          conviction: number
          created_at: string
          extended: NonNullable<Json>
          full_markdown: string | null
          id: string
          key_levels: string | null
          opportunity_id: string | null
          opportunity_score: number
          persona: string
          promoted_opportunity_id: string | null
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          risk_score: number
          risks: string | null
          status: string
          thesis: string | null
          time_horizon: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action?: string | null
          catalyst?: string | null
          category: string
          compliance_flags?: Json | null
          compliance_pass?: boolean
          conviction?: number
          created_at?: string
          extended?: NonNullable<Json>
          full_markdown?: string | null
          id?: string
          key_levels?: string | null
          opportunity_id?: string | null
          opportunity_score?: number
          persona: string
          promoted_opportunity_id?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          risk_score?: number
          risks?: string | null
          status?: string
          thesis?: string | null
          time_horizon?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          action?: string | null
          catalyst?: string | null
          category?: string
          compliance_flags?: Json | null
          compliance_pass?: boolean
          conviction?: number
          created_at?: string
          extended?: NonNullable<Json>
          full_markdown?: string | null
          id?: string
          key_levels?: string | null
          opportunity_id?: string | null
          opportunity_score?: number
          persona?: string
          promoted_opportunity_id?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          risk_score?: number
          risks?: string | null
          status?: string
          thesis?: string | null
          time_horizon?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "analyst_briefs_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "analyst_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analyst_briefs_promoted_opportunity_id_fkey"
            columns: ["promoted_opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      analyst_dynamic_watchlist: {
        Row: {
          alert_urgency_score: number | null
          asset_name: string | null
          asset_type: string | null
          catalyst_summary: string | null
          confidence_score: number | null
          created_at: string
          entry_risk_level: string | null
          expires_at: string | null
          id: string
          momentum_score: number | null
          reviewed_at: string | null
          reviewed_by: string | null
          signals: Json | null
          status: string
          support_resistance: string | null
          symbol: string
          target_platform: string | null
          trigger_type: string
          updated_at: string
          watchlist_reason: string | null
        }
        ComputedFields: never
        Insert: {
          alert_urgency_score?: number | null
          asset_name?: string | null
          asset_type?: string | null
          catalyst_summary?: string | null
          confidence_score?: number | null
          created_at?: string
          entry_risk_level?: string | null
          expires_at?: string | null
          id?: string
          momentum_score?: number | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          signals?: Json | null
          status?: string
          support_resistance?: string | null
          symbol: string
          target_platform?: string | null
          trigger_type: string
          updated_at?: string
          watchlist_reason?: string | null
        }
        Update: {
          alert_urgency_score?: number | null
          asset_name?: string | null
          asset_type?: string | null
          catalyst_summary?: string | null
          confidence_score?: number | null
          created_at?: string
          entry_risk_level?: string | null
          expires_at?: string | null
          id?: string
          momentum_score?: number | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          signals?: Json | null
          status?: string
          support_resistance?: string | null
          symbol?: string
          target_platform?: string | null
          trigger_type?: string
          updated_at?: string
          watchlist_reason?: string | null
        }
        Relationships: []
      }
      analyst_market_commentary: {
        Row: {
          analyst_commentary: string | null
          beneficiary_sectors: string | null
          confidence_score: number | null
          created_at: string
          executive_summary: string | null
          headline: string
          id: string
          institutional_flows: string | null
          market_implications: string | null
          mobile_summary: string | null
          push_summary: string | null
          retail_breakdown: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          risks_ahead: string | null
          sections: NonNullable<Json>
          sources: NonNullable<Json>
          status: string
          target_platform: string | null
          updated_at: string
          why_moved: string | null
        }
        ComputedFields: never
        Insert: {
          analyst_commentary?: string | null
          beneficiary_sectors?: string | null
          confidence_score?: number | null
          created_at?: string
          executive_summary?: string | null
          headline: string
          id?: string
          institutional_flows?: string | null
          market_implications?: string | null
          mobile_summary?: string | null
          push_summary?: string | null
          retail_breakdown?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          risks_ahead?: string | null
          sections?: NonNullable<Json>
          sources?: NonNullable<Json>
          status?: string
          target_platform?: string | null
          updated_at?: string
          why_moved?: string | null
        }
        Update: {
          analyst_commentary?: string | null
          beneficiary_sectors?: string | null
          confidence_score?: number | null
          created_at?: string
          executive_summary?: string | null
          headline?: string
          id?: string
          institutional_flows?: string | null
          market_implications?: string | null
          mobile_summary?: string | null
          push_summary?: string | null
          retail_breakdown?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          risks_ahead?: string | null
          sections?: NonNullable<Json>
          sources?: NonNullable<Json>
          status?: string
          target_platform?: string | null
          updated_at?: string
          why_moved?: string | null
        }
        Relationships: []
      }
      analyst_opportunities: {
        Row: {
          brief_generated: boolean
          category: string
          conviction: number
          created_at: string
          evidence_signal_ids: string[] | null
          id: string
          metadata: Json | null
          opportunity_score: number
          persona: string
          risk_score: number
          theme_key: string
          time_horizon: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          brief_generated?: boolean
          category: string
          conviction?: number
          created_at?: string
          evidence_signal_ids?: string[] | null
          id?: string
          metadata?: Json | null
          opportunity_score?: number
          persona: string
          risk_score?: number
          theme_key: string
          time_horizon?: string | null
          title: string
        }
        Update: {
          brief_generated?: boolean
          category?: string
          conviction?: number
          created_at?: string
          evidence_signal_ids?: string[] | null
          id?: string
          metadata?: Json | null
          opportunity_score?: number
          persona?: string
          risk_score?: number
          theme_key?: string
          time_horizon?: string | null
          title?: string
        }
        Relationships: []
      }
      analyst_pipeline_runs: {
        Row: {
          classified: number
          duration_ms: number | null
          errors: Json | null
          finished_at: string | null
          generated: number
          id: string
          scored: number
          scraped: number
          started_at: string
          trigger_source: string
        }
        ComputedFields: never
        Insert: {
          classified?: number
          duration_ms?: number | null
          errors?: Json | null
          finished_at?: string | null
          generated?: number
          id?: string
          scored?: number
          scraped?: number
          started_at?: string
          trigger_source?: string
        }
        Update: {
          classified?: number
          duration_ms?: number | null
          errors?: Json | null
          finished_at?: string | null
          generated?: number
          id?: string
          scored?: number
          scraped?: number
          started_at?: string
          trigger_source?: string
        }
        Relationships: []
      }
      analyst_pipeline_settings: {
        Row: {
          autoscrape_enabled: boolean
          id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          autoscrape_enabled?: boolean
          id?: number
          updated_at?: string
        }
        Update: {
          autoscrape_enabled?: boolean
          id?: number
          updated_at?: string
        }
        Relationships: []
      }
      analyst_raw_signals: {
        Row: {
          classified: boolean
          content: string | null
          created_at: string
          dedup_hash: string | null
          fetched_at: string
          id: string
          raw_payload: Json | null
          source: string
          source_url: string | null
          title: string | null
        }
        ComputedFields: never
        Insert: {
          classified?: boolean
          content?: string | null
          created_at?: string
          dedup_hash?: string | null
          fetched_at?: string
          id?: string
          raw_payload?: Json | null
          source: string
          source_url?: string | null
          title?: string | null
        }
        Update: {
          classified?: boolean
          content?: string | null
          created_at?: string
          dedup_hash?: string | null
          fetched_at?: string
          id?: string
          raw_payload?: Json | null
          source?: string
          source_url?: string | null
          title?: string | null
        }
        Relationships: []
      }
      analyst_signals: {
        Row: {
          category: string
          created_at: string
          id: string
          raw_signal_id: string | null
          regions: string[] | null
          scored: boolean
          sectors: string[] | null
          sentiment: number | null
          summary: string | null
          tickers: string[] | null
          urgency: number | null
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          id?: string
          raw_signal_id?: string | null
          regions?: string[] | null
          scored?: boolean
          sectors?: string[] | null
          sentiment?: number | null
          summary?: string | null
          tickers?: string[] | null
          urgency?: number | null
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          raw_signal_id?: string | null
          regions?: string[] | null
          scored?: boolean
          sectors?: string[] | null
          sentiment?: number | null
          summary?: string | null
          tickers?: string[] | null
          urgency?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "analyst_signals_raw_signal_id_fkey"
            columns: ["raw_signal_id"]
            isOneToOne: false
            referencedRelation: "analyst_raw_signals"
            referencedColumns: ["id"]
          },
        ]
      }
      api_clients: {
        Row: {
          api_key: string | null
          api_key_hash: string | null
          company_name: string
          contact_email: string | null
          created_at: string
          description: string | null
          expires_at: string | null
          id: string
          key_prefix: string | null
          plan: string
          rate_limit_per_day: number
          rate_limit_per_minute: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          api_key?: string | null
          api_key_hash?: string | null
          company_name: string
          contact_email?: string | null
          created_at?: string
          description?: string | null
          expires_at?: string | null
          id?: string
          key_prefix?: string | null
          plan?: string
          rate_limit_per_day?: number
          rate_limit_per_minute?: number
          status?: string
          updated_at?: string
        }
        Update: {
          api_key?: string | null
          api_key_hash?: string | null
          company_name?: string
          contact_email?: string | null
          created_at?: string
          description?: string | null
          expires_at?: string | null
          id?: string
          key_prefix?: string | null
          plan?: string
          rate_limit_per_day?: number
          rate_limit_per_minute?: number
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      api_permissions: {
        Row: {
          access_level: string
          api_client_id: string
          created_at: string
          endpoint_group: string
          endpoint_name: string
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_level?: string
          api_client_id: string
          created_at?: string
          endpoint_group: string
          endpoint_name: string
          id?: string
          updated_at?: string
        }
        Update: {
          access_level?: string
          api_client_id?: string
          created_at?: string
          endpoint_group?: string
          endpoint_name?: string
          id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_permissions_api_client_id_fkey"
            columns: ["api_client_id"]
            isOneToOne: false
            referencedRelation: "api_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      api_usage_logs: {
        Row: {
          api_client_id: string
          api_key_prefix: string
          created_at: string
          endpoint: string
          id: string
          ip_address: string | null
          method: string
          request_params: Json | null
          response_status: number | null
          response_time_ms: number | null
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          api_client_id: string
          api_key_prefix: string
          created_at?: string
          endpoint: string
          id?: string
          ip_address?: string | null
          method?: string
          request_params?: Json | null
          response_status?: number | null
          response_time_ms?: number | null
          user_agent?: string | null
        }
        Update: {
          api_client_id?: string
          api_key_prefix?: string
          created_at?: string
          endpoint?: string
          id?: string
          ip_address?: string | null
          method?: string
          request_params?: Json | null
          response_status?: number | null
          response_time_ms?: number | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "api_usage_logs_api_client_id_fkey"
            columns: ["api_client_id"]
            isOneToOne: false
            referencedRelation: "api_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      api_webhooks: {
        Row: {
          api_client_id: string
          created_at: string
          event_type: string
          failure_count: number
          id: string
          is_active: boolean
          last_triggered_at: string | null
          secret: string | null
          secret_hash: string | null
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          api_client_id: string
          created_at?: string
          event_type: string
          failure_count?: number
          id?: string
          is_active?: boolean
          last_triggered_at?: string | null
          secret?: string | null
          secret_hash?: string | null
          updated_at?: string
          url: string
        }
        Update: {
          api_client_id?: string
          created_at?: string
          event_type?: string
          failure_count?: number
          id?: string
          is_active?: boolean
          last_triggered_at?: string | null
          secret?: string | null
          secret_hash?: string | null
          updated_at?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_webhooks_api_client_id_fkey"
            columns: ["api_client_id"]
            isOneToOne: false
            referencedRelation: "api_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      asset_research_reports: {
        Row: {
          asset_id: string
          asset_name: string
          asset_symbol: string | null
          asset_type: string
          confidence_level: string | null
          created_at: string
          data_as_of: string | null
          data_sources: string[] | null
          esg_analysis: Json | null
          esg_score: number | null
          fundamental_analysis: Json | null
          generated_at: string | null
          governance_analysis: Json | null
          id: string
          last_significant_change: string | null
          material_changes: string[] | null
          model_governance: Json | null
          overall_quality_score: number | null
          performance_analysis: Json | null
          portfolio_role: Json | null
          previous_version_id: string | null
          quality_analysis: Json | null
          risk_analysis: Json | null
          risk_score: number | null
          scenario_analysis: Json | null
          updated_at: string
          valuation_analysis: Json | null
          valuation_score: number | null
          version: number | null
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          asset_name: string
          asset_symbol?: string | null
          asset_type: string
          confidence_level?: string | null
          created_at?: string
          data_as_of?: string | null
          data_sources?: string[] | null
          esg_analysis?: Json | null
          esg_score?: number | null
          fundamental_analysis?: Json | null
          generated_at?: string | null
          governance_analysis?: Json | null
          id?: string
          last_significant_change?: string | null
          material_changes?: string[] | null
          model_governance?: Json | null
          overall_quality_score?: number | null
          performance_analysis?: Json | null
          portfolio_role?: Json | null
          previous_version_id?: string | null
          quality_analysis?: Json | null
          risk_analysis?: Json | null
          risk_score?: number | null
          scenario_analysis?: Json | null
          updated_at?: string
          valuation_analysis?: Json | null
          valuation_score?: number | null
          version?: number | null
        }
        Update: {
          asset_id?: string
          asset_name?: string
          asset_symbol?: string | null
          asset_type?: string
          confidence_level?: string | null
          created_at?: string
          data_as_of?: string | null
          data_sources?: string[] | null
          esg_analysis?: Json | null
          esg_score?: number | null
          fundamental_analysis?: Json | null
          generated_at?: string | null
          governance_analysis?: Json | null
          id?: string
          last_significant_change?: string | null
          material_changes?: string[] | null
          model_governance?: Json | null
          overall_quality_score?: number | null
          performance_analysis?: Json | null
          portfolio_role?: Json | null
          previous_version_id?: string | null
          quality_analysis?: Json | null
          risk_analysis?: Json | null
          risk_score?: number | null
          scenario_analysis?: Json | null
          updated_at?: string
          valuation_analysis?: Json | null
          valuation_score?: number | null
          version?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "asset_research_reports_previous_version_id_fkey"
            columns: ["previous_version_id"]
            isOneToOne: false
            referencedRelation: "asset_research_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          details: Json | null
          id: string
          ip_address: string | null
          resource_id: string | null
          resource_type: string
          severity: string | null
          timestamp: string
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          details?: Json | null
          id?: string
          ip_address?: string | null
          resource_id?: string | null
          resource_type: string
          severity?: string | null
          timestamp?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          details?: Json | null
          id?: string
          ip_address?: string | null
          resource_id?: string | null
          resource_type?: string
          severity?: string | null
          timestamp?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      automation_dependencies: {
        Row: {
          condition_config: Json | null
          created_at: string
          dependency_type: string | null
          depends_on_rule_id: string
          id: string
          rule_id: string
        }
        ComputedFields: never
        Insert: {
          condition_config?: Json | null
          created_at?: string
          dependency_type?: string | null
          depends_on_rule_id: string
          id?: string
          rule_id: string
        }
        Update: {
          condition_config?: Json | null
          created_at?: string
          dependency_type?: string | null
          depends_on_rule_id?: string
          id?: string
          rule_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "automation_dependencies_depends_on_rule_id_fkey"
            columns: ["depends_on_rule_id"]
            isOneToOne: false
            referencedRelation: "automation_rules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_dependencies_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "automation_rules"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_executions: {
        Row: {
          completed_at: string | null
          created_at: string
          error_message: string | null
          error_stack: string | null
          execution_time_ms: number | null
          id: string
          result_data: Json | null
          rule_id: string
          started_at: string | null
          status: string
          trigger_data: Json | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          error_stack?: string | null
          execution_time_ms?: number | null
          id?: string
          result_data?: Json | null
          rule_id: string
          started_at?: string | null
          status?: string
          trigger_data?: Json | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          error_stack?: string | null
          execution_time_ms?: number | null
          id?: string
          result_data?: Json | null
          rule_id?: string
          started_at?: string | null
          status?: string
          trigger_data?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "automation_executions_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "automation_rules"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_logs: {
        Row: {
          created_at: string
          execution_id: string | null
          id: string
          log_level: string
          message: string
          metadata: Json | null
          rule_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          execution_id?: string | null
          id?: string
          log_level: string
          message: string
          metadata?: Json | null
          rule_id?: string | null
        }
        Update: {
          created_at?: string
          execution_id?: string | null
          id?: string
          log_level?: string
          message?: string
          metadata?: Json | null
          rule_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "automation_logs_execution_id_fkey"
            columns: ["execution_id"]
            isOneToOne: false
            referencedRelation: "automation_executions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_logs_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "automation_rules"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_notifications: {
        Row: {
          created_at: string
          execution_id: string | null
          id: string
          message: string
          notification_type: string
          read_at: string | null
          sent_at: string | null
          status: string | null
          title: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          execution_id?: string | null
          id?: string
          message: string
          notification_type: string
          read_at?: string | null
          sent_at?: string | null
          status?: string | null
          title: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          execution_id?: string | null
          id?: string
          message?: string
          notification_type?: string
          read_at?: string | null
          sent_at?: string | null
          status?: string | null
          title?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "automation_notifications_execution_id_fkey"
            columns: ["execution_id"]
            isOneToOne: false
            referencedRelation: "automation_executions"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_rules: {
        Row: {
          action_config: NonNullable<Json>
          action_type: string
          created_at: string
          created_by: string | null
          description: string | null
          enabled: boolean | null
          id: string
          module: string
          priority: number | null
          rule_name: string
          trigger_config: NonNullable<Json>
          trigger_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action_config?: NonNullable<Json>
          action_type: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          enabled?: boolean | null
          id?: string
          module: string
          priority?: number | null
          rule_name: string
          trigger_config?: NonNullable<Json>
          trigger_type: string
          updated_at?: string
        }
        Update: {
          action_config?: NonNullable<Json>
          action_type?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          enabled?: boolean | null
          id?: string
          module?: string
          priority?: number | null
          rule_name?: string
          trigger_config?: NonNullable<Json>
          trigger_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      automation_schedules: {
        Row: {
          created_at: string
          cron_expression: string
          enabled: boolean | null
          id: string
          last_run_at: string | null
          next_run_at: string | null
          rule_id: string
          timezone: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cron_expression: string
          enabled?: boolean | null
          id?: string
          last_run_at?: string | null
          next_run_at?: string | null
          rule_id: string
          timezone?: string | null
        }
        Update: {
          created_at?: string
          cron_expression?: string
          enabled?: boolean | null
          id?: string
          last_run_at?: string | null
          next_run_at?: string | null
          rule_id?: string
          timezone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "automation_schedules_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "automation_rules"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_triggers: {
        Row: {
          condition_query: Json | null
          created_at: string
          event_source: string
          event_type: string
          id: string
          rule_id: string
        }
        ComputedFields: never
        Insert: {
          condition_query?: Json | null
          created_at?: string
          event_source: string
          event_type: string
          id?: string
          rule_id: string
        }
        Update: {
          condition_query?: Json | null
          created_at?: string
          event_source?: string
          event_type?: string
          id?: string
          rule_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "automation_triggers_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "automation_rules"
            referencedColumns: ["id"]
          },
        ]
      }
      benefits: {
        Row: {
          benefit_type: string
          coverage_end_date: string | null
          coverage_start_date: string | null
          created_at: string
          employee_contribution: number | null
          employee_id: string
          employer_contribution: number | null
          id: string
          plan_name: string | null
          provider: string | null
          status: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          benefit_type: string
          coverage_end_date?: string | null
          coverage_start_date?: string | null
          created_at?: string
          employee_contribution?: number | null
          employee_id: string
          employer_contribution?: number | null
          id?: string
          plan_name?: string | null
          provider?: string | null
          status?: string | null
          updated_at?: string
        }
        Update: {
          benefit_type?: string
          coverage_end_date?: string | null
          coverage_start_date?: string | null
          created_at?: string
          employee_contribution?: number | null
          employee_id?: string
          employer_contribution?: number | null
          id?: string
          plan_name?: string | null
          provider?: string | null
          status?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "benefits_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      business_activity_feed: {
        Row: {
          activity_type: string
          actor_id: string | null
          created_at: string | null
          description: string | null
          entity_id: string | null
          entity_type: string | null
          id: string
          metadata: Json | null
          title: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          activity_type: string
          actor_id?: string | null
          created_at?: string | null
          description?: string | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          metadata?: Json | null
          title: string
          user_id?: string | null
        }
        Update: {
          activity_type?: string
          actor_id?: string | null
          created_at?: string | null
          description?: string | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          metadata?: Json | null
          title?: string
          user_id?: string | null
        }
        Relationships: []
      }
      business_dashboard_preferences: {
        Row: {
          created_at: string | null
          id: string
          theme_config: Json | null
          updated_at: string | null
          user_id: string
          widget_config: Json | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          theme_config?: Json | null
          updated_at?: string | null
          user_id: string
          widget_config?: Json | null
        }
        Update: {
          created_at?: string | null
          id?: string
          theme_config?: Json | null
          updated_at?: string | null
          user_id?: string
          widget_config?: Json | null
        }
        Relationships: []
      }
      business_documents: {
        Row: {
          created_at: string | null
          document_name: string
          document_type: string | null
          file_path: string | null
          file_size: number | null
          id: string
          project_id: string | null
          requires_signature: boolean | null
          signed_at: string | null
          status: string | null
          updated_at: string | null
          uploaded_by: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          document_name: string
          document_type?: string | null
          file_path?: string | null
          file_size?: number | null
          id?: string
          project_id?: string | null
          requires_signature?: boolean | null
          signed_at?: string | null
          status?: string | null
          updated_at?: string | null
          uploaded_by?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          document_name?: string
          document_type?: string | null
          file_path?: string | null
          file_size?: number | null
          id?: string
          project_id?: string | null
          requires_signature?: boolean | null
          signed_at?: string | null
          status?: string | null
          updated_at?: string | null
          uploaded_by?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "business_documents_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "business_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      business_notifications: {
        Row: {
          action_url: string | null
          created_at: string | null
          entity_id: string | null
          entity_type: string | null
          id: string
          is_read: boolean | null
          message: string | null
          notification_type: string
          severity: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_url?: string | null
          created_at?: string | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          is_read?: boolean | null
          message?: string | null
          notification_type: string
          severity?: string | null
          title: string
          user_id: string
        }
        Update: {
          action_url?: string | null
          created_at?: string | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          is_read?: boolean | null
          message?: string | null
          notification_type?: string
          severity?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      business_projects: {
        Row: {
          actual_cost: number | null
          assigned_team_members: string[] | null
          budget: number | null
          completion_percentage: number | null
          created_at: string | null
          created_by: string | null
          description: string | null
          due_date: string | null
          health_status: string | null
          id: string
          priority: string | null
          project_name: string
          start_date: string | null
          status: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          actual_cost?: number | null
          assigned_team_members?: string[] | null
          budget?: number | null
          completion_percentage?: number | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          health_status?: string | null
          id?: string
          priority?: string | null
          project_name: string
          start_date?: string | null
          status?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          actual_cost?: number | null
          assigned_team_members?: string[] | null
          budget?: number | null
          completion_percentage?: number | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          health_status?: string | null
          id?: string
          priority?: string | null
          project_name?: string
          start_date?: string | null
          status?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      business_tasks: {
        Row: {
          actual_hours: number | null
          assigned_to: string | null
          completed_at: string | null
          created_at: string | null
          created_by: string | null
          description: string | null
          due_date: string | null
          estimated_hours: number | null
          id: string
          priority: string | null
          project_id: string | null
          sla_target_hours: number | null
          status: string | null
          tags: string[] | null
          task_name: string
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          actual_hours?: number | null
          assigned_to?: string | null
          completed_at?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          estimated_hours?: number | null
          id?: string
          priority?: string | null
          project_id?: string | null
          sla_target_hours?: number | null
          status?: string | null
          tags?: string[] | null
          task_name: string
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          actual_hours?: number | null
          assigned_to?: string | null
          completed_at?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          estimated_hours?: number | null
          id?: string
          priority?: string | null
          project_id?: string | null
          sla_target_hours?: number | null
          status?: string | null
          tags?: string[] | null
          task_name?: string
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "business_tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "business_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      business_time_tracking: {
        Row: {
          created_at: string | null
          description: string | null
          duration_minutes: number | null
          end_time: string | null
          id: string
          project_id: string | null
          start_time: string
          task_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          duration_minutes?: number | null
          end_time?: string | null
          id?: string
          project_id?: string | null
          start_time: string
          task_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          duration_minutes?: number | null
          end_time?: string | null
          id?: string
          project_id?: string | null
          start_time?: string
          task_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_time_tracking_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "business_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_time_tracking_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "business_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      business_workflows: {
        Row: {
          action_config: Json | null
          created_at: string | null
          description: string | null
          execution_count: number | null
          failure_count: number | null
          id: string
          last_run_at: string | null
          status: string | null
          success_count: number | null
          time_saved_minutes: number | null
          trigger_config: Json | null
          trigger_type: string | null
          updated_at: string | null
          user_id: string | null
          workflow_name: string
        }
        ComputedFields: never
        Insert: {
          action_config?: Json | null
          created_at?: string | null
          description?: string | null
          execution_count?: number | null
          failure_count?: number | null
          id?: string
          last_run_at?: string | null
          status?: string | null
          success_count?: number | null
          time_saved_minutes?: number | null
          trigger_config?: Json | null
          trigger_type?: string | null
          updated_at?: string | null
          user_id?: string | null
          workflow_name: string
        }
        Update: {
          action_config?: Json | null
          created_at?: string | null
          description?: string | null
          execution_count?: number | null
          failure_count?: number | null
          id?: string
          last_run_at?: string | null
          status?: string | null
          success_count?: number | null
          time_saved_minutes?: number | null
          trigger_config?: Json | null
          trigger_type?: string | null
          updated_at?: string | null
          user_id?: string | null
          workflow_name?: string
        }
        Relationships: []
      }
      calendar_connections: {
        Row: {
          access_token: string
          connected_at: string | null
          created_at: string | null
          email: string | null
          id: string
          is_active: boolean | null
          last_synced_at: string | null
          provider: string
          refresh_token: string | null
          token_expires_at: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_token: string
          connected_at?: string | null
          created_at?: string | null
          email?: string | null
          id?: string
          is_active?: boolean | null
          last_synced_at?: string | null
          provider: string
          refresh_token?: string | null
          token_expires_at?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          access_token?: string
          connected_at?: string | null
          created_at?: string | null
          email?: string | null
          id?: string
          is_active?: boolean | null
          last_synced_at?: string | null
          provider?: string
          refresh_token?: string | null
          token_expires_at?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      candidates: {
        Row: {
          address_line1: string
          address_line2: string | null
          city: string
          cover_letter: string | null
          created_at: string
          current_employer: string | null
          current_job_title: string | null
          cv_file_path: string | null
          date_of_birth: string
          desired_salary_max: number | null
          desired_salary_min: number | null
          email: string
          employment_history: Json | null
          first_name: string
          id: string
          last_name: string
          linkedin_url: string | null
          nationality: string
          ni_number: string | null
          notice_period: string | null
          passport_number: string | null
          phone: string
          postcode: string
          qualifications: Json | null
          reference_contacts: Json | null
          right_to_work_uk: boolean | null
          skills: string[] | null
          status: string | null
          updated_at: string
          user_id: string | null
          visa_status: string | null
          years_experience: number | null
        }
        ComputedFields: never
        Insert: {
          address_line1: string
          address_line2?: string | null
          city: string
          cover_letter?: string | null
          created_at?: string
          current_employer?: string | null
          current_job_title?: string | null
          cv_file_path?: string | null
          date_of_birth: string
          desired_salary_max?: number | null
          desired_salary_min?: number | null
          email: string
          employment_history?: Json | null
          first_name: string
          id?: string
          last_name: string
          linkedin_url?: string | null
          nationality: string
          ni_number?: string | null
          notice_period?: string | null
          passport_number?: string | null
          phone: string
          postcode: string
          qualifications?: Json | null
          reference_contacts?: Json | null
          right_to_work_uk?: boolean | null
          skills?: string[] | null
          status?: string | null
          updated_at?: string
          user_id?: string | null
          visa_status?: string | null
          years_experience?: number | null
        }
        Update: {
          address_line1?: string
          address_line2?: string | null
          city?: string
          cover_letter?: string | null
          created_at?: string
          current_employer?: string | null
          current_job_title?: string | null
          cv_file_path?: string | null
          date_of_birth?: string
          desired_salary_max?: number | null
          desired_salary_min?: number | null
          email?: string
          employment_history?: Json | null
          first_name?: string
          id?: string
          last_name?: string
          linkedin_url?: string | null
          nationality?: string
          ni_number?: string | null
          notice_period?: string | null
          passport_number?: string | null
          phone?: string
          postcode?: string
          qualifications?: Json | null
          reference_contacts?: Json | null
          right_to_work_uk?: boolean | null
          skills?: string[] | null
          status?: string | null
          updated_at?: string
          user_id?: string | null
          visa_status?: string | null
          years_experience?: number | null
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          category: string | null
          content: string
          conversation_id: string
          created_at: string
          id: string
          type: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          type: string
        }
        Update: {
          category?: string | null
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      cio_outcomes: {
        Row: {
          bought_gbp: number
          category: string
          created_at: string
          created_by: string | null
          deal_id: string
          id: string
          note: string | null
          ruling: string
          sold_gbp: number
          title: string
        }
        ComputedFields: never
        Insert: {
          bought_gbp: number
          category?: string
          created_at?: string
          created_by?: string | null
          deal_id: string
          id?: string
          note?: string | null
          ruling: string
          sold_gbp: number
          title: string
        }
        Update: {
          bought_gbp?: number
          category?: string
          created_at?: string
          created_by?: string | null
          deal_id?: string
          id?: string
          note?: string | null
          ruling?: string
          sold_gbp?: number
          title?: string
        }
        Relationships: []
      }
      cio_reviews: {
        Row: {
          category: string
          confidence: string
          created_at: string
          created_by: string | null
          deal_id: string
          id: string
          review: NonNullable<Json>
          ruling: string
          title: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          confidence: string
          created_at?: string
          created_by?: string | null
          deal_id: string
          id?: string
          review: NonNullable<Json>
          ruling: string
          title: string
        }
        Update: {
          category?: string
          confidence?: string
          created_at?: string
          created_by?: string | null
          deal_id?: string
          id?: string
          review?: NonNullable<Json>
          ruling?: string
          title?: string
        }
        Relationships: []
      }
      client_compliance_documents: {
        Row: {
          client_id: string | null
          created_at: string | null
          document_name: string
          document_type: string
          expiry_date: string | null
          file_path: string | null
          id: string
          notes: string | null
          signed_date: string | null
          status: string | null
          updated_at: string | null
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          created_at?: string | null
          document_name: string
          document_type: string
          expiry_date?: string | null
          file_path?: string | null
          id?: string
          notes?: string | null
          signed_date?: string | null
          status?: string | null
          updated_at?: string | null
          uploaded_by?: string | null
        }
        Update: {
          client_id?: string | null
          created_at?: string | null
          document_name?: string
          document_type?: string
          expiry_date?: string | null
          file_path?: string | null
          id?: string
          notes?: string | null
          signed_date?: string | null
          status?: string | null
          updated_at?: string | null
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_compliance_documents_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      client_documents: {
        Row: {
          client_id: string
          created_at: string
          document_name: string
          document_type: string
          expiry_date: string | null
          file_path: string | null
          id: string
          notes: string | null
          upload_date: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          document_name: string
          document_type: string
          expiry_date?: string | null
          file_path?: string | null
          id?: string
          notes?: string | null
          upload_date?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          document_name?: string
          document_type?: string
          expiry_date?: string | null
          file_path?: string | null
          id?: string
          notes?: string | null
          upload_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_documents_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      client_goals: {
        Row: {
          client_id: string
          created_at: string
          current_amount: number | null
          goal_name: string
          goal_type: string
          id: string
          monthly_contribution: number | null
          notes: string | null
          priority: string | null
          status: string | null
          target_amount: number | null
          target_date: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          current_amount?: number | null
          goal_name: string
          goal_type: string
          id?: string
          monthly_contribution?: number | null
          notes?: string | null
          priority?: string | null
          status?: string | null
          target_amount?: number | null
          target_date?: string | null
          updated_at?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          current_amount?: number | null
          goal_name?: string
          goal_type?: string
          id?: string
          monthly_contribution?: number | null
          notes?: string | null
          priority?: string | null
          status?: string | null
          target_amount?: number | null
          target_date?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_goals_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      client_meetings: {
        Row: {
          action_items: string[] | null
          agenda: string[] | null
          client_id: string | null
          created_at: string
          duration_minutes: number | null
          id: string
          location: string | null
          meeting_date: string
          meeting_type: string
          next_meeting_date: string | null
          notes: string | null
          status: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action_items?: string[] | null
          agenda?: string[] | null
          client_id?: string | null
          created_at?: string
          duration_minutes?: number | null
          id?: string
          location?: string | null
          meeting_date: string
          meeting_type: string
          next_meeting_date?: string | null
          notes?: string | null
          status?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          action_items?: string[] | null
          agenda?: string[] | null
          client_id?: string | null
          created_at?: string
          duration_minutes?: number | null
          id?: string
          location?: string | null
          meeting_date?: string
          meeting_type?: string
          next_meeting_date?: string | null
          notes?: string | null
          status?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_meetings_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      client_pipeline: {
        Row: {
          client_id: string | null
          created_at: string | null
          id: string
          notes: string | null
          stage: string
          stage_date: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          created_at?: string | null
          id?: string
          notes?: string | null
          stage: string
          stage_date?: string | null
          updated_at?: string | null
        }
        Update: {
          client_id?: string | null
          created_at?: string | null
          id?: string
          notes?: string | null
          stage?: string
          stage_date?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_pipeline_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      client_risk_assessments: {
        Row: {
          assessment_date: string | null
          client_id: string | null
          created_at: string | null
          factors: Json | null
          id: string
          notes: string | null
          risk_level: string
          risk_score: number
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          assessment_date?: string | null
          client_id?: string | null
          created_at?: string | null
          factors?: Json | null
          id?: string
          notes?: string | null
          risk_level: string
          risk_score: number
          updated_at?: string | null
        }
        Update: {
          assessment_date?: string | null
          client_id?: string | null
          created_at?: string | null
          factors?: Json | null
          id?: string
          notes?: string | null
          risk_level?: string
          risk_score?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_risk_assessments_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          address: string | null
          annual_income: number | null
          aum: number | null
          client_id: string
          created_at: string
          date_of_birth: string | null
          email: string
          id: string
          investment_experience: string | null
          investment_objectives: string[] | null
          last_contact_date: string | null
          liquidity_needs: string | null
          name: string
          net_worth: number | null
          notes: string | null
          occupation: string | null
          phone: string | null
          risk_profile: string | null
          status: string | null
          time_horizon: number | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          annual_income?: number | null
          aum?: number | null
          client_id: string
          created_at?: string
          date_of_birth?: string | null
          email: string
          id?: string
          investment_experience?: string | null
          investment_objectives?: string[] | null
          last_contact_date?: string | null
          liquidity_needs?: string | null
          name: string
          net_worth?: number | null
          notes?: string | null
          occupation?: string | null
          phone?: string | null
          risk_profile?: string | null
          status?: string | null
          time_horizon?: number | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          address?: string | null
          annual_income?: number | null
          aum?: number | null
          client_id?: string
          created_at?: string
          date_of_birth?: string | null
          email?: string
          id?: string
          investment_experience?: string | null
          investment_objectives?: string[] | null
          last_contact_date?: string | null
          liquidity_needs?: string | null
          name?: string
          net_worth?: number | null
          notes?: string | null
          occupation?: string | null
          phone?: string | null
          risk_profile?: string | null
          status?: string | null
          time_horizon?: number | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      companies_house_scrapes: {
        Row: {
          completed_at: string | null
          created_at: string
          error_message: string | null
          id: string
          search_query: string
          search_type: string
          status: string
          total_pages_scraped: number | null
          total_records_found: number | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          search_query: string
          search_type: string
          status?: string
          total_pages_scraped?: number | null
          total_records_found?: number | null
          user_id?: string | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          search_query?: string
          search_type?: string
          status?: string
          total_pages_scraped?: number | null
          total_records_found?: number | null
          user_id?: string | null
        }
        Relationships: []
      }
      company_finder_results: {
        Row: {
          company_name: string
          confidence: string | null
          country: string | null
          created_at: string
          description: string | null
          id: string
          key_signals: string | null
          relevance_tag: string | null
          role: string | null
          saved_to_crm: boolean
          search_id: string
          sector: string | null
          source_url: string | null
          tier: string | null
          user_id: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          company_name: string
          confidence?: string | null
          country?: string | null
          created_at?: string
          description?: string | null
          id?: string
          key_signals?: string | null
          relevance_tag?: string | null
          role?: string | null
          saved_to_crm?: boolean
          search_id: string
          sector?: string | null
          source_url?: string | null
          tier?: string | null
          user_id: string
          website?: string | null
        }
        Update: {
          company_name?: string
          confidence?: string | null
          country?: string | null
          created_at?: string
          description?: string | null
          id?: string
          key_signals?: string | null
          relevance_tag?: string | null
          role?: string | null
          saved_to_crm?: boolean
          search_id?: string
          sector?: string | null
          source_url?: string | null
          tier?: string | null
          user_id?: string
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_finder_results_search_id_fkey"
            columns: ["search_id"]
            isOneToOne: false
            referencedRelation: "company_finder_searches"
            referencedColumns: ["id"]
          },
        ]
      }
      company_finder_searches: {
        Row: {
          brief: string | null
          completed_at: string | null
          created_at: string
          id: string
          location: string | null
          results_count: number
          sector: string
          status: string
          sub_criteria: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          brief?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          location?: string | null
          results_count?: number
          sector: string
          status?: string
          sub_criteria?: string | null
          user_id: string
        }
        Update: {
          brief?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          location?: string | null
          results_count?: number
          sector?: string
          status?: string
          sub_criteria?: string | null
          user_id?: string
        }
        Relationships: []
      }
      company_intelligence: {
        Row: {
          company_name: string
          competitors: string[] | null
          country: string | null
          created_at: string
          description: string | null
          employee_count: number | null
          exits: Json | null
          founded_year: number | null
          funding_rounds: Json | null
          fundraising_history: Json | null
          id: string
          industry: string | null
          location: string | null
          logo_url: string | null
          ma_transactions: Json | null
          ownership_type: string | null
          revenue_currency: string | null
          revenue_estimate: number | null
          sector: string | null
          status: string | null
          ticker: string | null
          updated_at: string
          valuations: Json | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          company_name: string
          competitors?: string[] | null
          country?: string | null
          created_at?: string
          description?: string | null
          employee_count?: number | null
          exits?: Json | null
          founded_year?: number | null
          funding_rounds?: Json | null
          fundraising_history?: Json | null
          id?: string
          industry?: string | null
          location?: string | null
          logo_url?: string | null
          ma_transactions?: Json | null
          ownership_type?: string | null
          revenue_currency?: string | null
          revenue_estimate?: number | null
          sector?: string | null
          status?: string | null
          ticker?: string | null
          updated_at?: string
          valuations?: Json | null
          website?: string | null
        }
        Update: {
          company_name?: string
          competitors?: string[] | null
          country?: string | null
          created_at?: string
          description?: string | null
          employee_count?: number | null
          exits?: Json | null
          founded_year?: number | null
          funding_rounds?: Json | null
          fundraising_history?: Json | null
          id?: string
          industry?: string | null
          location?: string | null
          logo_url?: string | null
          ma_transactions?: Json | null
          ownership_type?: string | null
          revenue_currency?: string | null
          revenue_estimate?: number | null
          sector?: string | null
          status?: string | null
          ticker?: string | null
          updated_at?: string
          valuations?: Json | null
          website?: string | null
        }
        Relationships: []
      }
      compliance_audit_trail: {
        Row: {
          action: string
          changes: Json | null
          created_at: string | null
          entity_id: string
          entity_type: string
          id: string
          ip_address: string | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          changes?: Json | null
          created_at?: string | null
          entity_id: string
          entity_type: string
          id?: string
          ip_address?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          changes?: Json | null
          created_at?: string | null
          entity_id?: string
          entity_type?: string
          id?: string
          ip_address?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      compliance_case_comments: {
        Row: {
          case_id: string | null
          comment: string
          created_at: string | null
          id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          case_id?: string | null
          comment: string
          created_at?: string | null
          id?: string
          user_id?: string | null
        }
        Update: {
          case_id?: string | null
          comment?: string
          created_at?: string | null
          id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "compliance_case_comments_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "compliance_cases"
            referencedColumns: ["id"]
          },
        ]
      }
      compliance_cases: {
        Row: {
          ai_suggestions: Json | null
          assigned_to: string | null
          case_number: string
          check_id: string | null
          client_id: string | null
          created_at: string | null
          created_by: string | null
          description: string | null
          id: string
          priority: string
          resolution_notes: string | null
          resolved_at: string | null
          rule_id: string | null
          status: string
          title: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          ai_suggestions?: Json | null
          assigned_to?: string | null
          case_number: string
          check_id?: string | null
          client_id?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          priority?: string
          resolution_notes?: string | null
          resolved_at?: string | null
          rule_id?: string | null
          status?: string
          title: string
          updated_at?: string | null
        }
        Update: {
          ai_suggestions?: Json | null
          assigned_to?: string | null
          case_number?: string
          check_id?: string | null
          client_id?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          priority?: string
          resolution_notes?: string | null
          resolved_at?: string | null
          rule_id?: string | null
          status?: string
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "compliance_cases_check_id_fkey"
            columns: ["check_id"]
            isOneToOne: false
            referencedRelation: "compliance_checks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compliance_cases_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compliance_cases_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "compliance_rules"
            referencedColumns: ["id"]
          },
        ]
      }
      compliance_checks: {
        Row: {
          check_date: string | null
          checked_by: string | null
          client_id: string | null
          created_at: string | null
          findings: Json | null
          id: string
          metadata: Json | null
          risk_score: number | null
          rule_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          check_date?: string | null
          checked_by?: string | null
          client_id?: string | null
          created_at?: string | null
          findings?: Json | null
          id?: string
          metadata?: Json | null
          risk_score?: number | null
          rule_id?: string | null
          status: string
        }
        Update: {
          check_date?: string | null
          checked_by?: string | null
          client_id?: string | null
          created_at?: string | null
          findings?: Json | null
          id?: string
          metadata?: Json | null
          risk_score?: number | null
          rule_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "compliance_checks_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compliance_checks_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "compliance_rules"
            referencedColumns: ["id"]
          },
        ]
      }
      compliance_documents: {
        Row: {
          created_at: string
          document_name: string
          document_type: string
          employee_id: string | null
          expiry_date: string | null
          file_path: string | null
          id: string
          notes: string | null
          status: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          document_name: string
          document_type: string
          employee_id?: string | null
          expiry_date?: string | null
          file_path?: string | null
          id?: string
          notes?: string | null
          status?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          document_name?: string
          document_type?: string
          employee_id?: string | null
          expiry_date?: string | null
          file_path?: string | null
          id?: string
          notes?: string | null
          status?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "compliance_documents_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      compliance_rules: {
        Row: {
          auto_check: boolean | null
          check_frequency: string | null
          created_at: string | null
          created_by: string | null
          description: string | null
          enabled: boolean | null
          id: string
          rule_config: Json | null
          rule_name: string
          rule_type: string
          severity: string
          threshold_config: Json | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          auto_check?: boolean | null
          check_frequency?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          enabled?: boolean | null
          id?: string
          rule_config?: Json | null
          rule_name: string
          rule_type: string
          severity?: string
          threshold_config?: Json | null
          updated_at?: string | null
        }
        Update: {
          auto_check?: boolean | null
          check_frequency?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          enabled?: boolean | null
          id?: string
          rule_config?: Json | null
          rule_name?: string
          rule_type?: string
          severity?: string
          threshold_config?: Json | null
          updated_at?: string | null
        }
        Relationships: []
      }
      contact_submissions: {
        Row: {
          company: string | null
          created_at: string | null
          email: string
          id: string
          message: string
          name: string
          phone: string | null
          source_page: string | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          company?: string | null
          created_at?: string | null
          email: string
          id?: string
          message: string
          name: string
          phone?: string | null
          source_page?: string | null
          status?: string | null
        }
        Update: {
          company?: string | null
          created_at?: string | null
          email?: string
          id?: string
          message?: string
          name?: string
          phone?: string | null
          source_page?: string | null
          status?: string | null
        }
        Relationships: []
      }
      conversations: {
        Row: {
          created_at: string
          id: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      crm_boards: {
        Row: {
          column_configs: Json | null
          columns: NonNullable<Json>
          created_at: string
          display_order: number | null
          id: string
          is_collapsed: boolean | null
          name: string
          rows: NonNullable<Json>
          updated_at: string
          user_id: string
          view_mode: string | null
        }
        ComputedFields: never
        Insert: {
          column_configs?: Json | null
          columns?: NonNullable<Json>
          created_at?: string
          display_order?: number | null
          id?: string
          is_collapsed?: boolean | null
          name: string
          rows?: NonNullable<Json>
          updated_at?: string
          user_id: string
          view_mode?: string | null
        }
        Update: {
          column_configs?: Json | null
          columns?: NonNullable<Json>
          created_at?: string
          display_order?: number | null
          id?: string
          is_collapsed?: boolean | null
          name?: string
          rows?: NonNullable<Json>
          updated_at?: string
          user_id?: string
          view_mode?: string | null
        }
        Relationships: []
      }
      crm_contact_data: {
        Row: {
          column_id: string
          contact_id: string
          created_at: string
          id: string
          updated_at: string
          value: string | null
        }
        ComputedFields: never
        Insert: {
          column_id: string
          contact_id: string
          created_at?: string
          id?: string
          updated_at?: string
          value?: string | null
        }
        Update: {
          column_id?: string
          contact_id?: string
          created_at?: string
          id?: string
          updated_at?: string
          value?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_contact_data_column_id_fkey"
            columns: ["column_id"]
            isOneToOne: false
            referencedRelation: "crm_custom_columns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_contact_data_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "crm_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_contacts: {
        Row: {
          ai_recommendations: Json | null
          company: string | null
          conversion_probability: number | null
          created_at: string
          email: string | null
          engagement_score: number | null
          id: string
          last_ai_analysis: string | null
          lead_score: number | null
          lead_score_factors: Json | null
          name: string
          next_best_action: string | null
          notes: string | null
          phone: string | null
          position: string | null
          priority: string | null
          status: string | null
          tags: string[] | null
          updated_at: string
          upsell_opportunities: Json | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          ai_recommendations?: Json | null
          company?: string | null
          conversion_probability?: number | null
          created_at?: string
          email?: string | null
          engagement_score?: number | null
          id?: string
          last_ai_analysis?: string | null
          lead_score?: number | null
          lead_score_factors?: Json | null
          name: string
          next_best_action?: string | null
          notes?: string | null
          phone?: string | null
          position?: string | null
          priority?: string | null
          status?: string | null
          tags?: string[] | null
          updated_at?: string
          upsell_opportunities?: Json | null
          user_id?: string | null
        }
        Update: {
          ai_recommendations?: Json | null
          company?: string | null
          conversion_probability?: number | null
          created_at?: string
          email?: string | null
          engagement_score?: number | null
          id?: string
          last_ai_analysis?: string | null
          lead_score?: number | null
          lead_score_factors?: Json | null
          name?: string
          next_best_action?: string | null
          notes?: string | null
          phone?: string | null
          position?: string | null
          priority?: string | null
          status?: string | null
          tags?: string[] | null
          updated_at?: string
          upsell_opportunities?: Json | null
          user_id?: string | null
        }
        Relationships: []
      }
      crm_custom_columns: {
        Row: {
          column_name: string
          column_options: Json | null
          column_order: number | null
          column_type: string
          created_at: string
          id: string
          is_required: boolean | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          column_name: string
          column_options?: Json | null
          column_order?: number | null
          column_type: string
          created_at?: string
          id?: string
          is_required?: boolean | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          column_name?: string
          column_options?: Json | null
          column_order?: number | null
          column_type?: string
          created_at?: string
          id?: string
          is_required?: boolean | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      crm_follow_ups: {
        Row: {
          contact_id: string
          created_at: string
          follow_up_date: string
          id: string
          interaction_id: string | null
          notes: string | null
          reminder_sent: boolean | null
          reminder_sent_at: string | null
          status: string | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          contact_id: string
          created_at?: string
          follow_up_date: string
          id?: string
          interaction_id?: string | null
          notes?: string | null
          reminder_sent?: boolean | null
          reminder_sent_at?: string | null
          status?: string | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          contact_id?: string
          created_at?: string
          follow_up_date?: string
          id?: string
          interaction_id?: string | null
          notes?: string | null
          reminder_sent?: boolean | null
          reminder_sent_at?: string | null
          status?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_follow_ups_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "crm_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_follow_ups_interaction_id_fkey"
            columns: ["interaction_id"]
            isOneToOne: false
            referencedRelation: "crm_interactions"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_interactions: {
        Row: {
          contact_id: string
          created_at: string
          description: string | null
          id: string
          interaction_date: string
          interaction_type: string
          outcome: string | null
          subject: string | null
        }
        ComputedFields: never
        Insert: {
          contact_id: string
          created_at?: string
          description?: string | null
          id?: string
          interaction_date?: string
          interaction_type: string
          outcome?: string | null
          subject?: string | null
        }
        Update: {
          contact_id?: string
          created_at?: string
          description?: string | null
          id?: string
          interaction_date?: string
          interaction_type?: string
          outcome?: string | null
          subject?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_interactions_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "crm_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_notifications: {
        Row: {
          action_url: string | null
          contact_id: string | null
          created_at: string
          follow_up_id: string | null
          id: string
          is_read: boolean | null
          message: string
          notification_type: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_url?: string | null
          contact_id?: string | null
          created_at?: string
          follow_up_id?: string | null
          id?: string
          is_read?: boolean | null
          message: string
          notification_type?: string | null
          title: string
          user_id: string
        }
        Update: {
          action_url?: string | null
          contact_id?: string | null
          created_at?: string
          follow_up_id?: string | null
          id?: string
          is_read?: boolean | null
          message?: string
          notification_type?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_notifications_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "crm_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_notifications_follow_up_id_fkey"
            columns: ["follow_up_id"]
            isOneToOne: false
            referencedRelation: "crm_follow_ups"
            referencedColumns: ["id"]
          },
        ]
      }
      crypto_alert_deliveries: {
        Row: {
          alert_id: string
          at: string
          error: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alert_id: string
          at?: string
          error?: string | null
          status: string
          user_id: string
        }
        Update: {
          alert_id?: string
          at?: string
          error?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crypto_alert_deliveries_alert_id_fkey"
            columns: ["alert_id"]
            isOneToOne: false
            referencedRelation: "crypto_alerts"
            referencedColumns: ["id"]
          },
        ]
      }
      crypto_alert_preferences: {
        Row: {
          kinds: string[]
          max_per_day: number
          min_move_pct: number
          min_severity: number
          push: boolean
          quiet_from: string | null
          quiet_to: string | null
          timezone: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          kinds?: string[]
          max_per_day?: number
          min_move_pct?: number
          min_severity?: number
          push?: boolean
          quiet_from?: string | null
          quiet_to?: string | null
          timezone?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          kinds?: string[]
          max_per_day?: number
          min_move_pct?: number
          min_severity?: number
          push?: boolean
          quiet_from?: string | null
          quiet_to?: string | null
          timezone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      crypto_alert_rules: {
        Row: {
          cooldown_minutes: number
          description: string
          enabled: boolean
          id: string
          kind: string
          name: string
          position: number
          severity: number
          threshold: number | null
          updated_at: string
          window_minutes: number
        }
        ComputedFields: never
        Insert: {
          cooldown_minutes: number
          description: string
          enabled?: boolean
          id: string
          kind: string
          name: string
          position?: number
          severity: number
          threshold?: number | null
          updated_at?: string
          window_minutes: number
        }
        Update: {
          cooldown_minutes?: number
          description?: string
          enabled?: boolean
          id?: string
          kind?: string
          name?: string
          position?: number
          severity?: number
          threshold?: number | null
          updated_at?: string
          window_minutes?: number
        }
        Relationships: []
      }
      crypto_alerts: {
        Row: {
          asset_id: string
          body: string
          checked_with: string | null
          created_at: string
          direction: string
          escalates: string | null
          facts: NonNullable<Json>
          families: NonNullable<Json>
          gbp: number | null
          hidden: boolean
          hidden_at: string | null
          hidden_by: string | null
          hidden_reason: string | null
          id: string
          kind: string
          level: string
          provider: string
          quality: string
          retrieved_at: string
          rule_id: string
          severity: number
          source_at: string
          title: string
          unknown: string
          usd: number
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          body: string
          checked_with?: string | null
          created_at?: string
          direction: string
          escalates?: string | null
          facts: NonNullable<Json>
          families: NonNullable<Json>
          gbp?: number | null
          hidden?: boolean
          hidden_at?: string | null
          hidden_by?: string | null
          hidden_reason?: string | null
          id?: string
          kind: string
          level?: string
          provider: string
          quality: string
          retrieved_at: string
          rule_id: string
          severity: number
          source_at: string
          title: string
          unknown: string
          usd: number
        }
        Update: {
          asset_id?: string
          body?: string
          checked_with?: string | null
          created_at?: string
          direction?: string
          escalates?: string | null
          facts?: NonNullable<Json>
          families?: NonNullable<Json>
          gbp?: number | null
          hidden?: boolean
          hidden_at?: string | null
          hidden_by?: string | null
          hidden_reason?: string | null
          id?: string
          kind?: string
          level?: string
          provider?: string
          quality?: string
          retrieved_at?: string
          rule_id?: string
          severity?: number
          source_at?: string
          title?: string
          unknown?: string
          usd?: number
        }
        Relationships: [
          {
            foreignKeyName: "crypto_alerts_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "crypto_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crypto_alerts_escalates_fkey"
            columns: ["escalates"]
            isOneToOne: false
            referencedRelation: "crypto_alerts"
            referencedColumns: ["id"]
          },
        ]
      }
      crypto_assets: {
        Row: {
          average_volume: number | null
          cmc_id: number | null
          coingecko_id: string
          enabled: boolean
          history_at: string | null
          id: string
          name: string
          position: number
          symbol: string
        }
        ComputedFields: never
        Insert: {
          average_volume?: number | null
          cmc_id?: number | null
          coingecko_id: string
          enabled?: boolean
          history_at?: string | null
          id: string
          name: string
          position?: number
          symbol: string
        }
        Update: {
          average_volume?: number | null
          cmc_id?: number | null
          coingecko_id?: string
          enabled?: boolean
          history_at?: string | null
          id?: string
          name?: string
          position?: number
          symbol?: string
        }
        Relationships: []
      }
      crypto_engine: {
        Row: {
          conflict_pct: number
          id: boolean
          jump_pct: number
          last_error: string | null
          last_ok_at: string | null
          last_run_at: string | null
          max_age_seconds: number
          push_enabled: boolean
          running_since: string | null
        }
        ComputedFields: never
        Insert: {
          conflict_pct?: number
          id?: boolean
          jump_pct?: number
          last_error?: string | null
          last_ok_at?: string | null
          last_run_at?: string | null
          max_age_seconds?: number
          push_enabled?: boolean
          running_since?: string | null
        }
        Update: {
          conflict_pct?: number
          id?: boolean
          jump_pct?: number
          last_error?: string | null
          last_ok_at?: string | null
          last_run_at?: string | null
          max_age_seconds?: number
          push_enabled?: boolean
          running_since?: string | null
        }
        Relationships: []
      }
      crypto_engine_key: {
        Row: {
          id: boolean
          key: string
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          key?: string
        }
        Update: {
          id?: boolean
          key?: string
        }
        Relationships: []
      }
      crypto_feed_problems: {
        Row: {
          asset_id: string | null
          at: string
          detail: string | null
          id: number
          problem: string
          provider: string | null
        }
        ComputedFields: never
        Insert: {
          asset_id?: string | null
          at?: string
          detail?: string | null
          id?: never
          problem: string
          provider?: string | null
        }
        Update: {
          asset_id?: string | null
          at?: string
          detail?: string | null
          id?: never
          problem?: string
          provider?: string | null
        }
        Relationships: []
      }
      crypto_latest: {
        Row: {
          asset_id: string
          change_1h: number | null
          change_24h: number | null
          change_6h: number | null
          checked_at: string
          gbp: number | null
          market_cap: number | null
          provider: string | null
          quality: string
          retrieved_at: string | null
          source_at: string | null
          usd: number | null
          volume_24h: number | null
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          change_1h?: number | null
          change_24h?: number | null
          change_6h?: number | null
          checked_at?: string
          gbp?: number | null
          market_cap?: number | null
          provider?: string | null
          quality: string
          retrieved_at?: string | null
          source_at?: string | null
          usd?: number | null
          volume_24h?: number | null
        }
        Update: {
          asset_id?: string
          change_1h?: number | null
          change_24h?: number | null
          change_6h?: number | null
          checked_at?: string
          gbp?: number | null
          market_cap?: number | null
          provider?: string | null
          quality?: string
          retrieved_at?: string | null
          source_at?: string | null
          usd?: number | null
          volume_24h?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "crypto_latest_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: true
            referencedRelation: "crypto_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      crypto_ranges: {
        Row: {
          asset_id: string
          fetched_at: string
          high: number
          low: number
          provider: string
          window_minutes: number
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          fetched_at: string
          high: number
          low: number
          provider: string
          window_minutes: number
        }
        Update: {
          asset_id?: string
          fetched_at?: string
          high?: number
          low?: number
          provider?: string
          window_minutes?: number
        }
        Relationships: [
          {
            foreignKeyName: "crypto_ranges_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "crypto_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      crypto_settings_log: {
        Row: {
          after: Json | null
          at: string
          before: Json | null
          by_user: string | null
          id: number
          item: string
        }
        ComputedFields: never
        Insert: {
          after?: Json | null
          at?: string
          before?: Json | null
          by_user?: string | null
          id?: never
          item: string
        }
        Update: {
          after?: Json | null
          at?: string
          before?: Json | null
          by_user?: string | null
          id?: never
          item?: string
        }
        Relationships: []
      }
      crypto_ticker: {
        Row: {
          coins: NonNullable<Json>
          fetched_at: string | null
          id: boolean
          trying_since: string | null
        }
        ComputedFields: never
        Insert: {
          coins?: NonNullable<Json>
          fetched_at?: string | null
          id?: boolean
          trying_since?: string | null
        }
        Update: {
          coins?: NonNullable<Json>
          fetched_at?: string | null
          id?: boolean
          trying_since?: string | null
        }
        Relationships: []
      }
      crypto_ticks: {
        Row: {
          asset_id: string
          gbp: number | null
          market_cap: number | null
          provider: string
          quality: string
          retrieved_at: string
          source_at: string
          usd: number
          volume_24h: number | null
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          gbp?: number | null
          market_cap?: number | null
          provider: string
          quality: string
          retrieved_at?: string
          source_at: string
          usd: number
          volume_24h?: number | null
        }
        Update: {
          asset_id?: string
          gbp?: number | null
          market_cap?: number | null
          provider?: string
          quality?: string
          retrieved_at?: string
          source_at?: string
          usd?: number
          volume_24h?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "crypto_ticks_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "crypto_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      crypto_watchlist: {
        Row: {
          asset_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          created_at?: string
          user_id?: string
        }
        Update: {
          asset_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crypto_watchlist_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "crypto_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      cyber_risk_assessments: {
        Row: {
          assessment_name: string
          assigned_to: string | null
          category: string
          created_at: string
          description: string | null
          due_date: string | null
          id: string
          impact_score: number | null
          likelihood_score: number | null
          mitigation_status: string | null
          risk_level: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assessment_name: string
          assigned_to?: string | null
          category: string
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          impact_score?: number | null
          likelihood_score?: number | null
          mitigation_status?: string | null
          risk_level?: string | null
          updated_at?: string
        }
        Update: {
          assessment_name?: string
          assigned_to?: string | null
          category?: string
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          impact_score?: number | null
          likelihood_score?: number | null
          mitigation_status?: string | null
          risk_level?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      deal_strategies: {
        Row: {
          analysis: NonNullable<Json>
          created_at: string
          deal_id: string
          rating: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          analysis: NonNullable<Json>
          created_at?: string
          deal_id: string
          rating: string
          updated_at?: string
        }
        Update: {
          analysis?: NonNullable<Json>
          created_at?: string
          deal_id?: string
          rating?: string
          updated_at?: string
        }
        Relationships: []
      }
      demo_requests: {
        Row: {
          company: string | null
          created_at: string
          email: string
          id: string
          message: string | null
          name: string
          phone: string | null
          platform_interest: string | null
          request_type: string | null
          status: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          company?: string | null
          created_at?: string
          email: string
          id?: string
          message?: string | null
          name: string
          phone?: string | null
          platform_interest?: string | null
          request_type?: string | null
          status?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          company?: string | null
          created_at?: string
          email?: string
          id?: string
          message?: string | null
          name?: string
          phone?: string | null
          platform_interest?: string | null
          request_type?: string | null
          status?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      discovery_engine_results: {
        Row: {
          analyst_sentiment: Json | null
          asset_name: string | null
          asset_type: string | null
          catalysts: Json | null
          conviction: string
          created_at: string
          discovery_bucket: string
          dividend_metrics: Json | null
          earnings_growth: Json | null
          id: string
          institutional_ownership: Json | null
          momentum_metrics: Json | null
          risks: Json | null
          score: number
          sector: string | null
          sector_performance: Json | null
          status: string
          symbol: string
          target_platform: string | null
          thesis: string | null
          updated_at: string
          valuation_metrics: Json | null
          volatility_metrics: Json | null
        }
        ComputedFields: never
        Insert: {
          analyst_sentiment?: Json | null
          asset_name?: string | null
          asset_type?: string | null
          catalysts?: Json | null
          conviction?: string
          created_at?: string
          discovery_bucket: string
          dividend_metrics?: Json | null
          earnings_growth?: Json | null
          id?: string
          institutional_ownership?: Json | null
          momentum_metrics?: Json | null
          risks?: Json | null
          score?: number
          sector?: string | null
          sector_performance?: Json | null
          status?: string
          symbol: string
          target_platform?: string | null
          thesis?: string | null
          updated_at?: string
          valuation_metrics?: Json | null
          volatility_metrics?: Json | null
        }
        Update: {
          analyst_sentiment?: Json | null
          asset_name?: string | null
          asset_type?: string | null
          catalysts?: Json | null
          conviction?: string
          created_at?: string
          discovery_bucket?: string
          dividend_metrics?: Json | null
          earnings_growth?: Json | null
          id?: string
          institutional_ownership?: Json | null
          momentum_metrics?: Json | null
          risks?: Json | null
          score?: number
          sector?: string | null
          sector_performance?: Json | null
          status?: string
          symbol?: string
          target_platform?: string | null
          thesis?: string | null
          updated_at?: string
          valuation_metrics?: Json | null
          volatility_metrics?: Json | null
        }
        Relationships: []
      }
      dm_finder_contacts: {
        Row: {
          company: string | null
          created_at: string
          email: string | null
          email_confidence: string | null
          email_source_url: string | null
          full_name: string | null
          id: string
          is_inferred: boolean
          linkedin_url: string | null
          notes: string | null
          opted_out: boolean
          phone: string | null
          phone_confidence: string | null
          phone_source_url: string | null
          relevance_tag: string | null
          role: string | null
          saved_to_crm: boolean
          search_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company?: string | null
          created_at?: string
          email?: string | null
          email_confidence?: string | null
          email_source_url?: string | null
          full_name?: string | null
          id?: string
          is_inferred?: boolean
          linkedin_url?: string | null
          notes?: string | null
          opted_out?: boolean
          phone?: string | null
          phone_confidence?: string | null
          phone_source_url?: string | null
          relevance_tag?: string | null
          role?: string | null
          saved_to_crm?: boolean
          search_id: string
          user_id: string
        }
        Update: {
          company?: string | null
          created_at?: string
          email?: string | null
          email_confidence?: string | null
          email_source_url?: string | null
          full_name?: string | null
          id?: string
          is_inferred?: boolean
          linkedin_url?: string | null
          notes?: string | null
          opted_out?: boolean
          phone?: string | null
          phone_confidence?: string | null
          phone_source_url?: string | null
          relevance_tag?: string | null
          role?: string | null
          saved_to_crm?: boolean
          search_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dm_finder_contacts_search_id_fkey"
            columns: ["search_id"]
            isOneToOne: false
            referencedRelation: "dm_finder_searches"
            referencedColumns: ["id"]
          },
        ]
      }
      dm_finder_searches: {
        Row: {
          company_name: string
          completed_at: string | null
          created_at: string
          error: string | null
          full_name: string | null
          id: string
          job_title: string
          location: string | null
          results_count: number
          sector: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_name: string
          completed_at?: string | null
          created_at?: string
          error?: string | null
          full_name?: string | null
          id?: string
          job_title: string
          location?: string | null
          results_count?: number
          sector?: string | null
          status?: string
          user_id: string
        }
        Update: {
          company_name?: string
          completed_at?: string | null
          created_at?: string
          error?: string | null
          full_name?: string | null
          id?: string
          job_title?: string
          location?: string | null
          results_count?: number
          sector?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      dm_finder_sources: {
        Row: {
          excerpt: string | null
          id: string
          scraped_at: string
          search_id: string
          source_type: string | null
          url: string
        }
        ComputedFields: never
        Insert: {
          excerpt?: string | null
          id?: string
          scraped_at?: string
          search_id: string
          source_type?: string | null
          url: string
        }
        Update: {
          excerpt?: string | null
          id?: string
          scraped_at?: string
          search_id?: string
          source_type?: string | null
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "dm_finder_sources_search_id_fkey"
            columns: ["search_id"]
            isOneToOne: false
            referencedRelation: "dm_finder_searches"
            referencedColumns: ["id"]
          },
        ]
      }
      employees: {
        Row: {
          account_number_encrypted: string | null
          address: string | null
          bank_name: string | null
          city: string | null
          created_at: string
          created_by: string | null
          date_of_birth: string | null
          department: string | null
          email: string
          employee_id: string
          employment_type: string | null
          first_name: string
          hire_date: string
          id: string
          last_name: string
          pay_frequency: string | null
          pay_rate: number
          phone: string | null
          position: string | null
          routing_number_encrypted: string | null
          ssn_encrypted: string | null
          state: string | null
          status: string | null
          termination_date: string | null
          updated_at: string
          user_id: string | null
          zip: string | null
        }
        ComputedFields: never
        Insert: {
          account_number_encrypted?: string | null
          address?: string | null
          bank_name?: string | null
          city?: string | null
          created_at?: string
          created_by?: string | null
          date_of_birth?: string | null
          department?: string | null
          email: string
          employee_id: string
          employment_type?: string | null
          first_name: string
          hire_date: string
          id?: string
          last_name: string
          pay_frequency?: string | null
          pay_rate: number
          phone?: string | null
          position?: string | null
          routing_number_encrypted?: string | null
          ssn_encrypted?: string | null
          state?: string | null
          status?: string | null
          termination_date?: string | null
          updated_at?: string
          user_id?: string | null
          zip?: string | null
        }
        Update: {
          account_number_encrypted?: string | null
          address?: string | null
          bank_name?: string | null
          city?: string | null
          created_at?: string
          created_by?: string | null
          date_of_birth?: string | null
          department?: string | null
          email?: string
          employee_id?: string
          employment_type?: string | null
          first_name?: string
          hire_date?: string
          id?: string
          last_name?: string
          pay_frequency?: string | null
          pay_rate?: number
          phone?: string | null
          position?: string | null
          routing_number_encrypted?: string | null
          ssn_encrypted?: string | null
          state?: string | null
          status?: string | null
          termination_date?: string | null
          updated_at?: string
          user_id?: string | null
          zip?: string | null
        }
        Relationships: []
      }
      enterprise_addons: {
        Row: {
          addon: string
          created_at: string
          expires_at: string | null
          granted_by: string | null
          id: string
          notes: string | null
          reviews_included: number | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          addon: string
          created_at?: string
          expires_at?: string | null
          granted_by?: string | null
          id?: string
          notes?: string | null
          reviews_included?: number | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          addon?: string
          created_at?: string
          expires_at?: string | null
          granted_by?: string | null
          id?: string
          notes?: string | null
          reviews_included?: number | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      etf_fund_analyses: {
        Row: {
          asset_class: string | null
          comparative_analysis: string | null
          cons: Json | null
          created_at: string
          fee_analysis: Json | null
          fund_flows: Json | null
          fund_name: string
          fund_type: string | null
          historical_performance: Json | null
          holdings_concentration: Json | null
          id: string
          manager_performance: Json | null
          overall_score: number | null
          pros: Json | null
          region: string | null
          sector_exposure: Json | null
          status: string
          suitable_investor_types: Json | null
          summary: string | null
          target_platform: string | null
          ticker: string
          trend_commentary: string | null
          updated_at: string
          volatility_metrics: Json | null
        }
        ComputedFields: never
        Insert: {
          asset_class?: string | null
          comparative_analysis?: string | null
          cons?: Json | null
          created_at?: string
          fee_analysis?: Json | null
          fund_flows?: Json | null
          fund_name: string
          fund_type?: string | null
          historical_performance?: Json | null
          holdings_concentration?: Json | null
          id?: string
          manager_performance?: Json | null
          overall_score?: number | null
          pros?: Json | null
          region?: string | null
          sector_exposure?: Json | null
          status?: string
          suitable_investor_types?: Json | null
          summary?: string | null
          target_platform?: string | null
          ticker: string
          trend_commentary?: string | null
          updated_at?: string
          volatility_metrics?: Json | null
        }
        Update: {
          asset_class?: string | null
          comparative_analysis?: string | null
          cons?: Json | null
          created_at?: string
          fee_analysis?: Json | null
          fund_flows?: Json | null
          fund_name?: string
          fund_type?: string | null
          historical_performance?: Json | null
          holdings_concentration?: Json | null
          id?: string
          manager_performance?: Json | null
          overall_score?: number | null
          pros?: Json | null
          region?: string | null
          sector_exposure?: Json | null
          status?: string
          suitable_investor_types?: Json | null
          summary?: string | null
          target_platform?: string | null
          ticker?: string
          trend_commentary?: string | null
          updated_at?: string
          volatility_metrics?: Json | null
        }
        Relationships: []
      }
      expense_categories: {
        Row: {
          annual_amount: number
          category_name: string
          created_at: string
          frequency: string | null
          id: string
          inflation_adjusted: boolean | null
          is_essential: boolean | null
          notes: string | null
          plan_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          annual_amount: number
          category_name: string
          created_at?: string
          frequency?: string | null
          id?: string
          inflation_adjusted?: boolean | null
          is_essential?: boolean | null
          notes?: string | null
          plan_id: string
          updated_at?: string
        }
        Update: {
          annual_amount?: number
          category_name?: string
          created_at?: string
          frequency?: string | null
          id?: string
          inflation_adjusted?: boolean | null
          is_essential?: boolean | null
          notes?: string | null
          plan_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "expense_categories_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "financial_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      featured_analyst_picks: {
        Row: {
          analyst_rating: string | null
          asset_id: string
          asset_name: string
          asset_symbol: string | null
          asset_type: string
          conviction_score: number | null
          created_at: string
          created_by: string | null
          current_price: number | null
          display_order: number | null
          id: string
          investment_thesis: string | null
          is_active: boolean | null
          key_catalysts: string[] | null
          market_cap: string | null
          price_target: number | null
          risk_factors: string[] | null
          sector: string | null
          time_horizon: string | null
          updated_at: string
          upside_potential: number | null
          week_end_date: string
          week_start_date: string
        }
        ComputedFields: never
        Insert: {
          analyst_rating?: string | null
          asset_id: string
          asset_name: string
          asset_symbol?: string | null
          asset_type: string
          conviction_score?: number | null
          created_at?: string
          created_by?: string | null
          current_price?: number | null
          display_order?: number | null
          id?: string
          investment_thesis?: string | null
          is_active?: boolean | null
          key_catalysts?: string[] | null
          market_cap?: string | null
          price_target?: number | null
          risk_factors?: string[] | null
          sector?: string | null
          time_horizon?: string | null
          updated_at?: string
          upside_potential?: number | null
          week_end_date: string
          week_start_date: string
        }
        Update: {
          analyst_rating?: string | null
          asset_id?: string
          asset_name?: string
          asset_symbol?: string | null
          asset_type?: string
          conviction_score?: number | null
          created_at?: string
          created_by?: string | null
          current_price?: number | null
          display_order?: number | null
          id?: string
          investment_thesis?: string | null
          is_active?: boolean | null
          key_catalysts?: string[] | null
          market_cap?: string | null
          price_target?: number | null
          risk_factors?: string[] | null
          sector?: string | null
          time_horizon?: string | null
          updated_at?: string
          upside_potential?: number | null
          week_end_date?: string
          week_start_date?: string
        }
        Relationships: []
      }
      financial_plan_sections: {
        Row: {
          created_at: string
          id: string
          plan_id: string
          section_data: NonNullable<Json>
          section_name: string
          section_order: number | null
          section_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          plan_id: string
          section_data?: NonNullable<Json>
          section_name: string
          section_order?: number | null
          section_type: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          plan_id?: string
          section_data?: NonNullable<Json>
          section_name?: string
          section_order?: number | null
          section_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_plan_sections_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "financial_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_plans: {
        Row: {
          client_id: string
          created_at: string
          created_by: string | null
          current_net_worth: number | null
          end_date: string | null
          id: string
          notes: string | null
          plan_name: string
          plan_type: string
          primary_objectives: string[] | null
          risk_tolerance: string | null
          start_date: string
          status: string | null
          target_net_worth: number | null
          time_horizon: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          created_by?: string | null
          current_net_worth?: number | null
          end_date?: string | null
          id?: string
          notes?: string | null
          plan_name: string
          plan_type: string
          primary_objectives?: string[] | null
          risk_tolerance?: string | null
          start_date: string
          status?: string | null
          target_net_worth?: number | null
          time_horizon?: number | null
          updated_at?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          created_by?: string | null
          current_net_worth?: number | null
          end_date?: string | null
          id?: string
          notes?: string | null
          plan_name?: string
          plan_type?: string
          primary_objectives?: string[] | null
          risk_tolerance?: string | null
          start_date?: string
          status?: string | null
          target_net_worth?: number | null
          time_horizon?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      fund_analyst_activity: {
        Row: {
          analyst_rating: string | null
          asset_class: string | null
          aum: number | null
          created_at: string | null
          created_by: string | null
          five_year_return: number | null
          fund_name: string
          fund_type: string | null
          id: string
          investment_thesis: string | null
          is_featured: boolean | null
          isin: string
          key_watchpoints: string | null
          last_updated_by: string | null
          ocf: number | null
          one_year_return: number | null
          overall_score: number | null
          provider: string | null
          rating_rationale: string | null
          risks: string | null
          score_cost: number | null
          score_esg: number | null
          score_fundamentals: number | null
          score_performance: number | null
          score_risk: number | null
          status: string | null
          strengths: string | null
          suitable_investor_type: string | null
          three_year_return: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          analyst_rating?: string | null
          asset_class?: string | null
          aum?: number | null
          created_at?: string | null
          created_by?: string | null
          five_year_return?: number | null
          fund_name: string
          fund_type?: string | null
          id?: string
          investment_thesis?: string | null
          is_featured?: boolean | null
          isin: string
          key_watchpoints?: string | null
          last_updated_by?: string | null
          ocf?: number | null
          one_year_return?: number | null
          overall_score?: number | null
          provider?: string | null
          rating_rationale?: string | null
          risks?: string | null
          score_cost?: number | null
          score_esg?: number | null
          score_fundamentals?: number | null
          score_performance?: number | null
          score_risk?: number | null
          status?: string | null
          strengths?: string | null
          suitable_investor_type?: string | null
          three_year_return?: number | null
          updated_at?: string | null
        }
        Update: {
          analyst_rating?: string | null
          asset_class?: string | null
          aum?: number | null
          created_at?: string | null
          created_by?: string | null
          five_year_return?: number | null
          fund_name?: string
          fund_type?: string | null
          id?: string
          investment_thesis?: string | null
          is_featured?: boolean | null
          isin?: string
          key_watchpoints?: string | null
          last_updated_by?: string | null
          ocf?: number | null
          one_year_return?: number | null
          overall_score?: number | null
          provider?: string | null
          rating_rationale?: string | null
          risks?: string | null
          score_cost?: number | null
          score_esg?: number | null
          score_fundamentals?: number | null
          score_performance?: number | null
          score_risk?: number | null
          status?: string | null
          strengths?: string | null
          suitable_investor_type?: string | null
          three_year_return?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      generated_research_reports: {
        Row: {
          ai_score: number | null
          ai_tags: string[] | null
          asset_type: string
          author_name: string | null
          created_at: string
          created_by: string | null
          excerpt: string | null
          hero_image_url: string | null
          html_content: string
          id: string
          intelligence: Json | null
          page_count: number
          pages: NonNullable<Json>
          pdf_path: string | null
          preview_images: NonNullable<Json>
          preview_images_at: string | null
          promoted_at: string | null
          promoted_by: string | null
          quality_score: number | null
          reading_time_minutes: number | null
          report_date: string
          report_type: string | null
          slug: string
          sources: Json | null
          status: string
          ticker: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ai_score?: number | null
          ai_tags?: string[] | null
          asset_type: string
          author_name?: string | null
          created_at?: string
          created_by?: string | null
          excerpt?: string | null
          hero_image_url?: string | null
          html_content: string
          id?: string
          intelligence?: Json | null
          page_count?: number
          pages?: NonNullable<Json>
          pdf_path?: string | null
          preview_images?: NonNullable<Json>
          preview_images_at?: string | null
          promoted_at?: string | null
          promoted_by?: string | null
          quality_score?: number | null
          reading_time_minutes?: number | null
          report_date?: string
          report_type?: string | null
          slug: string
          sources?: Json | null
          status?: string
          ticker?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          ai_score?: number | null
          ai_tags?: string[] | null
          asset_type?: string
          author_name?: string | null
          created_at?: string
          created_by?: string | null
          excerpt?: string | null
          hero_image_url?: string | null
          html_content?: string
          id?: string
          intelligence?: Json | null
          page_count?: number
          pages?: NonNullable<Json>
          pdf_path?: string | null
          preview_images?: NonNullable<Json>
          preview_images_at?: string | null
          promoted_at?: string | null
          promoted_by?: string | null
          quality_score?: number | null
          reading_time_minutes?: number | null
          report_date?: string
          report_type?: string | null
          slug?: string
          sources?: Json | null
          status?: string
          ticker?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      income_sources: {
        Row: {
          annual_amount: number
          created_at: string
          end_date: string | null
          growth_rate: number | null
          id: string
          notes: string | null
          plan_id: string
          source_name: string
          source_type: string
          start_date: string | null
          tax_treatment: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          annual_amount: number
          created_at?: string
          end_date?: string | null
          growth_rate?: number | null
          id?: string
          notes?: string | null
          plan_id: string
          source_name: string
          source_type: string
          start_date?: string | null
          tax_treatment?: string | null
          updated_at?: string
        }
        Update: {
          annual_amount?: number
          created_at?: string
          end_date?: string | null
          growth_rate?: number | null
          id?: string
          notes?: string | null
          plan_id?: string
          source_name?: string
          source_type?: string
          start_date?: string | null
          tax_treatment?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "income_sources_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "financial_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      intel_alerts: {
        Row: {
          alert_type: string
          company_id: string | null
          created_at: string
          description: string | null
          event_id: string | null
          id: string
          metadata: NonNullable<Json>
          reviewed_at: string | null
          reviewed_by: string | null
          severity: string
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          alert_type: string
          company_id?: string | null
          created_at?: string
          description?: string | null
          event_id?: string | null
          id?: string
          metadata?: NonNullable<Json>
          reviewed_at?: string | null
          reviewed_by?: string | null
          severity?: string
          status?: string
          title: string
        }
        Update: {
          alert_type?: string
          company_id?: string | null
          created_at?: string
          description?: string | null
          event_id?: string | null
          id?: string
          metadata?: NonNullable<Json>
          reviewed_at?: string | null
          reviewed_by?: string | null
          severity?: string
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "intel_alerts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "intel_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intel_alerts_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "intel_events"
            referencedColumns: ["id"]
          },
        ]
      }
      intel_companies: {
        Row: {
          confidence_score: number
          country: string | null
          created_at: string
          description: string | null
          employee_count_estimate: number | null
          first_seen_at: string
          founded_date: string | null
          id: string
          last_seen_at: string
          merged_into_id: string | null
          metadata: NonNullable<Json>
          name: string
          normalized_name: string
          region: string | null
          registry_id: string | null
          registry_source: string | null
          sector: string | null
          status: string
          sub_sector: string | null
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          confidence_score?: number
          country?: string | null
          created_at?: string
          description?: string | null
          employee_count_estimate?: number | null
          first_seen_at?: string
          founded_date?: string | null
          id?: string
          last_seen_at?: string
          merged_into_id?: string | null
          metadata?: NonNullable<Json>
          name: string
          normalized_name: string
          region?: string | null
          registry_id?: string | null
          registry_source?: string | null
          sector?: string | null
          status?: string
          sub_sector?: string | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          confidence_score?: number
          country?: string | null
          created_at?: string
          description?: string | null
          employee_count_estimate?: number | null
          first_seen_at?: string
          founded_date?: string | null
          id?: string
          last_seen_at?: string
          merged_into_id?: string | null
          metadata?: NonNullable<Json>
          name?: string
          normalized_name?: string
          region?: string | null
          registry_id?: string | null
          registry_source?: string | null
          sector?: string | null
          status?: string
          sub_sector?: string | null
          updated_at?: string
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "intel_companies_merged_into_id_fkey"
            columns: ["merged_into_id"]
            isOneToOne: false
            referencedRelation: "intel_companies"
            referencedColumns: ["id"]
          },
        ]
      }
      intel_company_aliases: {
        Row: {
          alias: string
          company_id: string
          created_at: string
          id: string
          normalized_alias: string
          source: string | null
        }
        ComputedFields: never
        Insert: {
          alias: string
          company_id: string
          created_at?: string
          id?: string
          normalized_alias: string
          source?: string | null
        }
        Update: {
          alias?: string
          company_id?: string
          created_at?: string
          id?: string
          normalized_alias?: string
          source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "intel_company_aliases_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "intel_companies"
            referencedColumns: ["id"]
          },
        ]
      }
      intel_company_people: {
        Row: {
          appointed_on: string | null
          company_id: string
          created_at: string
          id: string
          person_id: string
          resigned_on: string | null
          role: string
          source: string | null
        }
        ComputedFields: never
        Insert: {
          appointed_on?: string | null
          company_id: string
          created_at?: string
          id?: string
          person_id: string
          resigned_on?: string | null
          role: string
          source?: string | null
        }
        Update: {
          appointed_on?: string | null
          company_id?: string
          created_at?: string
          id?: string
          person_id?: string
          resigned_on?: string | null
          role?: string
          source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "intel_company_people_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "intel_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intel_company_people_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "intel_people"
            referencedColumns: ["id"]
          },
        ]
      }
      intel_event_investors: {
        Row: {
          amount_value: number | null
          created_at: string
          event_id: string
          id: string
          investor_id: string
          is_lead: boolean
        }
        ComputedFields: never
        Insert: {
          amount_value?: number | null
          created_at?: string
          event_id: string
          id?: string
          investor_id: string
          is_lead?: boolean
        }
        Update: {
          amount_value?: number | null
          created_at?: string
          event_id?: string
          id?: string
          investor_id?: string
          is_lead?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "intel_event_investors_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "intel_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intel_event_investors_investor_id_fkey"
            columns: ["investor_id"]
            isOneToOne: false
            referencedRelation: "intel_investors"
            referencedColumns: ["id"]
          },
        ]
      }
      intel_events: {
        Row: {
          amount_currency: string | null
          amount_value: number | null
          company_id: string | null
          confidence: string
          confidence_score: number
          created_at: string
          cross_verified_count: number
          event_date: string | null
          event_subtype: string | null
          event_type: string
          funding_stage: string | null
          id: string
          raw_data: NonNullable<Json>
          reviewed_at: string | null
          reviewed_by: string | null
          signal_tier: string
          source_id: string | null
          source_url: string | null
          status: string
          structured_data: NonNullable<Json>
          summary: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_currency?: string | null
          amount_value?: number | null
          company_id?: string | null
          confidence?: string
          confidence_score?: number
          created_at?: string
          cross_verified_count?: number
          event_date?: string | null
          event_subtype?: string | null
          event_type: string
          funding_stage?: string | null
          id?: string
          raw_data?: NonNullable<Json>
          reviewed_at?: string | null
          reviewed_by?: string | null
          signal_tier?: string
          source_id?: string | null
          source_url?: string | null
          status?: string
          structured_data?: NonNullable<Json>
          summary?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          amount_currency?: string | null
          amount_value?: number | null
          company_id?: string | null
          confidence?: string
          confidence_score?: number
          created_at?: string
          cross_verified_count?: number
          event_date?: string | null
          event_subtype?: string | null
          event_type?: string
          funding_stage?: string | null
          id?: string
          raw_data?: NonNullable<Json>
          reviewed_at?: string | null
          reviewed_by?: string | null
          signal_tier?: string
          source_id?: string | null
          source_url?: string | null
          status?: string
          structured_data?: NonNullable<Json>
          summary?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "intel_events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "intel_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intel_events_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "intel_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      intel_investors: {
        Row: {
          country: string | null
          created_at: string
          id: string
          investor_type: string | null
          metadata: NonNullable<Json>
          name: string
          normalized_name: string
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          country?: string | null
          created_at?: string
          id?: string
          investor_type?: string | null
          metadata?: NonNullable<Json>
          name: string
          normalized_name: string
          updated_at?: string
          website?: string | null
        }
        Update: {
          country?: string | null
          created_at?: string
          id?: string
          investor_type?: string | null
          metadata?: NonNullable<Json>
          name?: string
          normalized_name?: string
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      intel_people: {
        Row: {
          created_at: string
          full_name: string
          id: string
          linkedin_url: string | null
          metadata: NonNullable<Json>
          normalized_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name: string
          id?: string
          linkedin_url?: string | null
          metadata?: NonNullable<Json>
          normalized_name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
          linkedin_url?: string | null
          metadata?: NonNullable<Json>
          normalized_name?: string
          updated_at?: string
        }
        Relationships: []
      }
      intel_source_runs: {
        Row: {
          errors: Json | null
          finished_at: string | null
          id: string
          items_found: number
          items_inserted: number
          items_updated: number
          source_id: string
          started_at: string
          status: string
          triggered_by: string | null
        }
        ComputedFields: never
        Insert: {
          errors?: Json | null
          finished_at?: string | null
          id?: string
          items_found?: number
          items_inserted?: number
          items_updated?: number
          source_id: string
          started_at?: string
          status?: string
          triggered_by?: string | null
        }
        Update: {
          errors?: Json | null
          finished_at?: string | null
          id?: string
          items_found?: number
          items_inserted?: number
          items_updated?: number
          source_id?: string
          started_at?: string
          status?: string
          triggered_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "intel_source_runs_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "intel_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      intel_sources: {
        Row: {
          base_url: string | null
          config: Json | null
          created_at: string
          enabled: boolean
          id: string
          last_run_at: string | null
          name: string
          priority_weight: number
          source_key: string
          source_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_url?: string | null
          config?: Json | null
          created_at?: string
          enabled?: boolean
          id?: string
          last_run_at?: string | null
          name: string
          priority_weight?: number
          source_key: string
          source_type: string
          updated_at?: string
        }
        Update: {
          base_url?: string | null
          config?: Json | null
          created_at?: string
          enabled?: boolean
          id?: string
          last_run_at?: string | null
          name?: string
          priority_weight?: number
          source_key?: string
          source_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      investment_watchlists: {
        Row: {
          category: string | null
          created_at: string | null
          created_by_admin: boolean | null
          description: string | null
          id: string
          is_public: boolean | null
          name: string
          platform: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string | null
          created_by_admin?: boolean | null
          description?: string | null
          id?: string
          is_public?: boolean | null
          name: string
          platform?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string | null
          created_by_admin?: boolean | null
          description?: string | null
          id?: string
          is_public?: boolean | null
          name?: string
          platform?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      investor_alert_notifications: {
        Row: {
          alert_id: string
          delivered_at: string | null
          delivery_method: string
          id: string
          is_read: boolean | null
          read_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alert_id: string
          delivered_at?: string | null
          delivery_method: string
          id?: string
          is_read?: boolean | null
          read_at?: string | null
          user_id: string
        }
        Update: {
          alert_id?: string
          delivered_at?: string | null
          delivery_method?: string
          id?: string
          is_read?: boolean | null
          read_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "investor_alert_notifications_alert_id_fkey"
            columns: ["alert_id"]
            isOneToOne: false
            referencedRelation: "investor_alerts"
            referencedColumns: ["id"]
          },
        ]
      }
      investor_alert_preferences: {
        Row: {
          alert_type: string
          created_at: string | null
          email_enabled: boolean | null
          id: string
          phone_number: string | null
          platform_enabled: boolean | null
          sms_enabled: boolean | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alert_type: string
          created_at?: string | null
          email_enabled?: boolean | null
          id?: string
          phone_number?: string | null
          platform_enabled?: boolean | null
          sms_enabled?: boolean | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          alert_type?: string
          created_at?: string | null
          email_enabled?: boolean | null
          id?: string
          phone_number?: string | null
          platform_enabled?: boolean | null
          sms_enabled?: boolean | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      investor_alerts: {
        Row: {
          alert_data: Json | null
          alert_type: string
          company: string | null
          created_at: string | null
          description: string | null
          id: string
          metadata: Json | null
          published_date: string | null
          severity: string | null
          ticker: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          alert_data?: Json | null
          alert_type: string
          company?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          metadata?: Json | null
          published_date?: string | null
          severity?: string | null
          ticker?: string | null
          title: string
        }
        Update: {
          alert_data?: Json | null
          alert_type?: string
          company?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          metadata?: Json | null
          published_date?: string | null
          severity?: string | null
          ticker?: string | null
          title?: string
        }
        Relationships: []
      }
      investor_finder_opportunities: {
        Row: {
          ai_score: number | null
          ai_tags: string[] | null
          category: string | null
          conviction_score: number | null
          country: string | null
          created_at: string
          currency: string | null
          expected_irr: number | null
          expected_moic: number | null
          featured: boolean
          full_description: string | null
          geography: string | null
          highlights: string[] | null
          id: string
          image_url: string | null
          metadata: Json | null
          platform: string | null
          return_potential: string | null
          risks: string[] | null
          sector: string | null
          short_description: string | null
          source: string | null
          source_url: string | null
          stage: string | null
          status: string
          sub_sector: string | null
          thesis: string | null
          ticket_size_max: number | null
          ticket_size_min: number | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ai_score?: number | null
          ai_tags?: string[] | null
          category?: string | null
          conviction_score?: number | null
          country?: string | null
          created_at?: string
          currency?: string | null
          expected_irr?: number | null
          expected_moic?: number | null
          featured?: boolean
          full_description?: string | null
          geography?: string | null
          highlights?: string[] | null
          id?: string
          image_url?: string | null
          metadata?: Json | null
          platform?: string | null
          return_potential?: string | null
          risks?: string[] | null
          sector?: string | null
          short_description?: string | null
          source?: string | null
          source_url?: string | null
          stage?: string | null
          status?: string
          sub_sector?: string | null
          thesis?: string | null
          ticket_size_max?: number | null
          ticket_size_min?: number | null
          title: string
          updated_at?: string
        }
        Update: {
          ai_score?: number | null
          ai_tags?: string[] | null
          category?: string | null
          conviction_score?: number | null
          country?: string | null
          created_at?: string
          currency?: string | null
          expected_irr?: number | null
          expected_moic?: number | null
          featured?: boolean
          full_description?: string | null
          geography?: string | null
          highlights?: string[] | null
          id?: string
          image_url?: string | null
          metadata?: Json | null
          platform?: string | null
          return_potential?: string | null
          risks?: string[] | null
          sector?: string | null
          short_description?: string | null
          source?: string | null
          source_url?: string | null
          stage?: string | null
          status?: string
          sub_sector?: string | null
          thesis?: string | null
          ticket_size_max?: number | null
          ticket_size_min?: number | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      investor_finder_profiles: {
        Row: {
          actively_investing: boolean | null
          avg_cheque_max: number | null
          avg_cheque_min: number | null
          contact_email: string | null
          contact_phone: string | null
          country: string | null
          created_at: string
          description: string | null
          dry_powder: number | null
          fund_size: number | null
          fundraising_status: string | null
          geography_focus: string[] | null
          id: string
          investor_name: string
          investor_type: string
          keywords: string[] | null
          last_investment_date: string | null
          linkedin_url: string | null
          location: string | null
          logo_url: string | null
          notes: string | null
          portfolio_companies: string[] | null
          recent_deals: Json | null
          sectors: string[] | null
          stage_focus: string[] | null
          total_deals: number | null
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          actively_investing?: boolean | null
          avg_cheque_max?: number | null
          avg_cheque_min?: number | null
          contact_email?: string | null
          contact_phone?: string | null
          country?: string | null
          created_at?: string
          description?: string | null
          dry_powder?: number | null
          fund_size?: number | null
          fundraising_status?: string | null
          geography_focus?: string[] | null
          id?: string
          investor_name: string
          investor_type?: string
          keywords?: string[] | null
          last_investment_date?: string | null
          linkedin_url?: string | null
          location?: string | null
          logo_url?: string | null
          notes?: string | null
          portfolio_companies?: string[] | null
          recent_deals?: Json | null
          sectors?: string[] | null
          stage_focus?: string[] | null
          total_deals?: number | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          actively_investing?: boolean | null
          avg_cheque_max?: number | null
          avg_cheque_min?: number | null
          contact_email?: string | null
          contact_phone?: string | null
          country?: string | null
          created_at?: string
          description?: string | null
          dry_powder?: number | null
          fund_size?: number | null
          fundraising_status?: string | null
          geography_focus?: string[] | null
          id?: string
          investor_name?: string
          investor_type?: string
          keywords?: string[] | null
          last_investment_date?: string | null
          linkedin_url?: string | null
          location?: string | null
          logo_url?: string | null
          notes?: string | null
          portfolio_companies?: string[] | null
          recent_deals?: Json | null
          sectors?: string[] | null
          stage_focus?: string[] | null
          total_deals?: number | null
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      investor_segments: {
        Row: {
          behavioural_signals: Json | null
          created_at: string
          engagement_score: number | null
          id: string
          primary_segment: string
          recommended_alerts: Json | null
          recommended_assets: Json | null
          recommended_content: Json | null
          recommended_portfolios: Json | null
          recommended_watchlists: Json | null
          risk_tolerance: string | null
          secondary_segments: Json | null
          segment_confidence: number | null
          status: string
          summary: string | null
          target_platform: string | null
          target_user_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          behavioural_signals?: Json | null
          created_at?: string
          engagement_score?: number | null
          id?: string
          primary_segment: string
          recommended_alerts?: Json | null
          recommended_assets?: Json | null
          recommended_content?: Json | null
          recommended_portfolios?: Json | null
          recommended_watchlists?: Json | null
          risk_tolerance?: string | null
          secondary_segments?: Json | null
          segment_confidence?: number | null
          status?: string
          summary?: string | null
          target_platform?: string | null
          target_user_id: string
          updated_at?: string
        }
        Update: {
          behavioural_signals?: Json | null
          created_at?: string
          engagement_score?: number | null
          id?: string
          primary_segment?: string
          recommended_alerts?: Json | null
          recommended_assets?: Json | null
          recommended_content?: Json | null
          recommended_portfolios?: Json | null
          recommended_watchlists?: Json | null
          risk_tolerance?: string | null
          secondary_segments?: Json | null
          segment_confidence?: number | null
          status?: string
          summary?: string | null
          target_platform?: string | null
          target_user_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      investor_videos: {
        Row: {
          category: string | null
          created_at: string | null
          description: string | null
          duration_minutes: number | null
          file_path: string
          id: string
          thumbnail_url: string | null
          title: string
          updated_at: string | null
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string | null
          description?: string | null
          duration_minutes?: number | null
          file_path: string
          id?: string
          thumbnail_url?: string | null
          title: string
          updated_at?: string | null
          uploaded_by?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string | null
          description?: string | null
          duration_minutes?: number | null
          file_path?: string
          id?: string
          thumbnail_url?: string | null
          title?: string
          updated_at?: string | null
          uploaded_by?: string | null
        }
        Relationships: []
      }
      job_applications: {
        Row: {
          candidate_email: string
          candidate_name: string
          candidate_phone: string | null
          cover_letter: string | null
          created_at: string | null
          id: string
          job_id: string | null
          resume_url: string | null
          status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          candidate_email: string
          candidate_name: string
          candidate_phone?: string | null
          cover_letter?: string | null
          created_at?: string | null
          id?: string
          job_id?: string | null
          resume_url?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          candidate_email?: string
          candidate_name?: string
          candidate_phone?: string | null
          cover_letter?: string | null
          created_at?: string | null
          id?: string
          job_id?: string | null
          resume_url?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "job_applications_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          company: string
          created_at: string | null
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean | null
          location: string
          requirements: string | null
          salary: string
          sector: string
          title: string
          type: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          company: string
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          location: string
          requirements?: string | null
          salary: string
          sector: string
          title: string
          type: string
          updated_at?: string | null
        }
        Update: {
          company?: string
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          location?: string
          requirements?: string | null
          salary?: string
          sector?: string
          title?: string
          type?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      learning_content: {
        Row: {
          category: string
          content: string
          created_at: string | null
          created_by: string | null
          description: string | null
          difficulty_level: string | null
          duration: string | null
          file_path: string | null
          id: string
          is_published: boolean | null
          key_metrics: string[] | null
          major_players: string[] | null
          metadata: Json | null
          mitigation: string | null
          severity: string | null
          subcategory: string | null
          thumbnail_url: string | null
          title: string
          topics: string[] | null
          updated_at: string | null
          uploaded_by: string | null
          video_url: string | null
          view_count: number | null
        }
        ComputedFields: never
        Insert: {
          category: string
          content: string
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          difficulty_level?: string | null
          duration?: string | null
          file_path?: string | null
          id?: string
          is_published?: boolean | null
          key_metrics?: string[] | null
          major_players?: string[] | null
          metadata?: Json | null
          mitigation?: string | null
          severity?: string | null
          subcategory?: string | null
          thumbnail_url?: string | null
          title: string
          topics?: string[] | null
          updated_at?: string | null
          uploaded_by?: string | null
          video_url?: string | null
          view_count?: number | null
        }
        Update: {
          category?: string
          content?: string
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          difficulty_level?: string | null
          duration?: string | null
          file_path?: string | null
          id?: string
          is_published?: boolean | null
          key_metrics?: string[] | null
          major_players?: string[] | null
          metadata?: Json | null
          mitigation?: string | null
          severity?: string | null
          subcategory?: string | null
          thumbnail_url?: string | null
          title?: string
          topics?: string[] | null
          updated_at?: string | null
          uploaded_by?: string | null
          video_url?: string | null
          view_count?: number | null
        }
        Relationships: []
      }
      learning_progress: {
        Row: {
          completed: boolean | null
          completed_at: string | null
          content_id: string | null
          created_at: string | null
          id: string
          last_accessed_at: string | null
          progress_percentage: number | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          completed?: boolean | null
          completed_at?: string | null
          content_id?: string | null
          created_at?: string | null
          id?: string
          last_accessed_at?: string | null
          progress_percentage?: number | null
          user_id?: string | null
        }
        Update: {
          completed?: boolean | null
          completed_at?: string | null
          content_id?: string | null
          created_at?: string | null
          id?: string
          last_accessed_at?: string | null
          progress_percentage?: number | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "learning_progress_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "learning_content"
            referencedColumns: ["id"]
          },
        ]
      }
      login_activity: {
        Row: {
          created_at: string
          device_type: string | null
          failure_reason: string | null
          id: string
          ip_address: string | null
          location: string | null
          login_status: string
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_type?: string | null
          failure_reason?: string | null
          id?: string
          ip_address?: string | null
          location?: string | null
          login_status?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          device_type?: string | null
          failure_reason?: string | null
          id?: string
          ip_address?: string | null
          location?: string | null
          login_status?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      market_commentary: {
        Row: {
          created_at: string | null
          description: string | null
          file_path: string
          id: string
          platform: string | null
          published_date: string | null
          source: string | null
          source_id: string | null
          thumbnail_url: string | null
          title: string
          updated_at: string | null
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          file_path: string
          id?: string
          platform?: string | null
          published_date?: string | null
          source?: string | null
          source_id?: string | null
          thumbnail_url?: string | null
          title: string
          updated_at?: string | null
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          file_path?: string
          id?: string
          platform?: string | null
          published_date?: string | null
          source?: string | null
          source_id?: string | null
          thumbnail_url?: string | null
          title?: string
          updated_at?: string | null
          uploaded_by?: string | null
        }
        Relationships: []
      }
      market_trends: {
        Row: {
          created_at: string
          created_by: string | null
          description: string
          id: string
          impact: string
          is_published: boolean | null
          platform: string | null
          source: string | null
          source_id: string | null
          timeframe: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description: string
          id?: string
          impact: string
          is_published?: boolean | null
          platform?: string | null
          source?: string | null
          source_id?: string | null
          timeframe: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          impact?: string
          is_published?: boolean | null
          platform?: string | null
          source?: string | null
          source_id?: string | null
          timeframe?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      member_send_recipients: {
        Row: {
          notification: string | null
          opened_at: string | null
          send_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          notification?: string | null
          opened_at?: string | null
          send_id: string
          user_id: string
        }
        Update: {
          notification?: string | null
          opened_at?: string | null
          send_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_send_recipients_send_id_fkey"
            columns: ["send_id"]
            isOneToOne: false
            referencedRelation: "member_sends"
            referencedColumns: ["id"]
          },
        ]
      }
      member_sends: {
        Row: {
          asset: Json | null
          audience: string
          body: string
          created_at: string
          created_by: string | null
          evidence: NonNullable<Json>
          id: string
          kind: string
          notified_at: string | null
          notify: boolean
          recalled_at: string | null
          recalled_by: string | null
          recalled_reason: string | null
          report_id: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          asset?: Json | null
          audience: string
          body?: string
          created_at?: string
          created_by?: string | null
          evidence?: NonNullable<Json>
          id?: string
          kind: string
          notified_at?: string | null
          notify?: boolean
          recalled_at?: string | null
          recalled_by?: string | null
          recalled_reason?: string | null
          report_id?: string | null
          title: string
        }
        Update: {
          asset?: Json | null
          audience?: string
          body?: string
          created_at?: string
          created_by?: string | null
          evidence?: NonNullable<Json>
          id?: string
          kind?: string
          notified_at?: string | null
          notify?: boolean
          recalled_at?: string | null
          recalled_by?: string | null
          recalled_reason?: string | null
          report_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_sends_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "generated_research_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          category: string | null
          content: string
          conversation_id: string
          created_at: string
          id: string
          type: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          type: string
        }
        Update: {
          category?: string | null
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      mfa_settings: {
        Row: {
          backup_codes: string[] | null
          created_at: string
          id: string
          mfa_enabled: boolean | null
          mfa_method: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          backup_codes?: string[] | null
          created_at?: string
          id?: string
          mfa_enabled?: boolean | null
          mfa_method?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          backup_codes?: string[] | null
          created_at?: string
          id?: string
          mfa_enabled?: boolean | null
          mfa_method?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      model_portfolios: {
        Row: {
          created_at: string | null
          description: string | null
          file_path: string
          id: string
          thumbnail_url: string | null
          title: string
          updated_at: string | null
          uploaded_by: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          file_path: string
          id?: string
          thumbnail_url?: string | null
          title: string
          updated_at?: string | null
          uploaded_by?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          file_path?: string
          id?: string
          thumbnail_url?: string | null
          title?: string
          updated_at?: string | null
          uploaded_by?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      newsletter_subscriptions: {
        Row: {
          email: string
          id: string
          is_active: boolean | null
          subscribed_at: string | null
        }
        ComputedFields: never
        Insert: {
          email: string
          id?: string
          is_active?: boolean | null
          subscribed_at?: string | null
        }
        Update: {
          email?: string
          id?: string
          is_active?: boolean | null
          subscribed_at?: string | null
        }
        Relationships: []
      }
      newsletters: {
        Row: {
          category: string
          content: string
          created_at: string | null
          edition: string | null
          file_path: string | null
          id: string
          preview: string | null
          published_date: string | null
          read_time: string | null
          title: string
          updated_at: string | null
          uploaded_by: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          content: string
          created_at?: string | null
          edition?: string | null
          file_path?: string | null
          id?: string
          preview?: string | null
          published_date?: string | null
          read_time?: string | null
          title: string
          updated_at?: string | null
          uploaded_by?: string | null
          user_id?: string | null
        }
        Update: {
          category?: string
          content?: string
          created_at?: string | null
          edition?: string | null
          file_path?: string | null
          id?: string
          preview?: string | null
          published_date?: string | null
          read_time?: string | null
          title?: string
          updated_at?: string | null
          uploaded_by?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      opportunities: {
        Row: {
          business_description: string | null
          business_highlights: string[] | null
          created_at: string
          financial_summary: string | null
          id: string
          image_url: string | null
          industry: string
          industry_overview: string | null
          location: string
          ref_number: string
          short_description: string
          status: string | null
          team_overview: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_description?: string | null
          business_highlights?: string[] | null
          created_at?: string
          financial_summary?: string | null
          id?: string
          image_url?: string | null
          industry: string
          industry_overview?: string | null
          location: string
          ref_number: string
          short_description: string
          status?: string | null
          team_overview?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          business_description?: string | null
          business_highlights?: string[] | null
          created_at?: string
          financial_summary?: string | null
          id?: string
          image_url?: string | null
          industry?: string
          industry_overview?: string | null
          location?: string
          ref_number?: string
          short_description?: string
          status?: string | null
          team_overview?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      opportunity_candidates: {
        Row: {
          asset_type: string
          benchmark_at_decision: number | null
          benchmark_code: string | null
          benchmark_price: number | null
          category: string
          code: string
          confidence: string
          conversation_id: string | null
          created_at: string
          created_by: string | null
          deal_id: string | null
          decided_at: string | null
          decided_by: string | null
          decision_note: string | null
          horizon_months: number
          id: string
          market: string | null
          name: string
          packaged_at: string | null
          price: number | null
          price_at_decision: number | null
          price_currency: string | null
          research: NonNullable<Json>
          score: number
          status: string
          supersedes: string | null
          tier: string
        }
        ComputedFields: never
        Insert: {
          asset_type: string
          benchmark_at_decision?: number | null
          benchmark_code?: string | null
          benchmark_price?: number | null
          category: string
          code: string
          confidence: string
          conversation_id?: string | null
          created_at?: string
          created_by?: string | null
          deal_id?: string | null
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          horizon_months?: number
          id?: string
          market?: string | null
          name: string
          packaged_at?: string | null
          price?: number | null
          price_at_decision?: number | null
          price_currency?: string | null
          research: NonNullable<Json>
          score: number
          status?: string
          supersedes?: string | null
          tier: string
        }
        Update: {
          asset_type?: string
          benchmark_at_decision?: number | null
          benchmark_code?: string | null
          benchmark_price?: number | null
          category?: string
          code?: string
          confidence?: string
          conversation_id?: string | null
          created_at?: string
          created_by?: string | null
          deal_id?: string | null
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          horizon_months?: number
          id?: string
          market?: string | null
          name?: string
          packaged_at?: string | null
          price?: number | null
          price_at_decision?: number | null
          price_currency?: string | null
          research?: NonNullable<Json>
          score?: number
          status?: string
          supersedes?: string | null
          tier?: string
        }
        Relationships: [
          {
            foreignKeyName: "opportunity_candidates_supersedes_fkey"
            columns: ["supersedes"]
            isOneToOne: false
            referencedRelation: "opportunity_candidates"
            referencedColumns: ["id"]
          },
        ]
      }
      opportunity_inquiries: {
        Row: {
          company: string | null
          created_at: string
          email: string
          id: string
          message: string
          name: string
          opportunity_id: string
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          company?: string | null
          created_at?: string
          email: string
          id?: string
          message: string
          name: string
          opportunity_id: string
          phone?: string | null
        }
        Update: {
          company?: string | null
          created_at?: string
          email?: string
          id?: string
          message?: string
          name?: string
          opportunity_id?: string
          phone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "opportunity_inquiries_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      opportunity_products: {
        Row: {
          age_condition_commentary: string | null
          age_condition_score: number | null
          analyst_rating: string | null
          annual_revenue: number | null
          authenticity_verified: boolean | null
          bathrooms: number | null
          bedrooms: number | null
          business_stage: string | null
          catalysts: string | null
          category: string
          comparable_deals: string | null
          comparable_valuations: string | null
          complexity_commentary: string | null
          complexity_score: number | null
          condition: string | null
          country: string | null
          created_at: string
          deal_stage: string | null
          downside_analysis: string | null
          ebitda: number | null
          employee_count: number | null
          estimated_appreciation: number | null
          exit_scenarios: string | null
          exit_timeline: string | null
          expected_irr: number | null
          featured: boolean | null
          founding_year: number | null
          full_description: string | null
          gallery_images: string[] | null
          geographic_regulatory_commentary: string | null
          geographic_regulatory_score: number | null
          geography: string | null
          growth_rate: number | null
          id: string
          industry: string | null
          investment_thesis: string | null
          key_watchpoints: string | null
          last_analyst_review_date: string | null
          liquidity_commentary: string | null
          liquidity_horizon: string | null
          liquidity_score: number | null
          location: string | null
          market_dynamics: string | null
          market_sentiment_commentary: string | null
          market_sentiment_score: number | null
          minimum_investment: number | null
          overall_conviction_score: number | null
          platform: string | null
          price: number | null
          price_currency: string | null
          product_details: Json | null
          property_type: string | null
          provenance: string | null
          quality_score: number | null
          rental_yield: number | null
          risk_commentary: string | null
          risk_score: number | null
          risks: string | null
          sensitivity_analysis: string | null
          short_description: string | null
          source: string | null
          square_footage: number | null
          status: string | null
          strengths: string | null
          sub_category: string
          suitable_investor_type: string | null
          thumbnail_url: string | null
          title: string
          transparency_commentary: string | null
          transparency_score: number | null
          updated_at: string
          uploaded_by: string | null
          valuation: string | null
          value_score: number | null
          year_built: number | null
        }
        ComputedFields: never
        Insert: {
          age_condition_commentary?: string | null
          age_condition_score?: number | null
          analyst_rating?: string | null
          annual_revenue?: number | null
          authenticity_verified?: boolean | null
          bathrooms?: number | null
          bedrooms?: number | null
          business_stage?: string | null
          catalysts?: string | null
          category: string
          comparable_deals?: string | null
          comparable_valuations?: string | null
          complexity_commentary?: string | null
          complexity_score?: number | null
          condition?: string | null
          country?: string | null
          created_at?: string
          deal_stage?: string | null
          downside_analysis?: string | null
          ebitda?: number | null
          employee_count?: number | null
          estimated_appreciation?: number | null
          exit_scenarios?: string | null
          exit_timeline?: string | null
          expected_irr?: number | null
          featured?: boolean | null
          founding_year?: number | null
          full_description?: string | null
          gallery_images?: string[] | null
          geographic_regulatory_commentary?: string | null
          geographic_regulatory_score?: number | null
          geography?: string | null
          growth_rate?: number | null
          id?: string
          industry?: string | null
          investment_thesis?: string | null
          key_watchpoints?: string | null
          last_analyst_review_date?: string | null
          liquidity_commentary?: string | null
          liquidity_horizon?: string | null
          liquidity_score?: number | null
          location?: string | null
          market_dynamics?: string | null
          market_sentiment_commentary?: string | null
          market_sentiment_score?: number | null
          minimum_investment?: number | null
          overall_conviction_score?: number | null
          platform?: string | null
          price?: number | null
          price_currency?: string | null
          product_details?: Json | null
          property_type?: string | null
          provenance?: string | null
          quality_score?: number | null
          rental_yield?: number | null
          risk_commentary?: string | null
          risk_score?: number | null
          risks?: string | null
          sensitivity_analysis?: string | null
          short_description?: string | null
          source?: string | null
          square_footage?: number | null
          status?: string | null
          strengths?: string | null
          sub_category: string
          suitable_investor_type?: string | null
          thumbnail_url?: string | null
          title: string
          transparency_commentary?: string | null
          transparency_score?: number | null
          updated_at?: string
          uploaded_by?: string | null
          valuation?: string | null
          value_score?: number | null
          year_built?: number | null
        }
        Update: {
          age_condition_commentary?: string | null
          age_condition_score?: number | null
          analyst_rating?: string | null
          annual_revenue?: number | null
          authenticity_verified?: boolean | null
          bathrooms?: number | null
          bedrooms?: number | null
          business_stage?: string | null
          catalysts?: string | null
          category?: string
          comparable_deals?: string | null
          comparable_valuations?: string | null
          complexity_commentary?: string | null
          complexity_score?: number | null
          condition?: string | null
          country?: string | null
          created_at?: string
          deal_stage?: string | null
          downside_analysis?: string | null
          ebitda?: number | null
          employee_count?: number | null
          estimated_appreciation?: number | null
          exit_scenarios?: string | null
          exit_timeline?: string | null
          expected_irr?: number | null
          featured?: boolean | null
          founding_year?: number | null
          full_description?: string | null
          gallery_images?: string[] | null
          geographic_regulatory_commentary?: string | null
          geographic_regulatory_score?: number | null
          geography?: string | null
          growth_rate?: number | null
          id?: string
          industry?: string | null
          investment_thesis?: string | null
          key_watchpoints?: string | null
          last_analyst_review_date?: string | null
          liquidity_commentary?: string | null
          liquidity_horizon?: string | null
          liquidity_score?: number | null
          location?: string | null
          market_dynamics?: string | null
          market_sentiment_commentary?: string | null
          market_sentiment_score?: number | null
          minimum_investment?: number | null
          overall_conviction_score?: number | null
          platform?: string | null
          price?: number | null
          price_currency?: string | null
          product_details?: Json | null
          property_type?: string | null
          provenance?: string | null
          quality_score?: number | null
          rental_yield?: number | null
          risk_commentary?: string | null
          risk_score?: number | null
          risks?: string | null
          sensitivity_analysis?: string | null
          short_description?: string | null
          source?: string | null
          square_footage?: number | null
          status?: string | null
          strengths?: string | null
          sub_category?: string
          suitable_investor_type?: string | null
          thumbnail_url?: string | null
          title?: string
          transparency_commentary?: string | null
          transparency_score?: number | null
          updated_at?: string
          uploaded_by?: string | null
          valuation?: string | null
          value_score?: number | null
          year_built?: number | null
        }
        Relationships: []
      }
      opportunity_releases: {
        Row: {
          opportunity_id: string
          released_at: string
          released_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          opportunity_id: string
          released_at?: string
          released_by?: string | null
          user_id: string
        }
        Update: {
          opportunity_id?: string
          released_at?: string
          released_by?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "opportunity_releases_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunity_products"
            referencedColumns: ["id"]
          },
        ]
      }
      opportunity_reviews: {
        Row: {
          benchmark_price: number | null
          created_at: string
          created_by: string | null
          flag: string
          id: string
          made_by: string
          note: string
          opportunity_id: string
          price: number | null
          source_url: string | null
        }
        ComputedFields: never
        Insert: {
          benchmark_price?: number | null
          created_at?: string
          created_by?: string | null
          flag: string
          id?: string
          made_by?: string
          note: string
          opportunity_id: string
          price?: number | null
          source_url?: string | null
        }
        Update: {
          benchmark_price?: number | null
          created_at?: string
          created_by?: string | null
          flag?: string
          id?: string
          made_by?: string
          note?: string
          opportunity_id?: string
          price?: number | null
          source_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "opportunity_reviews_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunity_candidates"
            referencedColumns: ["id"]
          },
        ]
      }
      opportunity_teasers: {
        Row: {
          analysis: Json | null
          area: string
          headline: string
          opportunity_id: string
          summary: string
          updated_at: string
          written_by: string | null
        }
        ComputedFields: never
        Insert: {
          analysis?: Json | null
          area?: string
          headline: string
          opportunity_id: string
          summary: string
          updated_at?: string
          written_by?: string | null
        }
        Update: {
          analysis?: Json | null
          area?: string
          headline?: string
          opportunity_id?: string
          summary?: string
          updated_at?: string
          written_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "opportunity_teasers_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: true
            referencedRelation: "opportunity_products"
            referencedColumns: ["id"]
          },
        ]
      }
      orchestrated_reports: {
        Row: {
          asset_id: string | null
          asset_name: string | null
          asset_type: string | null
          created_at: string
          generated_at: string | null
          id: string
          report_content: NonNullable<Json>
          report_title: string
          selected_modules: string[]
          status: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          asset_id?: string | null
          asset_name?: string | null
          asset_type?: string | null
          created_at?: string
          generated_at?: string | null
          id?: string
          report_content: NonNullable<Json>
          report_title: string
          selected_modules: string[]
          status?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          asset_id?: string | null
          asset_name?: string | null
          asset_type?: string | null
          created_at?: string
          generated_at?: string | null
          id?: string
          report_content?: NonNullable<Json>
          report_title?: string
          selected_modules?: string[]
          status?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      organisation_invitations: {
        Row: {
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          organisation_id: string
          role: string
          status: string
          token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          organisation_id: string
          role?: string
          status?: string
          token?: string
        }
        Update: {
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          organisation_id?: string
          role?: string
          status?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "organisation_invitations_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisation_member_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organisation_invitations_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      organisation_members: {
        Row: {
          id: string
          invited_by: string | null
          joined_at: string
          organisation_id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          invited_by?: string | null
          joined_at?: string
          organisation_id: string
          role?: string
          user_id: string
        }
        Update: {
          id?: string
          invited_by?: string | null
          joined_at?: string
          organisation_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organisation_members_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisation_member_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organisation_members_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
        ]
      }
      organisations: {
        Row: {
          billing_email: string | null
          created_at: string
          id: string
          logo_url: string | null
          organisation_name: string
          owner_user_id: string | null
          subscription_plan: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          billing_email?: string | null
          created_at?: string
          id?: string
          logo_url?: string | null
          organisation_name: string
          owner_user_id?: string | null
          subscription_plan?: string
          updated_at?: string
        }
        Update: {
          billing_email?: string | null
          created_at?: string
          id?: string
          logo_url?: string | null
          organisation_name?: string
          owner_user_id?: string | null
          subscription_plan?: string
          updated_at?: string
        }
        Relationships: []
      }
      payroll_items: {
        Row: {
          created_at: string
          employee_id: string
          federal_tax: number | null
          gross_pay: number
          health_insurance: number | null
          hours_worked: number | null
          id: string
          medicare: number | null
          net_pay: number
          other_deductions: number | null
          payroll_run_id: string
          retirement_401k: number | null
          social_security: number | null
          state_tax: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          employee_id: string
          federal_tax?: number | null
          gross_pay: number
          health_insurance?: number | null
          hours_worked?: number | null
          id?: string
          medicare?: number | null
          net_pay: number
          other_deductions?: number | null
          payroll_run_id: string
          retirement_401k?: number | null
          social_security?: number | null
          state_tax?: number | null
        }
        Update: {
          created_at?: string
          employee_id?: string
          federal_tax?: number | null
          gross_pay?: number
          health_insurance?: number | null
          hours_worked?: number | null
          id?: string
          medicare?: number | null
          net_pay?: number
          other_deductions?: number | null
          payroll_run_id?: string
          retirement_401k?: number | null
          social_security?: number | null
          state_tax?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "payroll_items_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_items_payroll_run_id_fkey"
            columns: ["payroll_run_id"]
            isOneToOne: false
            referencedRelation: "payroll_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_runs: {
        Row: {
          created_at: string
          id: string
          pay_period_end: string
          pay_period_start: string
          payment_date: string
          processed_at: string | null
          processed_by: string | null
          run_date: string
          status: string | null
          total_gross: number | null
          total_net: number | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          pay_period_end: string
          pay_period_start: string
          payment_date: string
          processed_at?: string | null
          processed_by?: string | null
          run_date: string
          status?: string | null
          total_gross?: number | null
          total_net?: number | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          pay_period_end?: string
          pay_period_start?: string
          payment_date?: string
          processed_at?: string | null
          processed_by?: string | null
          run_date?: string
          status?: string | null
          total_gross?: number | null
          total_net?: number | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      pending_invitations: {
        Row: {
          completed_at: string | null
          email: string
          full_name: string
          id: string
          invited_at: string | null
          invited_by: string | null
          invited_role: string
          platform_business: boolean | null
          platform_finance: boolean | null
          platform_investor: boolean | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          email: string
          full_name: string
          id?: string
          invited_at?: string | null
          invited_by?: string | null
          invited_role: string
          platform_business?: boolean | null
          platform_finance?: boolean | null
          platform_investor?: boolean | null
          user_id: string
        }
        Update: {
          completed_at?: string | null
          email?: string
          full_name?: string
          id?: string
          invited_at?: string | null
          invited_by?: string | null
          invited_role?: string
          platform_business?: boolean | null
          platform_finance?: boolean | null
          platform_investor?: boolean | null
          user_id?: string
        }
        Relationships: []
      }
      pipeline_pending_items: {
        Row: {
          ai_score: number | null
          ai_tags: string[] | null
          assessment: Json | null
          category: string | null
          created_at: string
          dedup_hash: string
          enriched_payload: Json | null
          id: string
          promoted_id: string | null
          raw_payload: Json | null
          reviewed_at: string | null
          reviewed_by: string | null
          run_id: string | null
          source: string
          source_url: string | null
          status: string
          summary: string | null
          target_platform: string | null
          target_table: string
          title: string
        }
        ComputedFields: never
        Insert: {
          ai_score?: number | null
          ai_tags?: string[] | null
          assessment?: Json | null
          category?: string | null
          created_at?: string
          dedup_hash: string
          enriched_payload?: Json | null
          id?: string
          promoted_id?: string | null
          raw_payload?: Json | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          run_id?: string | null
          source: string
          source_url?: string | null
          status?: string
          summary?: string | null
          target_platform?: string | null
          target_table: string
          title: string
        }
        Update: {
          ai_score?: number | null
          ai_tags?: string[] | null
          assessment?: Json | null
          category?: string | null
          created_at?: string
          dedup_hash?: string
          enriched_payload?: Json | null
          id?: string
          promoted_id?: string | null
          raw_payload?: Json | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          run_id?: string | null
          source?: string
          source_url?: string | null
          status?: string
          summary?: string | null
          target_platform?: string | null
          target_table?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "pipeline_pending_items_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "pipeline_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      pipeline_runs: {
        Row: {
          attempt: number
          created_at: string
          duration_ms: number | null
          errors: Json | null
          finished_at: string | null
          id: string
          metadata: Json | null
          records_enriched: number | null
          records_fetched: number | null
          records_new: number | null
          records_staged: number | null
          source: string
          started_at: string
          status: string
          triggered_by: string | null
        }
        ComputedFields: never
        Insert: {
          attempt?: number
          created_at?: string
          duration_ms?: number | null
          errors?: Json | null
          finished_at?: string | null
          id?: string
          metadata?: Json | null
          records_enriched?: number | null
          records_fetched?: number | null
          records_new?: number | null
          records_staged?: number | null
          source: string
          started_at?: string
          status?: string
          triggered_by?: string | null
        }
        Update: {
          attempt?: number
          created_at?: string
          duration_ms?: number | null
          errors?: Json | null
          finished_at?: string | null
          id?: string
          metadata?: Json | null
          records_enriched?: number | null
          records_fetched?: number | null
          records_new?: number | null
          records_staged?: number | null
          source?: string
          started_at?: string
          status?: string
          triggered_by?: string | null
        }
        Relationships: []
      }
      pipeline_schedule: {
        Row: {
          cadence_minutes: number
          config: NonNullable<Json>
          consecutive_failures: number
          created_at: string
          enabled: boolean
          id: string
          last_error: string | null
          last_run_at: string | null
          last_status: string | null
          next_run_at: string
          source: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cadence_minutes?: number
          config?: NonNullable<Json>
          consecutive_failures?: number
          created_at?: string
          enabled?: boolean
          id?: string
          last_error?: string | null
          last_run_at?: string | null
          last_status?: string | null
          next_run_at?: string
          source: string
          updated_at?: string
        }
        Update: {
          cadence_minutes?: number
          config?: NonNullable<Json>
          consecutive_failures?: number
          created_at?: string
          enabled?: boolean
          id?: string
          last_error?: string | null
          last_run_at?: string | null
          last_status?: string | null
          next_run_at?: string
          source?: string
          updated_at?: string
        }
        Relationships: []
      }
      plan_alerts: {
        Row: {
          alert_type: string
          condition_config: NonNullable<Json>
          created_at: string | null
          id: string
          is_active: boolean | null
          last_triggered: string | null
          plan_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alert_type: string
          condition_config: NonNullable<Json>
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          last_triggered?: string | null
          plan_id?: string | null
          user_id: string
        }
        Update: {
          alert_type?: string
          condition_config?: NonNullable<Json>
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          last_triggered?: string | null
          plan_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_alerts_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "financial_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_comments: {
        Row: {
          comment: string
          created_at: string | null
          id: string
          plan_id: string
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          comment: string
          created_at?: string | null
          id?: string
          plan_id: string
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          comment?: string
          created_at?: string | null
          id?: string
          plan_id?: string
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "plan_comments_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "financial_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_milestones: {
        Row: {
          achievement_date: string | null
          created_at: string
          id: string
          milestone_name: string
          notes: string | null
          plan_id: string
          status: string | null
          target_amount: number | null
          target_date: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          achievement_date?: string | null
          created_at?: string
          id?: string
          milestone_name: string
          notes?: string | null
          plan_id: string
          status?: string | null
          target_amount?: number | null
          target_date: string
          updated_at?: string
        }
        Update: {
          achievement_date?: string | null
          created_at?: string
          id?: string
          milestone_name?: string
          notes?: string | null
          plan_id?: string
          status?: string | null
          target_amount?: number | null
          target_date?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_milestones_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "financial_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_recommendations: {
        Row: {
          created_at: string
          description: string
          estimated_cost: number | null
          expected_benefit: string | null
          id: string
          implementation_timeline: string | null
          plan_id: string
          priority: string
          recommendation_type: string
          status: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description: string
          estimated_cost?: number | null
          expected_benefit?: string | null
          id?: string
          implementation_timeline?: string | null
          plan_id: string
          priority: string
          recommendation_type: string
          status?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          estimated_cost?: number | null
          expected_benefit?: string | null
          id?: string
          implementation_timeline?: string | null
          plan_id?: string
          priority?: string
          recommendation_type?: string
          status?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_recommendations_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "financial_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_saved_views: {
        Row: {
          created_at: string | null
          filter_config: NonNullable<Json>
          id: string
          is_default: boolean | null
          updated_at: string | null
          user_id: string
          view_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          filter_config: NonNullable<Json>
          id?: string
          is_default?: boolean | null
          updated_at?: string | null
          user_id: string
          view_name: string
        }
        Update: {
          created_at?: string | null
          filter_config?: NonNullable<Json>
          id?: string
          is_default?: boolean | null
          updated_at?: string | null
          user_id?: string
          view_name?: string
        }
        Relationships: []
      }
      plan_tasks: {
        Row: {
          assigned_to: string | null
          completed_at: string | null
          created_at: string | null
          description: string | null
          due_date: string | null
          id: string
          plan_id: string
          priority: string | null
          status: string | null
          title: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          completed_at?: string | null
          created_at?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          plan_id: string
          priority?: string | null
          status?: string | null
          title: string
          updated_at?: string | null
        }
        Update: {
          assigned_to?: string | null
          completed_at?: string | null
          created_at?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          plan_id?: string
          priority?: string | null
          status?: string | null
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "plan_tasks_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "financial_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_templates: {
        Row: {
          created_at: string | null
          created_by: string | null
          id: string
          is_system: boolean | null
          template_data: NonNullable<Json>
          template_name: string
          template_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_system?: boolean | null
          template_data: NonNullable<Json>
          template_name: string
          template_type: string
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_system?: boolean | null
          template_data?: NonNullable<Json>
          template_name?: string
          template_type?: string
        }
        Relationships: []
      }
      plan_versions: {
        Row: {
          change_notes: string | null
          changed_by: string | null
          created_at: string | null
          id: string
          plan_data: NonNullable<Json>
          plan_id: string
          version_number: number
        }
        ComputedFields: never
        Insert: {
          change_notes?: string | null
          changed_by?: string | null
          created_at?: string | null
          id?: string
          plan_data: NonNullable<Json>
          plan_id: string
          version_number: number
        }
        Update: {
          change_notes?: string | null
          changed_by?: string | null
          created_at?: string | null
          id?: string
          plan_data?: NonNullable<Json>
          plan_id?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "plan_versions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "financial_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_config: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      platform_curated_watchlist: {
        Row: {
          alert_urgency_score: number | null
          asset_name: string | null
          asset_type: string | null
          catalyst_summary: string | null
          confidence_score: number | null
          entry_risk_level: string | null
          expires_at: string | null
          id: string
          momentum_score: number | null
          platform: string | null
          promoted_at: string
          promoted_by: string | null
          signals: Json | null
          source_id: string | null
          status: string
          support_resistance: string | null
          symbol: string
          trigger_type: string | null
          watchlist_reason: string | null
        }
        ComputedFields: never
        Insert: {
          alert_urgency_score?: number | null
          asset_name?: string | null
          asset_type?: string | null
          catalyst_summary?: string | null
          confidence_score?: number | null
          entry_risk_level?: string | null
          expires_at?: string | null
          id?: string
          momentum_score?: number | null
          platform?: string | null
          promoted_at?: string
          promoted_by?: string | null
          signals?: Json | null
          source_id?: string | null
          status?: string
          support_resistance?: string | null
          symbol: string
          trigger_type?: string | null
          watchlist_reason?: string | null
        }
        Update: {
          alert_urgency_score?: number | null
          asset_name?: string | null
          asset_type?: string | null
          catalyst_summary?: string | null
          confidence_score?: number | null
          entry_risk_level?: string | null
          expires_at?: string | null
          id?: string
          momentum_score?: number | null
          platform?: string | null
          promoted_at?: string
          promoted_by?: string | null
          signals?: Json | null
          source_id?: string | null
          status?: string
          support_resistance?: string | null
          symbol?: string
          trigger_type?: string | null
          watchlist_reason?: string | null
        }
        Relationships: []
      }
      platform_discovery_picks: {
        Row: {
          analyst_sentiment: Json | null
          asset_name: string | null
          asset_type: string | null
          catalysts: Json | null
          conviction: string | null
          discovery_bucket: string | null
          earnings_growth: Json | null
          id: string
          momentum_metrics: Json | null
          platform: string | null
          promoted_at: string
          promoted_by: string | null
          risks: Json | null
          score: number | null
          sector: string | null
          source_id: string | null
          status: string
          symbol: string | null
          thesis: string | null
          valuation_metrics: Json | null
          volatility_metrics: Json | null
        }
        ComputedFields: never
        Insert: {
          analyst_sentiment?: Json | null
          asset_name?: string | null
          asset_type?: string | null
          catalysts?: Json | null
          conviction?: string | null
          discovery_bucket?: string | null
          earnings_growth?: Json | null
          id?: string
          momentum_metrics?: Json | null
          platform?: string | null
          promoted_at?: string
          promoted_by?: string | null
          risks?: Json | null
          score?: number | null
          sector?: string | null
          source_id?: string | null
          status?: string
          symbol?: string | null
          thesis?: string | null
          valuation_metrics?: Json | null
          volatility_metrics?: Json | null
        }
        Update: {
          analyst_sentiment?: Json | null
          asset_name?: string | null
          asset_type?: string | null
          catalysts?: Json | null
          conviction?: string | null
          discovery_bucket?: string | null
          earnings_growth?: Json | null
          id?: string
          momentum_metrics?: Json | null
          platform?: string | null
          promoted_at?: string
          promoted_by?: string | null
          risks?: Json | null
          score?: number | null
          sector?: string | null
          source_id?: string | null
          status?: string
          symbol?: string | null
          thesis?: string | null
          valuation_metrics?: Json | null
          volatility_metrics?: Json | null
        }
        Relationships: []
      }
      platform_fund_analyses: {
        Row: {
          asset_class: string | null
          comparative_analysis: string | null
          cons: Json | null
          fee_analysis: Json | null
          fund_flows: Json | null
          fund_name: string
          fund_type: string | null
          historical_performance: Json | null
          holdings_concentration: Json | null
          id: string
          manager_performance: Json | null
          overall_score: number | null
          platform: string | null
          promoted_at: string
          promoted_by: string | null
          pros: Json | null
          region: string | null
          sector_exposure: Json | null
          source_id: string | null
          status: string
          suitable_investor_types: Json | null
          summary: string | null
          ticker: string
          trend_commentary: string | null
          volatility_metrics: Json | null
        }
        ComputedFields: never
        Insert: {
          asset_class?: string | null
          comparative_analysis?: string | null
          cons?: Json | null
          fee_analysis?: Json | null
          fund_flows?: Json | null
          fund_name: string
          fund_type?: string | null
          historical_performance?: Json | null
          holdings_concentration?: Json | null
          id?: string
          manager_performance?: Json | null
          overall_score?: number | null
          platform?: string | null
          promoted_at?: string
          promoted_by?: string | null
          pros?: Json | null
          region?: string | null
          sector_exposure?: Json | null
          source_id?: string | null
          status?: string
          suitable_investor_types?: Json | null
          summary?: string | null
          ticker: string
          trend_commentary?: string | null
          volatility_metrics?: Json | null
        }
        Update: {
          asset_class?: string | null
          comparative_analysis?: string | null
          cons?: Json | null
          fee_analysis?: Json | null
          fund_flows?: Json | null
          fund_name?: string
          fund_type?: string | null
          historical_performance?: Json | null
          holdings_concentration?: Json | null
          id?: string
          manager_performance?: Json | null
          overall_score?: number | null
          platform?: string | null
          promoted_at?: string
          promoted_by?: string | null
          pros?: Json | null
          region?: string | null
          sector_exposure?: Json | null
          source_id?: string | null
          status?: string
          suitable_investor_types?: Json | null
          summary?: string | null
          ticker?: string
          trend_commentary?: string | null
          volatility_metrics?: Json | null
        }
        Relationships: []
      }
      platform_investor_segments: {
        Row: {
          behavioural_signals: Json | null
          engagement_score: number | null
          id: string
          platform: string | null
          primary_segment: string
          promoted_at: string
          promoted_by: string | null
          recommended_alerts: Json | null
          recommended_assets: Json | null
          recommended_content: Json | null
          recommended_portfolios: Json | null
          recommended_watchlists: Json | null
          risk_tolerance: string | null
          secondary_segments: Json | null
          segment_confidence: number | null
          source_id: string | null
          status: string
          summary: string | null
        }
        ComputedFields: never
        Insert: {
          behavioural_signals?: Json | null
          engagement_score?: number | null
          id?: string
          platform?: string | null
          primary_segment: string
          promoted_at?: string
          promoted_by?: string | null
          recommended_alerts?: Json | null
          recommended_assets?: Json | null
          recommended_content?: Json | null
          recommended_portfolios?: Json | null
          recommended_watchlists?: Json | null
          risk_tolerance?: string | null
          secondary_segments?: Json | null
          segment_confidence?: number | null
          source_id?: string | null
          status?: string
          summary?: string | null
        }
        Update: {
          behavioural_signals?: Json | null
          engagement_score?: number | null
          id?: string
          platform?: string | null
          primary_segment?: string
          promoted_at?: string
          promoted_by?: string | null
          recommended_alerts?: Json | null
          recommended_assets?: Json | null
          recommended_content?: Json | null
          recommended_portfolios?: Json | null
          recommended_watchlists?: Json | null
          risk_tolerance?: string | null
          secondary_segments?: Json | null
          segment_confidence?: number | null
          source_id?: string | null
          status?: string
          summary?: string | null
        }
        Relationships: []
      }
      platform_permissions: {
        Row: {
          can_access_analytics: boolean | null
          can_access_automation: boolean | null
          can_access_business_platform: boolean | null
          can_access_calendar: boolean | null
          can_access_chat: boolean | null
          can_access_crm: boolean | null
          can_access_dashboard: boolean | null
          can_access_document_generator: boolean | null
          can_access_finance_platform: boolean | null
          can_access_investor_platform: boolean | null
          can_access_payroll: boolean | null
          can_access_projects: boolean | null
          can_access_revenue: boolean | null
          can_access_security: boolean | null
          can_access_tasks: boolean | null
          can_access_team_management: boolean | null
          created_at: string
          finance_ai_analyst: boolean | null
          finance_ai_chatbot: boolean | null
          finance_automation: boolean | null
          finance_benchmarking_trends: boolean | null
          finance_calendar: boolean | null
          finance_client_management: boolean | null
          finance_client_onboarding: boolean | null
          finance_compliance: boolean | null
          finance_crm: boolean | null
          finance_dashboard: boolean | null
          finance_document_generator: boolean | null
          finance_financial_planning: boolean | null
          finance_fund_database: boolean | null
          finance_goal_planning: boolean | null
          finance_investment_analysis: boolean | null
          finance_market_commentary: boolean | null
          finance_market_data: boolean | null
          finance_model_portfolios: boolean | null
          finance_opportunities: boolean | null
          finance_payroll: boolean | null
          finance_portfolio_management: boolean | null
          finance_practice_management: boolean | null
          finance_reports: boolean | null
          finance_risk_assessment: boolean | null
          finance_scenario_analysis: boolean | null
          finance_screeners: boolean | null
          finance_security: boolean | null
          finance_stocks_crypto: boolean | null
          finance_watchlists: boolean | null
          id: string
          investor_ai_analyst: boolean | null
          investor_analysis_reports: boolean | null
          investor_benchmarking_trends: boolean | null
          investor_dashboard: boolean | null
          investor_fund_database: boolean | null
          investor_learning_hub: boolean | null
          investor_market_commentary: boolean | null
          investor_market_data_hub: boolean | null
          investor_model_portfolios: boolean | null
          investor_newsletters: boolean | null
          investor_opportunities: boolean | null
          investor_research_reports: boolean | null
          investor_risk_compliance: boolean | null
          investor_screeners: boolean | null
          investor_signals_alerts: boolean | null
          investor_stocks_crypto: boolean | null
          investor_tasks: boolean | null
          investor_tools_calculators: boolean | null
          investor_watchlists: boolean | null
          organization_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          can_access_analytics?: boolean | null
          can_access_automation?: boolean | null
          can_access_business_platform?: boolean | null
          can_access_calendar?: boolean | null
          can_access_chat?: boolean | null
          can_access_crm?: boolean | null
          can_access_dashboard?: boolean | null
          can_access_document_generator?: boolean | null
          can_access_finance_platform?: boolean | null
          can_access_investor_platform?: boolean | null
          can_access_payroll?: boolean | null
          can_access_projects?: boolean | null
          can_access_revenue?: boolean | null
          can_access_security?: boolean | null
          can_access_tasks?: boolean | null
          can_access_team_management?: boolean | null
          created_at?: string
          finance_ai_analyst?: boolean | null
          finance_ai_chatbot?: boolean | null
          finance_automation?: boolean | null
          finance_benchmarking_trends?: boolean | null
          finance_calendar?: boolean | null
          finance_client_management?: boolean | null
          finance_client_onboarding?: boolean | null
          finance_compliance?: boolean | null
          finance_crm?: boolean | null
          finance_dashboard?: boolean | null
          finance_document_generator?: boolean | null
          finance_financial_planning?: boolean | null
          finance_fund_database?: boolean | null
          finance_goal_planning?: boolean | null
          finance_investment_analysis?: boolean | null
          finance_market_commentary?: boolean | null
          finance_market_data?: boolean | null
          finance_model_portfolios?: boolean | null
          finance_opportunities?: boolean | null
          finance_payroll?: boolean | null
          finance_portfolio_management?: boolean | null
          finance_practice_management?: boolean | null
          finance_reports?: boolean | null
          finance_risk_assessment?: boolean | null
          finance_scenario_analysis?: boolean | null
          finance_screeners?: boolean | null
          finance_security?: boolean | null
          finance_stocks_crypto?: boolean | null
          finance_watchlists?: boolean | null
          id?: string
          investor_ai_analyst?: boolean | null
          investor_analysis_reports?: boolean | null
          investor_benchmarking_trends?: boolean | null
          investor_dashboard?: boolean | null
          investor_fund_database?: boolean | null
          investor_learning_hub?: boolean | null
          investor_market_commentary?: boolean | null
          investor_market_data_hub?: boolean | null
          investor_model_portfolios?: boolean | null
          investor_newsletters?: boolean | null
          investor_opportunities?: boolean | null
          investor_research_reports?: boolean | null
          investor_risk_compliance?: boolean | null
          investor_screeners?: boolean | null
          investor_signals_alerts?: boolean | null
          investor_stocks_crypto?: boolean | null
          investor_tasks?: boolean | null
          investor_tools_calculators?: boolean | null
          investor_watchlists?: boolean | null
          organization_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          can_access_analytics?: boolean | null
          can_access_automation?: boolean | null
          can_access_business_platform?: boolean | null
          can_access_calendar?: boolean | null
          can_access_chat?: boolean | null
          can_access_crm?: boolean | null
          can_access_dashboard?: boolean | null
          can_access_document_generator?: boolean | null
          can_access_finance_platform?: boolean | null
          can_access_investor_platform?: boolean | null
          can_access_payroll?: boolean | null
          can_access_projects?: boolean | null
          can_access_revenue?: boolean | null
          can_access_security?: boolean | null
          can_access_tasks?: boolean | null
          can_access_team_management?: boolean | null
          created_at?: string
          finance_ai_analyst?: boolean | null
          finance_ai_chatbot?: boolean | null
          finance_automation?: boolean | null
          finance_benchmarking_trends?: boolean | null
          finance_calendar?: boolean | null
          finance_client_management?: boolean | null
          finance_client_onboarding?: boolean | null
          finance_compliance?: boolean | null
          finance_crm?: boolean | null
          finance_dashboard?: boolean | null
          finance_document_generator?: boolean | null
          finance_financial_planning?: boolean | null
          finance_fund_database?: boolean | null
          finance_goal_planning?: boolean | null
          finance_investment_analysis?: boolean | null
          finance_market_commentary?: boolean | null
          finance_market_data?: boolean | null
          finance_model_portfolios?: boolean | null
          finance_opportunities?: boolean | null
          finance_payroll?: boolean | null
          finance_portfolio_management?: boolean | null
          finance_practice_management?: boolean | null
          finance_reports?: boolean | null
          finance_risk_assessment?: boolean | null
          finance_scenario_analysis?: boolean | null
          finance_screeners?: boolean | null
          finance_security?: boolean | null
          finance_stocks_crypto?: boolean | null
          finance_watchlists?: boolean | null
          id?: string
          investor_ai_analyst?: boolean | null
          investor_analysis_reports?: boolean | null
          investor_benchmarking_trends?: boolean | null
          investor_dashboard?: boolean | null
          investor_fund_database?: boolean | null
          investor_learning_hub?: boolean | null
          investor_market_commentary?: boolean | null
          investor_market_data_hub?: boolean | null
          investor_model_portfolios?: boolean | null
          investor_newsletters?: boolean | null
          investor_opportunities?: boolean | null
          investor_research_reports?: boolean | null
          investor_risk_compliance?: boolean | null
          investor_screeners?: boolean | null
          investor_signals_alerts?: boolean | null
          investor_stocks_crypto?: boolean | null
          investor_tasks?: boolean | null
          investor_tools_calculators?: boolean | null
          investor_watchlists?: boolean | null
          organization_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      portfolio_benchmarks: {
        Row: {
          ai_analysis: string | null
          benchmark_name: string
          comparison_data: NonNullable<Json>
          created_at: string | null
          id: string
          portfolio_id: string | null
        }
        ComputedFields: never
        Insert: {
          ai_analysis?: string | null
          benchmark_name: string
          comparison_data: NonNullable<Json>
          created_at?: string | null
          id?: string
          portfolio_id?: string | null
        }
        Update: {
          ai_analysis?: string | null
          benchmark_name?: string
          comparison_data?: NonNullable<Json>
          created_at?: string | null
          id?: string
          portfolio_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "portfolio_benchmarks_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "user_portfolios"
            referencedColumns: ["id"]
          },
        ]
      }
      portfolio_holdings: {
        Row: {
          allocation_percentage: number | null
          asset_name: string
          asset_type: string
          client_id: string
          created_at: string
          current_value: number | null
          id: string
          purchase_date: string | null
          purchase_price: number | null
          quantity: number | null
          symbol: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allocation_percentage?: number | null
          asset_name: string
          asset_type: string
          client_id: string
          created_at?: string
          current_value?: number | null
          id?: string
          purchase_date?: string | null
          purchase_price?: number | null
          quantity?: number | null
          symbol?: string | null
          updated_at?: string
        }
        Update: {
          allocation_percentage?: number | null
          asset_name?: string
          asset_type?: string
          client_id?: string
          created_at?: string
          current_value?: number | null
          id?: string
          purchase_date?: string | null
          purchase_price?: number | null
          quantity?: number | null
          symbol?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "portfolio_holdings_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      portfolio_review_drafts: {
        Row: {
          ai_draft: Json | null
          analytics: Json | null
          internal_notes: string | null
          request_id: string
          updated_at: string
          updated_by: string | null
          working: Json | null
        }
        ComputedFields: never
        Insert: {
          ai_draft?: Json | null
          analytics?: Json | null
          internal_notes?: string | null
          request_id: string
          updated_at?: string
          updated_by?: string | null
          working?: Json | null
        }
        Update: {
          ai_draft?: Json | null
          analytics?: Json | null
          internal_notes?: string | null
          request_id?: string
          updated_at?: string
          updated_by?: string | null
          working?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "portfolio_review_drafts_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: true
            referencedRelation: "portfolio_review_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      portfolio_review_messages: {
        Row: {
          body: string
          created_at: string
          id: string
          request_id: string
          sender_id: string
          sender_role: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          request_id: string
          sender_id?: string
          sender_role: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          request_id?: string
          sender_id?: string
          sender_role?: string
        }
        Relationships: [
          {
            foreignKeyName: "portfolio_review_messages_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "portfolio_review_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      portfolio_review_requests: {
        Row: {
          analyst_name: string | null
          assigned_to: string | null
          base_currency: string
          constraints: string | null
          created_at: string
          delivered_at: string | null
          holdings: NonNullable<Json>
          id: string
          income_need: string | null
          objectives: string | null
          review: Json | null
          risk_profile: string | null
          source_file_name: string | null
          status: string
          time_horizon: string | null
          title: string
          total_value: number | null
          updated_at: string
          user_feedback: string | null
          user_id: string
          user_rating: number | null
        }
        ComputedFields: never
        Insert: {
          analyst_name?: string | null
          assigned_to?: string | null
          base_currency?: string
          constraints?: string | null
          created_at?: string
          delivered_at?: string | null
          holdings?: NonNullable<Json>
          id?: string
          income_need?: string | null
          objectives?: string | null
          review?: Json | null
          risk_profile?: string | null
          source_file_name?: string | null
          status?: string
          time_horizon?: string | null
          title: string
          total_value?: number | null
          updated_at?: string
          user_feedback?: string | null
          user_id?: string
          user_rating?: number | null
        }
        Update: {
          analyst_name?: string | null
          assigned_to?: string | null
          base_currency?: string
          constraints?: string | null
          created_at?: string
          delivered_at?: string | null
          holdings?: NonNullable<Json>
          id?: string
          income_need?: string | null
          objectives?: string | null
          review?: Json | null
          risk_profile?: string | null
          source_file_name?: string | null
          status?: string
          time_horizon?: string | null
          title?: string
          total_value?: number | null
          updated_at?: string
          user_feedback?: string | null
          user_id?: string
          user_rating?: number | null
        }
        Relationships: []
      }
      portfolio_watchlist: {
        Row: {
          affected_clients: number | null
          asset_name: string
          created_at: string | null
          current_price: number | null
          daily_change: number | null
          daily_change_percent: number | null
          id: string
          last_updated: string | null
          platform: string | null
          symbol: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          affected_clients?: number | null
          asset_name: string
          created_at?: string | null
          current_price?: number | null
          daily_change?: number | null
          daily_change_percent?: number | null
          id?: string
          last_updated?: string | null
          platform?: string | null
          symbol: string
          user_id?: string | null
        }
        Update: {
          affected_clients?: number | null
          asset_name?: string
          created_at?: string | null
          current_price?: number | null
          daily_change?: number | null
          daily_change_percent?: number | null
          id?: string
          last_updated?: string | null
          platform?: string | null
          symbol?: string
          user_id?: string | null
        }
        Relationships: []
      }
      premium_report_orders: {
        Row: {
          access_agreed_at: string
          amount_pence: number
          created_at: string
          discount_percent: number
          email: string | null
          id: string
          list_price_pence: number
          paid_at: string | null
          report_id: string
          status: string
          stripe_session_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          access_agreed_at: string
          amount_pence: number
          created_at?: string
          discount_percent?: number
          email?: string | null
          id?: string
          list_price_pence: number
          paid_at?: string | null
          report_id: string
          status?: string
          stripe_session_id: string
          user_id?: string | null
        }
        Update: {
          access_agreed_at?: string
          amount_pence?: number
          created_at?: string
          discount_percent?: number
          email?: string | null
          id?: string
          list_price_pence?: number
          paid_at?: string | null
          report_id?: string
          status?: string
          stripe_session_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "premium_report_orders_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "premium_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      premium_reports: {
        Row: {
          author_name: string | null
          category: string | null
          contents: string[]
          cover_path: string | null
          created_at: string
          created_by: string | null
          file_path: string
          id: string
          page_count: number | null
          price_pence: number
          published_at: string | null
          report_date: string | null
          status: string
          subscriber_discount_percent: number
          summary: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_name?: string | null
          category?: string | null
          contents?: string[]
          cover_path?: string | null
          created_at?: string
          created_by?: string | null
          file_path: string
          id?: string
          page_count?: number | null
          price_pence: number
          published_at?: string | null
          report_date?: string | null
          status?: string
          subscriber_discount_percent: number
          summary?: string
          title: string
          updated_at?: string
        }
        Update: {
          author_name?: string | null
          category?: string | null
          contents?: string[]
          cover_path?: string | null
          created_at?: string
          created_by?: string | null
          file_path?: string
          id?: string
          page_count?: number | null
          price_pence?: number
          published_at?: string | null
          report_date?: string | null
          status?: string
          subscriber_discount_percent?: number
          summary?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      projects: {
        Row: {
          assigned_to: string[] | null
          attachments: Json | null
          budget: number | null
          completed_date: string | null
          created_at: string | null
          deadline: string
          description: string | null
          id: string
          milestones: Json | null
          notes: string | null
          priority: string
          progress: number
          project_name: string
          start_date: string | null
          status: string
          tags: string[] | null
          team_size: number | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string[] | null
          attachments?: Json | null
          budget?: number | null
          completed_date?: string | null
          created_at?: string | null
          deadline: string
          description?: string | null
          id?: string
          milestones?: Json | null
          notes?: string | null
          priority?: string
          progress?: number
          project_name: string
          start_date?: string | null
          status?: string
          tags?: string[] | null
          team_size?: number | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          assigned_to?: string[] | null
          attachments?: Json | null
          budget?: number | null
          completed_date?: string | null
          created_at?: string | null
          deadline?: string
          description?: string | null
          id?: string
          milestones?: Json | null
          notes?: string | null
          priority?: string
          progress?: number
          project_name?: string
          start_date?: string | null
          status?: string
          tags?: string[] | null
          team_size?: number | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      provider_cache: {
        Row: {
          body: string
          created_at: string
          endpoint: string | null
          expires_at: string
          fn: string | null
          key: string
          provider: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          endpoint?: string | null
          expires_at: string
          fn?: string | null
          key: string
          provider: string
        }
        Update: {
          body?: string
          created_at?: string
          endpoint?: string | null
          expires_at?: string
          fn?: string | null
          key?: string
          provider?: string
        }
        Relationships: []
      }
      purchasable_reports: {
        Row: {
          author_name: string | null
          author_title: string | null
          category: string | null
          charts_data: Json | null
          content_images: string[] | null
          created_at: string
          currency: string
          description: string | null
          download_count: number | null
          featured: boolean | null
          file_path: string
          id: string
          is_published: boolean | null
          key_insights: string[] | null
          page_count: number | null
          preview_images: string[] | null
          price_cents: number
          reading_time: string | null
          stripe_price_id: string | null
          tags: string[] | null
          teaser_content: string | null
          thumbnail_url: string | null
          title: string
          updated_at: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          author_name?: string | null
          author_title?: string | null
          category?: string | null
          charts_data?: Json | null
          content_images?: string[] | null
          created_at?: string
          currency?: string
          description?: string | null
          download_count?: number | null
          featured?: boolean | null
          file_path: string
          id?: string
          is_published?: boolean | null
          key_insights?: string[] | null
          page_count?: number | null
          preview_images?: string[] | null
          price_cents?: number
          reading_time?: string | null
          stripe_price_id?: string | null
          tags?: string[] | null
          teaser_content?: string | null
          thumbnail_url?: string | null
          title: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Update: {
          author_name?: string | null
          author_title?: string | null
          category?: string | null
          charts_data?: Json | null
          content_images?: string[] | null
          created_at?: string
          currency?: string
          description?: string | null
          download_count?: number | null
          featured?: boolean | null
          file_path?: string
          id?: string
          is_published?: boolean | null
          key_insights?: string[] | null
          page_count?: number | null
          preview_images?: string[] | null
          price_cents?: number
          reading_time?: string | null
          stripe_price_id?: string | null
          tags?: string[] | null
          teaser_content?: string | null
          thumbnail_url?: string | null
          title?: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Relationships: []
      }
      push_notification_logs: {
        Row: {
          created_at: string
          id: string
          message: string
          notification_type: string
          onesignal_id: string | null
          recipients_count: number | null
          sent_by: string | null
          target_type: string
          target_user_ids: string[] | null
          title: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          notification_type?: string
          onesignal_id?: string | null
          recipients_count?: number | null
          sent_by?: string | null
          target_type?: string
          target_user_ids?: string[] | null
          title: string
          url?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          notification_type?: string
          onesignal_id?: string | null
          recipients_count?: number | null
          sent_by?: string | null
          target_type?: string
          target_user_ids?: string[] | null
          title?: string
          url?: string | null
        }
        Relationships: []
      }
      realtime_investment_alerts: {
        Row: {
          actionable_summary: string | null
          alert_category: string
          asset_name: string | null
          asset_type: string | null
          catalyst_explanation: string | null
          classification: string
          confidence_score: number
          created_at: string
          expires_at: string | null
          id: string
          risk_disclaimer: string | null
          signals: Json | null
          source_refs: Json | null
          status: string
          symbol: string
          target_platform: string | null
          updated_at: string
          urgency_rating: string
        }
        ComputedFields: never
        Insert: {
          actionable_summary?: string | null
          alert_category: string
          asset_name?: string | null
          asset_type?: string | null
          catalyst_explanation?: string | null
          classification: string
          confidence_score?: number
          created_at?: string
          expires_at?: string | null
          id?: string
          risk_disclaimer?: string | null
          signals?: Json | null
          source_refs?: Json | null
          status?: string
          symbol: string
          target_platform?: string | null
          updated_at?: string
          urgency_rating?: string
        }
        Update: {
          actionable_summary?: string | null
          alert_category?: string
          asset_name?: string | null
          asset_type?: string | null
          catalyst_explanation?: string | null
          classification?: string
          confidence_score?: number
          created_at?: string
          expires_at?: string | null
          id?: string
          risk_disclaimer?: string | null
          signals?: Json | null
          source_refs?: Json | null
          status?: string
          symbol?: string
          target_platform?: string | null
          updated_at?: string
          urgency_rating?: string
        }
        Relationships: []
      }
      regulatory_updates: {
        Row: {
          ai_generated: boolean | null
          category: string
          content: string
          created_at: string | null
          file_path: string | null
          id: string
          source: string | null
          summary: string
          title: string
          update_date: string | null
        }
        ComputedFields: never
        Insert: {
          ai_generated?: boolean | null
          category: string
          content: string
          created_at?: string | null
          file_path?: string | null
          id?: string
          source?: string | null
          summary: string
          title: string
          update_date?: string | null
        }
        Update: {
          ai_generated?: boolean | null
          category?: string
          content?: string
          created_at?: string | null
          file_path?: string | null
          id?: string
          source?: string | null
          summary?: string
          title?: string
          update_date?: string | null
        }
        Relationships: []
      }
      report_access_requests: {
        Row: {
          category: string | null
          company: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          ip_address: string | null
          job_title: string | null
          notes: string | null
          phone: string | null
          reason: string | null
          report_id: string | null
          report_title: string | null
          source_page: string | null
          status: string
          updated_at: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          company?: string | null
          created_at?: string
          email: string
          full_name: string
          id?: string
          ip_address?: string | null
          job_title?: string | null
          notes?: string | null
          phone?: string | null
          reason?: string | null
          report_id?: string | null
          report_title?: string | null
          source_page?: string | null
          status?: string
          updated_at?: string
          user_agent?: string | null
        }
        Update: {
          category?: string | null
          company?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          ip_address?: string | null
          job_title?: string | null
          notes?: string | null
          phone?: string | null
          reason?: string | null
          report_id?: string | null
          report_title?: string | null
          source_page?: string | null
          status?: string
          updated_at?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      report_purchases: {
        Row: {
          amount_paid: number
          currency: string
          email: string | null
          id: string
          purchased_at: string
          report_id: string | null
          status: string
          stripe_checkout_session_id: string | null
          stripe_payment_intent_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_paid: number
          currency?: string
          email?: string | null
          id?: string
          purchased_at?: string
          report_id?: string | null
          status?: string
          stripe_checkout_session_id?: string | null
          stripe_payment_intent_id?: string | null
          user_id?: string | null
        }
        Update: {
          amount_paid?: number
          currency?: string
          email?: string | null
          id?: string
          purchased_at?: string
          report_id?: string | null
          status?: string
          stripe_checkout_session_id?: string | null
          stripe_payment_intent_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "report_purchases_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "purchasable_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          created_at: string | null
          description: string | null
          file_path: string
          id: string
          platform: string
          published_date: string | null
          report_category: string | null
          report_type: string
          target_user_id: string | null
          thumbnail_url: string | null
          title: string
          updated_at: string | null
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          file_path: string
          id?: string
          platform: string
          published_date?: string | null
          report_category?: string | null
          report_type: string
          target_user_id?: string | null
          thumbnail_url?: string | null
          title: string
          updated_at?: string | null
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          file_path?: string
          id?: string
          platform?: string
          published_date?: string | null
          report_category?: string | null
          report_type?: string
          target_user_id?: string | null
          thumbnail_url?: string | null
          title?: string
          updated_at?: string | null
          uploaded_by?: string | null
        }
        Relationships: []
      }
      research_change_log: {
        Row: {
          asset_id: string
          asset_type: string
          change_summary: string
          change_type: string
          created_at: string
          id: string
          new_values: Json | null
          previous_values: Json | null
          report_id: string | null
          significance: string | null
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          asset_type: string
          change_summary: string
          change_type: string
          created_at?: string
          id?: string
          new_values?: Json | null
          previous_values?: Json | null
          report_id?: string | null
          significance?: string | null
        }
        Update: {
          asset_id?: string
          asset_type?: string
          change_summary?: string
          change_type?: string
          created_at?: string
          id?: string
          new_values?: Json | null
          previous_values?: Json | null
          report_id?: string | null
          significance?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "research_change_log_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "asset_research_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      research_generation_queue: {
        Row: {
          asset_data: Json | null
          asset_id: string
          asset_name: string
          asset_symbol: string | null
          asset_type: string
          completed_at: string | null
          created_at: string
          error_message: string | null
          id: string
          priority: number | null
          retry_count: number | null
          scheduled_for: string | null
          started_at: string | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          asset_data?: Json | null
          asset_id: string
          asset_name: string
          asset_symbol?: string | null
          asset_type: string
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          priority?: number | null
          retry_count?: number | null
          scheduled_for?: string | null
          started_at?: string | null
          status?: string | null
        }
        Update: {
          asset_data?: Json | null
          asset_id?: string
          asset_name?: string
          asset_symbol?: string | null
          asset_type?: string
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          priority?: number | null
          retry_count?: number | null
          scheduled_for?: string | null
          started_at?: string | null
          status?: string | null
        }
        Relationships: []
      }
      research_scraper_schedules: {
        Row: {
          asset_type: string
          created_at: string
          created_by: string
          enabled: boolean
          extra_urls: string[]
          frequency_hours: number
          id: string
          last_run_at: string | null
          last_run_error: string | null
          last_run_status: string | null
          next_run_at: string
          ticker: string | null
          topic: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          asset_type: string
          created_at?: string
          created_by: string
          enabled?: boolean
          extra_urls?: string[]
          frequency_hours?: number
          id?: string
          last_run_at?: string | null
          last_run_error?: string | null
          last_run_status?: string | null
          next_run_at?: string
          ticker?: string | null
          topic: string
          updated_at?: string
        }
        Update: {
          asset_type?: string
          created_at?: string
          created_by?: string
          enabled?: boolean
          extra_urls?: string[]
          frequency_hours?: number
          id?: string
          last_run_at?: string | null
          last_run_error?: string | null
          last_run_status?: string | null
          next_run_at?: string
          ticker?: string | null
          topic?: string
          updated_at?: string
        }
        Relationships: []
      }
      risk_assessment_reports: {
        Row: {
          created_at: string | null
          id: string
          report_data: NonNullable<Json>
          report_name: string
          report_type: string
          summary: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          report_data: NonNullable<Json>
          report_name: string
          report_type: string
          summary?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          report_data?: NonNullable<Json>
          report_name?: string
          report_type?: string
          summary?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      roles: {
        Row: {
          created_at: string | null
          department: string
          id: string
          permissions_schema: NonNullable<Json>
          role_name: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          department: string
          id?: string
          permissions_schema?: NonNullable<Json>
          role_name: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          department?: string
          id?: string
          permissions_schema?: NonNullable<Json>
          role_name?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      scraped_companies: {
        Row: {
          company_name: string
          company_number: string
          company_status: string | null
          created_at: string
          id: string
          incorporation_date: string | null
          registered_address: string | null
          scrape_id: string | null
          sic_codes: string[] | null
        }
        ComputedFields: never
        Insert: {
          company_name: string
          company_number: string
          company_status?: string | null
          created_at?: string
          id?: string
          incorporation_date?: string | null
          registered_address?: string | null
          scrape_id?: string | null
          sic_codes?: string[] | null
        }
        Update: {
          company_name?: string
          company_number?: string
          company_status?: string | null
          created_at?: string
          id?: string
          incorporation_date?: string | null
          registered_address?: string | null
          scrape_id?: string | null
          sic_codes?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "scraped_companies_scrape_id_fkey"
            columns: ["scrape_id"]
            isOneToOne: false
            referencedRelation: "companies_house_scrapes"
            referencedColumns: ["id"]
          },
        ]
      }
      scraped_officers: {
        Row: {
          appointed_date: string | null
          company_id: string | null
          correspondence_address: string | null
          created_at: string
          date_of_birth_month: number | null
          date_of_birth_year: number | null
          full_name: string
          id: string
          nationality: string | null
          officer_role: string
          resigned_date: string | null
          scrape_id: string | null
        }
        ComputedFields: never
        Insert: {
          appointed_date?: string | null
          company_id?: string | null
          correspondence_address?: string | null
          created_at?: string
          date_of_birth_month?: number | null
          date_of_birth_year?: number | null
          full_name: string
          id?: string
          nationality?: string | null
          officer_role: string
          resigned_date?: string | null
          scrape_id?: string | null
        }
        Update: {
          appointed_date?: string | null
          company_id?: string | null
          correspondence_address?: string | null
          created_at?: string
          date_of_birth_month?: number | null
          date_of_birth_year?: number | null
          full_name?: string
          id?: string
          nationality?: string | null
          officer_role?: string
          resigned_date?: string | null
          scrape_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "scraped_officers_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "scraped_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scraped_officers_scrape_id_fkey"
            columns: ["scrape_id"]
            isOneToOne: false
            referencedRelation: "companies_house_scrapes"
            referencedColumns: ["id"]
          },
        ]
      }
      secure_vault: {
        Row: {
          access_count: number | null
          category: string | null
          created_at: string
          encrypted_data: string
          id: string
          last_accessed: string | null
          metadata: Json | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_count?: number | null
          category?: string | null
          created_at?: string
          encrypted_data: string
          id?: string
          last_accessed?: string | null
          metadata?: Json | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          access_count?: number | null
          category?: string | null
          created_at?: string
          encrypted_data?: string
          id?: string
          last_accessed?: string | null
          metadata?: Json | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      security_anomalies: {
        Row: {
          anomaly_type: string
          created_at: string
          description: string
          details: Json | null
          detected_at: string
          id: string
          resolved_at: string | null
          resolved_by: string | null
          scan_id: string | null
          severity: string
          status: string
          title: string
          user_email: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          anomaly_type: string
          created_at?: string
          description: string
          details?: Json | null
          detected_at?: string
          id?: string
          resolved_at?: string | null
          resolved_by?: string | null
          scan_id?: string | null
          severity?: string
          status?: string
          title: string
          user_email?: string | null
          user_id?: string | null
        }
        Update: {
          anomaly_type?: string
          created_at?: string
          description?: string
          details?: Json | null
          detected_at?: string
          id?: string
          resolved_at?: string | null
          resolved_by?: string | null
          scan_id?: string | null
          severity?: string
          status?: string
          title?: string
          user_email?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      security_policies: {
        Row: {
          compliance_frameworks: string[] | null
          created_at: string
          description: string | null
          id: string
          last_reviewed: string | null
          policy_name: string
          policy_type: string
          status: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          compliance_frameworks?: string[] | null
          created_at?: string
          description?: string | null
          id?: string
          last_reviewed?: string | null
          policy_name: string
          policy_type: string
          status?: string | null
          updated_at?: string
        }
        Update: {
          compliance_frameworks?: string[] | null
          created_at?: string
          description?: string | null
          id?: string
          last_reviewed?: string | null
          policy_name?: string
          policy_type?: string
          status?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      seller_submissions: {
        Row: {
          admin_notes: string | null
          asset_class: string
          confirmed_at: string
          contact_preference: string | null
          created_at: string
          details: NonNullable<Json>
          files: NonNullable<Json>
          id: string
          ip_hash: string | null
          price_expectation: string | null
          reference: string
          seller_company: string | null
          seller_email: string
          seller_location: string
          seller_name: string
          seller_phone: string
          seller_type: string
          status: string
          timescale: string | null
          title: string
          updated_at: string
          upload_token: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          asset_class: string
          confirmed_at?: string
          contact_preference?: string | null
          created_at?: string
          details?: NonNullable<Json>
          files?: NonNullable<Json>
          id?: string
          ip_hash?: string | null
          price_expectation?: string | null
          reference: string
          seller_company?: string | null
          seller_email: string
          seller_location: string
          seller_name: string
          seller_phone: string
          seller_type: string
          status?: string
          timescale?: string | null
          title: string
          updated_at?: string
          upload_token?: string
        }
        Update: {
          admin_notes?: string | null
          asset_class?: string
          confirmed_at?: string
          contact_preference?: string | null
          created_at?: string
          details?: NonNullable<Json>
          files?: NonNullable<Json>
          id?: string
          ip_hash?: string | null
          price_expectation?: string | null
          reference?: string
          seller_company?: string | null
          seller_email?: string
          seller_location?: string
          seller_name?: string
          seller_phone?: string
          seller_type?: string
          status?: string
          timescale?: string | null
          title?: string
          updated_at?: string
          upload_token?: string
        }
        Relationships: []
      }
      site_chat_messages: {
        Row: {
          content: string
          created_at: string
          id: number
          meta: NonNullable<Json>
          page: string | null
          role: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: never
          meta?: NonNullable<Json>
          page?: string | null
          role: string
          session_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: never
          meta?: NonNullable<Json>
          page?: string | null
          role?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "site_chat_messages_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "site_chat_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      site_chat_sessions: {
        Row: {
          admin_notes: string | null
          asset_classes: string[]
          budget: string | null
          contact_consent_at: string | null
          created_at: string
          device: string | null
          experience: string | null
          first_page: string | null
          id: string
          ip_hash: string | null
          last_at: string
          message_count: number
          referrer: string | null
          score: number
          side: string | null
          status: string
          summary: string | null
          timescale: string | null
          token: string
          visitor_email: string | null
          visitor_name: string | null
          visitor_phone: string | null
          wants: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          asset_classes?: string[]
          budget?: string | null
          contact_consent_at?: string | null
          created_at?: string
          device?: string | null
          experience?: string | null
          first_page?: string | null
          id?: string
          ip_hash?: string | null
          last_at?: string
          message_count?: number
          referrer?: string | null
          score?: number
          side?: string | null
          status?: string
          summary?: string | null
          timescale?: string | null
          token?: string
          visitor_email?: string | null
          visitor_name?: string | null
          visitor_phone?: string | null
          wants?: string | null
        }
        Update: {
          admin_notes?: string | null
          asset_classes?: string[]
          budget?: string | null
          contact_consent_at?: string | null
          created_at?: string
          device?: string | null
          experience?: string | null
          first_page?: string | null
          id?: string
          ip_hash?: string | null
          last_at?: string
          message_count?: number
          referrer?: string | null
          score?: number
          side?: string | null
          status?: string
          summary?: string | null
          timescale?: string | null
          token?: string
          visitor_email?: string | null
          visitor_name?: string | null
          visitor_phone?: string | null
          wants?: string | null
        }
        Relationships: []
      }
      sourcing_sites: {
        Row: {
          categories: string[]
          checked_at: string
          checks: NonNullable<Json>
          company: string | null
          company_number: string | null
          created_at: string
          decided_at: string | null
          decided_by: string | null
          example_url: string | null
          site: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          categories?: string[]
          checked_at?: string
          checks?: NonNullable<Json>
          company?: string | null
          company_number?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          example_url?: string | null
          site: string
          status?: string
          updated_at?: string
        }
        Update: {
          categories?: string[]
          checked_at?: string
          checks?: NonNullable<Json>
          company?: string | null
          company_number?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          example_url?: string | null
          site?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      startup_discovery: {
        Row: {
          buyer_signals: Json | null
          campaign_url: string | null
          company_name: string
          country: string | null
          created_at: string
          crowdfunding_platform: string | null
          description: string | null
          founders: string[] | null
          founding_year: number | null
          funding_currency: string | null
          funding_stage: string | null
          funding_total: number | null
          growth_indicators: Json | null
          headcount: number | null
          id: string
          industry: string | null
          last_funding_date: string | null
          lead_score: number | null
          location: string | null
          logo_url: string | null
          pitch_deck_url: string | null
          prospect_tags: string[] | null
          sector: string | null
          status: string | null
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          buyer_signals?: Json | null
          campaign_url?: string | null
          company_name: string
          country?: string | null
          created_at?: string
          crowdfunding_platform?: string | null
          description?: string | null
          founders?: string[] | null
          founding_year?: number | null
          funding_currency?: string | null
          funding_stage?: string | null
          funding_total?: number | null
          growth_indicators?: Json | null
          headcount?: number | null
          id?: string
          industry?: string | null
          last_funding_date?: string | null
          lead_score?: number | null
          location?: string | null
          logo_url?: string | null
          pitch_deck_url?: string | null
          prospect_tags?: string[] | null
          sector?: string | null
          status?: string | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          buyer_signals?: Json | null
          campaign_url?: string | null
          company_name?: string
          country?: string | null
          created_at?: string
          crowdfunding_platform?: string | null
          description?: string | null
          founders?: string[] | null
          founding_year?: number | null
          funding_currency?: string | null
          funding_stage?: string | null
          funding_total?: number | null
          growth_indicators?: Json | null
          headcount?: number | null
          id?: string
          industry?: string | null
          last_funding_date?: string | null
          lead_score?: number | null
          location?: string | null
          logo_url?: string | null
          pitch_deck_url?: string | null
          prospect_tags?: string[] | null
          sector?: string | null
          status?: string | null
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      stocks_crypto: {
        Row: {
          all_time_high: number | null
          all_time_low: number | null
          analyst_rating: string | null
          asset_type: string
          beta: number | null
          blockchain: string | null
          circulating_supply: number | null
          consensus_mechanism: string | null
          created_at: string
          created_by: string | null
          current_price: number | null
          description: string | null
          dividend_yield: number | null
          eps: number | null
          exchange: string | null
          fifty_two_week_high: number | null
          fifty_two_week_low: number | null
          id: string
          industry: string | null
          investment_thesis: string | null
          is_featured: boolean | null
          key_watchpoints: string | null
          last_updated_by: string | null
          launch_date: string | null
          logo_url: string | null
          market_cap: number | null
          name: string
          overall_score: number | null
          pe_ratio: number | null
          price_change_1y: number | null
          price_change_24h: number | null
          price_change_30d: number | null
          price_change_7d: number | null
          price_currency: string | null
          rating_rationale: string | null
          risks: string | null
          score_fundamentals: number | null
          score_momentum: number | null
          score_risk: number | null
          score_technicals: number | null
          sector: string | null
          status: string | null
          strengths: string | null
          suitable_investor_type: string | null
          symbol: string
          total_supply: number | null
          updated_at: string
          volume_24h: number | null
        }
        ComputedFields: never
        Insert: {
          all_time_high?: number | null
          all_time_low?: number | null
          analyst_rating?: string | null
          asset_type: string
          beta?: number | null
          blockchain?: string | null
          circulating_supply?: number | null
          consensus_mechanism?: string | null
          created_at?: string
          created_by?: string | null
          current_price?: number | null
          description?: string | null
          dividend_yield?: number | null
          eps?: number | null
          exchange?: string | null
          fifty_two_week_high?: number | null
          fifty_two_week_low?: number | null
          id?: string
          industry?: string | null
          investment_thesis?: string | null
          is_featured?: boolean | null
          key_watchpoints?: string | null
          last_updated_by?: string | null
          launch_date?: string | null
          logo_url?: string | null
          market_cap?: number | null
          name: string
          overall_score?: number | null
          pe_ratio?: number | null
          price_change_1y?: number | null
          price_change_24h?: number | null
          price_change_30d?: number | null
          price_change_7d?: number | null
          price_currency?: string | null
          rating_rationale?: string | null
          risks?: string | null
          score_fundamentals?: number | null
          score_momentum?: number | null
          score_risk?: number | null
          score_technicals?: number | null
          sector?: string | null
          status?: string | null
          strengths?: string | null
          suitable_investor_type?: string | null
          symbol: string
          total_supply?: number | null
          updated_at?: string
          volume_24h?: number | null
        }
        Update: {
          all_time_high?: number | null
          all_time_low?: number | null
          analyst_rating?: string | null
          asset_type?: string
          beta?: number | null
          blockchain?: string | null
          circulating_supply?: number | null
          consensus_mechanism?: string | null
          created_at?: string
          created_by?: string | null
          current_price?: number | null
          description?: string | null
          dividend_yield?: number | null
          eps?: number | null
          exchange?: string | null
          fifty_two_week_high?: number | null
          fifty_two_week_low?: number | null
          id?: string
          industry?: string | null
          investment_thesis?: string | null
          is_featured?: boolean | null
          key_watchpoints?: string | null
          last_updated_by?: string | null
          launch_date?: string | null
          logo_url?: string | null
          market_cap?: number | null
          name?: string
          overall_score?: number | null
          pe_ratio?: number | null
          price_change_1y?: number | null
          price_change_24h?: number | null
          price_change_30d?: number | null
          price_change_7d?: number | null
          price_currency?: string | null
          rating_rationale?: string | null
          risks?: string | null
          score_fundamentals?: number | null
          score_momentum?: number | null
          score_risk?: number | null
          score_technicals?: number | null
          sector?: string | null
          status?: string | null
          strengths?: string | null
          suitable_investor_type?: string | null
          symbol?: string
          total_supply?: number | null
          updated_at?: string
          volume_24h?: number | null
        }
        Relationships: []
      }
      stocks_crypto_analyst_activity: {
        Row: {
          activity_type: string
          analyst_rating: string | null
          asset_type: string
          catalysts: string[] | null
          conviction_score: number | null
          created_at: string
          created_by: string | null
          future_outlook: string | null
          headline: string
          id: string
          is_promoted: boolean | null
          logo_url: string | null
          metadata: Json | null
          name: string
          past_performance: string | null
          platform: string | null
          risks: string[] | null
          scan_date: string | null
          source: string | null
          summary: string | null
          symbol: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activity_type?: string
          analyst_rating?: string | null
          asset_type: string
          catalysts?: string[] | null
          conviction_score?: number | null
          created_at?: string
          created_by?: string | null
          future_outlook?: string | null
          headline: string
          id?: string
          is_promoted?: boolean | null
          logo_url?: string | null
          metadata?: Json | null
          name: string
          past_performance?: string | null
          platform?: string | null
          risks?: string[] | null
          scan_date?: string | null
          source?: string | null
          summary?: string | null
          symbol: string
          updated_at?: string
        }
        Update: {
          activity_type?: string
          analyst_rating?: string | null
          asset_type?: string
          catalysts?: string[] | null
          conviction_score?: number | null
          created_at?: string
          created_by?: string | null
          future_outlook?: string | null
          headline?: string
          id?: string
          is_promoted?: boolean | null
          logo_url?: string | null
          metadata?: Json | null
          name?: string
          past_performance?: string | null
          platform?: string | null
          risks?: string[] | null
          scan_date?: string | null
          source?: string | null
          summary?: string | null
          symbol?: string
          updated_at?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean | null
          created_at: string | null
          current_period_end: string
          current_period_start: string
          id: string
          plan_name: string
          platform: string
          status: string
          stripe_customer_id: string
          stripe_price_id: string
          stripe_subscription_id: string
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean | null
          created_at?: string | null
          current_period_end: string
          current_period_start: string
          id?: string
          plan_name: string
          platform: string
          status?: string
          stripe_customer_id: string
          stripe_price_id: string
          stripe_subscription_id: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          cancel_at_period_end?: boolean | null
          created_at?: string | null
          current_period_end?: string
          current_period_start?: string
          id?: string
          plan_name?: string
          platform?: string
          status?: string
          stripe_customer_id?: string
          stripe_price_id?: string
          stripe_subscription_id?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      tax_settings: {
        Row: {
          created_at: string
          federal_rate: number | null
          id: string
          medicare_rate: number | null
          social_security_rate: number | null
          state: string | null
          state_rate: number | null
          unemployment_rate: number | null
          updated_at: string
          year: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          federal_rate?: number | null
          id?: string
          medicare_rate?: number | null
          social_security_rate?: number | null
          state?: string | null
          state_rate?: number | null
          unemployment_rate?: number | null
          updated_at?: string
          year: number
        }
        Update: {
          created_at?: string
          federal_rate?: number | null
          id?: string
          medicare_rate?: number | null
          social_security_rate?: number | null
          state?: string | null
          state_rate?: number | null
          unemployment_rate?: number | null
          updated_at?: string
          year?: number
        }
        Relationships: []
      }
      team_members: {
        Row: {
          avatar_url: string | null
          created_at: string | null
          department: string
          email: string
          first_name: string
          id: string
          join_date: string
          last_name: string
          permissions: Json | null
          phone: string | null
          role_id: string | null
          role_title: string
          status: string
          updated_at: string | null
          user_id: string | null
          utilization_score: number | null
          workload_score: number | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string | null
          department: string
          email: string
          first_name: string
          id?: string
          join_date?: string
          last_name: string
          permissions?: Json | null
          phone?: string | null
          role_id?: string | null
          role_title: string
          status?: string
          updated_at?: string | null
          user_id?: string | null
          utilization_score?: number | null
          workload_score?: number | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string | null
          department?: string
          email?: string
          first_name?: string
          id?: string
          join_date?: string
          last_name?: string
          permissions?: Json | null
          phone?: string | null
          role_id?: string | null
          role_title?: string
          status?: string
          updated_at?: string | null
          user_id?: string | null
          utilization_score?: number | null
          workload_score?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_role"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
        ]
      }
      team_message_threads: {
        Row: {
          created_at: string
          id: string
          last_message_at: string | null
          participants: string[]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_message_at?: string | null
          participants: string[]
        }
        Update: {
          created_at?: string
          id?: string
          last_message_at?: string | null
          participants?: string[]
        }
        Relationships: []
      }
      team_messages: {
        Row: {
          created_at: string
          id: string
          message: string
          read: boolean | null
          read_at: string | null
          recipient_id: string
          sender_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          read?: boolean | null
          read_at?: string | null
          recipient_id: string
          sender_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          read?: boolean | null
          read_at?: string | null
          recipient_id?: string
          sender_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      time_off_requests: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          days_requested: number
          employee_id: string
          end_date: string
          id: string
          notes: string | null
          request_type: string
          start_date: string
          status: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          days_requested: number
          employee_id: string
          end_date: string
          id?: string
          notes?: string | null
          request_type: string
          start_date: string
          status?: string | null
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          days_requested?: number
          employee_id?: string
          end_date?: string
          id?: string
          notes?: string | null
          request_type?: string
          start_date?: string
          status?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "time_off_requests_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      user_portfolio: {
        Row: {
          created_at: string | null
          id: string
          name: string
          notes: string | null
          purchase_date: string
          purchase_price: number
          quantity: number
          symbol: string
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          name: string
          notes?: string | null
          purchase_date: string
          purchase_price: number
          quantity?: number
          symbol: string
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          name?: string
          notes?: string | null
          purchase_date?: string
          purchase_price?: number
          quantity?: number
          symbol?: string
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      user_portfolios: {
        Row: {
          created_at: string | null
          holdings: NonNullable<Json>
          id: string
          metadata: Json | null
          platform: string | null
          portfolio_name: string
          total_value: number | null
          updated_at: string | null
          upload_date: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          holdings: NonNullable<Json>
          id?: string
          metadata?: Json | null
          platform?: string | null
          portfolio_name: string
          total_value?: number | null
          updated_at?: string | null
          upload_date?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          holdings?: NonNullable<Json>
          id?: string
          metadata?: Json | null
          platform?: string | null
          portfolio_name?: string
          total_value?: number | null
          updated_at?: string | null
          upload_date?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      user_profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          company_name: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          language: string | null
          phone: string | null
          position: string | null
          timezone: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          company_name?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          language?: string | null
          phone?: string | null
          position?: string | null
          timezone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          company_name?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          language?: string | null
          phone?: string | null
          position?: string | null
          timezone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_report_access: {
        Row: {
          granted_at: string | null
          id: string
          report_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          granted_at?: string | null
          id?: string
          report_id: string
          user_id: string
        }
        Update: {
          granted_at?: string | null
          id?: string
          report_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_report_access_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          permissions: Json | null
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          permissions?: Json | null
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          permissions?: Json | null
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_settings: {
        Row: {
          accent_color: string | null
          compact_view: boolean | null
          created_at: string
          dark_mode: boolean | null
          email_notifications: boolean | null
          id: string
          marketing_emails: boolean | null
          push_notifications: boolean | null
          task_reminders: boolean | null
          updated_at: string
          user_id: string
          weekly_reports: boolean | null
        }
        ComputedFields: never
        Insert: {
          accent_color?: string | null
          compact_view?: boolean | null
          created_at?: string
          dark_mode?: boolean | null
          email_notifications?: boolean | null
          id?: string
          marketing_emails?: boolean | null
          push_notifications?: boolean | null
          task_reminders?: boolean | null
          updated_at?: string
          user_id: string
          weekly_reports?: boolean | null
        }
        Update: {
          accent_color?: string | null
          compact_view?: boolean | null
          created_at?: string
          dark_mode?: boolean | null
          email_notifications?: boolean | null
          id?: string
          marketing_emails?: boolean | null
          push_notifications?: boolean | null
          task_reminders?: boolean | null
          updated_at?: string
          user_id?: string
          weekly_reports?: boolean | null
        }
        Relationships: []
      }
      vacancies: {
        Row: {
          application_deadline: string | null
          benefits: string[] | null
          company_name: string
          contact_email: string
          contact_name: string
          contact_phone: string
          created_at: string
          id: string
          job_description: string
          job_location: string
          job_sector: string
          job_title: string
          job_type: string
          key_responsibilities: string[] | null
          number_of_positions: number | null
          preferred_qualifications: string[] | null
          remote_work: boolean | null
          required_qualifications: string[] | null
          salary_currency: string | null
          salary_max: number | null
          salary_min: number | null
          start_date: string | null
          status: string | null
          updated_at: string
          user_id: string | null
          visa_sponsorship: boolean | null
        }
        ComputedFields: never
        Insert: {
          application_deadline?: string | null
          benefits?: string[] | null
          company_name: string
          contact_email: string
          contact_name: string
          contact_phone: string
          created_at?: string
          id?: string
          job_description: string
          job_location: string
          job_sector: string
          job_title: string
          job_type: string
          key_responsibilities?: string[] | null
          number_of_positions?: number | null
          preferred_qualifications?: string[] | null
          remote_work?: boolean | null
          required_qualifications?: string[] | null
          salary_currency?: string | null
          salary_max?: number | null
          salary_min?: number | null
          start_date?: string | null
          status?: string | null
          updated_at?: string
          user_id?: string | null
          visa_sponsorship?: boolean | null
        }
        Update: {
          application_deadline?: string | null
          benefits?: string[] | null
          company_name?: string
          contact_email?: string
          contact_name?: string
          contact_phone?: string
          created_at?: string
          id?: string
          job_description?: string
          job_location?: string
          job_sector?: string
          job_title?: string
          job_type?: string
          key_responsibilities?: string[] | null
          number_of_positions?: number | null
          preferred_qualifications?: string[] | null
          remote_work?: boolean | null
          required_qualifications?: string[] | null
          salary_currency?: string | null
          salary_max?: number | null
          salary_min?: number | null
          start_date?: string | null
          status?: string | null
          updated_at?: string
          user_id?: string | null
          visa_sponsorship?: boolean | null
        }
        Relationships: []
      }
      watchlist_items: {
        Row: {
          added_at: string | null
          id: string
          name: string
          notes: string | null
          symbol: string
          watchlist_id: string | null
        }
        ComputedFields: never
        Insert: {
          added_at?: string | null
          id?: string
          name: string
          notes?: string | null
          symbol: string
          watchlist_id?: string | null
        }
        Update: {
          added_at?: string | null
          id?: string
          name?: string
          notes?: string | null
          symbol?: string
          watchlist_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "watchlist_items_watchlist_id_fkey"
            columns: ["watchlist_id"]
            isOneToOne: false
            referencedRelation: "investment_watchlists"
            referencedColumns: ["id"]
          },
        ]
      }
      workload_items: {
        Row: {
          created_at: string | null
          due_date: string | null
          hours_estimated: number | null
          hours_logged: number | null
          id: string
          member_id: string
          priority: string
          status: string
          title: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          due_date?: string | null
          hours_estimated?: number | null
          hours_logged?: number | null
          id?: string
          member_id: string
          priority?: string
          status?: string
          title: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          due_date?: string | null
          hours_estimated?: number | null
          hours_logged?: number | null
          id?: string
          member_id?: string
          priority?: string
          status?: string
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "workload_items_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      calendar_connections_safe: {
        Row: {
          connected_at: string | null
          created_at: string | null
          email: string | null
          id: string | null
          is_active: boolean | null
          last_synced_at: string | null
          provider: string | null
          token_expires_at: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          connected_at?: string | null
          created_at?: string | null
          email?: string | null
          id?: string | null
          is_active?: boolean | null
          last_synced_at?: string | null
          provider?: string | null
          token_expires_at?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          connected_at?: string | null
          created_at?: string | null
          email?: string | null
          id?: string | null
          is_active?: boolean | null
          last_synced_at?: string | null
          provider?: string | null
          token_expires_at?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      mfa_settings_safe: {
        Row: {
          created_at: string | null
          id: string | null
          mfa_enabled: boolean | null
          mfa_method: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string | null
          mfa_enabled?: boolean | null
          mfa_method?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string | null
          mfa_enabled?: boolean | null
          mfa_method?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      organisation_member_view: {
        Row: {
          billing_email: string | null
          created_at: string | null
          id: string | null
          logo_url: string | null
          organisation_name: string | null
          owner_user_id: string | null
          subscription_plan: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          billing_email?: never
          created_at?: string | null
          id?: string | null
          logo_url?: string | null
          organisation_name?: string | null
          owner_user_id?: string | null
          subscription_plan?: string | null
          updated_at?: string | null
        }
        Update: {
          billing_email?: never
          created_at?: string | null
          id?: string | null
          logo_url?: string | null
          organisation_name?: string | null
          owner_user_id?: string | null
          subscription_plan?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      ai_usage_summary: {
        Args: { _days?: number }
        Returns: {
          blocked: number
          cached: number
          calls: number
          completion_tokens: number
          day: string
          failed: number
          fn: string
          prompt_tokens: number
          provider: string
        }[]
      }
      approve_pending_item: {
        Args: { _item_id: string; _platform?: string; _target_table?: string }
        Returns: Json
      }
      calculate_next_cron_run: {
        Args: { cron_expr: string; tz?: string }
        Returns: string
      }
      can_request_portfolio_review: {
        Args: { _user_id: string }
        Returns: boolean
      }
      cancel_portfolio_review: { Args: { _id: string }; Returns: boolean }
      check_api_permission: {
        Args: { _client_id: string; _endpoint: string }
        Returns: boolean
      }
      check_user_permission: {
        Args: { _permission: string; _user_id: string }
        Returns: boolean
      }
      crypto_alerts_running: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      crypto_engine_claim: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      crypto_recent_ticks: { Args: { _asset: string }; Returns: Json }
      crypto_series: {
        Args: { _asset: string; _hours?: number }
        Returns: Json
      }
      crypto_ticker_claim: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      crypto_watchers: { Args: { _asset: string }; Returns: Json }
      erase_member: { Args: { _uid: string }; Returns: Json }
      get_calendar_token: {
        Args: { _provider: string; _token_type: string; _user_id: string }
        Returns: string
      }
      get_user_organisation_id: { Args: { _user_id: string }; Returns: string }
      get_user_role: { Args: { _user_id: string }; Returns: string }
      get_vault_secret: { Args: { _name: string }; Returns: string }
      grant_platform_access: {
        Args: {
          _business?: boolean
          _finance?: boolean
          _investor?: boolean
          _user_id: string
        }
        Returns: undefined
      }
      has_addon: {
        Args: { _addon: string; _user_id: string }
        Returns: boolean
      }
      has_platform_access: {
        Args: { _platform: string; _user_id: string }
        Returns: boolean
      }
      has_role_text: {
        Args: { _role: string; _user_id: string }
        Returns: boolean
      }
      hide_crypto_alert: {
        Args: { _hidden: boolean; _id: string; _reason?: string }
        Returns: undefined
      }
      increment_learning_content_views: {
        Args: { content_id: string }
        Returns: undefined
      }
      increment_report_downloads: {
        Args: { report_id: string }
        Returns: undefined
      }
      is_admin: { Args: { _user_id: string }; Returns: boolean }
      is_hr_admin: { Args: { _user_id: string }; Returns: boolean }
      is_org_admin: {
        Args: { _org_id: string; _user_id: string }
        Returns: boolean
      }
      is_payroll_admin: { Args: { _user_id: string }; Returns: boolean }
      member_audience: {
        Args: Record<PropertyKey, never>
        Returns: {
          device: boolean
          email: string
          full_access: boolean
          is_admin: boolean
          name: string
          signal_notifications: boolean
          user_id: string
          watching: string[]
        }[]
      }
      member_files: {
        Args: { _uid: string }
        Returns: {
          bucket: string
          name: string
        }[]
      }
      member_wording_problem: { Args: { _text: string }; Returns: string }
      open_member_sends: { Args: { _ids: string[] }; Returns: undefined }
      owns_automation_rule: {
        Args: { _rule_id: string; _user_id: string }
        Returns: boolean
      }
      owns_client: {
        Args: { _client_id: string; _user_id: string }
        Returns: boolean
      }
      owns_crm_contact: {
        Args: { _contact_id: string; _user_id: string }
        Returns: boolean
      }
      owns_employee: {
        Args: { _employee_id: string; _user_id: string }
        Returns: boolean
      }
      owns_plan: {
        Args: { _plan_id: string; _user_id: string }
        Returns: boolean
      }
      owns_team_member: {
        Args: { _member_id: string; _user_id: string }
        Returns: boolean
      }
      promote_analyst_benchmark_report: {
        Args: { _id: string; _platform?: string }
        Returns: Json
      }
      promote_analyst_discovery_pick: {
        Args: { _id: string; _platform?: string }
        Returns: Json
      }
      promote_analyst_investor_segment: {
        Args: { _id: string; _platform?: string }
        Returns: Json
      }
      promote_analyst_market_commentary: {
        Args: { _commentary_id: string; _platform?: string }
        Returns: Json
      }
      promote_analyst_watchlist_entry: {
        Args: { _id: string; _platform?: string }
        Returns: Json
      }
      promote_etf_fund_analysis: {
        Args: { _id: string; _platform?: string }
        Returns: Json
      }
      promote_realtime_alert: {
        Args: { _id: string; _platform?: string }
        Returns: Json
      }
      public_opportunities: {
        Args: { _id?: string; _platform?: string }
        Returns: {
          category: string
          conviction: number
          featured: boolean
          id: string
          liquidity: number
          listed_week: string
          location: string
          price_currency: string
          price_estimated: boolean
          price_high: number
          price_low: number
          quality: number
          ref: string
          risk: number
          short_description: string
          title: string
          value_score: number
        }[]
      }
      public_opportunity_analysis: { Args: { _id: string }; Returns: Json }
      rate_portfolio_review: {
        Args: { _feedback?: string; _id: string; _rating: number }
        Returns: boolean
      }
      recall_member_send: {
        Args: { _id: string; _reason: string }
        Returns: undefined
      }
      send_to_members: {
        Args: {
          _asset?: string
          _audience: string
          _body?: string
          _dry?: boolean
          _evidence?: Json
          _key: string
          _kind: string
          _notify?: boolean
          _people?: string[]
          _report?: string
          _title?: string
        }
        Returns: Json
      }
      set_crypto_alerts: { Args: { _on: boolean }; Returns: boolean }
      store_calendar_token: {
        Args: {
          _access_token: string
          _provider: string
          _refresh_token: string
          _user_id: string
        }
        Returns: undefined
      }
      store_mfa_backup_codes: {
        Args: { _codes: Json; _user_id: string }
        Returns: undefined
      }
      store_vault_secret: {
        Args: { _name: string; _secret: string }
        Returns: string
      }
      update_tab_permissions: {
        Args: { _permissions: Json; _user_id: string }
        Returns: undefined
      }
      validate_api_key: { Args: { _api_key: string }; Returns: Json }
      verify_backup_code: {
        Args: { _code: string; _user_id: string }
        Returns: boolean
      }
    }
    Enums: {
      user_role:
        | "admin"
        | "manager"
        | "analyst"
        | "viewer"
        | "hr_admin"
        | "payroll_admin"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      user_role: [
        "admin",
        "manager",
        "analyst",
        "viewer",
        "hr_admin",
        "payroll_admin",
      ],
    },
  },
} as const
