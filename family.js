// =============================
// FAMILY DASHBOARD
// =============================

async function loadDashboard() {

    // =============================
    // GET LOGGED-IN USER
    // =============================

    const {
        data: { user },
        error: userError
    } = await supabaseClient.auth.getUser();

    if (userError || !user) {

        window.location.href = "login.html";

        return;
    }


    // =============================
    // LOAD PARENT PROFILE
    // =============================

    const { data: profile, error: profileError } =
        await supabaseClient
            .from("profiles")
            .select("full_name, parent_status")
            .eq("id", user.id)
            .single();

    if (profileError) {

        console.log(profileError);

        return;
    }

    const parentName =
        document.getElementById("parentName");

    if (parentName) {

        parentName.textContent =
            profile.full_name || "Parent";
    }


    renderConsultCard(profile.parent_status);

    // =============================
    // LOAD BOOKINGS
    // =============================

    const { data: bookings, error: bookingError } =
        await supabaseClient
            .from("bookings")
            .select("*")
            .eq("parent_id", user.id)
            .order("created_at", { ascending: false });


    if (bookingError) {

        console.log(bookingError);

        return;
    }


    // =============================
    // BOOKING COUNTERS
    // =============================

    let pending = 0;

    let accepted = 0;


    bookings.forEach(booking => {

        if (["pending", "in_discussion", "admin_approved"].includes(booking.status)) {

            pending++;
        }

        if (booking.status === "accepted") {

            accepted++;
        }

    });


    // =============================
    // UPDATE DASHBOARD NUMBERS
    // =============================

    const totalBookings =
        document.getElementById("totalBookings");

    const pendingBookings =
        document.getElementById("pendingBookings");

    const acceptedBookings =
        document.getElementById("acceptedBookings");


    if (totalBookings) {

        totalBookings.textContent =
            bookings.length;
    }

    if (pendingBookings) {

        pendingBookings.textContent =
            pending;
    }

    if (acceptedBookings) {

        acceptedBookings.textContent =
            accepted;
    }


    // =============================
    // DISPLAY BOOKINGS
    // =============================

    const table =
        document.getElementById("bookingTable");

    if (!table) return;

    table.innerHTML = "";


    if (bookings.length === 0) {

        table.innerHTML = `
            <tr>
                <td colspan="3">
                    You have no booking requests yet.
                </td>
            </tr>
        `;

        return;
    }


    bookings.forEach(booking => {

        const caregiverName =
            booking.caregiver_name ||
            "Caregiver";


        table.innerHTML += `

            <tr>

                <td>
                    ${esc(caregiverName)}
                </td>

                <td>
                    ${esc(statusLabel(booking.status))}
                </td>

                <td>
                    ${new Date(
                        booking.created_at
                    ).toLocaleDateString()}
                </td>

            </tr>

        `;

    });

}


// =============================
// LOGOUT
// =============================

const logoutBtn =
    document.getElementById("logoutBtn");

if (logoutBtn) {

    logoutBtn.addEventListener(
        "click",
        async (e) => {

            e.preventDefault();

            await supabaseClient.auth.signOut();

            window.location.href =
                "login.html";

        }
    );

}


// =============================
// START DASHBOARD
// =============================

loadDashboard();

// =============================
// CONSULTATION CARD + PAYMENT
// =============================

function renderConsultCard(status) {
    const el = document.getElementById("consultCard");
    if (!el) return;
    if (status === "approved") {
        el.innerHTML = `<h2>You're an approved parent ✓</h2>
            <p>You can now view full caregiver profiles and send requests.</p>
            <a href="caregivers.html" class="btn-gold">Browse Caregivers</a>`;
        return;
    }
    const chat = waLink(CC.agencyWhatsApp, "Hello CareConnect, I'd like to discuss a consultation for childcare.");
    el.innerHTML = `<h2>Unlock caregiver profiles</h2>
        <p>A one-time consultation fee of <strong>${esc(CC.consultationFee)}</strong> is paid before any caregiver
        is assigned. Once it's confirmed, you can see our approved caregivers.</p>
        <div class="consult-actions">
            <button class="btn-gold" id="payBtn">Pay ${esc(CC.consultationFee)} consultation fee</button>
            <a class="btn-outline" target="_blank" rel="noopener" href="${chat}">Chat with the agency</a>
        </div>`;
    document.getElementById("payBtn").addEventListener("click", showPayModal);
}

// For now: bank transfer + receipt on WhatsApp. Replace with the payment gateway later.
function showPayModal() {
    const o = document.createElement("div");
    o.className = "modal-overlay";
    o.innerHTML = `<div class="modal">
        <h2>Pay ${esc(CC.consultationFee)}</h2>
        <p>Transfer the consultation fee to:</p>
        <p><strong>${esc(CC.bank.name)}</strong><br>${esc(CC.bank.accountName)}<br><strong>${esc(CC.bank.accountNumber)}</strong></p>
        <p>Then send your receipt on WhatsApp. We'll approve your account as soon as it's confirmed.</p>
        <div class="consult-actions">
            <a class="btn-gold" target="_blank" rel="noopener"
               href="${waLink(CC.agencyWhatsApp, "Hello CareConnect, I have paid the consultation fee. Here is my receipt.")}">Send receipt on WhatsApp</a>
            <button class="btn-outline" id="closeModal">Close</button>
        </div></div>`;
    o.addEventListener("click", e => { if (e.target === o || e.target.id === "closeModal") o.remove(); });
    document.body.appendChild(o);
}
