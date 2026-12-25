// The friends' Supabase project: separate from Ines' own. Both values are public by design; data stays locked by
// Row Level Security (supabase/friends.sql). NEVER put the "secret" / service_role key here.
// Empty = the app says it isn't open yet.
window.CR_CONFIG = {
  edition: "friends",
  supabaseUrl: "",
  supabaseKey: "",
};
