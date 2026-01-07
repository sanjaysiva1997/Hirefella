document.addEventListener('DOMContentLoaded', function() {
    setupEventListeners();
});

function setupEventListeners() {
    const resumeInput = document.getElementById('resume');
    if (resumeInput) {
        resumeInput.addEventListener('change', function() {
            const fileNameDiv = document.getElementById('fileName');
            if (this.files.length > 0) {
                const file = this.files[0];
                // Check file size (10MB limit)
                const maxSize = 10 * 1024 * 1024;
                if (file.size > maxSize) {
                    fileNameDiv.textContent = '❌ File too large (Max 10MB)';
                    fileNameDiv.style.color = 'red';
                    this.value = '';
                } else {
                    fileNameDiv.textContent = `✓ Selected: ${file.name}`;
                    fileNameDiv.style.color = 'green';
                }
            } else {
                fileNameDiv.textContent = '';
            }
        });
    }

    const profileForm = document.getElementById('profileForm');
    if (profileForm) {
        profileForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            await submitProfile();
        });
    }
}

async function submitProfile() {
    const form = document.getElementById('profileForm');
    const loading = document.getElementById('loading');
    const message = document.getElementById('message');

    const name = document.getElementById('name').value.trim();
    const contact = document.getElementById('contact').value.trim();
    const address = document.getElementById('address').value.trim();
    const resume = document.getElementById('resume').files[0];

    // Validate
    if (!name) {
        showMessage('Name is required', 'error');
        return;
    }

    if (!contact) {
        showMessage('Contact number is required', 'error');
        return;
    }

    loading.style.display = 'block';
    message.style.display = 'none';

    try {
        const formData = new FormData();
        formData.append('name', name);
        formData.append('address', address);
        formData.append('contact', contact);
        
        if (resume) {
            formData.append('resume', resume);
        }

        const response = await fetch('/api/update-profile', {
            method: 'POST',
            body: formData
        });

        const result = await response.json();

        if (response.ok && result.success) {
            showMessage('Profile updated successfully!', 'success');
            // Reset file input
            document.getElementById('resume').value = '';
            document.getElementById('fileName').textContent = '';
            
            setTimeout(() => {
                window.location.href = '/';
            }, 2000);
        } else {
            showMessage(result.message || 'Error updating profile', 'error');
        }
    } catch (error) {
        console.error('Error:', error);
        showMessage('Error updating profile. Please try again.', 'error');
    } finally {
        loading.style.display = 'none';
    }
}

function showMessage(text, type) {
    const message = document.getElementById('message');
    message.textContent = text;
    message.className = `message ${type}`;
    message.style.display = 'block';

    if (type === 'success') {
        setTimeout(() => {
            message.style.display = 'none';
        }, 5000);
    }
}
