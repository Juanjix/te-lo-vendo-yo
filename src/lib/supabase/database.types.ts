/**
 * Generated from the local database schema — do not edit by hand.
 * Regenerate: `pnpm db:types` (Supabase CLI) or `scripts/db/local-postgres.sh types` (no Docker).
 */
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  public: {
    Tables: {
      asset_categories: {
        Row: {
          code: string
          kind: Database['public']['Enums']['asset_kind']
          label: string
          active: boolean
          sort_order: number
        }
        Insert: {
          code: string
          kind: Database['public']['Enums']['asset_kind']
          label: string
          active?: boolean
          sort_order?: number
        }
        Update: {
          code?: string
          kind?: Database['public']['Enums']['asset_kind']
          label?: string
          active?: boolean
          sort_order?: number
        }
        Relationships: []
      }
      asset_media: {
        Row: {
          id: string
          asset_id: string
          bucket_id: string
          object_path: string
          public_object_path: string | null
          mime_type: string
          byte_size: number
          width: number | null
          height: number | null
          status: Database['public']['Enums']['media_status']
          uploaded_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          asset_id: string
          bucket_id: string
          object_path: string
          public_object_path?: string | null
          mime_type: string
          byte_size: number
          width?: number | null
          height?: number | null
          status?: Database['public']['Enums']['media_status']
          uploaded_by?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          asset_id?: string
          bucket_id?: string
          object_path?: string
          public_object_path?: string | null
          mime_type?: string
          byte_size?: number
          width?: number | null
          height?: number | null
          status?: Database['public']['Enums']['media_status']
          uploaded_by?: string | null
          created_at?: string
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
          serial_or_vin: string | null
          plate: string | null
          private_address: string | null
          updated_at: string
        }
        Insert: {
          asset_id: string
          serial_or_vin?: string | null
          plate?: string | null
          private_address?: string | null
          updated_at?: string
        }
        Update: {
          asset_id?: string
          serial_or_vin?: string | null
          plate?: string | null
          private_address?: string | null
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
        ]
      }
      asset_revisions: {
        Row: {
          id: string
          asset_id: string
          kind: Database['public']['Enums']['asset_kind']
          revision_number: number
          based_on_revision_id: string | null
          status: Database['public']['Enums']['revision_status']
          title: string
          description: string
          brand: string
          model: string
          year: number | null
          condition: Database['public']['Enums']['asset_condition'] | null
          location_department: string | null
          location_city: string | null
          asking_price_cop: number | null
          currency: string
          price_visibility: Database['public']['Enums']['price_visibility']
          created_by: string | null
          created_at: string
          updated_at: string
          submitted_at: string | null
          decided_at: string | null
          decided_by: string | null
        }
        Insert: {
          id?: string
          asset_id: string
          kind: Database['public']['Enums']['asset_kind']
          revision_number: number
          based_on_revision_id?: string | null
          status?: Database['public']['Enums']['revision_status']
          title?: string
          description?: string
          brand?: string
          model?: string
          year?: number | null
          condition?: Database['public']['Enums']['asset_condition'] | null
          location_department?: string | null
          location_city?: string | null
          asking_price_cop?: number | null
          currency?: string
          price_visibility?: Database['public']['Enums']['price_visibility']
          created_by?: string | null
          created_at?: string
          updated_at?: string
          submitted_at?: string | null
          decided_at?: string | null
          decided_by?: string | null
        }
        Update: {
          id?: string
          asset_id?: string
          kind?: Database['public']['Enums']['asset_kind']
          revision_number?: number
          based_on_revision_id?: string | null
          status?: Database['public']['Enums']['revision_status']
          title?: string
          description?: string
          brand?: string
          model?: string
          year?: number | null
          condition?: Database['public']['Enums']['asset_condition'] | null
          location_department?: string | null
          location_city?: string | null
          asking_price_cop?: number | null
          currency?: string
          price_visibility?: Database['public']['Enums']['price_visibility']
          created_by?: string | null
          created_at?: string
          updated_at?: string
          submitted_at?: string | null
          decided_at?: string | null
          decided_by?: string | null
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
          id: string
          reference_code: string
          kind: Database['public']['Enums']['asset_kind']
          category_code: string
          owner_id: string | null
          availability: Database['public']['Enums']['asset_availability']
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          reference_code: string
          kind: Database['public']['Enums']['asset_kind']
          category_code: string
          owner_id?: string | null
          availability?: Database['public']['Enums']['asset_availability']
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          reference_code?: string
          kind?: Database['public']['Enums']['asset_kind']
          category_code?: string
          owner_id?: string | null
          availability?: Database['public']['Enums']['asset_availability']
          created_by?: string | null
          created_at?: string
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
          id: number
          occurred_at: string
          actor_id: string | null
          actor_kind: string
          action: string
          resource_type: string
          resource_id: string
          revision_id: string | null
          previous_state: string | null
          new_state: string | null
        }
        Insert: {
          id?: never
          occurred_at?: string
          actor_id?: string | null
          actor_kind: string
          action: string
          resource_type: string
          resource_id: string
          revision_id?: string | null
          previous_state?: string | null
          new_state?: string | null
        }
        Update: {
          id?: never
          occurred_at?: string
          actor_id?: string | null
          actor_kind?: string
          action?: string
          resource_type?: string
          resource_id?: string
          revision_id?: string | null
          previous_state?: string | null
          new_state?: string | null
        }
        Relationships: []
      }
      commercial_authorizations: {
        Row: {
          id: string
          asset_id: string
          status: Database['public']['Enums']['authorization_status']
          agreement_reference: string
          valid_from: string
          valid_until: string | null
          recorded_by: string | null
          recorded_at: string
          revoked_by: string | null
          revoked_at: string | null
        }
        Insert: {
          id?: string
          asset_id: string
          status?: Database['public']['Enums']['authorization_status']
          agreement_reference: string
          valid_from?: string
          valid_until?: string | null
          recorded_by?: string | null
          recorded_at?: string
          revoked_by?: string | null
          revoked_at?: string | null
        }
        Update: {
          id?: string
          asset_id?: string
          status?: Database['public']['Enums']['authorization_status']
          agreement_reference?: string
          valid_from?: string
          valid_until?: string | null
          recorded_by?: string | null
          recorded_at?: string
          revoked_by?: string | null
          revoked_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'commercial_authorizations_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: true
            referencedRelation: 'assets'
            referencedColumns: ['id']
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
          published_revision_id: string
          status: Database['public']['Enums']['listing_status']
          slug: string
          first_published_at: string
          last_published_at: string
          published_by: string | null
          updated_at: string
        }
        Insert: {
          asset_id: string
          published_revision_id: string
          status: Database['public']['Enums']['listing_status']
          slug: string
          first_published_at?: string
          last_published_at?: string
          published_by?: string | null
          updated_at?: string
        }
        Update: {
          asset_id?: string
          published_revision_id?: string
          status?: Database['public']['Enums']['listing_status']
          slug?: string
          first_published_at?: string
          last_published_at?: string
          published_by?: string | null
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
          revision_id: string
          kind: Database['public']['Enums']['asset_kind']
          hours_used: number | null
          operating_weight_kg: number | null
        }
        Insert: {
          revision_id: string
          kind?: Database['public']['Enums']['asset_kind']
          hours_used?: number | null
          operating_weight_kg?: number | null
        }
        Update: {
          revision_id?: string
          kind?: Database['public']['Enums']['asset_kind']
          hours_used?: number | null
          operating_weight_kg?: number | null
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
          id: number
          asset_id: string
          revision_id: string
          action: Database['public']['Enums']['moderation_action']
          message_to_owner: string | null
          actor_id: string | null
          created_at: string
        }
        Insert: {
          id?: never
          asset_id: string
          revision_id: string
          action: Database['public']['Enums']['moderation_action']
          message_to_owner?: string | null
          actor_id?: string | null
          created_at?: string
        }
        Update: {
          id?: never
          asset_id?: string
          revision_id?: string
          action?: Database['public']['Enums']['moderation_action']
          message_to_owner?: string | null
          actor_id?: string | null
          created_at?: string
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
          id: string
          kind: Database['public']['Enums']['asset_kind']
          title: string
          required: boolean
          sort_order: number
          visibility: Database['public']['Enums']['slot_visibility']
          active: boolean
        }
        Insert: {
          id: string
          kind: Database['public']['Enums']['asset_kind']
          title: string
          required?: boolean
          sort_order: number
          visibility?: Database['public']['Enums']['slot_visibility']
          active?: boolean
        }
        Update: {
          id?: string
          kind?: Database['public']['Enums']['asset_kind']
          title?: string
          required?: boolean
          sort_order?: number
          visibility?: Database['public']['Enums']['slot_visibility']
          active?: boolean
        }
        Relationships: []
      }
      profiles: {
        Row: {
          id: string
          display_name: string
          phone_e164: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          display_name?: string
          phone_e164?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          display_name?: string
          phone_e164?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      revision_media: {
        Row: {
          revision_id: string
          media_id: string
          asset_id: string
          slot_id: string | null
          position: number
        }
        Insert: {
          revision_id: string
          media_id: string
          asset_id: string
          slot_id?: string | null
          position?: number
        }
        Update: {
          revision_id?: string
          media_id?: string
          asset_id?: string
          slot_id?: string | null
          position?: number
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
          user_id: string
          active: boolean
          granted_at: string
          granted_by: string
          revoked_at: string | null
        }
        Insert: {
          user_id: string
          active?: boolean
          granted_at?: string
          granted_by: string
          revoked_at?: string | null
        }
        Update: {
          user_id?: string
          active?: boolean
          granted_at?: string
          granted_by?: string
          revoked_at?: string | null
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
          revision_id: string
          kind: Database['public']['Enums']['asset_kind']
          mileage_km: number | null
          transmission: Database['public']['Enums']['transmission'] | null
          fuel: Database['public']['Enums']['fuel'] | null
          documents_up_to_date: boolean | null
        }
        Insert: {
          revision_id: string
          kind?: Database['public']['Enums']['asset_kind']
          mileage_km?: number | null
          transmission?: Database['public']['Enums']['transmission'] | null
          fuel?: Database['public']['Enums']['fuel'] | null
          documents_up_to_date?: boolean | null
        }
        Update: {
          revision_id?: string
          kind?: Database['public']['Enums']['asset_kind']
          mileage_km?: number | null
          transmission?: Database['public']['Enums']['transmission'] | null
          fuel?: Database['public']['Enums']['fuel'] | null
          documents_up_to_date?: boolean | null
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
          slug: string | null
          slot_id: string | null
          position: number | null
          public_object_path: string | null
          mime_type: string | null
          width: number | null
          height: number | null
        }
        Relationships: []
      }
      public_listings: {
        Row: {
          slug: string | null
          reference_code: string | null
          kind: Database['public']['Enums']['asset_kind'] | null
          category_code: string | null
          category_label: string | null
          availability: Database['public']['Enums']['asset_availability'] | null
          title: string | null
          description: string | null
          brand: string | null
          model: string | null
          year: number | null
          condition: Database['public']['Enums']['asset_condition'] | null
          location_department: string | null
          location_city: string | null
          price_visibility: Database['public']['Enums']['price_visibility'] | null
          price_cop: number | null
          currency: string | null
          hours_used: number | null
          operating_weight_kg: number | null
          mileage_km: number | null
          transmission: Database['public']['Enums']['transmission'] | null
          fuel: Database['public']['Enums']['fuel'] | null
          first_published_at: string | null
          last_published_at: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      approve_revision: {
        Args: {
          p_revision_id: string
          p_internal_note?: string
        }
        Returns: Database['public']['Enums']['revision_status']
      }
      create_revision_from_latest: {
        Args: {
          p_asset_id: string
        }
        Returns: string
      }
      publish_revision: {
        Args: {
          p_revision_id: string
        }
        Returns: string
      }
      record_commercial_authorization: {
        Args: {
          p_asset_id: string
          p_agreement_reference: string
          p_valid_until?: string
        }
        Returns: string
      }
      reject_revision: {
        Args: {
          p_revision_id: string
          p_message_to_owner: string
          p_internal_note?: string
        }
        Returns: Database['public']['Enums']['revision_status']
      }
      request_revision_changes: {
        Args: {
          p_revision_id: string
          p_message_to_owner: string
          p_internal_note?: string
        }
        Returns: Database['public']['Enums']['revision_status']
      }
      revoke_commercial_authorization: {
        Args: {
          p_asset_id: string
        }
        Returns: undefined
      }
      set_asset_availability: {
        Args: {
          p_asset_id: string
          p_availability: Database['public']['Enums']['asset_availability']
        }
        Returns: undefined
      }
      submit_revision: {
        Args: {
          p_revision_id: string
        }
        Returns: Database['public']['Enums']['revision_status']
      }
      withdraw_listing: {
        Args: {
          p_asset_id: string
        }
        Returns: undefined
      }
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
    CompositeTypes: { [_ in never]: never }
  }
}

type PublicSchema = Database['public']
export type Tables<T extends keyof PublicSchema['Tables']> = PublicSchema['Tables'][T]['Row']
export type TablesInsert<T extends keyof PublicSchema['Tables']> =
  PublicSchema['Tables'][T]['Insert']
export type TablesUpdate<T extends keyof PublicSchema['Tables']> =
  PublicSchema['Tables'][T]['Update']
export type Views<T extends keyof PublicSchema['Views']> = PublicSchema['Views'][T]['Row']
export type Enums<T extends keyof PublicSchema['Enums']> = PublicSchema['Enums'][T]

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
