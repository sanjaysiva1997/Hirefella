document.addEventListener('DOMContentLoaded', function() {
    const form = document.getElementById('resumeForm');
    const fileInput = document.getElementById('resume');
    const fileName = document.getElementById('fileName');
    const submitBtn = document.getElementById('submitBtn');
    const loading = document.getElementById('loading');
    const message = document.getElementById('message');
    const corsInfo = document.getElementById('corsInfo');

    // Handle file selection
    fileInput.addEventListener('change', function() {
        if (this.files.length > 0) {
            fileName.textContent = `Selected: ${this.files[0].name}`;
        } else {
            fileName.textContent = '';
        }
    });

    // Handle form submission
    form.addEventListener('submit', async function(e) {
        e.preventDefault();

        // Get form data
        const name = document.getElementById('name').value;
        const email = document.getElementById('email').value;
        const contact = document.getElementById('contact').value;
        const resume = fileInput.files[0];

        // Validate required fields
        if (!name || !email || !contact || !resume) {
            showMessage('Please fill in all required fields and upload a resume.', 'error');
            return;
        }

        // Show loading state
        submitBtn.disabled = true;
        loading.style.display = 'block';
        message.style.display = 'none';
        corsInfo.style.display = 'none';

        try {
            // Create FormData object for proper file upload
            const formData = new FormData();
            formData.append('name', name);
            formData.append('email', email);
            formData.append('contact', contact);
            formData.append('resume', resume);
            formData.append('submittedAt', new Date().toISOString());

            // Submit to Flask backend
            const response = await fetch('/api/submit-resume', {
                method: 'POST',
                body: formData
            });

            const result = await response.json();

            if (response.ok && result.success) {
                // Store the response data for the analysis page
                localStorage.setItem('lastAnalysisResult', JSON.stringify(result.data));
                localStorage.setItem('lastSubmissionTime', new Date().toISOString());

                showMessage('Application submitted successfully! Click "Analysis Results" to view the response.', 'success');
                form.reset();
                fileName.textContent = '';

                // Redirect to analysis page after 2 seconds
                setTimeout(() => {
                    window.location.href = '/analysis';
                }, 2000);
            } else {
                showMessage(result.message || 'There was an error submitting your application.', 'error');
            }

        } catch (error) {
            console.error('Error submitting form:', error);
            showMessage('There was an error submitting your application. Please try again.', 'error');
        } finally {
            // Hide loading state
            submitBtn.disabled = false;
            loading.style.display = 'none';
        }
    });

    // Helper function to show messages
    function showMessage(text, type) {
        message.textContent = text;
        message.className = `message ${type}`;
        message.style.display = 'block';

        // Auto-hide success messages after 5 seconds
        if (type === 'success') {
            setTimeout(() => {
                message.style.display = 'none';
            }, 5000);
        }
    }
});
