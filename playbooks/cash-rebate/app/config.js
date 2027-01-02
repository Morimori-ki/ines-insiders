// Ines' Supabase project. Both values are public by design (Supabase calls this the "publishable" key):
// they only identify the project. Data stays locked by Row Level Security (supabase/schema.sql).
// NEVER put the "secret" / service_role key here.
// Empty = the app saves on the device only.
window.CR_CONFIG = {
  supabaseUrl: "https://uhpsegdohqlmlrmuwnmg.supabase.co",
  supabaseKey: "sb_publishable_a6hYefVIFJnf98SY7sky4w_8gBxjqFL",
  privateData: true, // "Keep my data private" can be turned on. Not in the friends' app yet (app/friends/config.js).
};
