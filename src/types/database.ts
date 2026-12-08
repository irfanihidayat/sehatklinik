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
      audit_logs: {
        Row: {
          action: string
          actor_profile_id: string | null
          after_json: Json | null
          before_json: Json | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_profile_id?: string | null
          after_json?: Json | null
          before_json?: Json | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
        }
        Update: {
          action?: string
          actor_profile_id?: string | null
          after_json?: Json | null
          before_json?: Json | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_profile_id_fkey"
            columns: ["actor_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_status_history: {
        Row: {
          actor_profile_id: string | null
          booking_id: string
          created_at: string
          from_status: Database["public"]["Enums"]["booking_status"] | null
          id: string
          reason: string | null
          to_status: Database["public"]["Enums"]["booking_status"]
        }
        ComputedFields: never
        Insert: {
          actor_profile_id?: string | null
          booking_id: string
          created_at?: string
          from_status?: Database["public"]["Enums"]["booking_status"] | null
          id?: string
          reason?: string | null
          to_status: Database["public"]["Enums"]["booking_status"]
        }
        Update: {
          actor_profile_id?: string | null
          booking_id?: string
          created_at?: string
          from_status?: Database["public"]["Enums"]["booking_status"] | null
          id?: string
          reason?: string | null
          to_status?: Database["public"]["Enums"]["booking_status"]
        }
        Relationships: [
          {
            foreignKeyName: "booking_status_history_actor_profile_id_fkey"
            columns: ["actor_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_status_history_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      bookings: {
        Row: {
          appointment_end: string
          appointment_start: string
          booking_code: string
          created_at: string
          created_by: string | null
          doctor_id: string
          expires_at: string | null
          id: string
          notes: string | null
          patient_id: string
          price_snapshot: number
          reschedule_count: number
          service_id: string
          status: Database["public"]["Enums"]["booking_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          appointment_end: string
          appointment_start: string
          booking_code: string
          created_at?: string
          created_by?: string | null
          doctor_id: string
          expires_at?: string | null
          id?: string
          notes?: string | null
          patient_id: string
          price_snapshot: number
          reschedule_count?: number
          service_id: string
          status?: Database["public"]["Enums"]["booking_status"]
          updated_at?: string
        }
        Update: {
          appointment_end?: string
          appointment_start?: string
          booking_code?: string
          created_at?: string
          created_by?: string | null
          doctor_id?: string
          expires_at?: string | null
          id?: string
          notes?: string | null
          patient_id?: string
          price_snapshot?: number
          reschedule_count?: number
          service_id?: string
          status?: Database["public"]["Enums"]["booking_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookings_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      clinic_rules: {
        Row: {
          description: string | null
          key: string
          updated_at: string
          updated_by: string | null
          value_json: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          key: string
          updated_at?: string
          updated_by?: string | null
          value_json: NonNullable<Json>
        }
        Update: {
          description?: string | null
          key?: string
          updated_at?: string
          updated_by?: string | null
          value_json?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "clinic_rules_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      doctor_private: {
        Row: {
          doctor_id: string
          license_number: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          doctor_id: string
          license_number?: string | null
          updated_at?: string
        }
        Update: {
          doctor_id?: string
          license_number?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "doctor_private_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: true
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
        ]
      }
      doctor_schedules: {
        Row: {
          created_at: string
          day_of_week: number
          doctor_id: string
          effective_from: string | null
          effective_until: string | null
          end_time: string
          id: string
          is_active: boolean
          slot_interval_minutes: number
          start_time: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day_of_week: number
          doctor_id: string
          effective_from?: string | null
          effective_until?: string | null
          end_time: string
          id?: string
          is_active?: boolean
          slot_interval_minutes?: number
          start_time: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          day_of_week?: number
          doctor_id?: string
          effective_from?: string | null
          effective_until?: string | null
          end_time?: string
          id?: string
          is_active?: boolean
          slot_interval_minutes?: number
          start_time?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "doctor_schedules_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
        ]
      }
      doctor_services: {
        Row: {
          doctor_id: string
          service_id: string
        }
        ComputedFields: never
        Insert: {
          doctor_id: string
          service_id: string
        }
        Update: {
          doctor_id?: string
          service_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "doctor_services_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "doctor_services_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      doctors: {
        Row: {
          bio: string | null
          bio_en: string | null
          created_at: string
          full_name: string
          id: string
          is_active: boolean
          photo_path: string | null
          profile_id: string | null
          specialty: string
          specialty_en: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          bio_en?: string | null
          created_at?: string
          full_name: string
          id?: string
          is_active?: boolean
          photo_path?: string | null
          profile_id?: string | null
          specialty: string
          specialty_en?: string | null
          updated_at?: string
        }
        Update: {
          bio?: string | null
          bio_en?: string | null
          created_at?: string
          full_name?: string
          id?: string
          is_active?: boolean
          photo_path?: string | null
          profile_id?: string | null
          specialty?: string
          specialty_en?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "doctors_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      faqs: {
        Row: {
          answer: string
          answer_en: string | null
          created_at: string
          id: string
          is_published: boolean
          question: string
          question_en: string | null
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answer: string
          answer_en?: string | null
          created_at?: string
          id?: string
          is_published?: boolean
          question: string
          question_en?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          answer?: string
          answer_en?: string | null
          created_at?: string
          id?: string
          is_published?: boolean
          question?: string
          question_en?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      job_runs: {
        Row: {
          error: string | null
          finished_at: string | null
          id: string
          job: string
          started_at: string
          status: Database["public"]["Enums"]["job_status"]
          summary: Json | null
        }
        ComputedFields: never
        Insert: {
          error?: string | null
          finished_at?: string | null
          id?: string
          job: string
          started_at?: string
          status?: Database["public"]["Enums"]["job_status"]
          summary?: Json | null
        }
        Update: {
          error?: string | null
          finished_at?: string | null
          id?: string
          job?: string
          started_at?: string
          status?: Database["public"]["Enums"]["job_status"]
          summary?: Json | null
        }
        Relationships: []
      }
      notification_logs: {
        Row: {
          attempt_count: number
          booking_id: string | null
          channel: string
          created_at: string
          destination_masked: string | null
          event_key: string | null
          id: string
          idempotency_key: string
          last_error: string | null
          locked_at: string | null
          next_attempt_at: string | null
          patient_id: string | null
          provider: string | null
          provider_message_id: string | null
          scheduled_for: string
          sent_at: string | null
          status: Database["public"]["Enums"]["notification_status"]
          template_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempt_count?: number
          booking_id?: string | null
          channel?: string
          created_at?: string
          destination_masked?: string | null
          event_key?: string | null
          id?: string
          idempotency_key: string
          last_error?: string | null
          locked_at?: string | null
          next_attempt_at?: string | null
          patient_id?: string | null
          provider?: string | null
          provider_message_id?: string | null
          scheduled_for?: string
          sent_at?: string | null
          status?: Database["public"]["Enums"]["notification_status"]
          template_key: string
          updated_at?: string
        }
        Update: {
          attempt_count?: number
          booking_id?: string | null
          channel?: string
          created_at?: string
          destination_masked?: string | null
          event_key?: string | null
          id?: string
          idempotency_key?: string
          last_error?: string | null
          locked_at?: string | null
          next_attempt_at?: string | null
          patient_id?: string | null
          provider?: string | null
          provider_message_id?: string | null
          scheduled_for?: string
          sent_at?: string | null
          status?: Database["public"]["Enums"]["notification_status"]
          template_key?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_logs_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_logs_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_rules: {
        Row: {
          created_at: string
          event_key: string
          id: string
          is_enabled: boolean
          offset_minutes: number | null
          template_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_key: string
          id?: string
          is_enabled?: boolean
          offset_minutes?: number | null
          template_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          event_key?: string
          id?: string
          is_enabled?: boolean
          offset_minutes?: number | null
          template_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_rules_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "notification_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_templates: {
        Row: {
          body: string
          channel: string
          created_at: string
          id: string
          is_active: boolean
          key: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          channel?: string
          created_at?: string
          id?: string
          is_active?: boolean
          key: string
          name: string
          updated_at?: string
        }
        Update: {
          body?: string
          channel?: string
          created_at?: string
          id?: string
          is_active?: boolean
          key?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      patients: {
        Row: {
          created_at: string
          date_of_birth: string | null
          email: string | null
          full_name: string
          gender: string | null
          id: string
          patient_code: string
          phone: string
          profile_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date_of_birth?: string | null
          email?: string | null
          full_name: string
          gender?: string | null
          id?: string
          patient_code?: string
          phone: string
          profile_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          date_of_birth?: string | null
          email?: string | null
          full_name?: string
          gender?: string | null
          id?: string
          patient_code?: string
          phone?: string
          profile_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "patients_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_events: {
        Row: {
          created_at: string
          event_type: string
          id: string
          payload_redacted: NonNullable<Json>
          payment_id: string | null
          processed_at: string | null
          processing_result: string | null
          provider_event_id: string | null
          signature_valid: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          payload_redacted?: NonNullable<Json>
          payment_id?: string | null
          processed_at?: string | null
          processing_result?: string | null
          provider_event_id?: string | null
          signature_valid: boolean
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          payload_redacted?: NonNullable<Json>
          payment_id?: string | null
          processed_at?: string | null
          processing_result?: string | null
          provider_event_id?: string | null
          signature_valid?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "payment_events_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          booking_id: string
          created_at: string
          currency: string
          gateway: string
          gateway_order_id: string
          gateway_status: string | null
          gateway_transaction_id: string | null
          id: string
          needs_attention: boolean
          paid_at: string | null
          payment_type: Database["public"]["Enums"]["payment_type"]
          refund_note: string | null
          refunded_amount: number
          snap_redirect_url: string | null
          snap_token: string | null
          status: Database["public"]["Enums"]["payment_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          booking_id: string
          created_at?: string
          currency?: string
          gateway?: string
          gateway_order_id: string
          gateway_status?: string | null
          gateway_transaction_id?: string | null
          id?: string
          needs_attention?: boolean
          paid_at?: string | null
          payment_type: Database["public"]["Enums"]["payment_type"]
          refund_note?: string | null
          refunded_amount?: number
          snap_redirect_url?: string | null
          snap_token?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
        }
        Update: {
          amount?: number
          booking_id?: string
          created_at?: string
          currency?: string
          gateway?: string
          gateway_order_id?: string
          gateway_status?: string | null
          gateway_transaction_id?: string | null
          id?: string
          needs_attention?: boolean
          paid_at?: string | null
          payment_type?: Database["public"]["Enums"]["payment_type"]
          refund_note?: string | null
          refunded_amount?: number
          snap_redirect_url?: string | null
          snap_token?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string
          id: string
          is_active: boolean
          phone: string | null
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name?: string
          id: string
          is_active?: boolean
          phone?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
          is_active?: boolean
          phone?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Relationships: []
      }
      rate_limits: {
        Row: {
          hits: number
          key_hash: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          hits?: number
          key_hash: string
          window_start: string
        }
        Update: {
          hits?: number
          key_hash?: string
          window_start?: string
        }
        Relationships: []
      }
      schedule_exceptions: {
        Row: {
          created_at: string
          created_by: string | null
          doctor_id: string | null
          end_time: string | null
          exception_date: string
          id: string
          is_closed: boolean
          reason: string | null
          start_time: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          doctor_id?: string | null
          end_time?: string | null
          exception_date: string
          id?: string
          is_closed?: boolean
          reason?: string | null
          start_time?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          doctor_id?: string | null
          end_time?: string | null
          exception_date?: string
          id?: string
          is_closed?: boolean
          reason?: string | null
          start_time?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "schedule_exceptions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_exceptions_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          created_at: string
          description: string | null
          description_en: string | null
          duration_minutes: number
          id: string
          is_active: boolean
          name: string
          name_en: string | null
          price: number
          slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          description_en?: string | null
          duration_minutes: number
          id?: string
          is_active?: boolean
          name: string
          name_en?: string | null
          price: number
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          description_en?: string | null
          duration_minutes?: number
          id?: string
          is_active?: boolean
          name?: string
          name_en?: string | null
          price?: number
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      site_pages: {
        Row: {
          content_json: NonNullable<Json>
          content_json_en: Json | null
          created_at: string
          id: string
          is_system: boolean
          meta_description: string | null
          meta_description_en: string | null
          meta_title: string | null
          meta_title_en: string | null
          published_at: string | null
          slug: string
          status: Database["public"]["Enums"]["page_status"]
          title: string
          title_en: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content_json?: NonNullable<Json>
          content_json_en?: Json | null
          created_at?: string
          id?: string
          is_system?: boolean
          meta_description?: string | null
          meta_description_en?: string | null
          meta_title?: string | null
          meta_title_en?: string | null
          published_at?: string | null
          slug: string
          status?: Database["public"]["Enums"]["page_status"]
          title: string
          title_en?: string | null
          updated_at?: string
        }
        Update: {
          content_json?: NonNullable<Json>
          content_json_en?: Json | null
          created_at?: string
          id?: string
          is_system?: boolean
          meta_description?: string | null
          meta_description_en?: string | null
          meta_title?: string | null
          meta_title_en?: string | null
          published_at?: string | null
          slug?: string
          status?: Database["public"]["Enums"]["page_status"]
          title?: string
          title_en?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          is_public: boolean
          key: string
          updated_at: string
          updated_by: string | null
          value_json: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          is_public?: boolean
          key: string
          updated_at?: string
          updated_by?: string | null
          value_json: NonNullable<Json>
        }
        Update: {
          is_public?: boolean
          key?: string
          updated_at?: string
          updated_by?: string | null
          value_json?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "site_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      apply_payment_status: {
        Args: {
          p_currency: string
          p_event_key: string
          p_event_type: string
          p_fraud_status: string
          p_gross_amount: number
          p_order_id: string
          p_payload_redacted: Json
          p_signature_valid: boolean
          p_transaction_id: string
          p_transaction_status: string
        }
        Returns: string
      }
      cancel_booking: {
        Args: { p_booking_id: string; p_reason?: string }
        Returns: {
          needs_refund: boolean
        }[]
      }
      claim_notifications: {
        Args: { p_limit?: number }
        Returns: {
          attempt_count: number
          booking_id: string
          event_key: string
          id: string
          patient_id: string
          template_key: string
        }[]
      }
      complete_notification: {
        Args: {
          p_error: string
          p_id: string
          p_outcome: string
          p_provider: string
          p_provider_message_id: string
        }
        Returns: Database["public"]["Enums"]["notification_status"]
      }
      count_active_bookings_on: {
        Args: {
          p_date: string
          p_doctor_id?: string
          p_end?: string
          p_start?: string
        }
        Returns: number
      }
      create_booking: {
        Args: {
          p_doctor_id: string
          p_notes?: string
          p_patient_id?: string
          p_payment_option?: string
          p_service_id: string
          p_start: string
        }
        Returns: {
          booking_code: string
          booking_id: string
        }[]
      }
      dashboard_summary: { Args: Record<PropertyKey, never>; Returns: Json }
      expire_overdue_bookings: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      finish_job_run: {
        Args: { p_error: string; p_id: string; p_ok: boolean; p_summary: Json }
        Returns: undefined
      }
      get_available_slots: {
        Args: { p_date: string; p_doctor_id: string; p_service_id: string }
        Returns: {
          slot_end: string
          slot_start: string
        }[]
      }
      prepare_payment: {
        Args: { p_booking_id: string }
        Returns: {
          amount: number
          booking_code: string
          customer_email: string
          customer_name: string
          customer_phone: string
          existing_redirect_url: string
          existing_token: string
          expires_at: string
          item_name: string
          order_id: string
          payment_id: string
        }[]
      }
      prune_job_runs: { Args: Record<PropertyKey, never>; Returns: number }
      prune_rate_limits: { Args: Record<PropertyKey, never>; Returns: number }
      rate_limit_hit: {
        Args: { p_key_hash: string; p_limit: number; p_window_seconds: number }
        Returns: boolean
      }
      record_manual_refund: {
        Args: { p_amount: number; p_note: string; p_payment_id: string }
        Returns: Database["public"]["Enums"]["payment_status"]
      }
      record_onsite_payment: {
        Args: { p_payment_id: string }
        Returns: undefined
      }
      reschedule_booking: {
        Args: { p_booking_id: string; p_new_start: string }
        Returns: undefined
      }
      retry_notification: { Args: { p_id: string }; Returns: undefined }
      start_job_run: { Args: { p_job: string }; Returns: string }
      time_to_minutes: { Args: { t: string }; Returns: number }
      transition_booking_status: {
        Args: {
          p_booking_id: string
          p_reason?: string
          p_to: Database["public"]["Enums"]["booking_status"]
        }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "ADMIN" | "RECEPTIONIST" | "DOCTOR" | "PATIENT"
      booking_status:
        | "PENDING_PAYMENT"
        | "CONFIRMED"
        | "CHECKED_IN"
        | "IN_PROGRESS"
        | "COMPLETED"
        | "CANCELLED"
        | "NO_SHOW"
        | "EXPIRED"
      job_status: "RUNNING" | "SUCCEEDED" | "FAILED" | "SKIPPED"
      notification_status:
        | "PENDING"
        | "PROCESSING"
        | "SENT"
        | "FAILED"
        | "PERMANENT_FAILURE"
        | "SKIPPED"
        | "SIMULATED"
      page_status: "DRAFT" | "PUBLISHED"
      payment_status:
        | "UNPAID"
        | "PENDING"
        | "PAID"
        | "FAILED"
        | "EXPIRED"
        | "CANCELLED"
        | "REFUNDED"
        | "PARTIALLY_REFUNDED"
      payment_type: "FULL" | "DEPOSIT" | "ONSITE"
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
      app_role: ["ADMIN", "RECEPTIONIST", "DOCTOR", "PATIENT"],
      booking_status: [
        "PENDING_PAYMENT",
        "CONFIRMED",
        "CHECKED_IN",
        "IN_PROGRESS",
        "COMPLETED",
        "CANCELLED",
        "NO_SHOW",
        "EXPIRED",
      ],
      job_status: ["RUNNING", "SUCCEEDED", "FAILED", "SKIPPED"],
      notification_status: [
        "PENDING",
        "PROCESSING",
        "SENT",
        "FAILED",
        "PERMANENT_FAILURE",
        "SKIPPED",
        "SIMULATED",
      ],
      page_status: ["DRAFT", "PUBLISHED"],
      payment_status: [
        "UNPAID",
        "PENDING",
        "PAID",
        "FAILED",
        "EXPIRED",
        "CANCELLED",
        "REFUNDED",
        "PARTIALLY_REFUNDED",
      ],
      payment_type: ["FULL", "DEPOSIT", "ONSITE"],
    },
  },
} as const
