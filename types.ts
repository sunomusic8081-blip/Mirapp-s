export type User = { id: string; username: string; nickname: string; role: string; created_at?: string };
export type Company = {
  id: string; name: string; slug: string; description: string; category: string;
  logo_url?: string | null; banner_url?: string | null; member_count?: number; product_count?: number;
  founder_username?: string; founder_nickname?: string; member_role?: string;
};
export type Product = {
  id: string; name: string; summary: string; description?: string; category: string;
  product_type: 'website' | 'app' | 'both'; website_url?: string | null; download_url?: string | null;
  icon_url?: string | null; screenshots?: string[]; version?: string; age_rating?: string;
  average_rating?: number | null; rating_count?: number; favorite_count?: number;
  company_name?: string; company_slug?: string; created_at?: string;
};
export type TeamInvitation = {
  id: string; company_id: string; company_name: string; company_slug: string; invited_by_username: string;
};
export type CollabInvitation = {
  invitation_id: string; invitation_status: string; collaboration_id: string; collaboration_name: string;
  description: string; main_company_name: string; main_company_slug: string; invite_type: string;
};
export type Comment = { id: string; body: string; created_at: string; username: string; nickname: string };
