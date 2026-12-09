// Ines' Supabase project. Both values are public by design (Supabase calls this the "publishable" key):
// they only identify the project. Data stays locked by Row Level Security (supabase/schema.sql).
// NEVER put the "secret" / service_role key here.
// Empty = the app saves on the device only.
window.CR_CONFIG = {
  supabaseUrl: "",
  supabaseKey: "",
};
