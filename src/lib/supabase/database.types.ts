/**
 * Hand-written database type stubs.
 *
 * Replace with the output of:
 *   npx supabase gen types typescript --project-id <your-project-id>
 * once the schema (supabase/schema.sql) has been applied to your project.
 *
 * The Relationships arrays are required by @supabase/supabase-js for its
 * internal type inference — even an empty array is enough for the client
 * to correctly type query results.
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          display_name: string;
          is_admin: boolean;
          avatar_url: string | null;
          created_at: string;
        };
        Insert: {
          id: string;
          display_name?: string;
          is_admin?: boolean;
          avatar_url?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          display_name?: string;
          is_admin?: boolean;
          avatar_url?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      whitelisted_emails: {
        Row: {
          id: string;
          email: string;
          added_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          email: string;
          added_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          added_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      race_weekends: {
        Row: {
          id: string;
          season: number;
          round: number;
          race_name: string;
          qualifying_deadline: string;
          race_start: string | null;
          p_what_position: number;
          results_synced: boolean;
          created_at: string;
          is_sprint_weekend: boolean;
          fp1_start: string | null;
          fp2_start: string | null;
          fp3_start: string | null;
          sprint_qualifying_start: string | null;
          sprint_race_start: string | null;
        };
        Insert: {
          id?: string;
          season: number;
          round: number;
          race_name: string;
          qualifying_deadline: string;
          race_start?: string | null;
          p_what_position: number;
          results_synced?: boolean;
          created_at?: string;
          is_sprint_weekend?: boolean;
          fp1_start?: string | null;
          fp2_start?: string | null;
          fp3_start?: string | null;
          sprint_qualifying_start?: string | null;
          sprint_race_start?: string | null;
        };
        Update: {
          id?: string;
          season?: number;
          round?: number;
          race_name?: string;
          qualifying_deadline?: string;
          race_start?: string | null;
          p_what_position?: number;
          results_synced?: boolean;
          created_at?: string;
          is_sprint_weekend?: boolean;
          fp1_start?: string | null;
          fp2_start?: string | null;
          fp3_start?: string | null;
          sprint_qualifying_start?: string | null;
          sprint_race_start?: string | null;
        };
        Relationships: [];
      };
      predictions: {
        Row: {
          id: string;
          user_id: string;
          race_weekend_id: string;
          pole_position: string;
          top3_p1: string;
          top3_p2: string;
          top3_p3: string;
          biggest_surprise: string;
          biggest_flop: string;
          crazy_prediction: string;
          p_what_driver: string;
          sprint_pole: string | null;
          sprint_winner: string | null;
          submitted_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          race_weekend_id: string;
          pole_position: string;
          top3_p1: string;
          top3_p2: string;
          top3_p3: string;
          biggest_surprise: string;
          biggest_flop: string;
          crazy_prediction: string;
          p_what_driver: string;
          sprint_pole?: string | null;
          sprint_winner?: string | null;
          submitted_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          race_weekend_id?: string;
          pole_position?: string;
          top3_p1?: string;
          top3_p2?: string;
          top3_p3?: string;
          biggest_surprise?: string;
          biggest_flop?: string;
          crazy_prediction?: string;
          p_what_driver?: string;
          sprint_pole?: string | null;
          sprint_winner?: string | null;
          submitted_at?: string;
        };
        Relationships: [];
      };
      race_reveals: {
        Row: {
          user_id: string;
          race_weekend_id: string;
          revealed_at: string;
        };
        Insert: {
          user_id: string;
          race_weekend_id: string;
          revealed_at?: string;
        };
        Update: {
          user_id?: string;
          race_weekend_id?: string;
          revealed_at?: string;
        };
        Relationships: [];
      };
      race_results: {
        Row: {
          id: string;
          race_weekend_id: string;
          qualifying: Json | null;
          race: Json | null;
          sprint_qualifying: Json | null;
          sprint_race: Json | null;
          last_synced_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          race_weekend_id: string;
          qualifying?: Json | null;
          race?: Json | null;
          sprint_qualifying?: Json | null;
          sprint_race?: Json | null;
          last_synced_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          race_weekend_id?: string;
          qualifying?: Json | null;
          race?: Json | null;
          sprint_qualifying?: Json | null;
          sprint_race?: Json | null;
          last_synced_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      teams: {
        Row: {
          id: string;
          key: string;
          name: string;
          logo_path: string;
          colour: string;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          key: string;
          name: string;
          logo_path?: string;
          colour?: string;
          sort_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          key?: string;
          name?: string;
          logo_path?: string;
          colour?: string;
          sort_order?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      drivers: {
        Row: {
          id: string;
          code: string;
          name: string;
          nationality: string;
          number: number | null;
          photo_path: string;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          code: string;
          name: string;
          nationality?: string;
          number?: number | null;
          photo_path?: string;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          code?: string;
          name?: string;
          nationality?: string;
          number?: number | null;
          photo_path?: string;
          is_active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      season_seats: {
        Row: {
          id: string;
          season: number;
          team_id: string;
          seat_no: number;
          driver_id: string | null;
          updated_at: string;
        };
        Insert: {
          id?: string;
          season: number;
          team_id: string;
          seat_no: number;
          driver_id?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: string;
          season?: number;
          team_id?: string;
          seat_no?: number;
          driver_id?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      race_weekend_drivers: {
        Row: {
          id: string;
          race_weekend_id: string;
          team_id: string;
          seat_no: number;
          driver_id: string | null;
        };
        Insert: {
          id?: string;
          race_weekend_id: string;
          team_id: string;
          seat_no: number;
          driver_id?: string | null;
        };
        Update: {
          id?: string;
          race_weekend_id?: string;
          team_id?: string;
          seat_no?: number;
          driver_id?: string | null;
        };
        Relationships: [];
      };
      scores: {
        Row: {
          id: string;
          user_id: string;
          race_weekend_id: string;
          pole_correct: boolean;
          top3_p1_correct: boolean;
          top3_p2_correct: boolean;
          top3_p3_correct: boolean;
          surprise_correct: boolean | null;
          flop_correct: boolean | null;
          crazy_correct: boolean | null;
          p_what_correct: boolean;
          sprint_pole_correct: boolean | null;
          sprint_winner_correct: boolean | null;
          total_points: number;
        };
        Insert: {
          id?: string;
          user_id: string;
          race_weekend_id: string;
          pole_correct?: boolean;
          top3_p1_correct?: boolean;
          top3_p2_correct?: boolean;
          top3_p3_correct?: boolean;
          surprise_correct?: boolean | null;
          flop_correct?: boolean | null;
          crazy_correct?: boolean | null;
          p_what_correct?: boolean;
          sprint_pole_correct?: boolean | null;
          sprint_winner_correct?: boolean | null;
          total_points?: number;
        };
        Update: {
          id?: string;
          user_id?: string;
          race_weekend_id?: string;
          pole_correct?: boolean;
          top3_p1_correct?: boolean;
          top3_p2_correct?: boolean;
          top3_p3_correct?: boolean;
          surprise_correct?: boolean | null;
          flop_correct?: boolean | null;
          crazy_correct?: boolean | null;
          p_what_correct?: boolean;
          sprint_pole_correct?: boolean | null;
          sprint_winner_correct?: boolean | null;
          total_points?: number;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}
