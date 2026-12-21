export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  public: {
    Tables: {
      asset_categories: {
        Row: {
          active: boolean
          code: string
          kind: Database['public']['Enums']['asset_kind']
          label: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          kind: Database['public']['Enums']['asset_kind']
          label: string
          sort_order?: number
        }
        Update: {
          active?: boolean
          code?: string
          kind?: Database['public']['Enums']['asset_kind']
          label?: string
          sort_order?: number
        }
        Relationships: []
      }
      asset_media: {
        Row: {
          asset_id: string
          bucket_id: string
          byte_size: number
          created_at: string
          height: number | null
          id: string
          mime_type: string
          object_path: string
          public_object_path: string | null
          status: Database['public']['Enums']['media_status']
          uploaded_by: string | null
          width: number | null
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          bucket_id: string
          byte_size: number
          created_at?: string
          height?: number | null
          id?: string
          mime_type: string
          object_path: string
          public_object_path?: string | null
          status?: Database['public']['Enums']['media_status']
          uploaded_by?: string | null
          width?: number | null
        }
        Update: {
          asset_id?: string
          bucket_id?: string
          byte_size?: number
          created_at?: string
          height?: number | null
          id?: string
          mime_type?: string
          object_path?: string
          public_object_path?: string | null
          status?: Database['public']['Enums']['media_status']
          uploaded_by?: string | null
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: 'asset_media_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: false
            referencedRelation: 'assets'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'asset_media_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: false
            referencedRelation: 'staff_inventory'
            referencedColumns: ['asset_id']
          },
          {
            foreignKeyName: 'asset_media_uploaded_by_fkey'
            columns: ['uploaded_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      asset_private_details: {
        Row: {
          asset_id: string
          plate: string | null
          private_address: string | null
          serial_or_vin: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          plate?: string | null
          private_address?: string | null
          serial_or_vin?: string | null
          updated_at?: string
        }
        Update: {
          asset_id?: string
          plate?: string | null
          private_address?: string | null
          serial_or_vin?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'asset_private_details_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: true
            referencedRelation: 'assets'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'asset_private_details_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: true
            referencedRelation: 'staff_inventory'
            referencedColumns: ['asset_id']
          },
        ]
      }
      asset_revisions: {
        Row: {
          asking_price_cop: number | null
          asset_id: string
          based_on_revision_id: string | null
          brand: string
          condition: Database['public']['Enums']['asset_condition'] | null
          created_at: string
          created_by: string | null
          currency: string
          decided_at: string | null
          decided_by: string | null
          description: string
          id: string
          kind: Database['public']['Enums']['asset_kind']
          known_defects: string
          location_city: string | null
          location_department: string | null
          model: string
          price_visibility: Database['public']['Enums']['price_visibility']
          revision_number: number
          status: Database['public']['Enums']['revision_status']
          submitted_at: string | null
          title: string
          updated_at: string
          year: number | null
        }
        ComputedFields: never
        Insert: {
          asking_price_cop?: number | null
          asset_id: string
          based_on_revision_id?: string | null
          brand?: string
          condition?: Database['public']['Enums']['asset_condition'] | null
          created_at?: string
          created_by?: string | null
          currency?: string
          decided_at?: string | null
          decided_by?: string | null
          description?: string
          id?: string
          kind: Database['public']['Enums']['asset_kind']
          known_defects?: string
          location_city?: string | null
          location_department?: string | null
          model?: string
          price_visibility?: Database['public']['Enums']['price_visibility']
          revision_number: number
          status?: Database['public']['Enums']['revision_status']
          submitted_at?: string | null
          title?: string
          updated_at?: string
          year?: number | null
        }
        Update: {
          asking_price_cop?: number | null
          asset_id?: string
          based_on_revision_id?: string | null
          brand?: string
          condition?: Database['public']['Enums']['asset_condition'] | null
          created_at?: string
          created_by?: string | null
          currency?: string
          decided_at?: string | null
          decided_by?: string | null
          description?: string
          id?: string
          kind?: Database['public']['Enums']['asset_kind']
          known_defects?: string
          location_city?: string | null
          location_department?: string | null
          model?: string
          price_visibility?: Database['public']['Enums']['price_visibility']
          revision_number?: number
          status?: Database['public']['Enums']['revision_status']
          submitted_at?: string | null
          title?: string
          updated_at?: string
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: 'asset_revisions_asset_id_kind_fkey'
            columns: ['asset_id', 'kind']
            isOneToOne: false
            referencedRelation: 'assets'
            referencedColumns: ['id', 'kind']
          },
          {
            foreignKeyName: 'asset_revisions_asset_id_kind_fkey'
            columns: ['asset_id', 'kind']
            isOneToOne: false
            referencedRelation: 'staff_inventory'
            referencedColumns: ['asset_id', 'kind']
          },
          {
            foreignKeyName: 'asset_revisions_based_on_revision_id_asset_id_fkey'
            columns: ['based_on_revision_id', 'asset_id']
            isOneToOne: false
            referencedRelation: 'asset_revisions'
            referencedColumns: ['id', 'asset_id']
          },
          {
            foreignKeyName: 'asset_revisions_created_by_fkey'
            columns: ['created_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'asset_revisions_decided_by_fkey'
            columns: ['decided_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      assets: {
        Row: {
          availability: Database['public']['Enums']['asset_availability']
          category_code: string
          created_at: string
          created_by: string | null
          id: string
          kind: Database['public']['Enums']['asset_kind']
          owner_id: string | null
          reference_code: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          availability?: Database['public']['Enums']['asset_availability']
          category_code: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind: Database['public']['Enums']['asset_kind']
          owner_id?: string | null
          reference_code: string
          updated_at?: string
        }
        Update: {
          availability?: Database['public']['Enums']['asset_availability']
          category_code?: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: Database['public']['Enums']['asset_kind']
          owner_id?: string | null
          reference_code?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'assets_category_code_kind_fkey'
            columns: ['category_code', 'kind']
            isOneToOne: false
            referencedRelation: 'asset_categories'
            referencedColumns: ['code', 'kind']
          },
          {
            foreignKeyName: 'assets_created_by_fkey'
            columns: ['created_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'assets_owner_id_fkey'
            columns: ['owner_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      audit_events: {
        Row: {
          action: string
          actor_id: string | null
          actor_kind: string
          id: number
          new_state: string | null
          occurred_at: string
          previous_state: string | null
          resource_id: string
          resource_type: string
          revision_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          actor_kind: string
          id?: never
          new_state?: string | null
          occurred_at?: string
          previous_state?: string | null
          resource_id: string
          resource_type: string
          revision_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_kind?: string
          id?: never
          new_state?: string | null
          occurred_at?: string
          previous_state?: string | null
          resource_id?: string
          resource_type?: string
          revision_id?: string | null
        }
        Relationships: []
      }
      commercial_authorizations: {
        Row: {
          agreement_reference: string
          asset_id: string
          id: string
          recorded_at: string
          recorded_by: string | null
          revoked_at: string | null
          revoked_by: string | null
          status: Database['public']['Enums']['authorization_status']
          valid_from: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          agreement_reference: string
          asset_id: string
          id?: string
          recorded_at?: string
          recorded_by?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          status?: Database['public']['Enums']['authorization_status']
          valid_from?: string
          valid_until?: string | null
        }
        Update: {
          agreement_reference?: string
          asset_id?: string
          id?: string
          recorded_at?: string
          recorded_by?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          status?: Database['public']['Enums']['authorization_status']
          valid_from?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'commercial_authorizations_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: false
            referencedRelation: 'assets'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'commercial_authorizations_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: false
            referencedRelation: 'staff_inventory'
            referencedColumns: ['asset_id']
          },
          {
            foreignKeyName: 'commercial_authorizations_recorded_by_fkey'
            columns: ['recorded_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'commercial_authorizations_revoked_by_fkey'
            columns: ['revoked_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      listings: {
        Row: {
          asset_id: string
          first_published_at: string
          last_published_at: string
          published_by: string | null
          published_revision_id: string
          slug: string
          status: Database['public']['Enums']['listing_status']
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          first_published_at?: string
          last_published_at?: string
          published_by?: string | null
          published_revision_id: string
          slug: string
          status: Database['public']['Enums']['listing_status']
          updated_at?: string
        }
        Update: {
          asset_id?: string
          first_published_at?: string
          last_published_at?: string
          published_by?: string | null
          published_revision_id?: string
          slug?: string
          status?: Database['public']['Enums']['listing_status']
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'listings_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: true
            referencedRelation: 'assets'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'listings_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: true
            referencedRelation: 'staff_inventory'
            referencedColumns: ['asset_id']
          },
          {
            foreignKeyName: 'listings_published_by_fkey'
            columns: ['published_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'listings_published_revision_id_asset_id_fkey'
            columns: ['published_revision_id', 'asset_id']
            isOneToOne: false
            referencedRelation: 'asset_revisions'
            referencedColumns: ['id', 'asset_id']
          },
        ]
      }
      machinery_specs: {
        Row: {
          attachments: string
          hours_used: number | null
          kind: Database['public']['Enums']['asset_kind']
          operating_weight_kg: number | null
          revision_id: string
        }
        ComputedFields: never
        Insert: {
          attachments?: string
          hours_used?: number | null
          kind?: Database['public']['Enums']['asset_kind']
          operating_weight_kg?: number | null
          revision_id: string
        }
        Update: {
          attachments?: string
          hours_used?: number | null
          kind?: Database['public']['Enums']['asset_kind']
          operating_weight_kg?: number | null
          revision_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'machinery_specs_revision_id_kind_fkey'
            columns: ['revision_id', 'kind']
            isOneToOne: false
            referencedRelation: 'asset_revisions'
            referencedColumns: ['id', 'kind']
          },
        ]
      }
      moderation_events: {
        Row: {
          action: Database['public']['Enums']['moderation_action']
          actor_id: string | null
          asset_id: string
          created_at: string
          id: number
          message_to_owner: string | null
          revision_id: string
        }
        ComputedFields: never
        Insert: {
          action: Database['public']['Enums']['moderation_action']
          actor_id?: string | null
          asset_id: string
          created_at?: string
          id?: never
          message_to_owner?: string | null
          revision_id: string
        }
        Update: {
          action?: Database['public']['Enums']['moderation_action']
          actor_id?: string | null
          asset_id?: string
          created_at?: string
          id?: never
          message_to_owner?: string | null
          revision_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'moderation_events_actor_id_fkey'
            columns: ['actor_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'moderation_events_revision_id_asset_id_fkey'
            columns: ['revision_id', 'asset_id']
            isOneToOne: false
            referencedRelation: 'asset_revisions'
            referencedColumns: ['id', 'asset_id']
          },
        ]
      }
      moderation_notes: {
        Row: {
          event_id: number
          note: string
        }
        ComputedFields: never
        Insert: {
          event_id: number
          note: string
        }
        Update: {
          event_id?: number
          note?: string
        }
        Relationships: [
          {
            foreignKeyName: 'moderation_notes_event_id_fkey'
            columns: ['event_id']
            isOneToOne: true
            referencedRelation: 'moderation_events'
            referencedColumns: ['id']
          },
        ]
      }
      photo_slots: {
        Row: {
          active: boolean
          id: string
          kind: Database['public']['Enums']['asset_kind']
          required: boolean
          sort_order: number
          title: string
          visibility: Database['public']['Enums']['slot_visibility']
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          id: string
          kind: Database['public']['Enums']['asset_kind']
          required?: boolean
          sort_order: number
          title: string
          visibility?: Database['public']['Enums']['slot_visibility']
        }
        Update: {
          active?: boolean
          id?: string
          kind?: Database['public']['Enums']['asset_kind']
          required?: boolean
          sort_order?: number
          title?: string
          visibility?: Database['public']['Enums']['slot_visibility']
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string
          id: string
          phone_e164: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string
          id: string
          phone_e164?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_name?: string
          id?: string
          phone_e164?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      revision_media: {
        Row: {
          asset_id: string
          media_id: string
          position: number
          revision_id: string
          slot_id: string | null
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          media_id: string
          position?: number
          revision_id: string
          slot_id?: string | null
        }
        Update: {
          asset_id?: string
          media_id?: string
          position?: number
          revision_id?: string
          slot_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'revision_media_media_id_asset_id_fkey'
            columns: ['media_id', 'asset_id']
            isOneToOne: false
            referencedRelation: 'asset_media'
            referencedColumns: ['id', 'asset_id']
          },
          {
            foreignKeyName: 'revision_media_revision_id_asset_id_fkey'
            columns: ['revision_id', 'asset_id']
            isOneToOne: false
            referencedRelation: 'asset_revisions'
            referencedColumns: ['id', 'asset_id']
          },
          {
            foreignKeyName: 'revision_media_slot_id_fkey'
            columns: ['slot_id']
            isOneToOne: false
            referencedRelation: 'photo_slots'
            referencedColumns: ['id']
          },
        ]
      }
      staff_members: {
        Row: {
          active: boolean
          granted_at: string
          granted_by: string
          revoked_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          granted_at?: string
          granted_by: string
          revoked_at?: string | null
          user_id: string
        }
        Update: {
          active?: boolean
          granted_at?: string
          granted_by?: string
          revoked_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'staff_members_user_id_fkey'
            columns: ['user_id']
            isOneToOne: true
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      vehicle_specs: {
        Row: {
          documents_up_to_date: boolean | null
          fuel: Database['public']['Enums']['fuel'] | null
          kind: Database['public']['Enums']['asset_kind']
          mileage_km: number | null
          revision_id: string
          transmission: Database['public']['Enums']['transmission'] | null
        }
        ComputedFields: never
        Insert: {
          documents_up_to_date?: boolean | null
          fuel?: Database['public']['Enums']['fuel'] | null
          kind?: Database['public']['Enums']['asset_kind']
          mileage_km?: number | null
          revision_id: string
          transmission?: Database['public']['Enums']['transmission'] | null
        }
        Update: {
          documents_up_to_date?: boolean | null
          fuel?: Database['public']['Enums']['fuel'] | null
          kind?: Database['public']['Enums']['asset_kind']
          mileage_km?: number | null
          revision_id?: string
          transmission?: Database['public']['Enums']['transmission'] | null
        }
        Relationships: [
          {
            foreignKeyName: 'vehicle_specs_revision_id_kind_fkey'
            columns: ['revision_id', 'kind']
            isOneToOne: false
            referencedRelation: 'asset_revisions'
            referencedColumns: ['id', 'kind']
          },
        ]
      }
    }
    Views: {
      public_listing_media: {
        Row: {
          height: number | null
          mime_type: string
          position: number
          public_object_path: string | null
          slot_id: string | null
          slot_title: string | null
          slug: string
          width: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: 'revision_media_slot_id_fkey'
            columns: ['slot_id']
            isOneToOne: false
            referencedRelation: 'photo_slots'
            referencedColumns: ['id']
          },
        ]
      }
      public_listings: {
        Row: {
          attachments: string | null
          availability: Database['public']['Enums']['asset_availability']
          brand: string
          category_code: string
          category_label: string
          condition: Database['public']['Enums']['asset_condition'] | null
          currency: string
          description: string
          first_published_at: string
          fuel: Database['public']['Enums']['fuel'] | null
          hours_used: number | null
          kind: Database['public']['Enums']['asset_kind']
          known_defects: string
          last_published_at: string
          location_city: string | null
          location_department: string | null
          mileage_km: number | null
          model: string
          operating_weight_kg: number | null
          price_cop: number | null
          price_visibility: Database['public']['Enums']['price_visibility']
          reference_code: string
          search_text: string | null
          slug: string
          title: string
          transmission: Database['public']['Enums']['transmission'] | null
          year: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: 'assets_category_code_kind_fkey'
            columns: ['category_code', 'kind']
            isOneToOne: false
            referencedRelation: 'asset_categories'
            referencedColumns: ['code', 'kind']
          },
        ]
      }
      staff_inventory: {
        Row: {
          asking_price_cop: number | null
          asset_id: string
          availability: Database['public']['Enums']['asset_availability']
          brand: string
          category_code: string
          category_label: string
          created_at: string
          kind: Database['public']['Enums']['asset_kind']
          last_published_at: string | null
          latest_revision_id: string
          listing_status: Database['public']['Enums']['listing_status'] | null
          managed_by_staff: boolean | null
          model: string
          published_revision_id: string | null
          reference_code: string
          revision_number: number
          revision_status: Database['public']['Enums']['revision_status']
          search_text: string | null
          slug: string | null
          title: string
          updated_at: string | null
          year: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: 'assets_category_code_kind_fkey'
            columns: ['category_code', 'kind']
            isOneToOne: false
            referencedRelation: 'asset_categories'
            referencedColumns: ['code', 'kind']
          },
        ]
      }
    }
    Functions: {
      approve_revision: {
        Args: { p_internal_note?: string; p_revision_id: string }
        Returns: Database['public']['Enums']['revision_status']
      }
      arrange_managed_media: {
        Args: { p_media_ids: string[]; p_revision_id: string; p_slot_ids: string[] }
        Returns: undefined
      }
      attach_managed_media: {
        Args: {
          p_byte_size: number
          p_height: number
          p_object_path: string
          p_replace_media_id?: string
          p_revision_id: string
          p_slot_id?: string
          p_width: number
        }
        Returns: string
      }
      clear_media_promotion: { Args: { p_media_id: string }; Returns: undefined }
      create_managed_asset: {
        Args: {
          p_category_code: string
          p_kind: Database['public']['Enums']['asset_kind']
          p_title: string
        }
        Returns: string
      }
      create_revision_from_latest: { Args: { p_asset_id: string }; Returns: string }
      detach_managed_media: {
        Args: { p_media_id: string; p_revision_id: string }
        Returns: undefined
      }
      mark_media_promoted: { Args: { p_media_id: string }; Returns: undefined }
      publish_revision: { Args: { p_revision_id: string }; Returns: string }
      record_commercial_authorization: {
        Args: { p_agreement_reference: string; p_asset_id: string; p_valid_until?: string }
        Returns: string
      }
      reject_revision: {
        Args: { p_internal_note?: string; p_message_to_owner: string; p_revision_id: string }
        Returns: Database['public']['Enums']['revision_status']
      }
      request_revision_changes: {
        Args: { p_internal_note?: string; p_message_to_owner: string; p_revision_id: string }
        Returns: Database['public']['Enums']['revision_status']
      }
      revoke_commercial_authorization: { Args: { p_asset_id: string }; Returns: undefined }
      save_managed_draft: {
        Args: { p_content: Json; p_expected_version: string; p_revision_id: string }
        Returns: string
      }
      set_asset_availability: {
        Args: {
          p_asset_id: string
          p_availability: Database['public']['Enums']['asset_availability']
        }
        Returns: undefined
      }
      stale_public_files: {
        Args: { p_asset_id?: string; p_min_age?: string }
        Returns: {
          media_id: string
          object_name: string
        }[]
      }
      submit_revision: {
        Args: { p_revision_id: string }
        Returns: Database['public']['Enums']['revision_status']
      }
      withdraw_listing: { Args: { p_asset_id: string }; Returns: undefined }
    }
    Enums: {
      asset_availability: 'available' | 'reserved' | 'sold' | 'withdrawn'
      asset_condition: 'excellent' | 'good' | 'fair' | 'needs_repair'
      asset_kind: 'machinery' | 'vehicle'
      authorization_status: 'active' | 'revoked'
      fuel: 'gasoline' | 'diesel' | 'hybrid' | 'electric' | 'gas'
      listing_status: 'published' | 'paused' | 'withdrawn'
      media_status: 'pending' | 'approved' | 'rejected'
      moderation_action: 'submitted' | 'changes_requested' | 'approved' | 'rejected'
      price_visibility: 'shown' | 'on_request'
      revision_status: 'draft' | 'submitted' | 'changes_requested' | 'approved' | 'rejected'
      slot_visibility: 'public' | 'verification_only'
      transmission: 'manual' | 'automatic'
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      asset_availability: ['available', 'reserved', 'sold', 'withdrawn'],
      asset_condition: ['excellent', 'good', 'fair', 'needs_repair'],
      asset_kind: ['machinery', 'vehicle'],
      authorization_status: ['active', 'revoked'],
      fuel: ['gasoline', 'diesel', 'hybrid', 'electric', 'gas'],
      listing_status: ['published', 'paused', 'withdrawn'],
      media_status: ['pending', 'approved', 'rejected'],
      moderation_action: ['submitted', 'changes_requested', 'approved', 'rejected'],
      price_visibility: ['shown', 'on_request'],
      revision_status: ['draft', 'submitted', 'changes_requested', 'approved', 'rejected'],
      slot_visibility: ['public', 'verification_only'],
      transmission: ['manual', 'automatic'],
    },
  },
} as const
