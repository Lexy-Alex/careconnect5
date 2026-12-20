// Parents awaiting approval + booking requests (admin only)

async function loadParents() {
    const { data, error } = await supabaseClient.from("profiles")
        .select("id, full_name, email, phone, parent_status")
        .eq("role", "Parent / Guardian").neq("parent_status", "approved").order("full_name");
    const table = document.getElementById("parentTable");
    if (error) { console.log(error); table.innerHTML = `<tr><td colspan="5">${esc(error.message)}</td></tr>`; return; }
    table.innerHTML = data.length ? data.map(p => `
        <tr>
            <td>${esc(p.full_name)}</td>
            <td><a href="${waLink(p.phone, "Hello " + (p.full_name || "") + ", this is CareConnect Professionals about your consultation.")}" target="_blank" rel="noopener">+${esc(p.phone)}</a></td>
            <td>${esc(p.email)}</td>
            <td>${esc(p.parent_status === "approved" ? "Approved" : "Not yet paid")}</td>
            <td><button class="btn-gold" data-parent="${esc(p.id)}">Approve parent</button></td>
        </tr>`).join("") : '<tr><td colspan="5">No parents waiting.</td></tr>';
}

function actionsFor(b) {
    const btn = (a, label, cls) => `<button class="${cls || "btn-outline"}" data-act="${a}" data-id="${esc(b.id)}">${label}</button>`;
    let h = "";
    if (b.status === "pending") h += btn("in_discussion", "In discussion", "btn-gold") + btn("rejected", "Reject");
    else if (b.status === "in_discussion") h += btn("admin_approved", "Approve &amp; send to caregiver", "btn-gold") + btn("rejected", "Reject");
    if (["admin_approved", "accepted"].includes(b.status)) {
        if (!b.payment_received_at) h += btn("payment_received", "Payment received", "btn-gold");
        else if (!b.caregiver_paid_at) {
            const due = new Date(new Date(b.payment_received_at).getTime() + 24 * 3600 * 1000);
            h += `<small>Caregiver due by ${esc(due.toLocaleString())}</small>` + btn("caregiver_paid", "Caregiver paid", "btn-gold");
        } else h += "<small>Paid out ✓</small>";
    }
    return h || "—";
}

async function loadBookings() {
    const { data, error } = await supabaseClient.from("bookings")
        .select("*, caregivers(full_name), profiles!bookings_parent_id_fkey(full_name, phone)")
        .order("created_at", { ascending: false });
    const table = document.getElementById("bookingTable");
    if (error) { console.log(error); table.innerHTML = `<tr><td colspan="5">${esc(error.message)}</td></tr>`; return; }
    table.innerHTML = data.length ? data.map(b => {
        const p = b.profiles || {};
        const cg = b.caregivers ? b.caregivers.full_name : "Caregiver";
        const msg = `Hello ${p.full_name || ""}, this is CareConnect Professionals about your request for ${cg}. When is a good time to discuss the terms?`;
        return `<tr>
            <td>${esc(p.full_name || "Parent")}</td>
            <td>${p.phone ? `<a href="${waLink(p.phone, msg)}" target="_blank" rel="noopener">+${esc(p.phone)}</a>` : "—"}</td>
            <td>${esc(cg)}</td>
            <td>${esc(statusLabel(b.status))}</td>
            <td>${actionsFor(b)}</td></tr>`;
    }).join("") : '<tr><td colspan="5">No booking requests yet.</td></tr>';
}

document.addEventListener("click", async (e) => {
    const parentBtn = e.target.closest("[data-parent]");
    const actBtn = e.target.closest("[data-act]");
    if (parentBtn) {
        const { error } = await supabaseClient.from("profiles").update({ parent_status: "approved" }).eq("id", parentBtn.dataset.parent);
        if (error) return alert(error.message);
        loadParents();
    } else if (actBtn) {
        const act = actBtn.dataset.act;
        const patch = act === "payment_received" ? { payment_received_at: new Date().toISOString() }
                    : act === "caregiver_paid" ? { caregiver_paid_at: new Date().toISOString() }
                    : { status: act };
        const { error } = await supabaseClient.from("bookings").update(patch).eq("id", actBtn.dataset.id);
        if (error) return alert(error.message);
        loadBookings();
    }
});

loadParents();
loadBookings();
