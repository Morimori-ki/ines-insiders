// The friends' Supabase project: separate from Ines' own. Both values are public by design; data stays locked by
// Row Level Security (supabase/friends.sql). NEVER put the "secret" / service_role key here.
// Leave both empty and the app says it isn't open yet.
window.CR_CONFIG = {
  edition: "friends",
  supabaseUrl: "https://kxlxjppmmmjtwhttshdj.supabase.co",
  supabaseKey: "sb_publishable_QfQNrY1YQgtYrPqEdkIuxA_C01Dqhl6",
  privateData: true, // "Keep my data private" can be turned on
};
