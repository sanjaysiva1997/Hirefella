let allApplications = [];
let currentSelectedApp = null;

document.addEventListener('DOMContentLoaded', function() {
    loadApplications();
    setupEventListeners();
});

function setupEventListeners() {
    // Search functionality
    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
        searchInput.addEventListener('input', function() {
            filterApplications(this.value);
        });
    }

    // Back button
    const backBtn = document.getElementById('backBtn');
    if (backBtn) {
        backBtn.addEventListener('click', function() {
            showListView();
        });
    }

    // Application item click handlers
    setupApplicationItemListeners();
}

function setupApplicationItemListeners() {
    const items = document.querySelectorAll('.application-item');
    items.forEach(item => {
        item.addEventListener('click', function() {
            const appId = this.getAttribute('data-app-id');
            const app = allApplications.find(a => a.id === appId);
            if (app) {
                showDetailView(app);
            }
        });
    });
}

async function loadApplications() {
    try {
        const response = await fetch('/api/applications');
        const result = await response.json();

        if (result.success && result.data) {
            allApplications = result.data;
            console.log('Applications loaded:', allApplications);
        }
    } catch (error) {
        console.error('Error loading applications:', error);
    }
}

function filterApplications(searchTerm) {
    const listSection = document.querySelector('.applications-list-section');
    const detailsSection = document.getElementById('detailsSection');
    
    if (!listSection) return;

    const searchLower = searchTerm.toLowerCase();
    const applicationsList = document.getElementById('applicationsList');
    const items = applicationsList.querySelectorAll('.application-item');

    let visibleCount = 0;
    items.forEach(item => {
        const name = item.querySelector('h3')?.textContent || '';
        const email = item.querySelector('.detail-item .value')?.textContent || '';
        const jobTitle = item.querySelector('.job-title')?.textContent || '';

        const matches = name.toLowerCase().includes(searchLower) ||
                       email.toLowerCase().includes(searchLower) ||
                       jobTitle.toLowerCase().includes(searchLower);

        item.style.display = matches ? 'block' : 'none';
        if (matches) visibleCount++;
    });

    // Show no results message if needed
    if (visibleCount === 0 && searchTerm) {
        console.log('No results found');
    }
}

function showDetailView(application) {
    currentSelectedApp = application;

    // Update header
    document.getElementById('candidateName').textContent = application.applicant_name;

    // Update candidate info
    document.getElementById('detailName').textContent = application.applicant_name;
    document.getElementById('detailEmail').textContent = application.applicant_email;
    document.getElementById('detailContact').textContent = application.applicant_contact;
    document.getElementById('detailStatus').textContent = application.application_status;

    // Update job info
    const job = application.jobs || {};
    document.getElementById('detailJobTitle').textContent = job.title || 'N/A';
    document.getElementById('detailJobCompany').textContent = job.company || 'N/A';
    document.getElementById('detailJobLocation').textContent = job.location || 'N/A';
    document.getElementById('detailJobType').textContent = job.job_type || 'N/A';

    // Set resume link
    const resumeLink = document.getElementById('resumeLink');
    if (application.resume_url) {
        resumeLink.href = application.resume_url;
    }

    // Load analysis (try localStorage first, then attempt to fetch from N8N)
    loadAnalysis(application);

    // Show details section
    showListView();
    document.getElementById('detailsSection').style.display = 'flex';
}

function loadAnalysis(application) {
    const analysisContent = document.getElementById('analysisContent');
    const analysisError = document.getElementById('analysisError');
    const analysisLoading = document.getElementById('analysisLoading');

    analysisLoading.style.display = 'block';
    analysisContent.style.display = 'none';
    analysisError.style.display = 'none';

    // Try to load from localStorage first
    const lastAnalysisResult = localStorage.getItem('lastAnalysisResult');
    const lastSubmissionTime = localStorage.getItem('lastSubmissionTime');

    if (lastAnalysisResult && lastSubmissionTime) {
        try {
            const analysis = JSON.parse(lastAnalysisResult);
            
            // Check if this is roughly the same submission time (within a few minutes)
            const submissionDate = new Date(application.created_at).getTime();
            const lastSubmitDate = new Date(lastSubmissionTime).getTime();
            const timeDifference = Math.abs(submissionDate - lastSubmitDate);
            const fiveMinutes = 5 * 60 * 1000;

            // If timestamps are close, use the cached analysis
            if (timeDifference < fiveMinutes) {
                displayAnalysis(analysis);
                return;
            }
        } catch (e) {
            console.log('Error parsing cached analysis');
        }
    }

    // If no cached analysis, show error message
    analysisLoading.style.display = 'none';
    analysisError.style.display = 'block';
}

function displayAnalysis(analysis) {
    const analysisContent = document.getElementById('analysisContent');
    const analysisLoading = document.getElementById('analysisLoading');
    const analysisError = document.getElementById('analysisError');

    analysisLoading.style.display = 'none';
    analysisError.style.display = 'none';
    analysisContent.style.display = 'block';

    // Display overall score
    const overallScore = analysis.fit_score?.overall || 0;
    document.getElementById('overallScore').textContent = overallScore;

    // Display score breakdown
    const breakdown = analysis.fit_score?.breakdown || {};
    document.getElementById('scoreExperience').textContent = breakdown.experience || '—';
    document.getElementById('scoreTechnical').textContent = breakdown.technical_skills || '—';
    document.getElementById('scoreAchievements').textContent = breakdown.achievements || '—';
    document.getElementById('scoreEducation').textContent = breakdown.education || '—';

    // Display summary
    const summary = analysis.summary || {};
    document.getElementById('summaryExperience').textContent = summary.years_experience || '—';
    document.getElementById('summaryCurrent').textContent = summary.current_role || '—';

    // Display skills
    const skillsList = document.getElementById('skillsList');
    skillsList.innerHTML = '';
    if (summary.technical_skills && Array.isArray(summary.technical_skills)) {
        summary.technical_skills.forEach(skill => {
            const tag = document.createElement('span');
            tag.className = 'skill-tag';
            tag.textContent = skill;
            skillsList.appendChild(tag);
        });
    }

    // Display reasoning
    const reasoningList = document.getElementById('reasoningList');
    reasoningList.innerHTML = '';
    const reasoning = analysis.fit_score?.reasoning || [];
    if (Array.isArray(reasoning) && reasoning.length > 0) {
        reasoning.forEach(reason => {
            const li = document.createElement('li');
            li.textContent = reason;
            reasoningList.appendChild(li);
        });
    }
}

function showListView() {
    const listSection = document.querySelector('.applications-list-section');
    const detailsSection = document.getElementById('detailsSection');

    if (window.innerWidth <= 768) {
        // Mobile: toggle between list and details
        if (detailsSection.style.display === 'none') {
            listSection.style.display = 'none';
            detailsSection.style.display = 'flex';
        } else {
            listSection.style.display = 'block';
            detailsSection.style.display = 'none';
        }
    }
}

// Handle window resize for responsive behavior
window.addEventListener('resize', function() {
    const listSection = document.querySelector('.applications-list-section');
    const detailsSection = document.getElementById('detailsSection');

    if (window.innerWidth > 768) {
        listSection.style.display = 'block';
        if (currentSelectedApp) {
            detailsSection.style.display = 'flex';
        }
    }
});
