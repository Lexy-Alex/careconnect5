async function protectAdminPage() {

    // Check if a user is logged in
    const { data: { user } } = await supabaseClient.auth.getUser();

    if (!user) {

        alert("Please login first.");

        window.location.href = "login.html";

        return;
    }

    // Get the user's profile
    const { data: profile, error } = await supabaseClient
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

    if (error || !profile) {

        alert("Unable to verify your account.");

        window.location.href = "login.html";

        return;
    }

    // Only admins can continue
    if (profile.role !== "admin") {

        alert("Access Denied!");

        if (profile.role === "Caregiver") {

            window.location.href = "caregiver-dashboard.html";

        } else {

            window.location.href = "family-dashboard.html";

        }

        return;
    }

    console.log("Admin verified.");

}

protectAdminPage();