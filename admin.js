async function loadApplications() {

    const { data, error } = await supabaseClient
        .from("caregivers")
        .select("*")
        .eq("status", "pending");

    if (error) {
        console.log(error);
        return;
    }

    const table = document.getElementById("applicationTable");

    table.innerHTML = "";

    data.forEach(app => {

        table.innerHTML += `

        <tr>

            <td>${esc(app.full_name)}</td>

            <td>${esc(app.email)}</td>

            <td>${esc(app.phone)}</td>

            <td>${esc(app.location)}</td>

            <td>${esc(app.status)}</td>

            <td>${docButtons(app)}</td>

            <td>

                <button
                    class="btn-gold"
                    onclick="approveCaregiver('${esc(app.id)}')">

                    Approve

                </button>

                <button
                    class="btn-outline"
                    onclick="rejectCaregiver('${esc(app.id)}')">

                    Reject

                </button>

            </td>

        </tr>

        `;

    });

}

async function approveCaregiver(id){

    const { error } = await supabaseClient
        .from("caregivers")
        .update({
            status: "approved"
        })
        .eq("id", id);

    if(error){
        alert(error.message);
        return;
    }

    alert("Caregiver Approved!");

    loadApplications();
}
async function rejectCaregiver(id){

    const { error } = await supabaseClient
        .from("caregivers")
        .update({ status: "rejected" })
        .eq("id", id);

    if(error){

        alert(error.message);
        return;

    }

    alert("Application Rejected.");

    loadApplications();

}

loadApplications();

// ======================
// DOCUMENTS (admin only, 60-second signed links)
// ======================

function docButtons(app) {
    const docs = [["CV", "cv_path"], ["ID", "id_path"], ["Certificates", "certificates_path"], ["Birth cert.", "birth_certificate_path"]];
    return docs.filter(([, k]) => app[k])
        .map(([label, k]) => `<button class="btn-outline" data-doc="${esc(app[k])}">${label}</button>`)
        .join(" ") || "None";
}

document.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-doc]");
    if (!btn) return;
    const win = window.open("", "_blank");
    const { data, error } = await supabaseClient.storage
        .from("caregiver-documents")
        .createSignedUrl(btn.dataset.doc, 60);
    if (error) { if (win) win.close(); alert(error.message); return; }
    win.location = data.signedUrl;
});
