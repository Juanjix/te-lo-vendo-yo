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
          perceptual_hash: string | null
          public_max_width: number | null
          public_object_path: string | null
          quality_flags: string[]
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
          perceptual_hash?: string | null
          public_max_width?: number | null
          public_object_path?: string | null
          quality_flags?: string[]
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
          perceptual_hash?: string | null
          public_max_width?: number | null
          public_object_path?: string | null
          quality_flags?: string[]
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
            referencedRelation: 'moderation_queue'
            referencedColumns: ['asset_id']
          },
          {
            foreignKeyName: 'asset_media_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: false
            referencedRelation: 'my_listings'
            referencedColumns: ['asset_id']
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
            referencedRelation: 'moderation_queue'
            referencedColumns: ['asset_id']
          },
          {
            foreignKeyName: 'asset_private_details_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: true
            referencedRelation: 'my_listings'
            referencedColumns: ['asset_id']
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
          declaration_version: string | null
          description: string
          id: string
          kind: Database['public']['Enums']['asset_kind']
          known_defects: string
          location_city: string | null
          location_department: string | null
          maintenance: Database['public']['Enums']['maintenance_records'] | null
          model: string
          no_known_defects: boolean
          operating_state: Database['public']['Enums']['operating_state'] | null
          owner_note: string
          price_visibility: Database['public']['Enums']['price_visibility']
          revision_number: number
          status: Database['public']['Enums']['revision_status']
          submitted_at: string | null
          title: string
          updated_at: string
          usage_unknown: boolean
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
          declaration_version?: string | null
          description?: string
          id?: string
          kind: Database['public']['Enums']['asset_kind']
          known_defects?: string
          location_city?: string | null
          location_department?: string | null
          maintenance?: Database['public']['Enums']['maintenance_records'] | null
          model?: string
          no_known_defects?: boolean
          operating_state?: Database['public']['Enums']['operating_state'] | null
          owner_note?: string
          price_visibility?: Database['public']['Enums']['price_visibility']
          revision_number: number
          status?: Database['public']['Enums']['revision_status']
          submitted_at?: string | null
          title?: string
          updated_at?: string
          usage_unknown?: boolean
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
          declaration_version?: string | null
          description?: string
          id?: string
          kind?: Database['public']['Enums']['asset_kind']
          known_defects?: string
          location_city?: string | null
          location_department?: string | null
          maintenance?: Database['public']['Enums']['maintenance_records'] | null
          model?: string
          no_known_defects?: boolean
          operating_state?: Database['public']['Enums']['operating_state'] | null
          owner_note?: string
          price_visibility?: Database['public']['Enums']['price_visibility']
          revision_number?: number
          status?: Database['public']['Enums']['revision_status']
          submitted_at?: string | null
          title?: string
          updated_at?: string
          usage_unknown?: boolean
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
            referencedRelation: 'moderation_queue'
            referencedColumns: ['asset_id', 'kind']
          },
          {
            foreignKeyName: 'asset_revisions_asset_id_kind_fkey'
            columns: ['asset_id', 'kind']
            isOneToOne: false
            referencedRelation: 'my_listings'
            referencedColumns: ['asset_id', 'kind']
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
          client_key: string | null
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
          client_key?: string | null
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
          client_key?: string | null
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
            referencedRelation: 'moderation_queue'
            referencedColumns: ['asset_id']
          },
          {
            foreignKeyName: 'commercial_authorizations_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: false
            referencedRelation: 'my_listings'
            referencedColumns: ['asset_id']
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
      commission_payments: {
        Row: {
          amount: number
          commission_id: string
          created_at: string
          id: string
          idempotency_key: string
          paid_on: string
          recorded_by: string | null
          reference: string
          reverses_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          commission_id: string
          created_at?: string
          id?: string
          idempotency_key: string
          paid_on: string
          recorded_by?: string | null
          reference: string
          reverses_id?: string | null
        }
        Update: {
          amount?: number
          commission_id?: string
          created_at?: string
          id?: string
          idempotency_key?: string
          paid_on?: string
          recorded_by?: string | null
          reference?: string
          reverses_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'commission_payments_commission_id_fkey'
            columns: ['commission_id']
            isOneToOne: false
            referencedRelation: 'commissions'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'commission_payments_commission_id_fkey'
            columns: ['commission_id']
            isOneToOne: false
            referencedRelation: 'sale_ledger'
            referencedColumns: ['commission_id']
          },
          {
            foreignKeyName: 'commission_payments_recorded_by_fkey'
            columns: ['recorded_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'commission_payments_reverses_id_fkey'
            columns: ['reverses_id']
            isOneToOne: true
            referencedRelation: 'commission_payments'
            referencedColumns: ['id']
          },
        ]
      }
      commission_terms: {
        Row: {
          base_label: string
          created_at: string
          effective_from: string
          id: number
          rate_bp: number
          source: string
        }
        ComputedFields: never
        Insert: {
          base_label?: string
          created_at?: string
          effective_from: string
          id?: never
          rate_bp: number
          source: string
        }
        Update: {
          base_label?: string
          created_at?: string
          effective_from?: string
          id?: never
          rate_bp?: number
          source?: string
        }
        Relationships: []
      }
      commissions: {
        Row: {
          amount: number
          authorization_id: string
          base_amount: number | null
          base_label: string | null
          confirmed_at: string | null
          created_at: string
          created_by: string | null
          currency: string
          id: string
          method: Database['public']['Enums']['commission_method']
          note: string | null
          rate_bp: number | null
          rounding: string
          sale_id: string
          set_on: string
          status: Database['public']['Enums']['commission_status']
          terms_id: number | null
          terms_source: string
          void_reason: string | null
          voided_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          authorization_id: string
          base_amount?: number | null
          base_label?: string | null
          confirmed_at?: string | null
          created_at?: string
          created_by?: string | null
          currency: string
          id?: string
          method: Database['public']['Enums']['commission_method']
          note?: string | null
          rate_bp?: number | null
          rounding?: string
          sale_id: string
          set_on: string
          status: Database['public']['Enums']['commission_status']
          terms_id?: number | null
          terms_source: string
          void_reason?: string | null
          voided_at?: string | null
        }
        Update: {
          amount?: number
          authorization_id?: string
          base_amount?: number | null
          base_label?: string | null
          confirmed_at?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          method?: Database['public']['Enums']['commission_method']
          note?: string | null
          rate_bp?: number | null
          rounding?: string
          sale_id?: string
          set_on?: string
          status?: Database['public']['Enums']['commission_status']
          terms_id?: number | null
          terms_source?: string
          void_reason?: string | null
          voided_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'commissions_authorization_id_fkey'
            columns: ['authorization_id']
            isOneToOne: false
            referencedRelation: 'commercial_authorizations'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'commissions_created_by_fkey'
            columns: ['created_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'commissions_sale_id_fkey'
            columns: ['sale_id']
            isOneToOne: false
            referencedRelation: 'sale_ledger'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'commissions_sale_id_fkey'
            columns: ['sale_id']
            isOneToOne: false
            referencedRelation: 'sales'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'commissions_terms_id_fkey'
            columns: ['terms_id']
            isOneToOne: false
            referencedRelation: 'commission_terms'
            referencedColumns: ['id']
          },
        ]
      }
      follow_ups: {
        Row: {
          action: string
          created_at: string
          created_by: string | null
          due_on: string
          due_time: string | null
          finished_at: string | null
          finished_by: string | null
          id: string
          kind: Database['public']['Enums']['follow_up_kind']
          opportunity_id: string | null
          prospect_id: string | null
          status: Database['public']['Enums']['follow_up_status']
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          created_by?: string | null
          due_on: string
          due_time?: string | null
          finished_at?: string | null
          finished_by?: string | null
          id?: string
          kind: Database['public']['Enums']['follow_up_kind']
          opportunity_id?: string | null
          prospect_id?: string | null
          status?: Database['public']['Enums']['follow_up_status']
        }
        Update: {
          action?: string
          created_at?: string
          created_by?: string | null
          due_on?: string
          due_time?: string | null
          finished_at?: string | null
          finished_by?: string | null
          id?: string
          kind?: Database['public']['Enums']['follow_up_kind']
          opportunity_id?: string | null
          prospect_id?: string | null
          status?: Database['public']['Enums']['follow_up_status']
        }
        Relationships: [
          {
            foreignKeyName: 'follow_ups_created_by_fkey'
            columns: ['created_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'follow_ups_finished_by_fkey'
            columns: ['finished_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'follow_ups_opportunity_id_fkey'
            columns: ['opportunity_id']
            isOneToOne: false
            referencedRelation: 'opportunities'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'follow_ups_opportunity_id_fkey'
            columns: ['opportunity_id']
            isOneToOne: false
            referencedRelation: 'opportunity_board'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'follow_ups_prospect_id_fkey'
            columns: ['prospect_id']
            isOneToOne: false
            referencedRelation: 'owner_prospects'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'follow_ups_prospect_id_fkey'
            columns: ['prospect_id']
            isOneToOne: false
            referencedRelation: 'prospect_board'
            referencedColumns: ['id']
          },
        ]
      }
      lead_notes: {
        Row: {
          author_id: string | null
          created_at: string
          id: number
          lead_id: string
          note: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          created_at?: string
          id?: never
          lead_id: string
          note: string
        }
        Update: {
          author_id?: string | null
          created_at?: string
          id?: never
          lead_id?: string
          note?: string
        }
        Relationships: [
          {
            foreignKeyName: 'lead_notes_author_id_fkey'
            columns: ['author_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'lead_notes_lead_id_fkey'
            columns: ['lead_id']
            isOneToOne: false
            referencedRelation: 'lead_inbox'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'lead_notes_lead_id_fkey'
            columns: ['lead_id']
            isOneToOne: false
            referencedRelation: 'leads'
            referencedColumns: ['id']
          },
        ]
      }
      leads: {
        Row: {
          asset_id: string
          consent_version: string
          consented_at: string
          contacted_at: string | null
          contacted_by: string | null
          created_at: string
          id: string
          idempotency_key: string
          interest: Database['public']['Enums']['lead_interest']
          message: string
          name: string
          opportunity_id: string | null
          phone_e164: string
          reference_code: string
          revision_id: string
          source_channel: string
          status: Database['public']['Enums']['lead_status']
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          consent_version: string
          consented_at?: string
          contacted_at?: string | null
          contacted_by?: string | null
          created_at?: string
          id?: string
          idempotency_key: string
          interest: Database['public']['Enums']['lead_interest']
          message?: string
          name: string
          opportunity_id?: string | null
          phone_e164: string
          reference_code?: string
          revision_id: string
          source_channel?: string
          status?: Database['public']['Enums']['lead_status']
          updated_at?: string
        }
        Update: {
          asset_id?: string
          consent_version?: string
          consented_at?: string
          contacted_at?: string | null
          contacted_by?: string | null
          created_at?: string
          id?: string
          idempotency_key?: string
          interest?: Database['public']['Enums']['lead_interest']
          message?: string
          name?: string
          opportunity_id?: string | null
          phone_e164?: string
          reference_code?: string
          revision_id?: string
          source_channel?: string
          status?: Database['public']['Enums']['lead_status']
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'leads_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: false
            referencedRelation: 'assets'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'leads_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: false
            referencedRelation: 'moderation_queue'
            referencedColumns: ['asset_id']
          },
          {
            foreignKeyName: 'leads_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: false
            referencedRelation: 'my_listings'
            referencedColumns: ['asset_id']
          },
          {
            foreignKeyName: 'leads_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: false
            referencedRelation: 'staff_inventory'
            referencedColumns: ['asset_id']
          },
          {
            foreignKeyName: 'leads_contacted_by_fkey'
            columns: ['contacted_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'leads_opportunity_fk'
            columns: ['opportunity_id', 'asset_id']
            isOneToOne: false
            referencedRelation: 'opportunities'
            referencedColumns: ['id', 'asset_id']
          },
          {
            foreignKeyName: 'leads_opportunity_fk'
            columns: ['opportunity_id', 'asset_id']
            isOneToOne: false
            referencedRelation: 'opportunity_board'
            referencedColumns: ['id', 'asset_id']
          },
          {
            foreignKeyName: 'leads_revision_id_asset_id_fkey'
            columns: ['revision_id', 'asset_id']
            isOneToOne: false
            referencedRelation: 'asset_revisions'
            referencedColumns: ['id', 'asset_id']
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
            referencedRelation: 'moderation_queue'
            referencedColumns: ['asset_id']
          },
          {
            foreignKeyName: 'listings_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: true
            referencedRelation: 'my_listings'
            referencedColumns: ['asset_id']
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
          engine_model: string | null
          hours_used: number | null
          kind: Database['public']['Enums']['asset_kind']
          net_power_kw: number | null
          operating_weight_kg: number | null
          revision_id: string
        }
        ComputedFields: never
        Insert: {
          attachments?: string
          engine_model?: string | null
          hours_used?: number | null
          kind?: Database['public']['Enums']['asset_kind']
          net_power_kw?: number | null
          operating_weight_kg?: number | null
          revision_id: string
        }
        Update: {
          attachments?: string
          engine_model?: string | null
          hours_used?: number | null
          kind?: Database['public']['Enums']['asset_kind']
          net_power_kw?: number | null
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
      notice_reads: {
        Row: {
          notice_key: string
          read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          notice_key: string
          read_at?: string
          user_id: string
        }
        Update: {
          notice_key?: string
          read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'notice_reads_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      offers: {
        Row: {
          amount: number
          asset_id: string
          created_at: string
          currency: string
          decided_at: string | null
          decided_by: string | null
          id: string
          idempotency_key: string
          note: string | null
          offered_on: string
          opportunity_id: string
          recorded_by: string | null
          side: Database['public']['Enums']['offer_side']
          status: Database['public']['Enums']['offer_status']
        }
        ComputedFields: never
        Insert: {
          amount: number
          asset_id: string
          created_at?: string
          currency: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          idempotency_key: string
          note?: string | null
          offered_on: string
          opportunity_id: string
          recorded_by?: string | null
          side?: Database['public']['Enums']['offer_side']
          status?: Database['public']['Enums']['offer_status']
        }
        Update: {
          amount?: number
          asset_id?: string
          created_at?: string
          currency?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          idempotency_key?: string
          note?: string | null
          offered_on?: string
          opportunity_id?: string
          recorded_by?: string | null
          side?: Database['public']['Enums']['offer_side']
          status?: Database['public']['Enums']['offer_status']
        }
        Relationships: [
          {
            foreignKeyName: 'offers_decided_by_fkey'
            columns: ['decided_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'offers_opportunity_id_asset_id_fkey'
            columns: ['opportunity_id', 'asset_id']
            isOneToOne: false
            referencedRelation: 'opportunities'
            referencedColumns: ['id', 'asset_id']
          },
          {
            foreignKeyName: 'offers_opportunity_id_asset_id_fkey'
            columns: ['opportunity_id', 'asset_id']
            isOneToOne: false
            referencedRelation: 'opportunity_board'
            referencedColumns: ['id', 'asset_id']
          },
          {
            foreignKeyName: 'offers_recorded_by_fkey'
            columns: ['recorded_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      opportunities: {
        Row: {
          asset_id: string
          assigned_to: string | null
          budget_currency: string | null
          budget_max: number | null
          buyer_name: string
          buyer_phone_e164: string
          closed_at: string | null
          contact_basis: string | null
          contacted_at: string | null
          created_at: string
          created_by: string | null
          declared_intent: string | null
          id: string
          lost_note: string | null
          lost_reason: Database['public']['Enums']['lost_reason'] | null
          purchase_timeframe: Database['public']['Enums']['purchase_timeframe'] | null
          qualification: Database['public']['Enums']['buyer_qualification']
          reference_code: string
          source: Database['public']['Enums']['opportunity_source']
          stage: Database['public']['Enums']['opportunity_stage']
          stage_changed_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          assigned_to?: string | null
          budget_currency?: string | null
          budget_max?: number | null
          buyer_name: string
          buyer_phone_e164: string
          closed_at?: string | null
          contact_basis?: string | null
          contacted_at?: string | null
          created_at?: string
          created_by?: string | null
          declared_intent?: string | null
          id?: string
          lost_note?: string | null
          lost_reason?: Database['public']['Enums']['lost_reason'] | null
          purchase_timeframe?: Database['public']['Enums']['purchase_timeframe'] | null
          qualification?: Database['public']['Enums']['buyer_qualification']
          reference_code?: string
          source: Database['public']['Enums']['opportunity_source']
          stage?: Database['public']['Enums']['opportunity_stage']
          stage_changed_at?: string
          updated_at?: string
        }
        Update: {
          asset_id?: string
          assigned_to?: string | null
          budget_currency?: string | null
          budget_max?: number | null
          buyer_name?: string
          buyer_phone_e164?: string
          closed_at?: string | null
          contact_basis?: string | null
          contacted_at?: string | null
          created_at?: string
          created_by?: string | null
          declared_intent?: string | null
          id?: string
          lost_note?: string | null
          lost_reason?: Database['public']['Enums']['lost_reason'] | null
          purchase_timeframe?: Database['public']['Enums']['purchase_timeframe'] | null
          qualification?: Database['public']['Enums']['buyer_qualification']
          reference_code?: string
          source?: Database['public']['Enums']['opportunity_source']
          stage?: Database['public']['Enums']['opportunity_stage']
          stage_changed_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'opportunities_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: false
            referencedRelation: 'assets'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'opportunities_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: false
            referencedRelation: 'moderation_queue'
            referencedColumns: ['asset_id']
          },
          {
            foreignKeyName: 'opportunities_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: false
            referencedRelation: 'my_listings'
            referencedColumns: ['asset_id']
          },
          {
            foreignKeyName: 'opportunities_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: false
            referencedRelation: 'staff_inventory'
            referencedColumns: ['asset_id']
          },
          {
            foreignKeyName: 'opportunities_assigned_to_fkey'
            columns: ['assigned_to']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'opportunities_created_by_fkey'
            columns: ['created_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      opportunity_activities: {
        Row: {
          actor_id: string | null
          body: string | null
          detail: string | null
          id: number
          kind: Database['public']['Enums']['activity_kind']
          occurred_at: string
          opportunity_id: string
          origin: string
          recorded_at: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          body?: string | null
          detail?: string | null
          id?: never
          kind: Database['public']['Enums']['activity_kind']
          occurred_at?: string
          opportunity_id: string
          origin: string
          recorded_at?: string
        }
        Update: {
          actor_id?: string | null
          body?: string | null
          detail?: string | null
          id?: never
          kind?: Database['public']['Enums']['activity_kind']
          occurred_at?: string
          opportunity_id?: string
          origin?: string
          recorded_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'opportunity_activities_actor_id_fkey'
            columns: ['actor_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'opportunity_activities_opportunity_id_fkey'
            columns: ['opportunity_id']
            isOneToOne: false
            referencedRelation: 'opportunities'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'opportunity_activities_opportunity_id_fkey'
            columns: ['opportunity_id']
            isOneToOne: false
            referencedRelation: 'opportunity_board'
            referencedColumns: ['id']
          },
        ]
      }
      owner_prospects: {
        Row: {
          assigned_to: string | null
          closed_at: string | null
          contact_basis: string | null
          contact_name: string | null
          contact_restriction: string | null
          contacted_at: string | null
          contracted_at: string | null
          created_at: string
          created_by: string | null
          do_not_contact: boolean
          email: string | null
          from_request: boolean
          id: string
          location: string | null
          lost_note: string | null
          lost_reason: Database['public']['Enums']['prospect_lost_reason'] | null
          machine_count: number | null
          machine_types: string | null
          name: string
          notes: string | null
          party_type: Database['public']['Enums']['prospect_party']
          phone_e164: string
          reference_code: string
          source: Database['public']['Enums']['prospect_source']
          source_reference: string | null
          stage: Database['public']['Enums']['prospect_stage']
          stage_changed_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          closed_at?: string | null
          contact_basis?: string | null
          contact_name?: string | null
          contact_restriction?: string | null
          contacted_at?: string | null
          contracted_at?: string | null
          created_at?: string
          created_by?: string | null
          do_not_contact?: boolean
          email?: string | null
          from_request?: boolean
          id?: string
          location?: string | null
          lost_note?: string | null
          lost_reason?: Database['public']['Enums']['prospect_lost_reason'] | null
          machine_count?: number | null
          machine_types?: string | null
          name: string
          notes?: string | null
          party_type?: Database['public']['Enums']['prospect_party']
          phone_e164: string
          reference_code?: string
          source: Database['public']['Enums']['prospect_source']
          source_reference?: string | null
          stage?: Database['public']['Enums']['prospect_stage']
          stage_changed_at?: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          closed_at?: string | null
          contact_basis?: string | null
          contact_name?: string | null
          contact_restriction?: string | null
          contacted_at?: string | null
          contracted_at?: string | null
          created_at?: string
          created_by?: string | null
          do_not_contact?: boolean
          email?: string | null
          from_request?: boolean
          id?: string
          location?: string | null
          lost_note?: string | null
          lost_reason?: Database['public']['Enums']['prospect_lost_reason'] | null
          machine_count?: number | null
          machine_types?: string | null
          name?: string
          notes?: string | null
          party_type?: Database['public']['Enums']['prospect_party']
          phone_e164?: string
          reference_code?: string
          source?: Database['public']['Enums']['prospect_source']
          source_reference?: string | null
          stage?: Database['public']['Enums']['prospect_stage']
          stage_changed_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'owner_prospects_assigned_to_fkey'
            columns: ['assigned_to']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'owner_prospects_created_by_fkey'
            columns: ['created_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      photo_slots: {
        Row: {
          active: boolean
          id: string
          kind: Database['public']['Enums']['asset_kind']
          max_photos: number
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
          max_photos?: number
          required?: boolean
          sort_order: number
          title: string
          visibility?: Database['public']['Enums']['slot_visibility']
        }
        Update: {
          active?: boolean
          id?: string
          kind?: Database['public']['Enums']['asset_kind']
          max_photos?: number
          required?: boolean
          sort_order?: number
          title?: string
          visibility?: Database['public']['Enums']['slot_visibility']
        }
        Relationships: []
      }
      product_events: {
        Row: {
          asset_id: string | null
          dedupe_key: string | null
          detail: string | null
          id: number
          kind: Database['public']['Enums']['asset_kind'] | null
          name: string
          occurred_at: string
        }
        ComputedFields: never
        Insert: {
          asset_id?: string | null
          dedupe_key?: string | null
          detail?: string | null
          id?: never
          kind?: Database['public']['Enums']['asset_kind'] | null
          name: string
          occurred_at?: string
        }
        Update: {
          asset_id?: string | null
          dedupe_key?: string | null
          detail?: string | null
          id?: never
          kind?: Database['public']['Enums']['asset_kind'] | null
          name?: string
          occurred_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string
          id: string
          location_city: string | null
          location_department: string | null
          phone_e164: string | null
          privacy_accepted_at: string | null
          privacy_version: string | null
          surname: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string
          id: string
          location_city?: string | null
          location_department?: string | null
          phone_e164?: string | null
          privacy_accepted_at?: string | null
          privacy_version?: string | null
          surname?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_name?: string
          id?: string
          location_city?: string | null
          location_department?: string | null
          phone_e164?: string | null
          privacy_accepted_at?: string | null
          privacy_version?: string | null
          surname?: string
          updated_at?: string
        }
        Relationships: []
      }
      prospect_activities: {
        Row: {
          actor_id: string | null
          body: string | null
          detail: string | null
          id: number
          kind: Database['public']['Enums']['prospect_activity_kind']
          occurred_at: string
          origin: string
          prospect_id: string
          recorded_at: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          body?: string | null
          detail?: string | null
          id?: never
          kind: Database['public']['Enums']['prospect_activity_kind']
          occurred_at?: string
          origin: string
          prospect_id: string
          recorded_at?: string
        }
        Update: {
          actor_id?: string | null
          body?: string | null
          detail?: string | null
          id?: never
          kind?: Database['public']['Enums']['prospect_activity_kind']
          occurred_at?: string
          origin?: string
          prospect_id?: string
          recorded_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'prospect_activities_actor_id_fkey'
            columns: ['actor_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'prospect_activities_prospect_id_fkey'
            columns: ['prospect_id']
            isOneToOne: false
            referencedRelation: 'owner_prospects'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'prospect_activities_prospect_id_fkey'
            columns: ['prospect_id']
            isOneToOne: false
            referencedRelation: 'prospect_board'
            referencedColumns: ['id']
          },
        ]
      }
      prospect_contacts: {
        Row: {
          archived_at: string | null
          created_at: string
          created_by: string | null
          email: string | null
          id: string
          name: string
          phone_e164: string | null
          prospect_id: string
          role: string | null
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          id?: string
          name: string
          phone_e164?: string | null
          prospect_id: string
          role?: string | null
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          id?: string
          name?: string
          phone_e164?: string | null
          prospect_id?: string
          role?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'prospect_contacts_created_by_fkey'
            columns: ['created_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'prospect_contacts_prospect_id_fkey'
            columns: ['prospect_id']
            isOneToOne: false
            referencedRelation: 'owner_prospects'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'prospect_contacts_prospect_id_fkey'
            columns: ['prospect_id']
            isOneToOne: false
            referencedRelation: 'prospect_board'
            referencedColumns: ['id']
          },
        ]
      }
      reservations: {
        Row: {
          asset_id: string
          created_at: string
          created_by: string | null
          end_reason: string | null
          ended_at: string | null
          ended_by: string | null
          expires_on: string | null
          id: string
          note: string | null
          offer_id: string | null
          opportunity_id: string
          status: Database['public']['Enums']['reservation_status']
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          created_at?: string
          created_by?: string | null
          end_reason?: string | null
          ended_at?: string | null
          ended_by?: string | null
          expires_on?: string | null
          id?: string
          note?: string | null
          offer_id?: string | null
          opportunity_id: string
          status?: Database['public']['Enums']['reservation_status']
        }
        Update: {
          asset_id?: string
          created_at?: string
          created_by?: string | null
          end_reason?: string | null
          ended_at?: string | null
          ended_by?: string | null
          expires_on?: string | null
          id?: string
          note?: string | null
          offer_id?: string | null
          opportunity_id?: string
          status?: Database['public']['Enums']['reservation_status']
        }
        Relationships: [
          {
            foreignKeyName: 'reservations_created_by_fkey'
            columns: ['created_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'reservations_ended_by_fkey'
            columns: ['ended_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'reservations_offer_id_opportunity_id_fkey'
            columns: ['offer_id', 'opportunity_id']
            isOneToOne: false
            referencedRelation: 'offers'
            referencedColumns: ['id', 'opportunity_id']
          },
          {
            foreignKeyName: 'reservations_opportunity_id_asset_id_fkey'
            columns: ['opportunity_id', 'asset_id']
            isOneToOne: false
            referencedRelation: 'opportunities'
            referencedColumns: ['id', 'asset_id']
          },
          {
            foreignKeyName: 'reservations_opportunity_id_asset_id_fkey'
            columns: ['opportunity_id', 'asset_id']
            isOneToOne: false
            referencedRelation: 'opportunity_board'
            referencedColumns: ['id', 'asset_id']
          },
        ]
      }
      revision_corrections: {
        Row: {
          asset_id: string
          created_at: string
          event_id: number
          id: string
          message: string
          resolved_at: string | null
          revision_id: string
          target: string | null
          target_kind: string
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          created_at?: string
          event_id: number
          id?: string
          message: string
          resolved_at?: string | null
          revision_id: string
          target?: string | null
          target_kind: string
        }
        Update: {
          asset_id?: string
          created_at?: string
          event_id?: number
          id?: string
          message?: string
          resolved_at?: string | null
          revision_id?: string
          target?: string | null
          target_kind?: string
        }
        Relationships: [
          {
            foreignKeyName: 'revision_corrections_event_id_fkey'
            columns: ['event_id']
            isOneToOne: false
            referencedRelation: 'moderation_events'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'revision_corrections_revision_id_asset_id_fkey'
            columns: ['revision_id', 'asset_id']
            isOneToOne: false
            referencedRelation: 'asset_revisions'
            referencedColumns: ['id', 'asset_id']
          },
        ]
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
      sale_attributions: {
        Row: {
          attribution: Database['public']['Enums']['sale_attribution']
          decided_at: string
          decided_by: string | null
          id: number
          reason: string
          sale_id: string
        }
        ComputedFields: never
        Insert: {
          attribution: Database['public']['Enums']['sale_attribution']
          decided_at?: string
          decided_by?: string | null
          id?: never
          reason: string
          sale_id: string
        }
        Update: {
          attribution?: Database['public']['Enums']['sale_attribution']
          decided_at?: string
          decided_by?: string | null
          id?: never
          reason?: string
          sale_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'sale_attributions_decided_by_fkey'
            columns: ['decided_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'sale_attributions_sale_id_fkey'
            columns: ['sale_id']
            isOneToOne: false
            referencedRelation: 'sale_ledger'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'sale_attributions_sale_id_fkey'
            columns: ['sale_id']
            isOneToOne: false
            referencedRelation: 'sales'
            referencedColumns: ['id']
          },
        ]
      }
      sale_corrections: {
        Row: {
          corrected_at: string
          corrected_by: string | null
          id: number
          previous_closed_on: string
          previous_currency: string | null
          previous_notes: string | null
          previous_price: number | null
          reason: string
          sale_id: string
        }
        ComputedFields: never
        Insert: {
          corrected_at?: string
          corrected_by?: string | null
          id?: never
          previous_closed_on: string
          previous_currency?: string | null
          previous_notes?: string | null
          previous_price?: number | null
          reason: string
          sale_id: string
        }
        Update: {
          corrected_at?: string
          corrected_by?: string | null
          id?: never
          previous_closed_on?: string
          previous_currency?: string | null
          previous_notes?: string | null
          previous_price?: number | null
          reason?: string
          sale_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'sale_corrections_corrected_by_fkey'
            columns: ['corrected_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'sale_corrections_sale_id_fkey'
            columns: ['sale_id']
            isOneToOne: false
            referencedRelation: 'sale_ledger'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'sale_corrections_sale_id_fkey'
            columns: ['sale_id']
            isOneToOne: false
            referencedRelation: 'sales'
            referencedColumns: ['id']
          },
        ]
      }
      sales: {
        Row: {
          annulled_at: string | null
          annulled_by: string | null
          annulment_reason: string | null
          asset_id: string
          attribution: Database['public']['Enums']['sale_attribution']
          authorization_id: string | null
          closed_on: string
          created_at: string
          created_by: string | null
          currency: string | null
          final_price: number | null
          id: string
          idempotency_key: string
          notes: string | null
          offer_id: string | null
          opportunity_id: string | null
          owner_id: string | null
          reference_code: string
          responsible_id: string | null
          status: Database['public']['Enums']['sale_status']
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          annulled_at?: string | null
          annulled_by?: string | null
          annulment_reason?: string | null
          asset_id: string
          attribution?: Database['public']['Enums']['sale_attribution']
          authorization_id?: string | null
          closed_on: string
          created_at?: string
          created_by?: string | null
          currency?: string | null
          final_price?: number | null
          id?: string
          idempotency_key: string
          notes?: string | null
          offer_id?: string | null
          opportunity_id?: string | null
          owner_id?: string | null
          reference_code?: string
          responsible_id?: string | null
          status?: Database['public']['Enums']['sale_status']
          updated_at?: string
        }
        Update: {
          annulled_at?: string | null
          annulled_by?: string | null
          annulment_reason?: string | null
          asset_id?: string
          attribution?: Database['public']['Enums']['sale_attribution']
          authorization_id?: string | null
          closed_on?: string
          created_at?: string
          created_by?: string | null
          currency?: string | null
          final_price?: number | null
          id?: string
          idempotency_key?: string
          notes?: string | null
          offer_id?: string | null
          opportunity_id?: string | null
          owner_id?: string | null
          reference_code?: string
          responsible_id?: string | null
          status?: Database['public']['Enums']['sale_status']
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'sales_annulled_by_fkey'
            columns: ['annulled_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'sales_authorization_id_fkey'
            columns: ['authorization_id']
            isOneToOne: false
            referencedRelation: 'commercial_authorizations'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'sales_created_by_fkey'
            columns: ['created_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'sales_offer_id_opportunity_id_fkey'
            columns: ['offer_id', 'opportunity_id']
            isOneToOne: false
            referencedRelation: 'offers'
            referencedColumns: ['id', 'opportunity_id']
          },
          {
            foreignKeyName: 'sales_opportunity_id_asset_id_fkey'
            columns: ['opportunity_id', 'asset_id']
            isOneToOne: false
            referencedRelation: 'opportunities'
            referencedColumns: ['id', 'asset_id']
          },
          {
            foreignKeyName: 'sales_opportunity_id_asset_id_fkey'
            columns: ['opportunity_id', 'asset_id']
            isOneToOne: false
            referencedRelation: 'opportunity_board'
            referencedColumns: ['id', 'asset_id']
          },
          {
            foreignKeyName: 'sales_owner_id_fkey'
            columns: ['owner_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'sales_responsible_id_fkey'
            columns: ['responsible_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      seller_requests: {
        Row: {
          city: string | null
          consent_version: string
          consented_at: string
          contacted_at: string | null
          contacted_by: string | null
          created_at: string
          description: string
          id: string
          idempotency_key: string
          kind: Database['public']['Enums']['asset_kind']
          name: string
          phone_e164: string
          prospect_id: string | null
          reference_code: string
          source_channel: string
          status: Database['public']['Enums']['lead_status']
          team_note: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          consent_version: string
          consented_at?: string
          contacted_at?: string | null
          contacted_by?: string | null
          created_at?: string
          description: string
          id?: string
          idempotency_key: string
          kind: Database['public']['Enums']['asset_kind']
          name: string
          phone_e164: string
          prospect_id?: string | null
          reference_code?: string
          source_channel?: string
          status?: Database['public']['Enums']['lead_status']
          team_note?: string | null
          updated_at?: string
        }
        Update: {
          city?: string | null
          consent_version?: string
          consented_at?: string
          contacted_at?: string | null
          contacted_by?: string | null
          created_at?: string
          description?: string
          id?: string
          idempotency_key?: string
          kind?: Database['public']['Enums']['asset_kind']
          name?: string
          phone_e164?: string
          prospect_id?: string | null
          reference_code?: string
          source_channel?: string
          status?: Database['public']['Enums']['lead_status']
          team_note?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'seller_requests_contacted_by_fkey'
            columns: ['contacted_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'seller_requests_prospect_id_fkey'
            columns: ['prospect_id']
            isOneToOne: false
            referencedRelation: 'owner_prospects'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'seller_requests_prospect_id_fkey'
            columns: ['prospect_id']
            isOneToOne: false
            referencedRelation: 'prospect_board'
            referencedColumns: ['id']
          },
        ]
      }
      service_events: {
        Row: {
          actor_id: string | null
          body: string | null
          id: number
          item_id: string | null
          kind: string
          occurred_at: string
          order_id: string | null
          proposal_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          body?: string | null
          id?: never
          item_id?: string | null
          kind: string
          occurred_at?: string
          order_id?: string | null
          proposal_id?: string | null
        }
        Update: {
          actor_id?: string | null
          body?: string | null
          id?: never
          item_id?: string | null
          kind?: string
          occurred_at?: string
          order_id?: string | null
          proposal_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'service_events_actor_id_fkey'
            columns: ['actor_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_events_item_id_fkey'
            columns: ['item_id']
            isOneToOne: false
            referencedRelation: 'service_item_board'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_events_item_id_fkey'
            columns: ['item_id']
            isOneToOne: false
            referencedRelation: 'service_order_items'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_events_order_id_fkey'
            columns: ['order_id']
            isOneToOne: false
            referencedRelation: 'service_order_board'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_events_order_id_fkey'
            columns: ['order_id']
            isOneToOne: false
            referencedRelation: 'service_orders'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_events_proposal_id_fkey'
            columns: ['proposal_id']
            isOneToOne: false
            referencedRelation: 'service_proposals'
            referencedColumns: ['id']
          },
        ]
      }
      service_order_items: {
        Row: {
          allocated_amount: number
          asset_id: string | null
          created_at: string
          description: string
          duration_days: number
          end_note: string | null
          end_reason: Database['public']['Enums']['service_end_reason'] | null
          ended_on: string | null
          expires_on: string | null
          id: string
          order_id: string
          position: number
          renews_item_id: string | null
          sale_id: string | null
          starts_on: string | null
          status: Database['public']['Enums']['service_item_status']
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allocated_amount: number
          asset_id?: string | null
          created_at?: string
          description: string
          duration_days: number
          end_note?: string | null
          end_reason?: Database['public']['Enums']['service_end_reason'] | null
          ended_on?: string | null
          expires_on?: never
          id?: string
          order_id: string
          position: number
          renews_item_id?: string | null
          sale_id?: string | null
          starts_on?: string | null
          status?: Database['public']['Enums']['service_item_status']
          updated_at?: string
        }
        Update: {
          allocated_amount?: number
          asset_id?: string | null
          created_at?: string
          description?: string
          duration_days?: number
          end_note?: string | null
          end_reason?: Database['public']['Enums']['service_end_reason'] | null
          ended_on?: string | null
          expires_on?: never
          id?: string
          order_id?: string
          position?: number
          renews_item_id?: string | null
          sale_id?: string | null
          starts_on?: string | null
          status?: Database['public']['Enums']['service_item_status']
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'service_order_items_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: false
            referencedRelation: 'assets'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_order_items_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: false
            referencedRelation: 'moderation_queue'
            referencedColumns: ['asset_id']
          },
          {
            foreignKeyName: 'service_order_items_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: false
            referencedRelation: 'my_listings'
            referencedColumns: ['asset_id']
          },
          {
            foreignKeyName: 'service_order_items_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: false
            referencedRelation: 'staff_inventory'
            referencedColumns: ['asset_id']
          },
          {
            foreignKeyName: 'service_order_items_order_id_fkey'
            columns: ['order_id']
            isOneToOne: false
            referencedRelation: 'service_order_board'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_order_items_order_id_fkey'
            columns: ['order_id']
            isOneToOne: false
            referencedRelation: 'service_orders'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_order_items_renews_item_id_fkey'
            columns: ['renews_item_id']
            isOneToOne: true
            referencedRelation: 'service_item_board'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_order_items_renews_item_id_fkey'
            columns: ['renews_item_id']
            isOneToOne: true
            referencedRelation: 'service_order_items'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_order_items_sale_id_fkey'
            columns: ['sale_id']
            isOneToOne: true
            referencedRelation: 'sale_ledger'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_order_items_sale_id_fkey'
            columns: ['sale_id']
            isOneToOne: true
            referencedRelation: 'sales'
            referencedColumns: ['id']
          },
        ]
      }
      service_orders: {
        Row: {
          amount: number
          assigned_to: string | null
          cancel_reason: string | null
          completed_at: string | null
          contracted_on: string
          created_at: string
          created_by: string | null
          currency: string
          duration_days: number
          id: string
          machine_count: number
          package_id: number | null
          proposal_id: string
          prospect_id: string
          reference_code: string
          status: Database['public']['Enums']['service_order_status']
          terms: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          assigned_to?: string | null
          cancel_reason?: string | null
          completed_at?: string | null
          contracted_on: string
          created_at?: string
          created_by?: string | null
          currency: string
          duration_days: number
          id?: string
          machine_count: number
          package_id?: number | null
          proposal_id: string
          prospect_id: string
          reference_code?: string
          status?: Database['public']['Enums']['service_order_status']
          terms: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          amount?: number
          assigned_to?: string | null
          cancel_reason?: string | null
          completed_at?: string | null
          contracted_on?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          duration_days?: number
          id?: string
          machine_count?: number
          package_id?: number | null
          proposal_id?: string
          prospect_id?: string
          reference_code?: string
          status?: Database['public']['Enums']['service_order_status']
          terms?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'service_orders_assigned_to_fkey'
            columns: ['assigned_to']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_orders_created_by_fkey'
            columns: ['created_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_orders_package_id_fkey'
            columns: ['package_id']
            isOneToOne: false
            referencedRelation: 'service_packages'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_orders_proposal_id_fkey'
            columns: ['proposal_id']
            isOneToOne: true
            referencedRelation: 'service_proposals'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_orders_prospect_id_fkey'
            columns: ['prospect_id']
            isOneToOne: false
            referencedRelation: 'owner_prospects'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_orders_prospect_id_fkey'
            columns: ['prospect_id']
            isOneToOne: false
            referencedRelation: 'prospect_board'
            referencedColumns: ['id']
          },
        ]
      }
      service_packages: {
        Row: {
          active: boolean
          created_at: string
          currency: string
          duration_days: number
          id: number
          machine_count: number
          price: number
          source: string
          valid_from: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          currency?: string
          duration_days: number
          id?: never
          machine_count: number
          price: number
          source: string
          valid_from: string
          valid_until?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          currency?: string
          duration_days?: number
          id?: never
          machine_count?: number
          price?: number
          source?: string
          valid_from?: string
          valid_until?: string | null
        }
        Relationships: []
      }
      service_payments: {
        Row: {
          amount: number
          created_at: string
          currency: string
          id: string
          idempotency_key: string
          method: string
          note: string | null
          order_id: string
          paid_on: string
          recorded_by: string | null
          reference: string | null
          reverses_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          currency: string
          id?: string
          idempotency_key: string
          method: string
          note?: string | null
          order_id: string
          paid_on: string
          recorded_by?: string | null
          reference?: string | null
          reverses_id?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          idempotency_key?: string
          method?: string
          note?: string | null
          order_id?: string
          paid_on?: string
          recorded_by?: string | null
          reference?: string | null
          reverses_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'service_payments_order_id_fkey'
            columns: ['order_id']
            isOneToOne: false
            referencedRelation: 'service_order_board'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_payments_order_id_fkey'
            columns: ['order_id']
            isOneToOne: false
            referencedRelation: 'service_orders'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_payments_recorded_by_fkey'
            columns: ['recorded_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_payments_reverses_id_fkey'
            columns: ['reverses_id']
            isOneToOne: true
            referencedRelation: 'service_payments'
            referencedColumns: ['id']
          },
        ]
      }
      service_proposal_machines: {
        Row: {
          asset_id: string | null
          description: string
          id: string
          position: number
          proposal_id: string
          renews_item_id: string | null
        }
        ComputedFields: never
        Insert: {
          asset_id?: string | null
          description: string
          id?: string
          position: number
          proposal_id: string
          renews_item_id?: string | null
        }
        Update: {
          asset_id?: string | null
          description?: string
          id?: string
          position?: number
          proposal_id?: string
          renews_item_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'service_proposal_machines_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: false
            referencedRelation: 'assets'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_proposal_machines_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: false
            referencedRelation: 'moderation_queue'
            referencedColumns: ['asset_id']
          },
          {
            foreignKeyName: 'service_proposal_machines_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: false
            referencedRelation: 'my_listings'
            referencedColumns: ['asset_id']
          },
          {
            foreignKeyName: 'service_proposal_machines_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: false
            referencedRelation: 'staff_inventory'
            referencedColumns: ['asset_id']
          },
          {
            foreignKeyName: 'service_proposal_machines_proposal_id_fkey'
            columns: ['proposal_id']
            isOneToOne: false
            referencedRelation: 'service_proposals'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_proposal_machines_renews_fk'
            columns: ['renews_item_id']
            isOneToOne: false
            referencedRelation: 'service_item_board'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_proposal_machines_renews_fk'
            columns: ['renews_item_id']
            isOneToOne: false
            referencedRelation: 'service_order_items'
            referencedColumns: ['id']
          },
        ]
      }
      service_proposals: {
        Row: {
          adjustment: number
          adjustment_reason: string | null
          assigned_to: string | null
          base_price: number
          created_at: string
          created_by: string | null
          currency: string
          custom_reason: string | null
          decided_at: string | null
          decision_note: string | null
          duration_days: number
          extra_costs: number
          extra_costs_detail: string | null
          final_price: number | null
          id: string
          machine_count: number
          package_id: number | null
          proposed_on: string
          prospect_id: string
          reference_code: string
          replaces_id: string | null
          scope: string
          sent_at: string | null
          status: Database['public']['Enums']['proposal_status']
          updated_at: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          adjustment?: number
          adjustment_reason?: string | null
          assigned_to?: string | null
          base_price: number
          created_at?: string
          created_by?: string | null
          currency?: string
          custom_reason?: string | null
          decided_at?: string | null
          decision_note?: string | null
          duration_days: number
          extra_costs?: number
          extra_costs_detail?: string | null
          final_price?: never
          id?: string
          machine_count: number
          package_id?: number | null
          proposed_on: string
          prospect_id: string
          reference_code?: string
          replaces_id?: string | null
          scope: string
          sent_at?: string | null
          status?: Database['public']['Enums']['proposal_status']
          updated_at?: string
          valid_until?: string | null
        }
        Update: {
          adjustment?: number
          adjustment_reason?: string | null
          assigned_to?: string | null
          base_price?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          custom_reason?: string | null
          decided_at?: string | null
          decision_note?: string | null
          duration_days?: number
          extra_costs?: number
          extra_costs_detail?: string | null
          final_price?: never
          id?: string
          machine_count?: number
          package_id?: number | null
          proposed_on?: string
          prospect_id?: string
          reference_code?: string
          replaces_id?: string | null
          scope?: string
          sent_at?: string | null
          status?: Database['public']['Enums']['proposal_status']
          updated_at?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'service_proposals_assigned_to_fkey'
            columns: ['assigned_to']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_proposals_created_by_fkey'
            columns: ['created_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_proposals_package_id_fkey'
            columns: ['package_id']
            isOneToOne: false
            referencedRelation: 'service_packages'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_proposals_prospect_id_fkey'
            columns: ['prospect_id']
            isOneToOne: false
            referencedRelation: 'owner_prospects'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_proposals_prospect_id_fkey'
            columns: ['prospect_id']
            isOneToOne: false
            referencedRelation: 'prospect_board'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_proposals_replaces_id_fkey'
            columns: ['replaces_id']
            isOneToOne: true
            referencedRelation: 'service_proposals'
            referencedColumns: ['id']
          },
        ]
      }
      service_settings: {
        Row: {
          alert_days: number[]
          id: boolean
          monthly_machine_target: number | null
          target_source: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alert_days?: number[]
          id?: boolean
          monthly_machine_target?: number | null
          target_source?: string | null
          updated_at?: string
        }
        Update: {
          alert_days?: number[]
          id?: boolean
          monthly_machine_target?: number | null
          target_source?: string | null
          updated_at?: string
        }
        Relationships: []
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
          color: string | null
          documents_up_to_date: boolean | null
          drivetrain: Database['public']['Enums']['drivetrain'] | null
          engine_cc: number | null
          fuel: Database['public']['Enums']['fuel'] | null
          kind: Database['public']['Enums']['asset_kind']
          mileage_km: number | null
          revision_id: string
          transmission: Database['public']['Enums']['transmission'] | null
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          documents_up_to_date?: boolean | null
          drivetrain?: Database['public']['Enums']['drivetrain'] | null
          engine_cc?: number | null
          fuel?: Database['public']['Enums']['fuel'] | null
          kind?: Database['public']['Enums']['asset_kind']
          mileage_km?: number | null
          revision_id: string
          transmission?: Database['public']['Enums']['transmission'] | null
        }
        Update: {
          color?: string | null
          documents_up_to_date?: boolean | null
          drivetrain?: Database['public']['Enums']['drivetrain'] | null
          engine_cc?: number | null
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
      follow_up_agenda: {
        Row: {
          action: string
          asset_reference: string | null
          asset_title: string | null
          assigned_name: string | null
          assigned_to: string | null
          buyer_name: string | null
          buyer_phone_e164: string | null
          due_on: string
          due_time: string | null
          id: string
          kind: Database['public']['Enums']['follow_up_kind']
          opportunity_id: string | null
          opportunity_reference: string | null
          prospect_id: string | null
          prospect_name: string | null
          prospect_phone_e164: string | null
          prospect_reference: string | null
          prospect_stage: Database['public']['Enums']['prospect_stage'] | null
          stage: Database['public']['Enums']['opportunity_stage'] | null
          status: Database['public']['Enums']['follow_up_status']
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: 'follow_ups_opportunity_id_fkey'
            columns: ['opportunity_id']
            isOneToOne: false
            referencedRelation: 'opportunities'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'follow_ups_opportunity_id_fkey'
            columns: ['opportunity_id']
            isOneToOne: false
            referencedRelation: 'opportunity_board'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'follow_ups_prospect_id_fkey'
            columns: ['prospect_id']
            isOneToOne: false
            referencedRelation: 'owner_prospects'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'follow_ups_prospect_id_fkey'
            columns: ['prospect_id']
            isOneToOne: false
            referencedRelation: 'prospect_board'
            referencedColumns: ['id']
          },
        ]
      }
      lead_inbox: {
        Row: {
          asset_id: string
          asset_reference: string
          asset_title: string
          assigned_name: string | null
          assigned_to: string | null
          availability: Database['public']['Enums']['asset_availability']
          consent_version: string
          consented_at: string
          contacted_at: string | null
          created_at: string
          id: string
          interest: Database['public']['Enums']['lead_interest']
          kind: Database['public']['Enums']['asset_kind']
          listing_status: Database['public']['Enums']['listing_status'] | null
          message: string
          name: string
          note_count: number | null
          opportunity_id: string | null
          opportunity_reference: string | null
          opportunity_stage: Database['public']['Enums']['opportunity_stage'] | null
          pending: boolean | null
          phone_e164: string
          reference_code: string
          search_text: string | null
          slug: string | null
          source_channel: string
          status: Database['public']['Enums']['lead_status']
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: 'leads_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: false
            referencedRelation: 'assets'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'leads_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: false
            referencedRelation: 'moderation_queue'
            referencedColumns: ['asset_id']
          },
          {
            foreignKeyName: 'leads_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: false
            referencedRelation: 'my_listings'
            referencedColumns: ['asset_id']
          },
          {
            foreignKeyName: 'leads_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: false
            referencedRelation: 'staff_inventory'
            referencedColumns: ['asset_id']
          },
          {
            foreignKeyName: 'leads_opportunity_fk'
            columns: ['opportunity_id', 'asset_id']
            isOneToOne: false
            referencedRelation: 'opportunities'
            referencedColumns: ['id', 'asset_id']
          },
          {
            foreignKeyName: 'leads_opportunity_fk'
            columns: ['opportunity_id', 'asset_id']
            isOneToOne: false
            referencedRelation: 'opportunity_board'
            referencedColumns: ['id', 'asset_id']
          },
          {
            foreignKeyName: 'opportunities_assigned_to_fkey'
            columns: ['assigned_to']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      moderation_queue: {
        Row: {
          asset_id: string
          authorized: boolean | null
          availability: Database['public']['Enums']['asset_availability']
          category_label: string
          flagged_photos: number | null
          kind: Database['public']['Enums']['asset_kind']
          latest_is_published: boolean | null
          listing_status: Database['public']['Enums']['listing_status'] | null
          missing_photos: number | null
          open_corrections: number | null
          owner_name: string | null
          photo_count: number | null
          reference_code: string
          revision_id: string
          revision_number: number
          revision_status: Database['public']['Enums']['revision_status']
          submitted_at: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Relationships: []
      }
      my_listings: {
        Row: {
          asset_id: string
          authorized: boolean | null
          availability: Database['public']['Enums']['asset_availability']
          brand: string
          category_label: string
          cover_media_id: string | null
          kind: Database['public']['Enums']['asset_kind']
          listing_status: Database['public']['Enums']['listing_status'] | null
          model: string
          open_corrections: number | null
          published_revision_id: string | null
          reference_code: string
          revision_id: string
          revision_number: number
          revision_status: Database['public']['Enums']['revision_status']
          slug: string | null
          submitted_at: string | null
          title: string
          updated_at: string
          year: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      opportunity_board: {
        Row: {
          asset_id: string
          asset_reference: string
          asset_title: string | null
          assigned_name: string | null
          assigned_to: string | null
          availability: Database['public']['Enums']['asset_availability']
          budget_currency: string | null
          budget_max: number | null
          buyer_name: string
          buyer_phone_e164: string
          closed_at: string | null
          contact_basis: string | null
          contacted_at: string | null
          created_at: string
          declared_intent: string | null
          id: string
          kind: Database['public']['Enums']['asset_kind']
          listing_status: Database['public']['Enums']['listing_status'] | null
          lost_note: string | null
          lost_reason: Database['public']['Enums']['lost_reason'] | null
          next_action: string | null
          next_due_on: string | null
          next_due_time: string | null
          next_id: string | null
          next_kind: Database['public']['Enums']['follow_up_kind'] | null
          offer_amount: number | null
          offer_currency: string | null
          offer_side: Database['public']['Enums']['offer_side'] | null
          offer_status: Database['public']['Enums']['offer_status'] | null
          purchase_timeframe: Database['public']['Enums']['purchase_timeframe'] | null
          qualification: Database['public']['Enums']['buyer_qualification']
          reference_code: string
          reservation_expires_on: string | null
          reservation_id: string | null
          search_text: string | null
          slug: string | null
          source: Database['public']['Enums']['opportunity_source']
          stage: Database['public']['Enums']['opportunity_stage']
          stage_changed_at: string
          updated_at: string
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: 'opportunities_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: false
            referencedRelation: 'assets'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'opportunities_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: false
            referencedRelation: 'moderation_queue'
            referencedColumns: ['asset_id']
          },
          {
            foreignKeyName: 'opportunities_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: false
            referencedRelation: 'my_listings'
            referencedColumns: ['asset_id']
          },
          {
            foreignKeyName: 'opportunities_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: false
            referencedRelation: 'staff_inventory'
            referencedColumns: ['asset_id']
          },
          {
            foreignKeyName: 'opportunities_assigned_to_fkey'
            columns: ['assigned_to']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      prospect_board: {
        Row: {
          assigned_name: string | null
          assigned_to: string | null
          closed_at: string | null
          contact_basis: string | null
          contact_name: string | null
          contact_restriction: string | null
          contacted_at: string | null
          contracted_at: string | null
          created_at: string
          do_not_contact: boolean
          email: string | null
          from_request: boolean
          id: string
          location: string | null
          lost_note: string | null
          lost_reason: Database['public']['Enums']['prospect_lost_reason'] | null
          machine_count: number | null
          machine_types: string | null
          name: string
          next_action: string | null
          next_due_on: string | null
          next_due_time: string | null
          next_id: string | null
          next_kind: Database['public']['Enums']['follow_up_kind'] | null
          notes: string | null
          party_type: Database['public']['Enums']['prospect_party']
          phone_e164: string
          reference_code: string
          requests: number | null
          search_text: string | null
          source: Database['public']['Enums']['prospect_source']
          source_reference: string | null
          stage: Database['public']['Enums']['prospect_stage']
          stage_changed_at: string
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: 'owner_prospects_assigned_to_fkey'
            columns: ['assigned_to']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      public_listing_media: {
        Row: {
          height: number | null
          mime_type: string
          position: number
          public_max_width: number | null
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
          color: string | null
          condition: Database['public']['Enums']['asset_condition'] | null
          currency: string
          description: string
          drivetrain: Database['public']['Enums']['drivetrain'] | null
          engine_cc: number | null
          engine_model: string | null
          first_published_at: string
          fuel: Database['public']['Enums']['fuel'] | null
          hours_used: number | null
          kind: Database['public']['Enums']['asset_kind']
          known_defects: string
          last_published_at: string
          location_city: string | null
          location_department: string | null
          maintenance: Database['public']['Enums']['maintenance_records'] | null
          mileage_km: number | null
          model: string
          net_power_kw: number | null
          operating_state: Database['public']['Enums']['operating_state'] | null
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
      sale_ledger: {
        Row: {
          agreement_reference: string | null
          annulled_at: string | null
          annulment_reason: string | null
          asset_id: string
          asset_reference: string
          asset_title: string | null
          attribution: Database['public']['Enums']['sale_attribution']
          authorization_id: string | null
          buyer_name: string | null
          closed_on: string
          commission_amount: number | null
          commission_collected: number | null
          commission_currency: string | null
          commission_id: string | null
          commission_status: Database['public']['Enums']['commission_status'] | null
          corrections: number | null
          created_at: string
          currency: string | null
          final_price: number | null
          id: string
          kind: Database['public']['Enums']['asset_kind']
          notes: string | null
          opportunity_id: string | null
          opportunity_reference: string | null
          owner_id: string | null
          reference_code: string
          responsible_id: string | null
          responsible_name: string | null
          source: Database['public']['Enums']['opportunity_source'] | null
          status: Database['public']['Enums']['sale_status']
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: 'sales_authorization_id_fkey'
            columns: ['authorization_id']
            isOneToOne: false
            referencedRelation: 'commercial_authorizations'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'sales_opportunity_id_asset_id_fkey'
            columns: ['opportunity_id', 'asset_id']
            isOneToOne: false
            referencedRelation: 'opportunities'
            referencedColumns: ['id', 'asset_id']
          },
          {
            foreignKeyName: 'sales_opportunity_id_asset_id_fkey'
            columns: ['opportunity_id', 'asset_id']
            isOneToOne: false
            referencedRelation: 'opportunity_board'
            referencedColumns: ['id', 'asset_id']
          },
          {
            foreignKeyName: 'sales_owner_id_fkey'
            columns: ['owner_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'sales_responsible_id_fkey'
            columns: ['responsible_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      service_item_board: {
        Row: {
          allocated_amount: number
          asset_id: string | null
          asset_listing_status: Database['public']['Enums']['listing_status'] | null
          asset_photos: number | null
          asset_reference: string | null
          asset_revision_status: Database['public']['Enums']['revision_status'] | null
          asset_title: string | null
          client_location: string | null
          client_name: string
          client_phone_e164: string
          days_left: number | null
          description: string
          do_not_contact: boolean
          duration_days: number
          end_note: string | null
          end_reason: Database['public']['Enums']['service_end_reason'] | null
          ended_on: string | null
          expires_on: string | null
          id: string
          order_id: string
          order_reference: string
          order_status: Database['public']['Enums']['service_order_status']
          paid: boolean | null
          pending_sale_id: string | null
          position: number
          prospect_id: string
          renewed_by_id: string | null
          renews_item_id: string | null
          sale_id: string | null
          starts_on: string | null
          status: Database['public']['Enums']['service_item_status']
          validity: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: 'service_order_items_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: false
            referencedRelation: 'assets'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_order_items_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: false
            referencedRelation: 'moderation_queue'
            referencedColumns: ['asset_id']
          },
          {
            foreignKeyName: 'service_order_items_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: false
            referencedRelation: 'my_listings'
            referencedColumns: ['asset_id']
          },
          {
            foreignKeyName: 'service_order_items_asset_id_fkey'
            columns: ['asset_id']
            isOneToOne: false
            referencedRelation: 'staff_inventory'
            referencedColumns: ['asset_id']
          },
          {
            foreignKeyName: 'service_order_items_order_id_fkey'
            columns: ['order_id']
            isOneToOne: false
            referencedRelation: 'service_order_board'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_order_items_order_id_fkey'
            columns: ['order_id']
            isOneToOne: false
            referencedRelation: 'service_orders'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_order_items_renews_item_id_fkey'
            columns: ['renews_item_id']
            isOneToOne: true
            referencedRelation: 'service_item_board'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_order_items_renews_item_id_fkey'
            columns: ['renews_item_id']
            isOneToOne: true
            referencedRelation: 'service_order_items'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_order_items_sale_id_fkey'
            columns: ['sale_id']
            isOneToOne: true
            referencedRelation: 'sale_ledger'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_order_items_sale_id_fkey'
            columns: ['sale_id']
            isOneToOne: true
            referencedRelation: 'sales'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_orders_prospect_id_fkey'
            columns: ['prospect_id']
            isOneToOne: false
            referencedRelation: 'owner_prospects'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_orders_prospect_id_fkey'
            columns: ['prospect_id']
            isOneToOne: false
            referencedRelation: 'prospect_board'
            referencedColumns: ['id']
          },
        ]
      }
      service_order_board: {
        Row: {
          active: number | null
          amount: number
          assigned_name: string | null
          assigned_to: string | null
          balance: number | null
          cancel_reason: string | null
          client_name: string
          client_source: Database['public']['Enums']['prospect_source']
          collected: number | null
          completed_at: string | null
          contracted_on: string
          created_at: string
          currency: string
          duration_days: number
          ended: number | null
          fully_paid_on: string | null
          id: string
          machine_count: number
          payment_status: string | null
          proposal_id: string
          prospect_id: string
          prospect_reference: string
          ready_for_planning: boolean | null
          reference_code: string
          search_text: string | null
          status: Database['public']['Enums']['service_order_status']
          waiting: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: 'service_orders_assigned_to_fkey'
            columns: ['assigned_to']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_orders_proposal_id_fkey'
            columns: ['proposal_id']
            isOneToOne: true
            referencedRelation: 'service_proposals'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_orders_prospect_id_fkey'
            columns: ['prospect_id']
            isOneToOne: false
            referencedRelation: 'owner_prospects'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'service_orders_prospect_id_fkey'
            columns: ['prospect_id']
            isOneToOne: false
            referencedRelation: 'prospect_board'
            referencedColumns: ['id']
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
      team_notices: {
        Row: {
          due_on: string | null
          happened_at: string | null
          key: string | null
          kind: string | null
          reference: string | null
          target_id: string | null
          title: string | null
          unread: boolean | null
          urgent: boolean | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      accept_proposal: {
        Args: { p_contracted_on: string; p_idempotency_key: string; p_proposal_id: string }
        Returns: string
      }
      acquisition_report: { Args: { p_from: string; p_to: string }; Returns: Json }
      add_lead_note: {
        Args: { p_idempotency_key?: string; p_lead_id: string; p_note: string }
        Returns: number
      }
      add_prospect_contact: {
        Args: {
          p_email: string
          p_idempotency_key: string
          p_name: string
          p_phone: string
          p_prospect_id: string
          p_role: string
        }
        Returns: string
      }
      annul_sale: { Args: { p_reason: string; p_sale_id: string }; Returns: undefined }
      approve_revision: {
        Args: { p_internal_note?: string; p_revision_id: string }
        Returns: Database['public']['Enums']['revision_status']
      }
      archive_prospect_contact: { Args: { p_contact_id: string }; Returns: undefined }
      arrange_managed_media: {
        Args: { p_media_ids: string[]; p_revision_id: string; p_slot_ids: string[] }
        Returns: undefined
      }
      assign_opportunity: {
        Args: { p_opportunity_id: string; p_user_id: string }
        Returns: undefined
      }
      assign_prospect: { Args: { p_prospect_id: string; p_user_id: string }; Returns: undefined }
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
      attach_owner_media: {
        Args: {
          p_byte_size: number
          p_flags: string[]
          p_hash: string
          p_height: number
          p_object_path: string
          p_replace_media_id?: string
          p_revision_id: string
          p_slot_id: string
          p_width: number
        }
        Returns: string
      }
      cancel_follow_up: { Args: { p_follow_up_id: string }; Returns: undefined }
      cancel_service_order: { Args: { p_order_id: string; p_reason: string }; Returns: undefined }
      clear_media_promotion: { Args: { p_media_id: string }; Returns: undefined }
      close_opportunity: {
        Args: {
          p_note?: string
          p_opportunity_id: string
          p_reason: Database['public']['Enums']['lost_reason']
        }
        Returns: undefined
      }
      close_proposal: {
        Args: {
          p_note: string
          p_proposal_id: string
          p_to: Database['public']['Enums']['proposal_status']
        }
        Returns: undefined
      }
      close_prospect: {
        Args: {
          p_note: string
          p_prospect_id: string
          p_reason: Database['public']['Enums']['prospect_lost_reason']
        }
        Returns: undefined
      }
      commercial_report: {
        Args: { p_from: string; p_kind?: Database['public']['Enums']['asset_kind']; p_to: string }
        Returns: Json
      }
      commercial_today: { Args: Record<PropertyKey, never>; Returns: Json }
      complete_follow_up: {
        Args: { p_follow_up_id: string; p_reached?: boolean; p_result?: string }
        Returns: undefined
      }
      complete_listing_step: { Args: { p_revision_id: string; p_step: string }; Returns: undefined }
      confirm_commission: { Args: { p_commission_id: string }; Returns: undefined }
      confirm_sale: {
        Args: {
          p_closed_on: string
          p_currency: string
          p_final_price: number
          p_idempotency_key: string
          p_notes: string
          p_opportunity_id: string
          p_withdraw_listing: boolean
        }
        Returns: string
      }
      convert_seller_request: { Args: { p_request_id: string }; Returns: string }
      correct_sale: {
        Args: {
          p_closed_on: string
          p_currency: string
          p_final_price: number
          p_notes: string
          p_reason: string
          p_sale_id: string
        }
        Returns: undefined
      }
      create_managed_asset: {
        Args: {
          p_category_code: string
          p_kind: Database['public']['Enums']['asset_kind']
          p_title: string
        }
        Returns: string
      }
      create_manual_opportunity: {
        Args: {
          p_asset_id: string
          p_basis: string
          p_name: string
          p_phone: string
          p_source: Database['public']['Enums']['opportunity_source']
        }
        Returns: string
      }
      create_proposal: {
        Args: {
          p_adjustment: number
          p_adjustment_reason: string
          p_base_price: number
          p_custom_reason: string
          p_extra_costs: number
          p_extra_costs_detail: string
          p_idempotency_key: string
          p_machine_count: number
          p_machines: Json
          p_prospect_id: string
          p_scope: string
          p_use_package: boolean
          p_valid_until: string
        }
        Returns: string
      }
      create_prospect: {
        Args: {
          p_basis: string
          p_contact_name?: string
          p_email?: string
          p_idempotency_key: string
          p_location?: string
          p_machine_count?: number
          p_machine_types?: string
          p_name: string
          p_notes?: string
          p_party_type: Database['public']['Enums']['prospect_party']
          p_phone: string
          p_source: Database['public']['Enums']['prospect_source']
          p_source_reference?: string
        }
        Returns: string
      }
      create_renewal_proposal: {
        Args: { p_idempotency_key: string; p_item_id: string }
        Returns: string
      }
      create_revision_from_latest: { Args: { p_asset_id: string }; Returns: string }
      detach_managed_media: {
        Args: { p_media_id: string; p_revision_id: string }
        Returns: undefined
      }
      detach_owner_media: {
        Args: { p_media_id: string; p_revision_id: string }
        Returns: undefined
      }
      discard_owner_draft: { Args: { p_revision_id: string }; Returns: undefined }
      end_reservation: {
        Args: { p_reason: string; p_reservation_id: string }
        Returns: Database['public']['Enums']['reservation_status']
      }
      end_service_item: {
        Args: {
          p_item_id: string
          p_note: string
          p_reason: Database['public']['Enums']['service_end_reason']
          p_sale_id: string
        }
        Returns: undefined
      }
      extend_reservation: {
        Args: { p_expires_on: string; p_reservation_id: string }
        Returns: undefined
      }
      mark_media_promoted: { Args: { p_media_id: string }; Returns: undefined }
      mark_notices_read: { Args: { p_keys: string[] }; Returns: number }
      move_opportunity: {
        Args: { p_opportunity_id: string; p_to: Database['public']['Enums']['opportunity_stage'] }
        Returns: undefined
      }
      move_prospect: {
        Args: { p_prospect_id: string; p_to: Database['public']['Enums']['prospect_stage'] }
        Returns: undefined
      }
      open_features: { Args: Record<PropertyKey, never>; Returns: string[] }
      open_opportunity: { Args: { p_lead_id: string }; Returns: string }
      operation_result: { Args: { p_idempotency_key: string }; Returns: string }
      owner_contact: {
        Args: { p_asset_id: string }
        Returns: {
          display_name: string
          email: string
          phone_e164: string
          surname: string
        }[]
      }
      owner_listing_missing: { Args: { p_revision_id: string }; Returns: string[] }
      publish_revision: { Args: { p_revision_id: string }; Returns: string }
      qualify_buyer: {
        Args: {
          p_budget_currency: string
          p_budget_max: number
          p_intent: string
          p_opportunity_id: string
          p_qualification: Database['public']['Enums']['buyer_qualification']
          p_timeframe: Database['public']['Enums']['purchase_timeframe']
        }
        Returns: undefined
      }
      record_activity: {
        Args: {
          p_body: string
          p_idempotency_key?: string
          p_kind: Database['public']['Enums']['activity_kind']
          p_occurred_at?: string
          p_opportunity_id: string
          p_reached?: boolean
        }
        Returns: number
      }
      record_commercial_authorization: {
        Args: { p_agreement_reference: string; p_asset_id: string; p_valid_until?: string }
        Returns: string
      }
      record_commission: {
        Args: {
          p_amount: number
          p_base_amount: number
          p_currency: string
          p_idempotency_key?: string
          p_method: Database['public']['Enums']['commission_method']
          p_note: string
          p_rate_bp: number
          p_sale_id: string
          p_status: Database['public']['Enums']['commission_status']
          p_terms_source: string
        }
        Returns: string
      }
      record_commission_payment: {
        Args: {
          p_amount: number
          p_commission_id: string
          p_idempotency_key: string
          p_paid_on: string
          p_reference: string
        }
        Returns: string
      }
      record_offer: {
        Args: {
          p_amount: number
          p_currency: string
          p_idempotency_key: string
          p_note: string
          p_offered_on: string
          p_opportunity_id: string
          p_side: Database['public']['Enums']['offer_side']
        }
        Returns: string
      }
      record_owner_sale: {
        Args: {
          p_asset_id: string
          p_closed_on: string
          p_currency: string
          p_final_price: number
          p_idempotency_key: string
          p_notes: string
        }
        Returns: string
      }
      record_prospect_activity: {
        Args: {
          p_body: string
          p_idempotency_key?: string
          p_kind: Database['public']['Enums']['prospect_activity_kind']
          p_occurred_at?: string
          p_prospect_id: string
          p_reached?: boolean
        }
        Returns: number
      }
      record_public_signal: { Args: { p_name: string; p_slug?: string }; Returns: undefined }
      record_service_payment: {
        Args: {
          p_amount: number
          p_idempotency_key: string
          p_method: string
          p_note: string
          p_order_id: string
          p_paid_on: string
          p_reference: string
        }
        Returns: string
      }
      reject_revision: {
        Args: { p_internal_note?: string; p_message_to_owner: string; p_revision_id: string }
        Returns: Database['public']['Enums']['revision_status']
      }
      reopen_opportunity: { Args: { p_note: string; p_opportunity_id: string }; Returns: undefined }
      reopen_prospect: { Args: { p_note: string; p_prospect_id: string }; Returns: undefined }
      request_listing_corrections: {
        Args: { p_internal_note?: string; p_items: Json; p_message?: string; p_revision_id: string }
        Returns: Database['public']['Enums']['revision_status']
      }
      request_revision_changes: {
        Args: { p_internal_note?: string; p_message_to_owner: string; p_revision_id: string }
        Returns: Database['public']['Enums']['revision_status']
      }
      reschedule_follow_up: {
        Args: { p_due_on: string; p_due_time?: string; p_follow_up_id: string }
        Returns: undefined
      }
      reserve_asset: {
        Args: {
          p_expires_on?: string
          p_note?: string
          p_offer_id?: string
          p_opportunity_id: string
        }
        Returns: string
      }
      reverse_commission_payment: {
        Args: { p_payment_id: string; p_reason: string }
        Returns: string
      }
      reverse_service_payment: {
        Args: { p_idempotency_key: string; p_payment_id: string; p_reason: string }
        Returns: string
      }
      revise_proposal: {
        Args: { p_idempotency_key: string; p_proposal_id: string }
        Returns: string
      }
      revoke_commercial_authorization: { Args: { p_asset_id: string }; Returns: undefined }
      save_managed_draft: {
        Args: { p_content: Json; p_expected_version: string; p_revision_id: string }
        Returns: string
      }
      save_owner_draft: {
        Args: { p_expected_version: string; p_patch: Json; p_revision_id: string }
        Returns: string
      }
      schedule_follow_up: {
        Args: {
          p_action: string
          p_due_on: string
          p_due_time?: string
          p_kind: Database['public']['Enums']['follow_up_kind']
          p_opportunity_id: string
        }
        Returns: string
      }
      schedule_prospect_follow_up: {
        Args: {
          p_action: string
          p_due_on: string
          p_due_time?: string
          p_kind: Database['public']['Enums']['follow_up_kind']
          p_prospect_id: string
        }
        Returns: string
      }
      send_proposal: { Args: { p_proposal_id: string }; Returns: undefined }
      set_asset_availability: {
        Args: {
          p_asset_id: string
          p_availability: Database['public']['Enums']['asset_availability']
        }
        Returns: undefined
      }
      set_correction_resolved: {
        Args: { p_correction_id: string; p_resolved: boolean }
        Returns: undefined
      }
      set_lead_status: {
        Args: { p_lead_id: string; p_status: Database['public']['Enums']['lead_status'] }
        Returns: undefined
      }
      set_offer_status: {
        Args: { p_offer_id: string; p_status: Database['public']['Enums']['offer_status'] }
        Returns: undefined
      }
      set_sale_attribution: {
        Args: {
          p_attribution: Database['public']['Enums']['sale_attribution']
          p_reason: string
          p_sale_id: string
        }
        Returns: undefined
      }
      set_service_item: {
        Args: { p_asset_id: string; p_description: string; p_item_id: string }
        Returns: undefined
      }
      staff_session_state: { Args: Record<PropertyKey, never>; Returns: string }
      stale_public_files: {
        Args: { p_asset_id?: string; p_min_age?: string }
        Returns: {
          media_id: string
          object_name: string
        }[]
      }
      start_owner_listing: {
        Args: {
          p_category_code: string
          p_client_key: string
          p_kind: Database['public']['Enums']['asset_kind']
        }
        Returns: string
      }
      start_service_item: {
        Args: { p_item_id: string; p_reason?: string; p_starts_on: string }
        Returns: undefined
      }
      submit_listing_inquiry: {
        Args: {
          p_client?: string
          p_consent_version: string
          p_idempotency_key: string
          p_interest: Database['public']['Enums']['lead_interest']
          p_message: string
          p_name: string
          p_phone: string
          p_slug: string
        }
        Returns: string
      }
      submit_owner_listing: {
        Args: { p_declaration_version: string; p_expected_version: string; p_revision_id: string }
        Returns: Database['public']['Enums']['revision_status']
      }
      submit_revision: {
        Args: { p_revision_id: string }
        Returns: Database['public']['Enums']['revision_status']
      }
      submit_seller_request: {
        Args: {
          p_city: string
          p_client?: string
          p_consent_version: string
          p_description: string
          p_idempotency_key: string
          p_kind: Database['public']['Enums']['asset_kind']
          p_name: string
          p_phone: string
        }
        Returns: string
      }
      update_proposal: {
        Args: {
          p_adjustment: number
          p_adjustment_reason: string
          p_base_price: number
          p_custom_reason: string
          p_extra_costs: number
          p_extra_costs_detail: string
          p_machine_count: number
          p_machines: Json
          p_proposal_id: string
          p_scope: string
          p_use_package: boolean
          p_valid_until: string
        }
        Returns: undefined
      }
      update_prospect: {
        Args: {
          p_contact_name: string
          p_contact_restriction: string
          p_do_not_contact: boolean
          p_email: string
          p_location: string
          p_machine_count: number
          p_machine_types: string
          p_name: string
          p_notes: string
          p_party_type: Database['public']['Enums']['prospect_party']
          p_phone: string
          p_prospect_id: string
          p_source_reference: string
        }
        Returns: undefined
      }
      update_seller_request: {
        Args: {
          p_id: string
          p_status: Database['public']['Enums']['lead_status']
          p_team_note: string
        }
        Returns: undefined
      }
      void_commission: { Args: { p_commission_id: string; p_reason: string }; Returns: undefined }
      withdraw_listing: { Args: { p_asset_id: string }; Returns: undefined }
    }
    Enums: {
      activity_kind:
        | 'note'
        | 'call'
        | 'whatsapp'
        | 'email'
        | 'visit'
        | 'offer'
        | 'follow_up'
        | 'stage_change'
        | 'reservation'
        | 'sale'
        | 'presentation'
        | 'qualification'
      asset_availability: 'available' | 'reserved' | 'sold' | 'withdrawn'
      asset_condition: 'excellent' | 'good' | 'fair' | 'needs_repair'
      asset_kind: 'machinery' | 'vehicle'
      authorization_status: 'active' | 'revoked'
      buyer_qualification: 'unreviewed' | 'qualified' | 'not_qualified'
      commission_method: 'percentage' | 'fixed' | 'manual'
      commission_status: 'estimated' | 'agreed' | 'confirmed' | 'void'
      drivetrain: '4x2' | '4x4' | 'awd'
      follow_up_kind: 'call' | 'whatsapp' | 'email' | 'visit' | 'other'
      follow_up_status: 'pending' | 'done' | 'cancelled'
      fuel: 'gasoline' | 'diesel' | 'hybrid' | 'electric' | 'gas'
      lead_interest: 'information' | 'visit' | 'offer'
      lead_status: 'new' | 'contacted' | 'archived'
      listing_status: 'published' | 'paused' | 'withdrawn'
      lost_reason:
        | 'price'
        | 'condition'
        | 'financing'
        | 'unresponsive'
        | 'bought_elsewhere'
        | 'other'
        | 'asset_sold'
        | 'asset_withdrawn'
      maintenance_records: 'complete' | 'partial' | 'none'
      media_status: 'pending' | 'approved' | 'rejected'
      moderation_action: 'submitted' | 'changes_requested' | 'approved' | 'rejected'
      offer_side: 'buyer' | 'owner'
      offer_status: 'received' | 'under_review' | 'accepted' | 'rejected' | 'withdrawn'
      operating_state: 'working' | 'working_with_issues' | 'not_working'
      opportunity_source: 'inquiry' | 'whatsapp' | 'phone' | 'in_person' | 'referral' | 'other'
      opportunity_stage: 'new' | 'contacted' | 'negotiating' | 'reserved' | 'won' | 'lost'
      price_visibility: 'shown' | 'on_request'
      proposal_status: 'draft' | 'sent' | 'accepted' | 'rejected' | 'expired' | 'cancelled'
      prospect_activity_kind:
        | 'note'
        | 'call'
        | 'whatsapp'
        | 'email'
        | 'visit'
        | 'follow_up'
        | 'stage_change'
        | 'request'
        | 'assignment'
        | 'update'
        | 'contact_person'
        | 'proposal'
        | 'service'
      prospect_lost_reason: 'not_interested' | 'price' | 'sells_alone' | 'unresponsive' | 'other'
      prospect_party: 'person' | 'company'
      prospect_source:
        | 'facebook_marketplace'
        | 'instagram'
        | 'tiktok'
        | 'web'
        | 'whatsapp'
        | 'referral'
        | 'construction_company'
        | 'direct'
        | 'other'
      prospect_stage: 'new' | 'contacted' | 'interested' | 'proposal_sent' | 'contracted' | 'lost'
      purchase_timeframe: 'now' | 'this_month' | 'this_quarter' | 'later' | 'unknown'
      reservation_status: 'active' | 'cancelled' | 'expired' | 'fulfilled'
      revision_status: 'draft' | 'submitted' | 'changes_requested' | 'approved' | 'rejected'
      sale_attribution: 'pending' | 'tlv' | 'owner'
      sale_status: 'confirmed' | 'annulled'
      service_end_reason: 'sold_tlv' | 'sold_owner' | 'expired' | 'other'
      service_item_status: 'waiting' | 'active' | 'ended'
      service_order_status: 'active' | 'completed' | 'cancelled'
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
      activity_kind: [
        'note',
        'call',
        'whatsapp',
        'email',
        'visit',
        'offer',
        'follow_up',
        'stage_change',
        'reservation',
        'sale',
        'presentation',
        'qualification',
      ],
      asset_availability: ['available', 'reserved', 'sold', 'withdrawn'],
      asset_condition: ['excellent', 'good', 'fair', 'needs_repair'],
      asset_kind: ['machinery', 'vehicle'],
      authorization_status: ['active', 'revoked'],
      buyer_qualification: ['unreviewed', 'qualified', 'not_qualified'],
      commission_method: ['percentage', 'fixed', 'manual'],
      commission_status: ['estimated', 'agreed', 'confirmed', 'void'],
      drivetrain: ['4x2', '4x4', 'awd'],
      follow_up_kind: ['call', 'whatsapp', 'email', 'visit', 'other'],
      follow_up_status: ['pending', 'done', 'cancelled'],
      fuel: ['gasoline', 'diesel', 'hybrid', 'electric', 'gas'],
      lead_interest: ['information', 'visit', 'offer'],
      lead_status: ['new', 'contacted', 'archived'],
      listing_status: ['published', 'paused', 'withdrawn'],
      lost_reason: [
        'price',
        'condition',
        'financing',
        'unresponsive',
        'bought_elsewhere',
        'other',
        'asset_sold',
        'asset_withdrawn',
      ],
      maintenance_records: ['complete', 'partial', 'none'],
      media_status: ['pending', 'approved', 'rejected'],
      moderation_action: ['submitted', 'changes_requested', 'approved', 'rejected'],
      offer_side: ['buyer', 'owner'],
      offer_status: ['received', 'under_review', 'accepted', 'rejected', 'withdrawn'],
      operating_state: ['working', 'working_with_issues', 'not_working'],
      opportunity_source: ['inquiry', 'whatsapp', 'phone', 'in_person', 'referral', 'other'],
      opportunity_stage: ['new', 'contacted', 'negotiating', 'reserved', 'won', 'lost'],
      price_visibility: ['shown', 'on_request'],
      proposal_status: ['draft', 'sent', 'accepted', 'rejected', 'expired', 'cancelled'],
      prospect_activity_kind: [
        'note',
        'call',
        'whatsapp',
        'email',
        'visit',
        'follow_up',
        'stage_change',
        'request',
        'assignment',
        'update',
        'contact_person',
        'proposal',
        'service',
      ],
      prospect_lost_reason: ['not_interested', 'price', 'sells_alone', 'unresponsive', 'other'],
      prospect_party: ['person', 'company'],
      prospect_source: [
        'facebook_marketplace',
        'instagram',
        'tiktok',
        'web',
        'whatsapp',
        'referral',
        'construction_company',
        'direct',
        'other',
      ],
      prospect_stage: ['new', 'contacted', 'interested', 'proposal_sent', 'contracted', 'lost'],
      purchase_timeframe: ['now', 'this_month', 'this_quarter', 'later', 'unknown'],
      reservation_status: ['active', 'cancelled', 'expired', 'fulfilled'],
      revision_status: ['draft', 'submitted', 'changes_requested', 'approved', 'rejected'],
      sale_attribution: ['pending', 'tlv', 'owner'],
      sale_status: ['confirmed', 'annulled'],
      service_end_reason: ['sold_tlv', 'sold_owner', 'expired', 'other'],
      service_item_status: ['waiting', 'active', 'ended'],
      service_order_status: ['active', 'completed', 'cancelled'],
      slot_visibility: ['public', 'verification_only'],
      transmission: ['manual', 'automatic'],
    },
  },
} as const
