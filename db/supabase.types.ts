// Schema-compatible baseline; `npm run db:types` replaces this with actual project-generated types.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];
type SurveyRow = {
  chain_id: number;
  factory_address: string;
  address: string;
  creation_tx_hash: string;
  creator_address: string;
  title: string;
  description: string;
  target_number: number;
  questions: Json;
  cover_path: string | null;
  created_at: string;
};
type SurveyInsert = Omit<SurveyRow, 'target_number' | 'cover_path' | 'created_at'> & { target_number: number; cover_path?: string | null; created_at?: string };
export type Database = {
  public: {
    Tables: { surveys: { Row: SurveyRow; Insert: SurveyInsert; Update: Partial<SurveyInsert>; Relationships: [] } };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
