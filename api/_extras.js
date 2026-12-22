/* Changes part of someone's small settings (user_settings.extras) without undoing what their phone
   saved at the same moment: it writes only if nothing changed since it read, else it reads again.
   change(extras) gives the part that's new, or null when there's nothing to change. */
export async function changeExtras(supabase, userId, change) {
  for (let i = 0; i < 5; i++) {
    const now = await supabase.from("user_settings").select("extras, updated_at").eq("user_id", userId).single();
    if (now.error) throw new Error(now.error.message);
    const extras = now.data.extras || {}, patch = change(extras);
    if (!patch) return extras;
    const next = { ...extras, ...patch };
    const saved = await supabase.from("user_settings").update({ extras: next, updated_at: new Date().toISOString() }).eq("user_id", userId).eq("updated_at", now.data.updated_at).select("user_id");
    if (saved.error) throw new Error(saved.error.message);
    if (saved.data.length) return next;
  }
  throw new Error("The settings were busy");
}
