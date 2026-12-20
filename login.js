const loginForm = document.getElementById("loginForm");

if (loginForm) {

    loginForm.addEventListener("submit", async (e) => {

        e.preventDefault();

        const email = document.getElementById("email").value;
        const password = document.getElementById("password").value;

        // Login user
        const { data, error } = await supabaseClient.auth.signInWithPassword({
            email,
            password
        });

        if (error) {
            alert(error.message);
            return;
        }

        // Get logged-in user ID
        const user = data.user;

        // Read profile
        const { data: profile, error: profileError } = await supabaseClient
            .from("profiles")
            .select("*")
            .eq("id", user.id)
            .single();

        if (profileError) {
            alert("Could not load user profile.");
            console.log(profileError);
            return;
        }

        alert("Login successful!");

        // Redirect based on role
        if (profile.role === "admin") {

            window.location.href = "admin.html";

        } else if (profile.role === "Caregiver") {

            window.location.href = "caregiver-dashboard.html";

        } else {

            const back = localStorage.getItem("cc_return");
            localStorage.removeItem("cc_return");
            window.location.href = back || "family-dashboard.html";

        }

    });

}