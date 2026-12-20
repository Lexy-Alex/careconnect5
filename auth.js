console.log("Auth.js loaded");

const registerForm = document.getElementById("registerForm");

if (registerForm) {

  registerForm.addEventListener("submit", async (e) => {

    e.preventDefault();

    const fullName = document.getElementById("fullName").value;
    const email = document.getElementById("email").value;
    const phone = document.getElementById("phone").value;
    const role = document.getElementById("role").value;
    const password = document.getElementById("password").value;
    const confirmPassword = document.getElementById("confirmPassword").value;

    const phoneIntl = toIntlPhone(phone);
    if (!phoneIntl) {
      alert("Please enter a valid phone number, e.g. 0803 123 4567 or +234 803 123 4567.");
      return;
    }

    if (password !== confirmPassword) {
      alert("Passwords do not match");
      return;
    }

    try {

      console.log("Creating account...");

      const { data, error } = await supabaseClient.auth.signUp({
        email: email,
        password: password,
        options: {
          data: {
            full_name: fullName,
            phone: phoneIntl,
            role: role
          }
        }
      });

      console.log("Signup result:", data);

      if (error) throw error;

      if (!data.user) {
        throw new Error("User was not created");
      }

      // the profile row is created by the database (see supabase-rls.sql)

      alert("Registration successful! Check your email.");

      registerForm.reset();
      window.location.href = "login.html";

    } catch (err) {

      console.error("Registration Error:", err);

      alert(err.message);

    }

  });

}
if (registerForm && new URLSearchParams(location.search).get("role") === "parent") {
  const sel = document.getElementById("role");
  [...sel.options].forEach(o => { if (o.value.trim() === "Parent / Guardian") sel.value = o.value; });
}
