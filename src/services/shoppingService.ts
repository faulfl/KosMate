import { supabase } from "../../lib/supabase";

export type ShoppingPlace = {
  id: number;
  name: string;
  category: string;
  description: string | null;
  opening_hours: string | null;
  price_range: string | null;
  address: string;
  image_url: string | null;
  created_at: string;
};

export const getShoppingPlaces = async (): Promise<ShoppingPlace[]> => {
  const { data, error } = await supabase
    .from("shopping_places")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
};
