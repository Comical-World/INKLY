import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://bpxkznaftabteabrqsim.supabase.co';
const supabaseAnonKey = 'sb_publishable_tIn2SrKBFk7bzSwmsgDyHw_qwKZqR3Y';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function check() {
  console.log("Checking columns...");
  const { data, error } = await supabase.from('profiles').select('id, full_name, username, email').limit(1);
  console.log("Select profiles columns result:", { data, error });
}

check();
