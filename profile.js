// ============================
// CAREGIVER PROFILE
// ============================

// Get caregiver ID from URL
const params = new URLSearchParams(window.location.search);

const caregiverId = params.get("id");

// Load caregiver profile
async function loadProfile() {

    const access = await getAccess();
    if (!access.user) {
        rememberReturn(location.pathname.split("/").pop() + location.search);
        window.location.href = "register.html?role=parent";
        return;
    }
    if (!access.unlocked) {
        const parent = access.role === "Parent / Guardian";
        alert(parent ? "Complete your consultation to unlock caregiver profiles."
                     : "Caregiver profiles are only available to approved families.");
        window.location.href = parent ? "family-dashboard.html" : "caregivers.html";
        return;
    }


    if (!caregiverId) {

        alert("Invalid caregiver.");

        window.location.href = "caregivers.html";

        return;

    }

    const { data, error } = await supabaseClient
        .from("caregiver_public")
        .select("*")
        .eq("id", caregiverId)
        .single();

    if (error) {

        console.error(error);

        alert("Unable to load caregiver profile.");

        return;

    }

    // ======================
    // Profile Information
    // ======================

    document.getElementById("profileName").textContent =
        data.full_name;

    document.getElementById("profileLocation").textContent =
        data.location || "Not specified";

    document.getElementById("profileExperience").textContent =
        `${data.experience} Years`;

    document.getElementById("profileBio").textContent =
        data.bio || "No biography available.";

    document.getElementById("profileStatus").textContent =
        data.status;

    // Rating
    document.getElementById("profileRating").textContent =
        data.rating ? `${data.rating}/5 ⭐` : "New Caregiver";

    // Profile Image
    if (data.photo_url) {

        document.getElementById("profileImage").src =
            data.photo_url;

    }

    // ======================
    // Qualifications
    // ======================

    const qualificationList =
        document.getElementById("qualificationList");

    qualificationList.innerHTML = "";

    if (data.qualifications) {

        const qualifications =
            data.qualifications.split(",");

        qualifications.forEach(item => {

            qualificationList.innerHTML +=
                `<li>${esc(item.trim())}</li>`;

        });

    } else {

        qualificationList.innerHTML =
            "<li>No qualifications added.</li>";

    }

    // ======================
    // Availability
    // ======================

    const availabilityGrid =
        document.getElementById("availabilityGrid");

    availabilityGrid.innerHTML = "";

    if (data.availability) {

        const availability =
            data.availability.split(",");

        availability.forEach(item => {

            availabilityGrid.innerHTML += `

                <div class="availability-card">

                    ${esc(item.trim())}

                </div>

            `;

        });

    } else {

        availabilityGrid.innerHTML = `

            <div class="availability-card">

                Not Specified

            </div>

        `;

    }

}

// ============================
// REQUEST CAREGIVER
// ============================

function requestCaregiver() {
    return sendBookingRequest(caregiverId);
}
// ============================
// BUTTON EVENTS
// ============================

document
.getElementById("requestBtn")
.addEventListener("click", requestCaregiver);

document
.getElementById("bottomRequestBtn")
.addEventListener("click", requestCaregiver);

// ============================

loadProfile();