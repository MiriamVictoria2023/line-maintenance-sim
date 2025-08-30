document.addEventListener("DOMContentLoaded", () => {
  const loginForm = document.getElementById("loginForm");

  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault(); // stop page reload

      const username = document.getElementById("username").value.trim();
      const password = document.getElementById("password").value.trim();

      try {
        const res = await fetch("/api/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, password }),
        });

        const data = await res.json();

        if (res.ok) {
          // Save token (optional: localStorage)
          localStorage.setItem("token", data.token);
          // Redirect to dashboard
          window.location.href = "/index.html";
        } else {
          alert(data.message || "Invalid login");
        }
      } catch (err) {
        console.error("Login error:", err);
        alert("Server error. Please try again.");
      }
    });
  }
});
