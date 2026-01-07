document.addEventListener('DOMContentLoaded', function() {
    loadAnalysisResults();
});

function loadAnalysisResults() {
    const analysisContainer = document.getElementById('analysisContainer');
    const storedResult = localStorage.getItem('lastAnalysisResult');
    const submissionTime = localStorage.getItem('lastSubmissionTime');

    if (!storedResult) {
        showNoDataMessage();
        return;
    }

    try {
        const resultData = JSON.parse(storedResult);
        displayAnalysisResults(resultData, submissionTime);
    } catch (error) {
        console.error('Error parsing analysis results:', error);
        showErrorMessage();
    }
}

function displayAnalysisResults(data, submissionTime) {
    const analysisContainer = document.getElementById('analysisContainer');
    
    // Handle array format
    const analysisData = Array.isArray(data) ? data[0] : data;
    const output = analysisData.output || analysisData;

    let html = '';

    // Submission Info Card
    if (submissionTime) {
        const submitDate = new Date(submissionTime).toLocaleString();
        html += `
            <div class="card">
                <div class="card-title">
                    <i>🕒</i>Submission Information
                </div>
                <div class="info-item">
                    <div class="info-label">Submitted At</div>
                    <div class="info-value">${submitDate}</div>
                </div>
            </div>
        `;
    }

    // Resume Validity Card
    if (output.valid_resume) {
        const isValid = output.valid_resume.toLowerCase().includes('yes');
        html += `
            <div class="card">
                <div class="card-title">
                    <i>✅</i>Resume Validity
                </div>
                <div class="valid-resume ${isValid ? 'yes' : 'no'}">
                    ${output.valid_resume}
                </div>
            </div>
        `;
    }

    // Candidate Information Card
    if (output.candidate) {
        html += `
            <div class="card">
                <div class="card-title">
                    <i>👤</i>Candidate Information
                </div>
                <div class="candidate-info">
                    ${output.candidate.Name ? `
                        <div class="info-item">
                            <div class="info-label">Full Name</div>
                            <div class="info-value">${output.candidate.Name}</div>
                        </div>
                    ` : ''}
                    ${output.candidate.Email ? `
                        <div class="info-item">
                            <div class="info-label">Email</div>
                            <div class="info-value">${output.candidate.Email}</div>
                        </div>
                    ` : ''}
                    ${output.candidate.phone ? `
                        <div class="info-item">
                            <div class="info-label">Phone</div>
                            <div class="info-value">${output.candidate.phone}</div>
                        </div>
                    ` : ''}
                    ${output.candidate.location ? `
                        <div class="info-item">
                            <div class="info-label">Location</div>
                            <div class="info-value">${output.candidate.location}</div>
                        </div>
                    ` : ''}
                </div>
            </div>
        `;
    }

    // Summary Card
    if (output.summary) {
        html += `
            <div class="card">
                <div class="card-title">
                    <i>📋</i>Professional Summary
                </div>
                <div class="summary-grid">
                    ${output.summary.years_experience ? `
                        <div class="summary-item">
                            <h4>Experience</h4>
                            <p>${output.summary.years_experience}</p>
                        </div>
                    ` : ''}
                    ${output.summary.current_role ? `
                        <div class="summary-item">
                            <h4>Current Role</h4>
                            <p>${output.summary.current_role}</p>
                        </div>
                    ` : ''}
                </div>
                
                ${output.summary.technical_skills && output.summary.technical_skills.length > 0 ? `
                    <div class="summary-item">
                        <h4>Technical Skills</h4>
                        <div class="skills-list">
                            ${output.summary.technical_skills.map(skill => `<span class="skill-tag">${skill}</span>`).join('')}
                        </div>
                    </div>
                ` : ''}
                
                ${output.summary.key_achievements && output.summary.key_achievements.length > 0 ? `
                    <div class="summary-item">
                        <h4>Key Achievements</h4>
                        <div class="achievements-list">
                            ${output.summary.key_achievements.map(achievement => `<div class="achievement-item">${achievement}</div>`).join('')}
                        </div>
                    </div>
                ` : ''}
            </div>
        `;
    }

    // Fit Score Card
    if (output.fit_score) {
        html += `
            <div class="card">
                <div class="card-title">
                    <i>🎯</i>Fit Score Analysis
                </div>
                <div class="fit-score-container">
                    <div class="overall-score">${output.fit_score.overall}/10</div>
                    <div class="score-label">Overall Fit Score</div>
                    
                    ${output.fit_score.breakdown ? `
                        <div class="score-breakdown">
                            ${output.fit_score.breakdown.experience ? `
                                <div class="score-item">
                                    <div class="score-item-value">${output.fit_score.breakdown.experience}/10</div>
                                    <div class="score-item-label">Experience</div>
                                </div>
                            ` : ''}
                            ${output.fit_score.breakdown.technical_skills ? `
                                <div class="score-item">
                                    <div class="score-item-value">${output.fit_score.breakdown.technical_skills}/10</div>
                                    <div class="score-item-label">Technical Skills</div>
                                </div>
                            ` : ''}
                            ${output.fit_score.breakdown.achievements ? `
                                <div class="score-item">
                                    <div class="score-item-value">${output.fit_score.breakdown.achievements}/10</div>
                                    <div class="score-item-label">Achievements</div>
                                </div>
                            ` : ''}
                            ${output.fit_score.breakdown.education ? `
                                <div class="score-item">
                                    <div class="score-item-value">${output.fit_score.breakdown.education}/10</div>
                                    <div class="score-item-label">Education</div>
                                </div>
                            ` : ''}
                        </div>
                    ` : ''}
                    
                    ${output.fit_score.reasoning && output.fit_score.reasoning.length > 0 ? `
                        <div class="summary-item">
                            <h4>Analysis Reasoning</h4>
                            <ul class="reasoning-list">
                                ${output.fit_score.reasoning.map(reason => `<li class="reasoning-item">${reason}</li>`).join('')}
                            </ul>
                        </div>
                    ` : ''}
                </div>
            </div>
        `;
    }

    analysisContainer.innerHTML = html;
}

function showNoDataMessage() {
    const analysisContainer = document.getElementById('analysisContainer');
    analysisContainer.innerHTML = `
        <div class="card">
            <div class="no-data">
                <i>📊</i>
                <h3>No Analysis Data Available</h3>
                <p>Submit a resume first to see the analysis results here.</p>
                <br>
                <button class="refresh-btn" onclick="window.location.href='/'">Submit Resume</button>
            </div>
        </div>
    `;
}

function showErrorMessage() {
    const analysisContainer = document.getElementById('analysisContainer');
    analysisContainer.innerHTML = `
        <div class="card">
            <div class="no-data">
                <i>⚠️</i>
                <h3>Error Loading Analysis Data</h3>
                <p>There was an error parsing the analysis results.</p>
                <br>
                <button class="refresh-btn" onclick="clearData()">Clear Data</button>
                <button class="refresh-btn" onclick="loadAnalysisResults()">Retry</button>
            </div>
        </div>
    `;
}

function clearData() {
    localStorage.removeItem('lastAnalysisResult');
    localStorage.removeItem('lastSubmissionTime');
    showNoDataMessage();
}
