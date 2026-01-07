// Job data loaded from Flask template
let jobsData = [];

// Load jobs from embedded JSON in HTML
function initializeJobs() {
    try {
        const jobsDataElement = document.getElementById('jobsData');
        if (jobsDataElement) {
            const jsonData = JSON.parse(jobsDataElement.textContent);
            // Process jobs data - ensure arrays are properly formatted
            jobsData = jsonData.map(job => ({
                ...job,
                requirements: typeof job.requirements === 'string' ? JSON.parse(job.requirements) : (Array.isArray(job.requirements) ? job.requirements : []),
                benefits: typeof job.benefits === 'string' ? JSON.parse(job.benefits) : (Array.isArray(job.benefits) ? job.benefits : []),
                jobType: job.job_type || job.jobType  // Handle both snake_case and camelCase
            }));
            console.log('Jobs loaded from Flask:', jobsData);
        } else {
            console.warn('No jobs data found in HTML');
            jobsData = [];
        }
    } catch (error) {
        console.error('Error loading jobs:', error);
        jobsData = [];
    }
}

let selectedJobId = null;

document.addEventListener('DOMContentLoaded', function() {
    initializeJobs();
    setupEventListeners();
});

function loadJobs() {
    // Jobs are already rendered by Flask/Jinja2, so this function is minimal now
    // It mainly ensures jobsData is initialized for selectJob() function
    if (jobsData.length === 0) {
        console.warn('No jobs data available');
    }
    setupEventListeners();
}

function selectJob(jobId) {
    selectedJobId = jobId;
    
    // Find job in jobsData (loaded from Flask)
    const job = jobsData.find(j => String(j.id) === String(jobId));
    
    if (!job) {
        console.error('Job not found:', jobId);
        return;
    }

    // Update active state
    document.querySelectorAll('.job-item').forEach(item => {
        item.classList.remove('active');
    });
    event.currentTarget.classList.add('active');

    // Display job details
    const jobDetails = document.getElementById('jobDetails');
    jobDetails.innerHTML = `
        <div class="job-header">
            <h1 class="job-title">${job.title}</h1>
            <div class="job-meta">
                <div class="meta-item">
                    <span class="meta-item-icon">🏢</span>
                    <span>${job.company}</span>
                </div>
                <div class="meta-item">
                    <span class="meta-item-icon">📍</span>
                    <span>${job.location}</span>
                </div>
                <div class="meta-item">
                    <span class="meta-item-icon">💼</span>
                    <span>${job.job_type || job.jobType || 'N/A'}</span>
                </div>
                <div class="meta-item">
                    <span class="meta-item-icon">💰</span>
                    <span>${job.salary || 'N/A'}</span>
                </div>
            </div>
            <button class="apply-btn" onclick="openApplicationModal('${job.id}')">Apply Now</button>
        </div>

        <div class="job-section">
            <h3>About the Role</h3>
            <div class="job-description">${job.description || 'No description available'}</div>
        </div>

        <div class="job-section">
            <h3>Requirements</h3>
            <div class="job-requirements">
                <ul>
                    ${Array.isArray(job.requirements) ? job.requirements.map(req => `<li>${req}</li>`).join('') : '<li>No requirements listed</li>'}
                </ul>
            </div>
        </div>

        <div class="job-section">
            <h3>What We Offer</h3>
            <div class="job-benefits">
                <ul>
                    ${Array.isArray(job.benefits) ? job.benefits.map(benefit => `<li>${benefit}</li>`).join('') : '<li>No benefits listed</li>'}
                </ul>
            </div>
        </div>

        <button class="apply-btn" onclick="openApplicationModal('${job.id}')">Apply Now</button>
    `;
}

function setupEventListeners() {
    // Search functionality
    const searchBox = document.getElementById('searchJobs');
    searchBox.addEventListener('input', function(e) {
        const searchTerm = e.target.value.toLowerCase();
        const jobItems = document.querySelectorAll('.job-item');
        
        jobItems.forEach(item => {
            const title = item.querySelector('.job-item-title').textContent.toLowerCase();
            const company = item.querySelector('.job-item-company').textContent.toLowerCase();
            
            if (title.includes(searchTerm) || company.includes(searchTerm)) {
                item.style.display = 'block';
            } else {
                item.style.display = 'none';
            }
        });
    });

    // Application form submission
    const applicationForm = document.getElementById('applicationForm');
    if (applicationForm) {
        applicationForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            await submitApplication();
        });
    }

    // File input change
    const resumeInput = document.getElementById('appResume');
    if (resumeInput) {
        resumeInput.addEventListener('change', function() {
            const fileNameDiv = document.getElementById('appFileName');
            if (this.files.length > 0) {
                fileNameDiv.textContent = `Selected: ${this.files[0].name}`;
            } else {
                fileNameDiv.textContent = '';
            }
        });
    }
}

function openApplicationModal(jobId) {
    const modal = document.getElementById('applicationModal');
    const jobIdInput = document.getElementById('selectedJobId');
    jobIdInput.value = String(jobId);  // Ensure it's a string
    modal.style.display = 'block';
}

function closeApplicationModal() {
    const modal = document.getElementById('applicationModal');
    modal.style.display = 'none';
    document.getElementById('applicationForm').reset();
    document.getElementById('appFileName').textContent = '';
}

async function submitApplication() {
    const form = document.getElementById('applicationForm');
    const submitBtn = form.querySelector('.submit-btn');
    const loading = document.getElementById('appLoading');
    const message = document.getElementById('appMessage');

    const name = document.getElementById('appName').value;
    const email = document.getElementById('appEmail').value;
    const contact = document.getElementById('appContact').value;
    const resume = document.getElementById('appResume').files[0];

    if (!name || !email || !contact || !resume) {
        showAppMessage('Please fill in all required fields and upload a resume.', 'error');
        return;
    }

    submitBtn.disabled = true;
    loading.style.display = 'block';
    message.style.display = 'none';

    try {
        const formData = new FormData();
        formData.append('name', name);
        formData.append('email', email);
        formData.append('contact', contact);
        formData.append('resume', resume);
        formData.append('jobId', document.getElementById('selectedJobId').value);
        formData.append('submittedAt', new Date().toISOString());

        const response = await fetch('/api/submit-resume', {
            method: 'POST',
            body: formData
        });

        const result = await response.json();

        if (response.ok && result.success) {
            showAppMessage('Application submitted successfully!', 'success');
            form.reset();
            document.getElementById('appFileName').textContent = '';
            
            setTimeout(() => {
                closeApplicationModal();
            }, 2000);
        } else {
            showAppMessage(result.message || 'Error submitting application.', 'error');
        }
    } catch (error) {
        console.error('Error:', error);
        showAppMessage('Error submitting application. Please try again.', 'error');
    } finally {
        submitBtn.disabled = false;
        loading.style.display = 'none';
    }
}

function showAppMessage(text, type) {
    const message = document.getElementById('appMessage');
    message.textContent = text;
    message.className = `message ${type}`;
    message.style.display = 'block';

    if (type === 'success') {
        setTimeout(() => {
            message.style.display = 'none';
        }, 5000);
    }
}

// Close modal when clicking outside of it
window.onclick = function(event) {
    const modal = document.getElementById('applicationModal');
    if (event.target === modal) {
        closeApplicationModal();
    }
}
