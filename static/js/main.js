// Navigation functions
function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    sidebar.classList.toggle('active');
}

function showAddResume() {
    window.location.href = '/';
}

function showResumeData() {
    alert('Resume Data page - Coming soon!');
    setActiveNav(1);
}

function showSettings() {
    alert('Settings page - Coming soon!');
    setActiveNav(3);
}

function setActiveNav(index) {
    const navLinks = document.querySelectorAll('.nav-link');
    navLinks.forEach((link, i) => {
        if (i === index) {
            link.classList.add('active');
        } else {
            link.classList.remove('active');
        }
    });
}
