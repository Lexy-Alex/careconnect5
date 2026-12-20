// ===== SETTINGS (edit these) =====
const CC = {
  agencyWhatsApp: "234XXXXXXXXXX",   // agency WhatsApp: country code + number, digits only
  countryCode: "234",                 // used when a number is typed with a leading 0
  consultationFee: "₦75,000",
  bank: { name: "YOUR BANK", accountName: "YOUR ACCOUNT NAME", accountNumber: "0000000000" }
};

const supabaseUrl = "https://gpzvnblibnuybiwavoyl.supabase.co";
const supabaseKey = "sb_publishable_XBTuDqp5LuALDKBdsRz3Kw_XLAtmNYO";

const supabaseClient = window.supabase.createClient(
  supabaseUrl,
  supabaseKey
);


function esc(v){
  return String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}

function toIntlPhone(raw) {
  let d = String(raw || "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  else if (d.startsWith("0")) d = CC.countryCode + d.slice(1);
  return d.length >= 11 && d.length <= 15 ? d : null;
}

function waLink(phone, text) {
  const d = String(phone || "").replace(/\D/g, "");
  return "https://wa.me/" + d + (text ? "?text=" + encodeURIComponent(text) : "");
}

function rememberReturn(url) {
  try { localStorage.setItem("cc_return", url); } catch (e) {}
}

const STATUS_LABELS = {
  pending: "Request received",
  in_discussion: "Being discussed with agency",
  admin_approved: "Awaiting caregiver",
  accepted: "Accepted",
  declined: "Declined by caregiver",
  rejected: "Not approved"
};
function statusLabel(s) { return STATUS_LABELS[s] || s; }

let _access = null;
async function getAccess() {
  if (_access) return _access;
  const { data: { user } } = await supabaseClient.auth.getUser();
  if (!user) return (_access = { user: null, role: null, unlocked: false });
  const { data: p } = await supabaseClient.from("profiles").select("role, parent_status").eq("id", user.id).maybeSingle();
  const role = p ? p.role : null;
  const unlocked = role === "admin" || (role === "Parent / Guardian" && p.parent_status === "approved");
  return (_access = { user, role, unlocked });
}
