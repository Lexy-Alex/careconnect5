// ======================
// CARECONNECT JS
// ======================

// Footer Year
const footerText = document.querySelector("footer p");

if (footerText) {
    footerText.innerHTML =
        `© ${new Date().getFullYear()} CareConnect Professionals. All Rights Reserved.`;
}

// ======================
// Navbar Scroll Effect
// ======================


// ======================
// Scroll Reveal
// ======================

const observer = new IntersectionObserver(

(entries) => {

    entries.forEach(entry => {

        if (entry.isIntersecting) {
            entry.target.classList.add("show");
        }

    });

},
{
    threshold: 0.2
}

);

document
.querySelectorAll(".step,.card,.reason,.testimonial")
.forEach(el => {

    el.classList.add("hidden");

    observer.observe(el);

});

console.log("CareConnect Professionals Loaded Successfully");

// ======================
// Button Ripple Effect
// ======================

const buttons = document.querySelectorAll(
".btn-gold, .btn-outline, .btn-outline-light"
);

buttons.forEach(button => {

    button.addEventListener("click", function(e){

        const circle = document.createElement("span");

        const diameter = Math.max(
            this.clientWidth,
            this.clientHeight
        );

        const radius = diameter / 2;

        circle.style.width =
        circle.style.height =
        `${diameter}px`;

        circle.style.left =
        `${e.clientX - this.offsetLeft - radius}px`;

        circle.style.top =
        `${e.clientY - this.offsetTop - radius}px`;

        circle.classList.add("ripple");

        const ripple = this.getElementsByClassName("ripple")[0];

        if(ripple){
            ripple.remove();
        }

        this.appendChild(circle);

    });

});

// ======================
// Contact Form
// ======================

const contactForm = document.querySelector(".contact-form");

if(contactForm){

    contactForm.addEventListener("submit", function(e){

        e.preventDefault();

        alert(
            "Thank you for contacting CareConnect Professionals. We'll get back to you soon."
        );

        contactForm.reset();

    });

}


// ======================
// Caregiver Application
// ======================

const applyForm = document.getElementById("applyForm");

if (applyForm) {

    applyForm.addEventListener("submit", async function (e) {

        e.preventDefault();

        // Get logged-in user
        const {
            data: { user },
            error: userError
        } = await supabaseClient.auth.getUser();

        if (userError || !user) {

            alert("Please login first.");

            window.location.href = "login.html";

            return;

        }

        const full_name =
            applyForm.querySelector("input[placeholder='Full Name']").value.trim();

        const email =
            applyForm.querySelector("input[placeholder='Email Address']").value.trim();

        const phone =
            applyForm.querySelector("input[placeholder='Phone Number']").value.trim();

        const location =
            applyForm.querySelector("input[placeholder='Location']").value.trim();

        const experience =
            applyForm.querySelector("input[type='number']").value;

        const bio =
            applyForm.querySelector("textarea").value.trim();

        // Check if caregiver already applied

        const { data: existing, error: checkError } = await supabaseClient
            .from("caregivers")
            .select("id")
            .eq("profile_id", user.id)
            .maybeSingle();

        if (checkError) {

            console.log(checkError);

            alert("Unable to verify previous application.");

            return;

        }

        if (existing) {

            alert("You have already submitted a caregiver application.");

            return;

        }

        // 18+ only
        const dob = document.getElementById("dateOfBirth").value;
        if (!dob || (Date.now() - new Date(dob)) / 31557600000 < 18) {
            alert("Caregivers must be at least 18 years old.");
            return;
        }

        // Upload documents to the private bucket
        let paths;
        try {
            paths = {
                cv_path: await uploadDoc(user.id, document.getElementById("cvFile").files[0], "cv"),
                id_path: await uploadDoc(user.id, document.getElementById("idFile").files[0], "id"),
                certificates_path: await uploadDoc(user.id, document.getElementById("certFile").files[0], "certificates"),
                birth_certificate_path: await uploadDoc(user.id, document.getElementById("birthCertificate").files[0], "birth-certificate")
            };
        } catch (err) {
            console.log(err);
            alert("Upload failed: " + err.message);
            return;
        }

        // Insert application

        const { error } = await supabaseClient
            .from("caregivers")
            .insert([
                {
                    profile_id: user.id,
                    full_name,
                    email,
                    phone,
                    location,
                    experience,
                    bio,
                    date_of_birth: dob,
                    availability: document.getElementById("availability").value,
                    ...paths,
                    fee_terms_accepted_at: new Date().toISOString(),
                    status: "pending"
                }
            ]);

        if (error) {

            console.log(error);

            alert(error.message);

            return;

        }

        alert("Application submitted successfully! Your application is awaiting admin approval.");

        applyForm.reset();

    });

}

// ======================
// Load Approved Caregivers
// ======================

let allCaregivers = [];
let cgAccess = { user: null, role: null, unlocked: false };
const IS_HOME = !document.querySelector(".search-box");

function initials(name) {
    return (name || "?").trim().split(/\s+/).slice(0, 2).map(w => w[0].toUpperCase()).join("");
}

function fullCard(cg) {
    return `
        <div class="caregiver-card">
            <div class="cg-avatar">${esc(initials(cg.full_name))}</div>
            <h3>${esc(cg.full_name)}</h3>
            <p class="cg-meta">${esc(cg.location)} · ${esc(cg.experience)} yrs experience</p>
            <p class="cg-bio">${esc(cg.bio)}</p>
            <div class="cg-actions">
                <a class="btn-outline" href="caregiver-profile.html?id=${encodeURIComponent(cg.id)}">View Profile</a>
                <button class="btn-gold" data-request="${esc(cg.id)}">Request</button>
            </div>
        </div>`;
}

function teaserCard(cg, access) {
    const first = (cg.full_name || "Caregiver").trim().split(/\s+/)[0];
    let cta = "";
    if (!access.user) cta = '<button class="btn-gold" data-unlock="1">Register to unlock</button>';
    else if (access.role === "Parent / Guardian") cta = '<a class="btn-gold" href="family-dashboard.html">Unlock profiles</a>';
    return `
        <div class="caregiver-card locked">
            <div class="cg-avatar">${esc(first[0].toUpperCase())}</div>
            <h3>${esc(first)}</h3>
            <p class="cg-meta">${esc(cg.location)} · ${esc(cg.experience)} yrs experience</p>
            <p class="cg-bio cg-lock">Full profile available after your consultation.</p>
            <div class="cg-actions">${cta}</div>
        </div>`;
}

function renderCaregivers(list, access) {
    const grid = document.getElementById("caregiverGrid");
    if (!grid) return;
    if (!list.length) {
        grid.innerHTML = IS_HOME
            ? '<p class="empty-message">New caregivers are joining soon. <a href="apply.html">Become a caregiver</a></p>'
            : '<p class="empty-message">No caregivers match your search.</p>';
        return;
    }
    grid.innerHTML = list.map(cg => access.unlocked ? fullCard(cg) : teaserCard(cg, access)).join("");
}

async function loadCaregivers() {
    cgAccess = await getAccess();
    const { data, error } = await supabaseClient
        .from("caregiver_public")
        .select("id, full_name, location, experience, bio")
        .order("full_name");
    if (error) { console.log(error); return; }
    allCaregivers = data || [];
    renderCaregivers(IS_HOME ? allCaregivers.slice(0, 3) : allCaregivers, cgAccess);
}

function filterCaregivers() {
    const box = document.querySelector(".search-box input");
    const sel = document.querySelector(".search-box select");
    if (!box || !sel) return;
    const q = box.value.trim().toLowerCase();
    const ranges = { "1 - 2 Years": [1, 2], "3 - 5 Years": [3, 5], "5+ Years": [5, 99] };
    const r = ranges[sel.value];
    renderCaregivers(allCaregivers.filter(cg =>
        (!q || (cg.full_name || "").toLowerCase().includes(q) || (cg.location || "").toLowerCase().includes(q)) &&
        (!r || (Number(cg.experience) >= r[0] && Number(cg.experience) <= r[1]))), cgAccess);
}

if (document.getElementById("caregiverGrid")) {
    loadCaregivers();
    document.getElementById("caregiverGrid").addEventListener("click", e => {
        const btn = e.target.closest("[data-request]");
        if (btn) sendBookingRequest(btn.dataset.request);
        if (e.target.closest("[data-unlock]")) {
            rememberReturn(location.pathname.split("/").pop() || "index.html");
            window.location.href = "register.html?role=parent";
        }
    });
    document.querySelector(".search-box button")?.addEventListener("click", filterCaregivers);
    document.querySelector(".search-box input")?.addEventListener("input", filterCaregivers);
}

// ======================
// Mobile Menu
// ======================

(function () {
    const nav = document.querySelector(".navbar");
    const toggle = document.getElementById("menuToggle");
    const links = document.getElementById("navLinks");
    if (!nav) return;

    // light / dark toggle
    if (!nav.querySelector(".theme-toggle")) {
        const tt = document.createElement("button");
        tt.type = "button";
        tt.className = "theme-toggle";
        tt.setAttribute("aria-label", "Switch between light and dark mode");
        tt.innerHTML =
            '<svg class="i-moon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>' +
            '<svg class="i-sun" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
        tt.addEventListener("click", () => {
            const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
            document.documentElement.dataset.theme = next;
            try { localStorage.setItem("cc_theme", next); } catch (e) {}
        });
        nav.appendChild(tt);
    }

    const onScroll = () => nav.classList.toggle("scrolled", window.scrollY > 20);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    if (!toggle || !links) return;

    // copy Login / Register into the mobile menu
    const buttons = document.querySelector(".nav-buttons");
    if (buttons && !links.querySelector(".nav-cta")) {
        const li = document.createElement("li");
        li.className = "nav-cta";
        li.innerHTML = buttons.innerHTML;
        links.appendChild(li);
    }

    toggle.setAttribute("role", "button");
    toggle.setAttribute("tabindex", "0");
    toggle.setAttribute("aria-label", "Open menu");
    toggle.setAttribute("aria-expanded", "false");

    const setOpen = (open) => {
        links.classList.toggle("active", open);
        toggle.textContent = open ? "\u2715" : "\u2630";
        toggle.setAttribute("aria-expanded", String(open));
        toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    };

    toggle.addEventListener("click", () => setOpen(!links.classList.contains("active")));
    toggle.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle.click(); }
    });
    links.addEventListener("click", (e) => { if (e.target.closest("a")) setOpen(false); });
    document.addEventListener("click", (e) => { if (!nav.contains(e.target)) setOpen(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") setOpen(false); });
    window.addEventListener("resize", () => { if (window.innerWidth >= 1360) setOpen(false); });
})();

// ======================
// REQUEST CAREGIVER
// ======================

async function sendBookingRequest(caregiverId) {
    const access = await getAccess();
    if (!access.user) {
        rememberReturn("caregiver-profile.html?id=" + caregiverId);
        window.location.href = "register.html?role=parent";
        return;
    }
    if (access.role !== "Parent / Guardian") { alert("Only parents / guardians can request a caregiver."); return; }
    if (!access.unlocked) {
        alert("Complete your consultation to unlock caregiver requests.");
        window.location.href = "family-dashboard.html";
        return;
    }

    const { data: existing } = await supabaseClient.from("bookings").select("id")
        .eq("parent_id", access.user.id).eq("caregiver_id", caregiverId).maybeSingle();
    if (existing) { alert("You have already requested this caregiver."); return; }

    const { error } = await supabaseClient.from("bookings")
        .insert([{ parent_id: access.user.id, caregiver_id: caregiverId, status: "pending" }]);
    alert(error ? error.message : "Request sent! Our team will contact you on WhatsApp to discuss the details.");
}


// ======================
// UPLOAD TO PRIVATE BUCKET
// ======================

async function uploadDoc(userId, file, label) {
    if (!file) return null;
    if (file.size > 5 * 1024 * 1024) throw new Error(label + " is larger than 5MB.");
    const ext = file.name.split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "");
    const path = `${userId}/${label}-${Date.now()}.${ext}`;
    const { error } = await supabaseClient.storage
        .from("caregiver-documents")
        .upload(path, file, { contentType: file.type });
    if (error) throw error;
    return path;
}


// ======================
// GLASS HERO: light follows the cursor (desktop only)
// ======================

(function () {
    const hero = document.querySelector(".hero");
    const vis = document.querySelector(".hero-visual");
    if (!hero || !vis || !window.matchMedia("(hover: hover)").matches) return;
    hero.addEventListener("mousemove", (e) => {
        const r = vis.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        vis.style.setProperty("--px", ((x - 0.5) * 2).toFixed(3));
        vis.style.setProperty("--py", ((y - 0.5) * 2).toFixed(3));
        vis.style.setProperty("--mx", (x * 100).toFixed(1) + "%");
        vis.style.setProperty("--my", (y * 100).toFixed(1) + "%");
    });
    hero.addEventListener("mouseleave", () => {
        vis.style.setProperty("--px", 0);
        vis.style.setProperty("--py", 0);
    });
})();
