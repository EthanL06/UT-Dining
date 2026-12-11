export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      admin_cache: {
        Row: {
          key: string;
          updated_at: string;
          value: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          key: string;
          updated_at?: string;
          value: NonNullable<Json>;
        };
        Update: {
          key?: string;
          updated_at?: string;
          value?: NonNullable<Json>;
        };
        Relationships: [];
      };
      allergens: {
        Row: {
          beef: boolean | null;
          egg: boolean | null;
          fish: boolean | null;
          food_item_id: number | null;
          halal: boolean | null;
          id: number;
          milk: boolean | null;
          peanuts: boolean | null;
          pork: boolean | null;
          sesame_seeds: boolean | null;
          shellfish: boolean | null;
          soy: boolean | null;
          tree_nuts: boolean | null;
          vegan: boolean | null;
          vegetarian: boolean | null;
          wheat: boolean | null;
        };
        ComputedFields: never;
        Insert: {
          beef?: boolean | null;
          egg?: boolean | null;
          fish?: boolean | null;
          food_item_id?: number | null;
          halal?: boolean | null;
          id?: number;
          milk?: boolean | null;
          peanuts?: boolean | null;
          pork?: boolean | null;
          sesame_seeds?: boolean | null;
          shellfish?: boolean | null;
          soy?: boolean | null;
          tree_nuts?: boolean | null;
          vegan?: boolean | null;
          vegetarian?: boolean | null;
          wheat?: boolean | null;
        };
        Update: {
          beef?: boolean | null;
          egg?: boolean | null;
          fish?: boolean | null;
          food_item_id?: number | null;
          halal?: boolean | null;
          id?: number;
          milk?: boolean | null;
          peanuts?: boolean | null;
          pork?: boolean | null;
          sesame_seeds?: boolean | null;
          shellfish?: boolean | null;
          soy?: boolean | null;
          tree_nuts?: boolean | null;
          vegan?: boolean | null;
          vegetarian?: boolean | null;
          wheat?: boolean | null;
        };
        Relationships: [
          {
            foreignKeyName: 'allergens_food_item_id_fkey';
            columns: ['food_item_id'];
            isOneToOne: false;
            referencedRelation: 'food_item';
            referencedColumns: ['id'];
          },
        ];
      };
      app_information: {
        Row: {
          about_description: string | null;
          about_title: string | null;
          app_version: string;
          created_at: string;
          credits_contributors: Json | null;
          crowd_settings: NonNullable<Json>;
          feature_switches: NonNullable<Json>;
          id: string;
          min_dish_ratings: number;
          support_links: Json | null;
          update_message: string | null;
          updated_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          about_description?: string | null;
          about_title?: string | null;
          app_version?: string;
          created_at?: string;
          credits_contributors?: Json | null;
          crowd_settings?: NonNullable<Json>;
          feature_switches?: NonNullable<Json>;
          id?: string;
          min_dish_ratings?: number;
          support_links?: Json | null;
          update_message?: string | null;
          updated_at?: string | null;
        };
        Update: {
          about_description?: string | null;
          about_title?: string | null;
          app_version?: string;
          created_at?: string;
          credits_contributors?: Json | null;
          crowd_settings?: NonNullable<Json>;
          feature_switches?: NonNullable<Json>;
          id?: string;
          min_dish_ratings?: number;
          support_links?: Json | null;
          update_message?: string | null;
          updated_at?: string | null;
        };
        Relationships: [];
      };
      changelog: {
        Row: {
          changes: NonNullable<Json>;
          created_at: string;
          id: string;
          is_published: boolean;
          release_date: string | null;
          summary: string | null;
          updated_at: string;
          version: string;
        };
        ComputedFields: never;
        Insert: {
          changes?: NonNullable<Json>;
          created_at?: string;
          id?: string;
          is_published?: boolean;
          release_date?: string | null;
          summary?: string | null;
          updated_at?: string;
          version: string;
        };
        Update: {
          changes?: NonNullable<Json>;
          created_at?: string;
          id?: string;
          is_published?: boolean;
          release_date?: string | null;
          summary?: string | null;
          updated_at?: string;
          version?: string;
        };
        Relationships: [];
      };
      crowd_activity: {
        Row: {
          bucket: string;
          location_id: string;
          sessions: number;
        };
        ComputedFields: never;
        Insert: {
          bucket: string;
          location_id: string;
          sessions: number;
        };
        Update: {
          bucket?: string;
          location_id?: string;
          sessions?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'crowd_activity_location_id_fkey';
            columns: ['location_id'];
            isOneToOne: false;
            referencedRelation: 'location';
            referencedColumns: ['id'];
          },
        ];
      };
      crowd_hidden_places: {
        Row: {
          created_at: string;
          location_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          location_id: string;
        };
        Update: {
          created_at?: string;
          location_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'crowd_hidden_places_location_id_fkey';
            columns: ['location_id'];
            isOneToOne: true;
            referencedRelation: 'location';
            referencedColumns: ['id'];
          },
        ];
      };
      crowd_reports: {
        Row: {
          created_at: string;
          id: number;
          level: number;
          line_minutes: number | null;
          location_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: never;
          level: number;
          line_minutes?: number | null;
          location_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: never;
          level?: number;
          line_minutes?: number | null;
          location_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'crowd_reports_location_id_fkey';
            columns: ['location_id'];
            isOneToOne: false;
            referencedRelation: 'location';
            referencedColumns: ['id'];
          },
        ];
      };
      crowd_usual: {
        Row: {
          location_id: string;
          sessions: number;
          slot: number;
          weekday: number;
        };
        ComputedFields: never;
        Insert: {
          location_id: string;
          sessions: number;
          slot: number;
          weekday: number;
        };
        Update: {
          location_id?: string;
          sessions?: number;
          slot?: number;
          weekday?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'crowd_usual_location_id_fkey';
            columns: ['location_id'];
            isOneToOne: false;
            referencedRelation: 'location';
            referencedColumns: ['id'];
          },
        ];
      };
      dashboard_admins: {
        Row: {
          created_at: string;
          email: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email: string;
        };
        Update: {
          created_at?: string;
          email?: string;
        };
        Relationships: [];
      };
      data_reports: {
        Row: {
          app_version: string | null;
          created_at: string;
          detail: string | null;
          device_id: string;
          food_name: string | null;
          id: number;
          kind: string;
          location_id: string | null;
          location_name: string;
          meal: string | null;
          menu_date: string | null;
          note: string | null;
          resolved_at: string | null;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          app_version?: string | null;
          created_at?: string;
          detail?: string | null;
          device_id: string;
          food_name?: string | null;
          id?: never;
          kind: string;
          location_id?: string | null;
          location_name: string;
          meal?: string | null;
          menu_date?: string | null;
          note?: string | null;
          resolved_at?: string | null;
          status?: string;
        };
        Update: {
          app_version?: string | null;
          created_at?: string;
          detail?: string | null;
          device_id?: string;
          food_name?: string | null;
          id?: never;
          kind?: string;
          location_id?: string | null;
          location_name?: string;
          meal?: string | null;
          menu_date?: string | null;
          note?: string | null;
          resolved_at?: string | null;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'data_reports_location_id_fkey';
            columns: ['location_id'];
            isOneToOne: false;
            referencedRelation: 'location';
            referencedColumns: ['id'];
          },
        ];
      };
      device_favorites: {
        Row: {
          device_id: string;
          favorites: NonNullable<Json>;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          device_id: string;
          favorites?: NonNullable<Json>;
          updated_at?: string;
        };
        Update: {
          device_id?: string;
          favorites?: NonNullable<Json>;
          updated_at?: string;
        };
        Relationships: [];
      };
      dining_events: {
        Row: {
          all_day: boolean;
          calendar_url: string | null;
          description: string | null;
          ends_at: string;
          image_alt: string | null;
          image_url: string | null;
          location_ids: string[];
          location_text: string | null;
          slug: string;
          source_url: string;
          starts_at: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          all_day?: boolean;
          calendar_url?: string | null;
          description?: string | null;
          ends_at: string;
          image_alt?: string | null;
          image_url?: string | null;
          location_ids?: string[];
          location_text?: string | null;
          slug: string;
          source_url: string;
          starts_at: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          all_day?: boolean;
          calendar_url?: string | null;
          description?: string | null;
          ends_at?: string;
          image_alt?: string | null;
          image_url?: string | null;
          location_ids?: string[];
          location_text?: string | null;
          slug?: string;
          source_url?: string;
          starts_at?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      dish_rating_events: {
        Row: {
          created_at: string;
          id: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: never;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: never;
          user_id?: string;
        };
        Relationships: [];
      };
      dish_rating_flags: {
        Row: {
          created_at: string;
          reason: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          reason: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          reason?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      dish_ratings: {
        Row: {
          created_at: string;
          dish: string;
          location_id: string;
          updated_at: string;
          user_id: string;
          value: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          dish: string;
          location_id: string;
          updated_at?: string;
          user_id: string;
          value: number;
        };
        Update: {
          created_at?: string;
          dish?: string;
          location_id?: string;
          updated_at?: string;
          user_id?: string;
          value?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'dish_ratings_location_id_fkey';
            columns: ['location_id'];
            isOneToOne: false;
            referencedRelation: 'location';
            referencedColumns: ['id'];
          },
        ];
      };
      dish_recipes: {
        Row: {
          dish_id: number;
          first_served: string;
          last_served: string;
          location_id: string;
          recipe: string;
        };
        ComputedFields: never;
        Insert: {
          dish_id: number;
          first_served: string;
          last_served: string;
          location_id: string;
          recipe: string;
        };
        Update: {
          dish_id?: number;
          first_served?: string;
          last_served?: string;
          location_id?: string;
          recipe?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'dish_recipes_dish_id_fkey';
            columns: ['dish_id'];
            isOneToOne: false;
            referencedRelation: 'dishes';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'dish_recipes_location_id_fkey';
            columns: ['location_id'];
            isOneToOne: false;
            referencedRelation: 'location';
            referencedColumns: ['id'];
          },
        ];
      };
      dish_rename_dismissals: {
        Row: {
          dish_id: number;
          dismissed_at: string;
          dismissed_by: string | null;
          other_dish_id: number;
        };
        ComputedFields: never;
        Insert: {
          dish_id: number;
          dismissed_at?: string;
          dismissed_by?: string | null;
          other_dish_id: number;
        };
        Update: {
          dish_id?: number;
          dismissed_at?: string;
          dismissed_by?: string | null;
          other_dish_id?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'dish_rename_dismissals_dish_id_fkey';
            columns: ['dish_id'];
            isOneToOne: false;
            referencedRelation: 'dishes';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'dish_rename_dismissals_other_dish_id_fkey';
            columns: ['other_dish_id'];
            isOneToOne: false;
            referencedRelation: 'dishes';
            referencedColumns: ['id'];
          },
        ];
      };
      dishes: {
        Row: {
          created_at: string;
          id: number;
          key: string;
          linked_at: string | null;
          linked_by: string | null;
          linked_to: number | null;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: never;
          key: string;
          linked_at?: string | null;
          linked_by?: string | null;
          linked_to?: number | null;
          name: string;
        };
        Update: {
          created_at?: string;
          id?: never;
          key?: string;
          linked_at?: string | null;
          linked_by?: string | null;
          linked_to?: number | null;
          name?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'dishes_linked_to_fkey';
            columns: ['linked_to'];
            isOneToOne: false;
            referencedRelation: 'dishes';
            referencedColumns: ['id'];
          },
        ];
      };
      favorite_alert_runs: {
        Row: {
          accepted: number;
          alert_date: string;
          devices: number;
          errors: NonNullable<Json>;
          failed_batches: number;
          id: number;
          ran_at: string;
          rejected: number;
          removed_tokens: number;
        };
        ComputedFields: never;
        Insert: {
          accepted?: number;
          alert_date: string;
          devices?: number;
          errors?: NonNullable<Json>;
          failed_batches?: number;
          id?: never;
          ran_at?: string;
          rejected?: number;
          removed_tokens?: number;
        };
        Update: {
          accepted?: number;
          alert_date?: string;
          devices?: number;
          errors?: NonNullable<Json>;
          failed_batches?: number;
          id?: never;
          ran_at?: string;
          rejected?: number;
          removed_tokens?: number;
        };
        Relationships: [];
      };
      favorite_alert_sends: {
        Row: {
          alert_date: string;
          device_id: string;
          matches: number;
          sent_at: string;
        };
        ComputedFields: never;
        Insert: {
          alert_date: string;
          device_id: string;
          matches?: number;
          sent_at?: string;
        };
        Update: {
          alert_date?: string;
          device_id?: string;
          matches?: number;
          sent_at?: string;
        };
        Relationships: [];
      };
      food_item: {
        Row: {
          allergens_id: number | null;
          id: number;
          link: string | null;
          menu_category_id: number | null;
          name: string | null;
          nutrition_id: number | null;
        };
        ComputedFields: never;
        Insert: {
          allergens_id?: number | null;
          id?: number;
          link?: string | null;
          menu_category_id?: number | null;
          name?: string | null;
          nutrition_id?: number | null;
        };
        Update: {
          allergens_id?: number | null;
          id?: number;
          link?: string | null;
          menu_category_id?: number | null;
          name?: string | null;
          nutrition_id?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'food_item_allergens_id_fkey';
            columns: ['allergens_id'];
            isOneToOne: false;
            referencedRelation: 'allergens';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'food_item_menu_category_id_fkey';
            columns: ['menu_category_id'];
            isOneToOne: false;
            referencedRelation: 'menu_category';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'food_item_nutrition_id_fkey';
            columns: ['nutrition_id'];
            isOneToOne: false;
            referencedRelation: 'nutrition';
            referencedColumns: ['id'];
          },
        ];
      };
      location: {
        Row: {
          address: string;
          apple_maps_link: string;
          colloquial_name: string | null;
          created_at: string | null;
          description: string;
          display_order: number;
          force_close: boolean;
          google_maps_link: string;
          has_menus: boolean | null;
          id: string;
          image: string | null;
          latitude: number | null;
          longitude: number | null;
          meal_times: Json[];
          methods_of_payment: Database['public']['Enums']['payment_method'][];
          name: string | null;
          regular_service_hours: NonNullable<Json>;
          type_id: string;
          updated_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          address?: string;
          apple_maps_link?: string;
          colloquial_name?: string | null;
          created_at?: string | null;
          description?: string;
          display_order?: number;
          force_close?: boolean;
          google_maps_link?: string;
          has_menus?: boolean | null;
          id?: string;
          image?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          meal_times?: Json[];
          methods_of_payment?: Database['public']['Enums']['payment_method'][];
          name?: string | null;
          regular_service_hours?: NonNullable<Json>;
          type_id: string;
          updated_at?: string | null;
        };
        Update: {
          address?: string;
          apple_maps_link?: string;
          colloquial_name?: string | null;
          created_at?: string | null;
          description?: string;
          display_order?: number;
          force_close?: boolean;
          google_maps_link?: string;
          has_menus?: boolean | null;
          id?: string;
          image?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          meal_times?: Json[];
          methods_of_payment?: Database['public']['Enums']['payment_method'][];
          name?: string | null;
          regular_service_hours?: NonNullable<Json>;
          type_id?: string;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'location_type_id_fkey';
            columns: ['type_id'];
            isOneToOne: false;
            referencedRelation: 'location_type';
            referencedColumns: ['id'];
          },
        ];
      };
      location_type: {
        Row: {
          created_at: string | null;
          display_order: number;
          id: string;
          name: string;
          updated_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          display_order?: number;
          id?: string;
          name: string;
          updated_at?: string | null;
        };
        Update: {
          created_at?: string | null;
          display_order?: number;
          id?: string;
          name?: string;
          updated_at?: string | null;
        };
        Relationships: [];
      };
      menu: {
        Row: {
          content_hash: string | null;
          date: string;
          id: number;
          location_id: string | null;
          name: string | null;
          scraped_at: string | null;
          updated_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          content_hash?: string | null;
          date: string;
          id?: number;
          location_id?: string | null;
          name?: string | null;
          scraped_at?: string | null;
          updated_at?: string | null;
        };
        Update: {
          content_hash?: string | null;
          date?: string;
          id?: number;
          location_id?: string | null;
          name?: string | null;
          scraped_at?: string | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'menu_location_id_fkey';
            columns: ['location_id'];
            isOneToOne: false;
            referencedRelation: 'location';
            referencedColumns: ['id'];
          },
        ];
      };
      menu_category: {
        Row: {
          id: number;
          menu_id: number;
          title: string | null;
        };
        ComputedFields: never;
        Insert: {
          id?: number;
          menu_id: number;
          title?: string | null;
        };
        Update: {
          id?: number;
          menu_id?: number;
          title?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'menu_category_menu_id_fkey';
            columns: ['menu_id'];
            isOneToOne: false;
            referencedRelation: 'menu';
            referencedColumns: ['id'];
          },
        ];
      };
      notification_types: {
        Row: {
          created_at: string;
          id: string;
          name: string;
          updated_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
          updated_at?: string | null;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
          updated_at?: string | null;
        };
        Relationships: [];
      };
      notifications: {
        Row: {
          body: string | null;
          created_at: string;
          id: string;
          redirect_url: string | null;
          scheduled_at: string | null;
          sent: boolean;
          title: string | null;
          type: string;
        };
        ComputedFields: never;
        Insert: {
          body?: string | null;
          created_at?: string;
          id?: string;
          redirect_url?: string | null;
          scheduled_at?: string | null;
          sent?: boolean;
          title?: string | null;
          type: string;
        };
        Update: {
          body?: string | null;
          created_at?: string;
          id?: string;
          redirect_url?: string | null;
          scheduled_at?: string | null;
          sent?: boolean;
          title?: string | null;
          type?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'notifications_type_fkey';
            columns: ['type'];
            isOneToOne: false;
            referencedRelation: 'notification_types';
            referencedColumns: ['id'];
          },
        ];
      };
      nutrition: {
        Row: {
          calcium: string | null;
          calories: string | null;
          cholesterol: string | null;
          dietary_fiber: string | null;
          food_item_id: number | null;
          id: number;
          ingredients: string | null;
          iron: string | null;
          potassium: string | null;
          protein: string | null;
          saturated_fat: string | null;
          serving_size: string | null;
          sodium: string | null;
          total_carbohydrates: string | null;
          total_fat: string | null;
          total_sugars: string | null;
          trans_fat: string | null;
          vitamin_d: string | null;
        };
        ComputedFields: never;
        Insert: {
          calcium?: string | null;
          calories?: string | null;
          cholesterol?: string | null;
          dietary_fiber?: string | null;
          food_item_id?: number | null;
          id?: number;
          ingredients?: string | null;
          iron?: string | null;
          potassium?: string | null;
          protein?: string | null;
          saturated_fat?: string | null;
          serving_size?: string | null;
          sodium?: string | null;
          total_carbohydrates?: string | null;
          total_fat?: string | null;
          total_sugars?: string | null;
          trans_fat?: string | null;
          vitamin_d?: string | null;
        };
        Update: {
          calcium?: string | null;
          calories?: string | null;
          cholesterol?: string | null;
          dietary_fiber?: string | null;
          food_item_id?: number | null;
          id?: number;
          ingredients?: string | null;
          iron?: string | null;
          potassium?: string | null;
          protein?: string | null;
          saturated_fat?: string | null;
          serving_size?: string | null;
          sodium?: string | null;
          total_carbohydrates?: string | null;
          total_fat?: string | null;
          total_sugars?: string | null;
          trans_fat?: string | null;
          vitamin_d?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'nutrition_food_item_id_fkey';
            columns: ['food_item_id'];
            isOneToOne: false;
            referencedRelation: 'food_item';
            referencedColumns: ['id'];
          },
        ];
      };
      place_sync_status: {
        Row: {
          checked_at: string;
          id: string;
          synced: number;
          unchecked_places: string[];
        };
        ComputedFields: never;
        Insert: {
          checked_at?: string;
          id?: string;
          synced?: number;
          unchecked_places?: string[];
        };
        Update: {
          checked_at?: string;
          id?: string;
          synced?: number;
          unchecked_places?: string[];
        };
        Relationships: [];
      };
      push_jobs: {
        Row: {
          accepted: number;
          body: string | null;
          created_at: string;
          data: NonNullable<Json>;
          errors: NonNullable<Json>;
          failed: number;
          finished_at: string | null;
          id: string;
          kind: string;
          notification_id: string | null;
          receipts_error: number;
          receipts_ok: number;
          rejected: number;
          removed_tokens: number;
          started_at: string | null;
          status: string;
          title: string | null;
          total: number;
        };
        ComputedFields: never;
        Insert: {
          accepted?: number;
          body?: string | null;
          created_at?: string;
          data?: NonNullable<Json>;
          errors?: NonNullable<Json>;
          failed?: number;
          finished_at?: string | null;
          id?: string;
          kind: string;
          notification_id?: string | null;
          receipts_error?: number;
          receipts_ok?: number;
          rejected?: number;
          removed_tokens?: number;
          started_at?: string | null;
          status?: string;
          title?: string | null;
          total?: number;
        };
        Update: {
          accepted?: number;
          body?: string | null;
          created_at?: string;
          data?: NonNullable<Json>;
          errors?: NonNullable<Json>;
          failed?: number;
          finished_at?: string | null;
          id?: string;
          kind?: string;
          notification_id?: string | null;
          receipts_error?: number;
          receipts_ok?: number;
          rejected?: number;
          removed_tokens?: number;
          started_at?: string | null;
          status?: string;
          title?: string | null;
          total?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'push_jobs_notification_id_fkey';
            columns: ['notification_id'];
            isOneToOne: false;
            referencedRelation: 'notifications';
            referencedColumns: ['id'];
          },
        ];
      };
      push_messages: {
        Row: {
          attempts: number;
          body: string | null;
          created_at: string;
          data: Json | null;
          device_id: string | null;
          error: string | null;
          id: number;
          job_id: string;
          locked_until: string | null;
          next_attempt_at: string;
          push_token: string;
          receipt: string | null;
          receipt_checked_at: string | null;
          receipt_error: string | null;
          sent_at: string | null;
          status: string;
          ticket_id: string | null;
          title: string | null;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          body?: string | null;
          created_at?: string;
          data?: Json | null;
          device_id?: string | null;
          error?: string | null;
          id?: never;
          job_id: string;
          locked_until?: string | null;
          next_attempt_at?: string;
          push_token: string;
          receipt?: string | null;
          receipt_checked_at?: string | null;
          receipt_error?: string | null;
          sent_at?: string | null;
          status?: string;
          ticket_id?: string | null;
          title?: string | null;
        };
        Update: {
          attempts?: number;
          body?: string | null;
          created_at?: string;
          data?: Json | null;
          device_id?: string | null;
          error?: string | null;
          id?: never;
          job_id?: string;
          locked_until?: string | null;
          next_attempt_at?: string;
          push_token?: string;
          receipt?: string | null;
          receipt_checked_at?: string | null;
          receipt_error?: string | null;
          sent_at?: string | null;
          status?: string;
          ticket_id?: string | null;
          title?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'push_messages_job_id_fkey';
            columns: ['job_id'];
            isOneToOne: false;
            referencedRelation: 'push_jobs';
            referencedColumns: ['id'];
          },
        ];
      };
      user_devices: {
        Row: {
          created_at: string | null;
          device_id: string;
          last_seen_at: string | null;
          push_token: string | null;
          updated_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          device_id: string;
          last_seen_at?: string | null;
          push_token?: string | null;
          updated_at?: string | null;
        };
        Update: {
          created_at?: string | null;
          device_id?: string;
          last_seen_at?: string | null;
          push_token?: string | null;
          updated_at?: string | null;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      admin_dish_rename_candidates: {
        Args: Record<PropertyKey, never>;
        Returns: {
          dish_id: number;
          dish_name: string;
          first_served: string;
          halls: string[];
          liked: number;
          other_dish_id: number;
          other_halls: string[];
          other_last_served: string;
          other_name: string;
          recipe: string;
          total: number;
        }[];
      };
      admin_dish_scores: {
        Args: Record<PropertyKey, never>;
        Returns: {
          dish: string;
          left_out: number;
          liked: number;
          liked_last_day: number;
          location_id: string;
          location_name: string;
          total: number;
          total_last_day: number;
        }[];
      };
      admin_dismiss_dish_rename: {
        Args: { p_dish_id: number; p_other_dish_id: number };
        Returns: string;
      };
      admin_link_dish: { Args: { p_dish_id: number; p_to_dish_id: number }; Returns: string };
      admin_linked_dishes: {
        Args: Record<PropertyKey, never>;
        Returns: {
          dish_id: number;
          dish_name: string;
          linked_at: string;
          linked_by: string;
          linked_to: number;
          linked_to_name: string;
        }[];
      };
      admin_menu_freshness: {
        Args: Record<PropertyKey, never>;
        Returns: {
          last_menu_write: string;
          latest_menu_date: string;
          location_id: string;
          location_name: string;
        }[];
      };
      admin_unlink_dish: { Args: { p_dish_id: number }; Returns: string };
      claim_push_messages: {
        Args: { p_lease_seconds?: number; p_limit: number; p_max_attempts?: number };
        Returns: {
          attempts: number;
          body: string;
          data: Json;
          id: number;
          job_id: string;
          push_token: string;
          title: string;
        }[];
      };
      crowd_curve: {
        Args: { p_location_id: string };
        Returns: {
          sessions: number;
          slot: number;
          weekday: number;
        }[];
      };
      crowd_now: {
        Args: Record<PropertyKey, never>;
        Returns: {
          location_id: string;
          peak: number;
          recent: number;
          reports: Json;
          usual: number;
        }[];
      };
      crowd_settings: { Args: Record<PropertyKey, never>; Returns: Json };
      crowd_sync_since: { Args: Record<PropertyKey, never>; Returns: string };
      dashboard_status: { Args: Record<PropertyKey, never>; Returns: Json };
      dish_scores: {
        Args: Record<PropertyKey, never>;
        Returns: {
          dish: string;
          liked: number;
          location_id: string;
          total: number;
        }[];
      };
      enqueue_push_job: {
        Args: {
          p_body?: string;
          p_data?: Json;
          p_device_ids?: string[];
          p_kind: string;
          p_messages?: Json;
          p_notification_id?: string;
          p_title?: string;
        };
        Returns: Json;
      };
      favorite_alert_matches: {
        Args: { p_date: string };
        Returns: {
          device_id: string;
          matches: Json;
          push_token: string;
        }[];
      };
      favorite_alert_status: { Args: Record<PropertyKey, never>; Returns: Json };
      get_menu_calendar: { Args: Record<PropertyKey, never>; Returns: Json };
      get_menu_day: { Args: { arg_date: string }; Returns: Json };
      insert_location_and_menus: { Args: { arg_data: Json }; Returns: boolean };
      insert_multiple_locations_and_menus: { Args: { arg_data_array: Json[] }; Returns: boolean };
      is_dashboard_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      kick_push_worker: { Args: Record<PropertyKey, never>; Returns: number };
      normalize_dish_name: { Args: { p_name: string }; Returns: string };
      pending_push_receipts: {
        Args: { p_limit?: number; p_min_age_seconds?: number };
        Returns: {
          id: number;
          ticket_id: string;
        }[];
      };
      prune_location_day_menus: {
        Args: { arg_date: string; arg_location_name: string; arg_menu_names: string[] };
        Returns: number;
      };
      prune_old_menus: { Args: { arg_keep_days: number; arg_limit?: number }; Returns: number };
      public_status: { Args: Record<PropertyKey, never>; Returns: Json };
      push_job_summary: { Args: { p_job_id: string }; Returns: Json };
      rate_dish: {
        Args: { p_dish: string; p_location_id: string; p_value: number };
        Returns: string;
      };
      record_crowd_activity: { Args: { p_rows: Json }; Returns: number };
      record_push_receipts: { Args: { p_checked: number[]; p_receipts: Json }; Returns: undefined };
      record_push_results: {
        Args: { p_max_attempts?: number; p_results: Json };
        Returns: undefined;
      };
      report_crowd: {
        Args: { p_level: number; p_line_minutes?: number; p_location_id: string };
        Returns: string;
      };
      set_device_favorites: { Args: { p_device_id: string; p_favorites: Json }; Returns: number };
      submit_data_report: {
        Args: {
          p_app_version?: string;
          p_detail?: string;
          p_device_id: string;
          p_food_name?: string;
          p_kind: string;
          p_location_id: string;
          p_meal?: string;
          p_menu_date?: string;
          p_note?: string;
        };
        Returns: string;
      };
      sync_dishes: { Args: Record<PropertyKey, never>; Returns: number };
      sync_versions: { Args: Record<PropertyKey, never>; Returns: Json };
    };
    Enums: {
      payment_method: 'Bevo Pay' | 'Cash' | 'Credit/Debit' | 'Dine In Dollars';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema['Tables']
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema['Tables']
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema['Enums']
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema['CompositeTypes']
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      payment_method: ['Bevo Pay', 'Cash', 'Credit/Debit', 'Dine In Dollars'],
    },
  },
} as const;
