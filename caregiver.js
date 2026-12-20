// ======================
// CAREGIVER DASHBOARD
// ======================

async function loadDashboard() {

    // Get logged-in user
    const {
        data: { user },
        error: userError
    } = await supabaseClient.auth.getUser();

    if (userError || !user) {

        window.location.href = "login.html";
        return;

    }


    // ======================
    // LOAD CAREGIVER PROFILE
    // ======================

    const { data: profile, error: profileError } =
        await supabaseClient
            .from("profiles")
            .select("full_name")
            .eq("id", user.id)
            .single();

    if (profileError) {

        console.log(profileError);
        return;

    }

    document.getElementById("caregiverName").textContent =
        profile.full_name;


    // ======================
    // FIND CAREGIVER RECORD
    // ======================

    const { data: caregiver, error: caregiverError } =
        await supabaseClient
            .from("caregivers")
            .select("id")
            .eq("profile_id", user.id)
            .maybeSingle();

    if (caregiverError || !caregiver) {
    alert("Please submit your caregiver application first.");
    window.location.href = "apply.html";
    return;
}

    // ======================
    // LOAD BOOKINGS
    // ======================

    const { data: bookings, error } =
        await supabaseClient
            .from("bookings")
            .select("*")
            .eq("caregiver_id", caregiver.id)
            .in("status", ["admin_approved", "accepted", "declined"])
            .order("created_at", { ascending: false });


    if (error) {

        console.log(error);
        return;

    }


    // ======================
    // DISPLAY BOOKINGS
    // ======================

    const table =
        document.getElementById("bookingTable");

    table.innerHTML = "";

    let pending = 0;
    let accepted = 0;


    if (!bookings || bookings.length === 0) {

        table.innerHTML = `
            <tr>
                <td colspan="3">
                    No booking requests yet.
                </td>
            </tr>
        `;

    } else {

        bookings.forEach(booking => {

            if (booking.status === "admin_approved") {
                pending++;
            }

            if (booking.status === "accepted") {
                accepted++;
            }


            const parentName =
                booking.parent_name || "Family";


            table.innerHTML += `

                <tr>

                    <td>
                        ${esc(parentName)}
                    </td>

                    <td>
                        ${esc(statusLabel(booking.status))}
                    </td>

                    <td>

                        ${
                            booking.status === "admin_approved"
                            ? `
                                <button
                                    class="btn-gold"
                                    onclick="acceptBooking('${booking.id}')">

                                    Accept

                                </button>

                                <button
                                    class="btn-outline"
                                    onclick="rejectBooking('${booking.id}')">

                                    Reject

                                </button>
                            `
                            : `
                                ${esc(statusLabel(booking.status))}
                            `
                        }

                    </td>

                </tr>

            `;

        });

    }


    // ======================
    // UPDATE DASHBOARD STATS
    // ======================

    document.getElementById("totalRequests").textContent =
        bookings.length;

    document.getElementById("pendingRequests").textContent =
        pending;

    document.getElementById("acceptedRequests").textContent =
        accepted;

}


// ======================
// ACCEPT BOOKING
// ======================

async function acceptBooking(id) {

    const { error } = await supabaseClient
        .from("bookings")
        .update({
            status: "accepted"
        })
        .eq("id", id);

    if (error) {

        alert(error.message);
        console.log(error);

        return;

    }

    alert("Booking accepted!");

    loadDashboard();

}


// ======================
// REJECT BOOKING
// ======================

async function rejectBooking(id) {

    const { error } = await supabaseClient
        .from("bookings")
        .update({
            status: "declined"
        })
        .eq("id", id);

    if (error) {

        alert(error.message);
        console.log(error);

        return;

    }

    alert("Booking rejected.");

    loadDashboard();

}


// ======================
// LOGOUT
// ======================

const logoutBtn =
    document.getElementById("logoutBtn");

if (logoutBtn) {

    logoutBtn.addEventListener("click", async (e) => {

        e.preventDefault();

        await supabaseClient.auth.signOut();

        window.location.href = "login.html";

    });

}


// ======================
// LOAD DASHBOARD
// ======================

loadDashboard();