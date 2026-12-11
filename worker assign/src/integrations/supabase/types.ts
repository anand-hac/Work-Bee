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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      app_config: {
        Row: {
          key: string
          value: string
        }
        ComputedFields: never
        Insert: {
          key: string
          value?: string
        }
        Update: {
          key?: string
          value?: string
        }
        Relationships: []
      }
      arrival_verifications: {
        Row: {
          attempts: number
          code: string
          issued_at: string
          job_id: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code: string
          issued_at?: string
          job_id: string
          verified_at?: string | null
        }
        Update: {
          attempts?: number
          code?: string
          issued_at?: string
          job_id?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "arrival_verifications_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: true
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      favorites: {
        Row: {
          created_at: string
          user_id: string
          worker_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id?: string
          worker_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
          worker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_worker_id_fkey"
            columns: ["worker_id"]
            isOneToOne: false
            referencedRelation: "workers"
            referencedColumns: ["id"]
          },
        ]
      }
      job_status_history: {
        Row: {
          at: string
          id: number
          job_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          at?: string
          id?: never
          job_id: string
          status: string
        }
        Update: {
          at?: string
          id?: never
          job_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_status_history_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          address_label: string
          address_line: string
          cancel_reason: string | null
          candidates: string[]
          category_id: string
          created_at: string
          customer_id: string
          description: string
          estimate: number
          id: string
          instructions: string
          job_date: string
          lat: number
          lng: number
          method: string
          paid_at: string | null
          payment_method: string | null
          payment_status: string
          skill: string
          slot: string
          status: string
          worker_id: string
        }
        ComputedFields: never
        Insert: {
          address_label: string
          address_line: string
          cancel_reason?: string | null
          candidates?: string[]
          category_id: string
          created_at?: string
          customer_id: string
          description: string
          estimate: number
          id: string
          instructions?: string
          job_date: string
          lat: number
          lng: number
          method: string
          paid_at?: string | null
          payment_method?: string | null
          payment_status?: string
          skill?: string
          slot: string
          status: string
          worker_id: string
        }
        Update: {
          address_label?: string
          address_line?: string
          cancel_reason?: string | null
          candidates?: string[]
          category_id?: string
          created_at?: string
          customer_id?: string
          description?: string
          estimate?: number
          id?: string
          instructions?: string
          job_date?: string
          lat?: number
          lng?: number
          method?: string
          paid_at?: string | null
          payment_method?: string | null
          payment_status?: string
          skill?: string
          slot?: string
          status?: string
          worker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "jobs_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "service_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_worker_id_fkey"
            columns: ["worker_id"]
            isOneToOne: false
            referencedRelation: "workers"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          id: string
          job_id: string | null
          read: boolean
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          id?: string
          job_id?: string | null
          read?: boolean
          title: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          job_id?: string | null
          read?: boolean
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          id: string
          language: string
          name: string
          phone: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          language?: string
          name?: string
          phone?: string
        }
        Update: {
          created_at?: string
          id?: string
          language?: string
          name?: string
          phone?: string
        }
        Relationships: []
      }
      reviews: {
        Row: {
          author_name: string
          body: string
          created_at: string
          customer_id: string | null
          id: string
          is_sample: boolean
          job_id: string | null
          rating: number
          worker_id: string
        }
        ComputedFields: never
        Insert: {
          author_name?: string
          body?: string
          created_at?: string
          customer_id?: string | null
          id?: string
          is_sample?: boolean
          job_id?: string | null
          rating: number
          worker_id: string
        }
        Update: {
          author_name?: string
          body?: string
          created_at?: string
          customer_id?: string | null
          id?: string
          is_sample?: boolean
          job_id?: string | null
          rating?: number
          worker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_worker_id_fkey"
            columns: ["worker_id"]
            isOneToOne: false
            referencedRelation: "workers"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_addresses: {
        Row: {
          created_at: string
          id: string
          label: string
          lat: number
          line: string
          lng: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          label: string
          lat: number
          line: string
          lng: number
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          label?: string
          lat?: number
          line?: string
          lng?: number
          user_id?: string
        }
        Relationships: []
      }
      service_categories: {
        Row: {
          blurb: string
          from_price: number
          id: string
          image_key: string
          name: string
          skills: string[]
          sort: number
        }
        ComputedFields: never
        Insert: {
          blurb?: string
          from_price?: number
          id: string
          image_key?: string
          name: string
          skills?: string[]
          sort?: number
        }
        Update: {
          blurb?: string
          from_price?: number
          id?: string
          image_key?: string
          name?: string
          skills?: string[]
          sort?: number
        }
        Relationships: []
      }
      support_tickets: {
        Row: {
          created_at: string
          description: string
          id: string
          job_id: string | null
          status: string
          subject: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description: string
          id?: string
          job_id?: string | null
          status?: string
          subject: string
          type: string
          user_id?: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          job_id?: string | null
          status?: string
          subject?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      worker_portfolios: {
        Row: {
          before_key: string | null
          description: string
          id: string
          image_key: string
          sort: number
          title: string
          worker_id: string
        }
        ComputedFields: never
        Insert: {
          before_key?: string | null
          description?: string
          id?: string
          image_key: string
          sort?: number
          title: string
          worker_id: string
        }
        Update: {
          before_key?: string | null
          description?: string
          id?: string
          image_key?: string
          sort?: number
          title?: string
          worker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "worker_portfolios_worker_id_fkey"
            columns: ["worker_id"]
            isOneToOne: false
            referencedRelation: "workers"
            referencedColumns: ["id"]
          },
        ]
      }
      workers: {
        Row: {
          about: string
          areas: string[]
          available_now: boolean
          category_id: string
          completed_jobs: number
          created_at: string
          experience_years: number
          id: string
          is_sample: boolean
          languages: string[]
          lat: number
          lng: number
          name: string
          photo_key: string
          profession: string
          rating: number
          reliability: number
          review_count: number
          service_radius_km: number
          skills: string[]
          slots: string[]
          starting_price: number
          verified: boolean
          working_days: number[]
        }
        ComputedFields: never
        Insert: {
          about?: string
          areas?: string[]
          available_now?: boolean
          category_id: string
          completed_jobs?: number
          created_at?: string
          experience_years?: number
          id: string
          is_sample?: boolean
          languages?: string[]
          lat: number
          lng: number
          name: string
          photo_key?: string
          profession: string
          rating?: number
          reliability?: number
          review_count?: number
          service_radius_km?: number
          skills?: string[]
          slots?: string[]
          starting_price?: number
          verified?: boolean
          working_days?: number[]
        }
        Update: {
          about?: string
          areas?: string[]
          available_now?: boolean
          category_id?: string
          completed_jobs?: number
          created_at?: string
          experience_years?: number
          id?: string
          is_sample?: boolean
          languages?: string[]
          lat?: number
          lng?: number
          name?: string
          photo_key?: string
          profession?: string
          rating?: number
          reliability?: number
          review_count?: number
          service_radius_km?: number
          skills?: string[]
          slots?: string[]
          starting_price?: number
          verified?: boolean
          working_days?: number[]
        }
        Relationships: [
          {
            foreignKeyName: "workers_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "service_categories"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      add_review: {
        Args: { p_body: string; p_job: string; p_rating: number }
        Returns: undefined
      }
      busy_slots: {
        Args: Record<PropertyKey, never>
        Returns: {
          job_date: string
          slot: string
          worker_id: string
        }[]
      }
      cancel_job: {
        Args: { p_id: string; p_reason: string }
        Returns: undefined
      }
      choose_cash: { Args: { p_id: string }; Returns: undefined }
      create_job: {
        Args: {
          p_candidates: string[]
          p_category: string
          p_date: string
          p_description: string
          p_instructions: string
          p_label: string
          p_lat: number
          p_line: string
          p_lng: number
          p_method: string
          p_skill: string
          p_slot: string
          p_worker: string
        }
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      ops_advance: { Args: { p_id: string }; Returns: string }
      ops_mark_paid: { Args: { p_id: string }; Returns: undefined }
      ops_respond: {
        Args: { p_accept: boolean; p_id: string }
        Returns: string
      }
      ops_verify_arrival: {
        Args: { p_code: string; p_id: string }
        Returns: string
      }
      reissue_code: { Args: { p_id: string }; Returns: undefined }
      wb_km: {
        Args: { lat1: number; lat2: number; lng1: number; lng2: number }
        Returns: number
      }
      wb_log: {
        Args: {
          p_body: string
          p_job: string
          p_status: string
          p_title: string
        }
        Returns: undefined
      }
      wb_require_admin: { Args: Record<PropertyKey, never>; Returns: undefined }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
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
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const
